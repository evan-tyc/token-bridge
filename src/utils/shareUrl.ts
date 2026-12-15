import {
  DEFAULT_FONT_FAMILY,
  DEFAULT_SHADOW_ELEVATION,
  DEFAULT_SPACING_DENSITY,
  FONT_SIZE_RANGE,
  RADIUS_RANGE,
  resolveFontOption,
  resolveShadowOption,
  resolveSpacingOption,
  TOKEN_FONT_OPTIONS,
  TOKEN_SHADOW_OPTIONS,
  TOKEN_SPACING_OPTIONS,
} from '@/constants/tokens';
import type { DesignTokenConfig, PrimaryTextMode, TokenColorKey } from '@/types/tokens';
import { normalizeHexColor } from '@/utils/color';

export const SHARE_QUERY_PARAM = 't';
export const SHARE_FORMAT_VERSION = 'v2';
export const LEGACY_SHARE_FORMAT_VERSION = 'v1';

export type ShareUrlParseResult =
  { status: 'absent' } | { status: 'valid'; tokens: DesignTokenConfig } | { status: 'invalid' };

const SHARE_COLOR_KEYS: readonly TokenColorKey[] = [
  'primary',
  'secondary',
  'background',
  'surface',
  'textPrimary',
  'textMuted',
];

const STRICT_SIX_HEX_BODY_RE = /^[0-9a-fA-F]{6}$/;
const STRICT_NON_NEGATIVE_INT_RE = /^(0|[1-9]\d*)$/;

function encodeColorSegment(rawHex: string, fieldName: TokenColorKey): string {
  const normalized = normalizeHexColor(rawHex);
  if (!normalized) {
    throw new RangeError(`Invalid hex color for "${fieldName}": "${rawHex}"`);
  }
  return normalized.slice(1);
}

function validateIntInRange(value: number, min: number, max: number, fieldName: string): number {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new RangeError(
      `Invalid ${fieldName}: expected integer in [${min}, ${max}], got ${value}`,
    );
  }
  return value;
}

function parseStrictColorSegment(segment: string | undefined): string | null {
  return segment !== undefined && STRICT_SIX_HEX_BODY_RE.test(segment)
    ? `#${segment.toUpperCase()}`
    : null;
}

function parsePrimaryTextModeSegment(segment: string | undefined): PrimaryTextMode | null {
  if (segment === 'L' || segment === 'l') {
    return 'light';
  }
  if (segment === 'D' || segment === 'd') {
    return 'dark';
  }
  return null;
}

function parseStrictIntInRange(
  segment: string | undefined,
  min: number,
  max: number,
): number | null {
  if (segment === undefined || !STRICT_NON_NEGATIVE_INT_RE.test(segment)) {
    return null;
  }
  const parsed = Number.parseInt(segment, 10);
  return Number.isInteger(parsed) && parsed >= min && parsed <= max ? parsed : null;
}

function findOptionIdByShareCode<T extends string>(
  segment: string | undefined,
  options: ReadonlyArray<{ id: T; shareCode: string }>,
): T | null {
  if (segment === undefined) {
    return null;
  }
  const normalized = segment.toLowerCase();
  return options.find((item) => item.shareCode === normalized)?.id ?? null;
}

/**
 * 將 DesignTokenConfig 編碼為 13 段點號分隔的分享參數值：
 * `v2.<primary>.<secondary>.<background>.<surface>.<textPrimary>.<textMuted>.<L|D>.<radius>.<fontSize>.<fontCode>.<spacingCode>.<shadowCode>`
 */
export function encodeTokensToShareParam(config: DesignTokenConfig): string {
  const colorSegments = SHARE_COLOR_KEYS.map((key) => encodeColorSegment(config.colors[key], key));
  const modeSegment = config.primaryTextMode === 'dark' ? 'D' : 'L';
  const radius = validateIntInRange(
    config.radiusPx,
    RADIUS_RANGE.min,
    RADIUS_RANGE.max,
    'radiusPx',
  );
  const fontSize = validateIntInRange(
    config.fontSizeBasePx,
    FONT_SIZE_RANGE.min,
    FONT_SIZE_RANGE.max,
    'fontSizeBasePx',
  );

  return [
    SHARE_FORMAT_VERSION,
    ...colorSegments,
    modeSegment,
    String(radius),
    String(fontSize),
    resolveFontOption(config.fontFamily).shareCode,
    resolveSpacingOption(config.spacingDensity).shareCode,
    resolveShadowOption(config.shadowElevation).shareCode,
  ].join('.');
}

