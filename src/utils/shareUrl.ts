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
import type {
  DesignTokenConfig,
  PrimaryTextMode,
  TokenColorKey,
  TokenFontFamilyId,
  TokenShadowElevation,
  TokenSpacingDensity,
} from '@/types/tokens';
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
  if (segment === undefined || !STRICT_SIX_HEX_BODY_RE.test(segment)) {
    return null;
  }
  return `#${segment.toUpperCase()}`;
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
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    return null;
  }
  return parsed;
}

function parseFontCodeSegment(segment: string | undefined): TokenFontFamilyId | null {
  if (segment === undefined) {
    return null;
  }
  const normalized = segment.toLowerCase();
  const matched = TOKEN_FONT_OPTIONS.find((item) => item.shareCode === normalized);
  return matched ? matched.id : null;
}

function parseSpacingCodeSegment(segment: string | undefined): TokenSpacingDensity | null {
  if (segment === undefined) {
    return null;
  }
  const normalized = segment.toLowerCase();
  const matched = TOKEN_SPACING_OPTIONS.find((item) => item.shareCode === normalized);
  return matched ? matched.id : null;
}

function parseShadowCodeSegment(segment: string | undefined): TokenShadowElevation | null {
  if (segment === undefined) {
    return null;
  }
  const normalized = segment.toLowerCase();
  const matched = TOKEN_SHADOW_OPTIONS.find((item) => item.shareCode === normalized);
  return matched ? matched.id : null;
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
  const fontCode = resolveFontOption(config.fontFamily).shareCode;
  const spacingCode = resolveSpacingOption(config.spacingDensity).shareCode;
  const shadowCode = resolveShadowOption(config.shadowElevation).shareCode;

  return [
    SHARE_FORMAT_VERSION,
    ...colorSegments,
    modeSegment,
    String(radius),
    String(fontSize),
    fontCode,
    spacingCode,
    shadowCode,
  ].join('.');
}

/**
 * 嚴格解碼分享參數值（支援 `v2` 13 段與向下相容 `v1` 10 段，不靜默 clamp 超界數值）；格式非法回傳 `null`。
 */
export function decodeShareParamToTokens(rawParam: string): DesignTokenConfig | null {
  const trimmed = rawParam.trim();
  const segments = trimmed.split('.');
  const version = segments[0];

  const isV1 = version === LEGACY_SHARE_FORMAT_VERSION && segments.length === 10;
  const isV2 = version === SHARE_FORMAT_VERSION && segments.length === 13;
  if (!isV1 && !isV2) {
    return null;
  }

  const primary = parseStrictColorSegment(segments[1]);
  const secondary = parseStrictColorSegment(segments[2]);
  const background = parseStrictColorSegment(segments[3]);
  const surface = parseStrictColorSegment(segments[4]);
  const textPrimary = parseStrictColorSegment(segments[5]);
  const textMuted = parseStrictColorSegment(segments[6]);
  if (!primary || !secondary || !background || !surface || !textPrimary || !textMuted) {
    return null;
  }

  const primaryTextMode = parsePrimaryTextModeSegment(segments[7]);
  if (!primaryTextMode) {
    return null;
  }

  const radiusPx = parseStrictIntInRange(segments[8], RADIUS_RANGE.min, RADIUS_RANGE.max);
  const fontSizeBasePx = parseStrictIntInRange(
    segments[9],
    FONT_SIZE_RANGE.min,
    FONT_SIZE_RANGE.max,
  );
  if (radiusPx === null || fontSizeBasePx === null) {
    return null;
  }

  if (isV1) {
    return {
      colors: {
        primary,
        secondary,
        background,
        surface,
        textPrimary,
        textMuted,
      },
      primaryTextMode,
      radiusPx,
      fontSizeBasePx,
      fontFamily: DEFAULT_FONT_FAMILY,
      spacingDensity: DEFAULT_SPACING_DENSITY,
      shadowElevation: DEFAULT_SHADOW_ELEVATION,
    };
  }

  const fontFamily = parseFontCodeSegment(segments[10]);
  const spacingDensity = parseSpacingCodeSegment(segments[11]);
  const shadowElevation = parseShadowCodeSegment(segments[12]);
  if (!fontFamily || !spacingDensity || !shadowElevation) {
    return null;
  }

  return {
    colors: {
      primary,
      secondary,
      background,
      surface,
      textPrimary,
      textMuted,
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
  const rawValue = params.get(SHARE_QUERY_PARAM) ?? '';
  const tokens = decodeShareParamToTokens(rawValue);
  if (!tokens) {
    return { status: 'invalid' };
  }
  return { status: 'valid', tokens };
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
  const nextPath = `${url.pathname}${url.search}${url.hash}`;
  window.history.replaceState(window.history.state, '', nextPath);
  return true;
}
