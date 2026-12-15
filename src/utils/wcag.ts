import type {
  DesignTokenConfig,
  DualBackgroundConflict,
  SurfaceSeparationWarning,
  WcagCheckResult,
  WcagPairId,
} from '@/types/tokens';
import { resolveOnPrimaryHex } from '@/constants/tokens';
import {
  type ColorAutoFixResult,
  resolveDualBackgroundConflict,
  resolvePrimaryButtonFix,
  solveColorForContrast,
} from '@/utils/wcagAutoFix';
import {
  WCAG_AA_THRESHOLD,
  WCAG_AAA_THRESHOLD,
  formatContrastRatio,
  getContrastRatio,
  getRelativeLuminance,
} from '@/utils/wcagMath';

export { type RgbColor, parseHexToRgb } from '@/utils/color';
export {
  WCAG_AA_THRESHOLD,
  WCAG_AAA_THRESHOLD,
  formatContrastRatio,
  getContrastRatio,
  getRelativeLuminance,
  resolveDualBackgroundConflict,
};

/** 評估 Token 設定是否存在頁面與卡片底色明暗基調衝突，並回傳雙方案修正建議 */
export function evaluateDualBackgroundConflict(
  config: DesignTokenConfig,
): DualBackgroundConflict | null {
  return resolveDualBackgroundConflict(config.colors);
}

const DARK_SURFACE_LUMINANCE_THRESHOLD = 0.179;

/** 評估頁面底色與卡片底色在當前表面材質下是否有明確邊界區隔 */
export function evaluateSurfaceSeparation(
  config: DesignTokenConfig,
): SurfaceSeparationWarning | null {
  if (config.shadowElevation === 'flat') {
    return null;
  }

  const ratio = getContrastRatio(config.colors.background, config.colors.surface);
  const isDarkSurface =
    getRelativeLuminance(config.colors.surface) < DARK_SURFACE_LUMINANCE_THRESHOLD;

  if (isDarkSurface && ratio < 1.15) {
    return {
      ratio,
      reason: '深色底色與卡片底色明度接近，陰影難以區隔邊界，建議改用「線框」材質或拉開底色層次。',
      recommendedElevation: 'flat',
    };
  }

  if (!isDarkSurface && ratio < 1.02 && config.shadowElevation === 'soft') {
    return {
      ratio,
      reason:
        '頁面底色與卡片底色幾乎相同，微浮材質的邊界區隔較弱，建議改用「線框」或「立體」材質。',
      recommendedElevation: 'flat',
    };
  }

  return null;
}

/** 檢核 5 組核心配對的 WCAG 2.1 對比度與 AA / AAA 通過狀態，未通過時附帶 OKLCH 智慧修正建議 */
export function evaluateWcagChecks(config: DesignTokenConfig): WcagCheckResult[] {
  const { background, surface, textPrimary, textMuted, primary } = config.colors;
  const onPrimaryHex = resolveOnPrimaryHex(config.primaryTextMode);
  const dualAnchors: readonly [string, string] = [background, surface];
  let cachedTextPrimaryFix: ColorAutoFixResult | null = null;
  let cachedTextMutedFix: ColorAutoFixResult | null = null;

  const pairs: ReadonlyArray<[WcagPairId, string, string, string]> = [
    ['textPrimaryOnBackground', '主文字 / 頁面底色', textPrimary, background],
    ['textPrimaryOnSurface', '主文字 / 卡片底色', textPrimary, surface],
    ['textMutedOnBackground', '次文字 / 頁面底色', textMuted, background],
    ['textMutedOnSurface', '次文字 / 卡片底色', textMuted, surface],
    ['onPrimaryOnPrimary', '主色按鈕字 / 主色', onPrimaryHex, primary],
  ];

  return pairs.map(([pairId, pairName, foregroundHex, backgroundHex]) => {
    const ratio = getContrastRatio(foregroundHex, backgroundHex);
    const passAA = ratio >= WCAG_AA_THRESHOLD;
    const base: WcagCheckResult = {
      pairId,
      pairName,
      ratio,
      passAA,
      passAAA: ratio >= WCAG_AAA_THRESHOLD,
    };
    if (passAA) {
      return base;
    }

    if (pairId === 'onPrimaryOnPrimary') {
      return { ...base, ...resolvePrimaryButtonFix(primary, config.primaryTextMode) };
    }

    const fix =
      pairId === 'textPrimaryOnBackground' || pairId === 'textPrimaryOnSurface'
        ? (cachedTextPrimaryFix ??= solveColorForContrast(textPrimary, dualAnchors))
        : (cachedTextMutedFix ??= solveColorForContrast(textMuted, dualAnchors));
    return { ...base, ...fix };
  });
}
