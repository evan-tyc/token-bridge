import { parseHexToRgb, srgbChannelToLinear } from '@/utils/color';

export const WCAG_AA_THRESHOLD = 4.5;
export const WCAG_AAA_THRESHOLD = 7.0;

const RATIO_FLOOR_EPSILON = 1e-9;

/** 依 WCAG 2.1 相對亮度公式計算 sRGB 相對亮度（0–1）；無效色碼直接拋出 RangeError */
export function getRelativeLuminance(rawHex: string): number {
  const rgb = parseHexToRgb(rawHex);
  if (!rgb) {
    throw new RangeError(`Invalid hex color: "${rawHex}"`);
  }

  const r = srgbChannelToLinear(rgb.r);
  const g = srgbChannelToLinear(rgb.g);
  const b = srgbChannelToLinear(rgb.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** 計算兩組 Hex 色碼的 WCAG 2.1 對比度（1–21） */
export function getContrastRatio(foregroundHex: string, backgroundHex: string): number {
  const lum1 = getRelativeLuminance(foregroundHex);
  const lum2 = getRelativeLuminance(backgroundHex);
  const lighter = Math.max(lum1, lum2);
  const darker = Math.min(lum1, lum2);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * 格式化對比度為固定小數點後兩位加上 `:1`。
 * 採無條件捨去（Floor）加極小浮點補償，避免 `4.496` 被進位成 `4.50:1` 卻判定未通過。
 */
export function formatContrastRatio(ratio: number): string {
  if (!Number.isFinite(ratio) || ratio < 0) {
    throw new RangeError(`Invalid contrast ratio: ${ratio}`);
  }
  const floored = Math.floor((ratio + RATIO_FLOOR_EPSILON) * 100) / 100;
  return `${floored.toFixed(2)}:1`;
}
