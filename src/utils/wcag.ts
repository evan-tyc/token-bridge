import type { DesignTokenConfig, WcagCheckResult, WcagPairId } from '@/types/tokens';
import { normalizeHexColor } from '@/utils/color';
import { resolveOnPrimaryHex } from '@/utils/tokenExport';

export const WCAG_AA_THRESHOLD = 4.5;
export const WCAG_AAA_THRESHOLD = 7.0;

const SRGB_LINEAR_THRESHOLD = 0.04045;
const RATIO_FLOOR_EPSILON = 1e-9;

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

interface WcagPairDefinition {
  pairId: WcagPairId;
  pairName: string;
  foregroundHex: string;
  backgroundHex: string;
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

function linearizeChannel(channel255: number): number {
  const srgb = channel255 / 255;
  return srgb <= SRGB_LINEAR_THRESHOLD ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

/** 依 WCAG 2.1 相對亮度公式計算 sRGB 相對亮度（0–1）；無效色碼直接拋出 RangeError */
export function getRelativeLuminance(rawHex: string): number {
  const rgb = parseHexToRgb(rawHex);
  if (!rgb) {
    throw new RangeError(`Invalid hex color: "${rawHex}"`);
  }

  const r = linearizeChannel(rgb.r);
  const g = linearizeChannel(rgb.g);
  const b = linearizeChannel(rgb.b);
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

/** 檢核 5 組核心配對的 WCAG 2.1 對比度與 AA / AAA 通過狀態 */
export function evaluateWcagChecks(config: DesignTokenConfig): WcagCheckResult[] {
  const onPrimaryHex = resolveOnPrimaryHex(config.primaryTextMode);
  const pairs: readonly WcagPairDefinition[] = [
    {
      pairId: 'textPrimaryOnBackground',
      pairName: '主文字 / 頁面底色',
      foregroundHex: config.colors.textPrimary,
      backgroundHex: config.colors.background,
    },
    {
      pairId: 'textPrimaryOnSurface',
      pairName: '主文字 / 卡片底色',
      foregroundHex: config.colors.textPrimary,
      backgroundHex: config.colors.surface,
    },
    {
      pairId: 'textMutedOnBackground',
      pairName: '次文字 / 頁面底色',
      foregroundHex: config.colors.textMuted,
      backgroundHex: config.colors.background,
    },
    {
      pairId: 'textMutedOnSurface',
      pairName: '次文字 / 卡片底色',
      foregroundHex: config.colors.textMuted,
      backgroundHex: config.colors.surface,
    },
    {
      pairId: 'onPrimaryOnPrimary',
      pairName: '主色按鈕字 / 主色',
      foregroundHex: onPrimaryHex,
      backgroundHex: config.colors.primary,
    },
  ];

  return pairs.map(({ pairId, pairName, foregroundHex, backgroundHex }) => {
    const ratio = getContrastRatio(foregroundHex, backgroundHex);
    return {
      pairId,
      pairName,
      ratio,
      passAA: ratio >= WCAG_AA_THRESHOLD,
      passAAA: ratio >= WCAG_AAA_THRESHOLD,
    };
  });
}
