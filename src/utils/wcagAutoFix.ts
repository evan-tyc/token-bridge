import { ON_PRIMARY_HEX } from '@/constants/tokens';
import type { PrimaryTextMode } from '@/types/tokens';
import { normalizeHexColor } from '@/utils/color';
import { type OklchColor, hexToOklch, oklchToGamutMappedHex } from '@/utils/oklch';
import { WCAG_AA_THRESHOLD, getContrastRatio } from '@/utils/wcagMath';

const LIGHTNESS_SEARCH_ITERATIONS = 32;

export const UNFIXABLE_DUAL_BG_REASON = '兩底色明暗落差過大，請將頁面與卡片底色調為相近明暗基調';

export interface ColorAutoFixResult {
  suggestedFixHex?: string;
  unfixableReason?: string;
}

export interface PrimaryButtonFixSuggestion {
  suggestedPrimaryTextMode?: PrimaryTextMode;
  suggestedFixHex?: string;
  unfixableReason?: string;
}

interface SearchCandidate {
  hex: string;
  L: number;
  minRatio: number;
}

function minContrastAgainst(candidateHex: string, anchorHexes: readonly string[]): number {
  let minRatio = Number.POSITIVE_INFINITY;
  for (const anchor of anchorHexes) {
    const ratio = getContrastRatio(candidateHex, anchor);
    if (ratio < minRatio) {
      minRatio = ratio;
    }
  }
  return minRatio;
}

function searchDirection(
  base: OklchColor,
  anchorHexes: readonly string[],
  direction: 'darker' | 'lighter',
  minRatio: number,
): SearchCandidate | null {
  const extremeHex = direction === 'darker' ? '#000000' : '#FFFFFF';
  const extremeL = direction === 'darker' ? 0 : 1;
  const extremeRatio = minContrastAgainst(extremeHex, anchorHexes);
  if (extremeRatio < minRatio) {
    return null;
  }

  let passL = extremeL;
  let passHex = extremeHex;
  let passMinRatio = extremeRatio;
  let failL = base.L;

  for (let i = 0; i < LIGHTNESS_SEARCH_ITERATIONS; i += 1) {
    const mid = (passL + failL) / 2;
    const candidateHex = oklchToGamutMappedHex({
      L: mid,
      C: base.C,
      H: base.H,
    });
    const ratio = minContrastAgainst(candidateHex, anchorHexes);
    if (ratio >= minRatio) {
      passL = mid;
      passHex = candidateHex;
      passMinRatio = ratio;
    } else {
      failL = mid;
    }
  }

  return {
    hex: passHex,
    L: passL,
    minRatio: passMinRatio,
  };
}

/**
 * 透過 OKLCH 明度二分搜尋與 sRGB 色域收斂，求得對所有基準底色均達目標對比度的最小改動色碼。
 * 雙底色時採用同極性聯立求解（同時深於或同時淺於兩底色），若極性衝突無解則回傳明確原因。
 */
export function solveColorForContrast(
  targetHex: string,
  anchorHexes: readonly string[],
  minRatio = WCAG_AA_THRESHOLD,
): ColorAutoFixResult {
  const normalizedTarget = normalizeHexColor(targetHex);
  if (!normalizedTarget) {
    throw new RangeError(`Invalid target hex color: "${targetHex}"`);
  }

  const anchors = anchorHexes.map((hex) => {
    const normalized = normalizeHexColor(hex);
    if (!normalized) {
      throw new RangeError(`Invalid anchor hex color: "${hex}"`);
    }
    return normalized;
  });

  if (anchors.length === 0) {
    return {};
  }

  if (minContrastAgainst(normalizedTarget, anchors) >= minRatio) {
    return {};
  }

  const base = hexToOklch(normalizedTarget);
  const darker = searchDirection(base, anchors, 'darker', minRatio);
  const lighter = searchDirection(base, anchors, 'lighter', minRatio);

  if (!darker && !lighter) {
    return { unfixableReason: UNFIXABLE_DUAL_BG_REASON };
  }

  if (darker && lighter) {
    const darkerDelta = Math.abs(darker.L - base.L);
    const lighterDelta = Math.abs(lighter.L - base.L);
    if (Math.abs(darkerDelta - lighterDelta) < 1e-6) {
      return {
        suggestedFixHex: darker.minRatio >= lighter.minRatio ? darker.hex : lighter.hex,
      };
    }
    return {
      suggestedFixHex: darkerDelta <= lighterDelta ? darker.hex : lighter.hex,
    };
  }

  const selected = darker ?? lighter;
  return selected
    ? { suggestedFixHex: selected.hex }
    : { unfixableReason: UNFIXABLE_DUAL_BG_REASON };
}

/**
 * 針對主色按鈕（`onPrimaryOnPrimary`）未過 AA 時進行智慧優先級判定：
 * 若切換白字／深字即可過 AA，優先推薦切換字色並附帶次選主色調色；
 * 若深淺字皆未達門檻（中明度雙輸區），只回傳 OKLCH 調整主色明度建議。
 */
export function resolvePrimaryButtonFix(
  primaryHex: string,
  currentMode: PrimaryTextMode,
  minRatio = WCAG_AA_THRESHOLD,
): PrimaryButtonFixSuggestion {
  const normalizedPrimary = normalizeHexColor(primaryHex);
  if (!normalizedPrimary) {
    throw new RangeError(`Invalid primary hex color: "${primaryHex}"`);
  }

  const currentOnPrimary = ON_PRIMARY_HEX[currentMode];
  if (getContrastRatio(currentOnPrimary, normalizedPrimary) >= minRatio) {
    return {};
  }

  const alternateMode: PrimaryTextMode = currentMode === 'light' ? 'dark' : 'light';
  const alternateRatio = getContrastRatio(ON_PRIMARY_HEX[alternateMode], normalizedPrimary);
  const colorFix = solveColorForContrast(normalizedPrimary, [currentOnPrimary], minRatio);

  return {
    ...(alternateRatio >= minRatio ? { suggestedPrimaryTextMode: alternateMode } : {}),
    ...(colorFix.suggestedFixHex !== undefined
      ? { suggestedFixHex: colorFix.suggestedFixHex }
      : {}),
    ...(colorFix.unfixableReason !== undefined
      ? { unfixableReason: colorFix.unfixableReason }
      : {}),
  };
}
