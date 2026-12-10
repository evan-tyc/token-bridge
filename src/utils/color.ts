const SHORT_HEX_RE = /^[0-9a-fA-F]{3}$/;
const FULL_HEX_RE = /^[0-9a-fA-F]{6}$/;

export const SRGB_LINEAR_THRESHOLD = 0.04045;
export const LINEAR_SRGB_THRESHOLD = 0.0031308;

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

function stripHashAndTrim(raw: string): string {
  const trimmed = raw.trim();
  return trimmed.startsWith('#') ? trimmed.slice(1) : trimmed;
}

function clampChannel255(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(255, Math.max(0, Math.round(value)));
}

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(1, Math.max(0, value));
}

function channelToHexPair(channel255: number): string {
  return clampChannel255(channel255).toString(16).toUpperCase().padStart(2, '0');
}

/**
 * 解析並正規化 Hex 色碼（接受 3 碼簡寫與 6 碼、大小寫、可省略 `#`）。
 * 合法回傳大寫 `#RRGGBB`，不合法回傳 `null`。
 */
export function normalizeHexColor(raw: string): string | null {
  const body = stripHashAndTrim(raw);

  if (FULL_HEX_RE.test(body)) {
    return `#${body.toUpperCase()}`;
  }

  if (SHORT_HEX_RE.test(body)) {
    const expanded = body
      .split('')
      .map((char) => `${char}${char}`)
      .join('')
      .toUpperCase();
    return `#${expanded}`;
  }

  return null;
}

/**
 * 僅接受完整 6 碼 Hex 色碼（可省略 `#`、大小寫不拘）。
 * 用於使用者打字過程中的即時預覽，避免輸入 `#fff000` 時於第 3 碼被過早展開。
 */
export function normalizeFullHexColor(raw: string): string | null {
  const body = stripHashAndTrim(raw);
  if (!FULL_HEX_RE.test(body)) {
    return null;
  }
  return `#${body.toUpperCase()}`;
}

/** 判斷字串是否為可解析的 Hex 色碼 */
export function isValidHexColor(raw: string): boolean {
  return normalizeHexColor(raw) !== null;
}

/** 解析 Hex 色碼為 0–255 RGB 通道；不合法回傳 `null` */
export function parseHexToRgb(rawHex: string): RgbColor | null {
  const normalized = normalizeHexColor(rawHex);
  if (!normalized) {
    return null;
  }

  const r = Number.parseInt(normalized.slice(1, 3), 16);
  const g = Number.parseInt(normalized.slice(3, 5), 16);
  const b = Number.parseInt(normalized.slice(5, 7), 16);
  return { r, g, b };
}

/** 將 0–255 RGB 通道量化並格式化為大寫 6 碼 `#RRGGBB` */
export function rgbToHex(rgb: RgbColor): string {
  return `#${channelToHexPair(rgb.r)}${channelToHexPair(rgb.g)}${channelToHexPair(rgb.b)}`;
}

/** 依 IEC 61966-2-1 標準將 0–255 sRGB 通道轉為線性光強度（0–1） */
export function srgbChannelToLinear(channel255: number): number {
  const srgb = clampChannel255(channel255) / 255;
  return srgb <= SRGB_LINEAR_THRESHOLD ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

/** 將線性光強度（0–1）壓縮並量化回 0–255 sRGB 通道 */
export function linearChannelToSrgb(linear: number): number {
  const clamped = clampUnit(linear);
  const srgb =
    clamped <= LINEAR_SRGB_THRESHOLD ? 12.92 * clamped : 1.055 * clamped ** (1 / 2.4) - 0.055;
  return clampChannel255(srgb * 255);
}