/**
 * 嚴格解碼分享參數值（支援 `v2` 13 段與向下相容 `v1` 10 段，不靜默 clamp 超界數值）；格式非法回傳 `null`。
 */
export function decodeShareParamToTokens(rawParam: string): DesignTokenConfig | null {
  const segments = rawParam.trim().split('.');
  const version = segments[0];
  const isV1 = version === LEGACY_SHARE_FORMAT_VERSION && segments.length === 10;
  const isV2 = version === SHARE_FORMAT_VERSION && segments.length === 13;
  if (!isV1 && !isV2) {
    return null;
  }

  const parsedColors = SHARE_COLOR_KEYS.map((_, idx) => parseStrictColorSegment(segments[idx + 1]));
  if (parsedColors.some((hex) => hex === null)) {
    return null;
  }

  const primaryTextMode = parsePrimaryTextModeSegment(segments[7]);
  const radiusPx = parseStrictIntInRange(segments[8], RADIUS_RANGE.min, RADIUS_RANGE.max);
  const fontSizeBasePx = parseStrictIntInRange(
    segments[9],
    FONT_SIZE_RANGE.min,
    FONT_SIZE_RANGE.max,
  );
  if (!primaryTextMode || radiusPx === null || fontSizeBasePx === null) {
    return null;
  }

  const fontFamily = isV1
    ? DEFAULT_FONT_FAMILY
    : findOptionIdByShareCode(segments[10], TOKEN_FONT_OPTIONS);
  const spacingDensity = isV1
    ? DEFAULT_SPACING_DENSITY
    : findOptionIdByShareCode(segments[11], TOKEN_SPACING_OPTIONS);
  const shadowElevation = isV1
    ? DEFAULT_SHADOW_ELEVATION
    : findOptionIdByShareCode(segments[12], TOKEN_SHADOW_OPTIONS);

  if (!fontFamily || !spacingDensity || !shadowElevation) {
    return null;
  }

  const [primary, secondary, background, surface, textPrimary, textMuted] =
    parsedColors as string[];
  return {
    colors: {
      primary: primary!,
      secondary: secondary!,
      background: background!,
      surface: surface!,
      textPrimary: textPrimary!,
      textMuted: textMuted!,
    },
    primaryTextMode,
    radiusPx,
    fontSizeBasePx,
    fontFamily,
    spacingDensity,
    shadowElevation,
  };
}

/**
 * 產生包含 `?t=v2....` 的分享網址，保留既有 query 參數（如 `?room=`）與 `#hash`。
 */
export function buildShareUrl(config: DesignTokenConfig, baseHref?: string): string {
  const href =
    baseHref ?? (typeof window !== 'undefined' ? window.location.href : 'http://localhost/');
  const url = new URL(href);
  url.searchParams.set(SHARE_QUERY_PARAM, encodeTokensToShareParam(config));
  return url.toString();
}

/**
 * 從 URL search 字串解析分享配色參數，區分未帶參數（`absent`）、合法（`valid`）與非法（`invalid`）。
 */
export function parseShareTokensFromSearch(search: string): ShareUrlParseResult {
  const params = new URLSearchParams(search);
  if (!params.has(SHARE_QUERY_PARAM)) {
    return { status: 'absent' };
  }
  const tokens = decodeShareParamToTokens(params.get(SHARE_QUERY_PARAM) ?? '');
  return tokens ? { status: 'valid', tokens } : { status: 'invalid' };
}

/**
 * 移除網址字串中的 `t` 分享參數並保留其餘參數與 `#hash`；若原本不含 `t` 則回傳 `null`。
 */
export function stripShareParamFromUrl(href: string): string | null {
  const url = new URL(href);
  if (!url.searchParams.has(SHARE_QUERY_PARAM)) {
    return null;
  }
  url.searchParams.delete(SHARE_QUERY_PARAM);
  return url.toString();
}

/**
 * 使用 `history.replaceState` 僅移除目前網址列中的 `t` 分享參數（保留 `?room=` 與 `#hash`）。
 */
export function clearShareParamFromLocation(): boolean {
  if (typeof window === 'undefined' || typeof window.history?.replaceState !== 'function') {
    return false;
  }

  const url = new URL(window.location.href);
  if (!url.searchParams.has(SHARE_QUERY_PARAM)) {
    return false;
  }

  url.searchParams.delete(SHARE_QUERY_PARAM);
  window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
  return true;
}
