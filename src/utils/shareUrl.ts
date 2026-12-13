import { FONT_SIZE_RANGE, RADIUS_RANGE } from '@/constants/tokens';
import type { DesignTokenConfig, PrimaryTextMode, TokenColorKey } from '@/types/tokens';
import { normalizeHexColor } from '@/utils/color';

export const SHARE_QUERY_PARAM = 't';
export const SHARE_FORMAT_VERSION = 'v1';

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

/**
 * 將 DesignTokenConfig 編碼為 10 段點號分隔的分享參數值：
 * `v1.<primary>.<secondary>.<background>.<surface>.<textPrimary>.<textMuted>.<L|D>.<radius>.<fontSize>`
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
  ].join('.');
}

/**
 * 嚴格解碼分享參數值（不靜默 clamp 超界數值、不接受 3 碼簡寫或 `#` 前綴）；格式非法回傳 `null`。
 */
export function decodeShareParamToTokens(rawParam: string): DesignTokenConfig | null {
  const trimmed = rawParam.trim();
  const segments = trimmed.split('.');
  if (segments.length !== 10 || segments[0] !== SHARE_FORMAT_VERSION) {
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
  };
}

/**
 * 產生包含 `?t=v1....` 的分享網址，保留既有 query 參數（如 `?room=`）與 `#hash`。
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
