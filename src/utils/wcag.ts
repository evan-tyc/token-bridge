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
};
export { resolveDualBackgroundConflict };

/** 評估 Token 設定是否存在頁面與卡片底色明暗基調衝突，並回傳雙方案修正建議 */
export function evaluateDualBackgroundConflict(
  config: DesignTokenConfig,
): DualBackgroundConflict | null {
  return resolveDualBackgroundConflict(config.colors);
}

interface WcagPairDefinition {
  pairId: WcagPairId;
  pairName: string;
  foregroundHex: string;
  backgroundHex: string;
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

  const dualAnchors: readonly [string, string] = [config.colors.background, config.colors.surface];
  let cachedTextPrimaryFix: ColorAutoFixResult | null = null;
  let cachedTextMutedFix: ColorAutoFixResult | null = null;

  const getTextPrimaryFix = (): ColorAutoFixResult => {
    cachedTextPrimaryFix ??= solveColorForContrast(config.colors.textPrimary, dualAnchors);
    return cachedTextPrimaryFix;
  };

  const getTextMutedFix = (): ColorAutoFixResult => {
    cachedTextMutedFix ??= solveColorForContrast(config.colors.textMuted, dualAnchors);
    return cachedTextMutedFix;
  };

  return pairs.map(({ pairId, pairName, foregroundHex, backgroundHex }) => {
    const ratio = getContrastRatio(foregroundHex, backgroundHex);
    const passAA = ratio >= WCAG_AA_THRESHOLD;
    const passAAA = ratio >= WCAG_AAA_THRESHOLD;

    const base: WcagCheckResult = {
      pairId,
      pairName,
      ratio,
      passAA,
      passAAA,
    };

    if (passAA) {
      return base;
    }

    if (pairId === 'textPrimaryOnBackground' || pairId === 'textPrimaryOnSurface') {
      const fix = getTextPrimaryFix();
      return {
        ...base,
        ...(fix.suggestedFixHex !== undefined ? { suggestedFixHex: fix.suggestedFixHex } : {}),
        ...(fix.unfixableReason !== undefined ? { unfixableReason: fix.unfixableReason } : {}),
      };
    }

    if (pairId === 'textMutedOnBackground' || pairId === 'textMutedOnSurface') {
      const fix = getTextMutedFix();
      return {
        ...base,
        ...(fix.suggestedFixHex !== undefined ? { suggestedFixHex: fix.suggestedFixHex } : {}),
        ...(fix.unfixableReason !== undefined ? { unfixableReason: fix.unfixableReason } : {}),
      };
    }

    const primaryFix = resolvePrimaryButtonFix(config.colors.primary, config.primaryTextMode);
    return {
      ...base,
      ...(primaryFix.suggestedPrimaryTextMode !== undefined
        ? { suggestedPrimaryTextMode: primaryFix.suggestedPrimaryTextMode }
        : {}),
      ...(primaryFix.suggestedFixHex !== undefined
        ? { suggestedFixHex: primaryFix.suggestedFixHex }
        : {}),
      ...(primaryFix.unfixableReason !== undefined
        ? { unfixableReason: primaryFix.unfixableReason }
        : {}),
    };
  });
}
