import { ON_PRIMARY_HEX } from '@/constants/tokens';
import type {
  DesignTokenConfig,
  DualBackgroundColorPatch,
  DualBackgroundConflict,
  DualBackgroundFixColorKey,
  DualBackgroundFixOption,
  DualBackgroundPolarity,
  DualBackgroundTargetKey,
  PrimaryTextMode,
} from '@/types/tokens';
import { normalizeHexColor } from '@/utils/color';
import { type OklchColor, hexToOklch, oklchToGamutMappedHex } from '@/utils/oklch';
import { WCAG_AA_THRESHOLD, getContrastRatio, getRelativeLuminance } from '@/utils/wcagMath';

const LIGHTNESS_SEARCH_ITERATIONS = 32;
const DUAL_BG_DARK_LUMINANCE_LIMIT = 0.175;
const DUAL_BG_LIGHT_LUMINANCE_LIMIT = 11 / 60;
const FALLBACK_BG_CONTRAST_RATIO = 10;

export const UNFIXABLE_DUAL_BG_REASON = '頁面與卡片底色一深一淺，單一文字色無法同時兼顧';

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

function normalizeRequiredHex(rawHex: string, label: string): string {
  const normalized = normalizeHexColor(rawHex);
  if (!normalized) {
    throw new RangeError(`Invalid ${label} hex color: "${rawHex}"`);
  }
  return normalized;
}

function minContrastFromLums(candidateLum: number, anchorLums: readonly number[]): number {
  let minRatio = Number.POSITIVE_INFINITY;
  for (const anchorLum of anchorLums) {
    const lighter = candidateLum > anchorLum ? candidateLum : anchorLum;
    const darker = candidateLum > anchorLum ? anchorLum : candidateLum;
    const ratio = (lighter + 0.05) / (darker + 0.05);
    if (ratio < minRatio) {
      minRatio = ratio;
    }
  }
  return minRatio;
}

function searchDirection(
  base: OklchColor,
  anchorLums: readonly number[],
  direction: 'darker' | 'lighter',
  minRatio: number,
): SearchCandidate | null {
  const extremeHex = direction === 'darker' ? '#000000' : '#FFFFFF';
  const extremeL = direction === 'darker' ? 0 : 1;
  const extremeRatio = minContrastFromLums(direction === 'darker' ? 0 : 1, anchorLums);
  if (extremeRatio < minRatio) {
    return null;
  }

  let passL = extremeL;
  let passHex = extremeHex;
  let passMinRatio = extremeRatio;
  let failL = base.L;

  for (let i = 0; i < LIGHTNESS_SEARCH_ITERATIONS; i += 1) {
    const mid = (passL + failL) / 2;
    const candidateHex = oklchToGamutMappedHex({ L: mid, C: base.C, H: base.H });
    const ratio = minContrastFromLums(getRelativeLuminance(candidateHex), anchorLums);
    if (ratio >= minRatio) {
      passL = mid;
      passHex = candidateHex;
      passMinRatio = ratio;
    } else {
      failL = mid;
    }
  }

  return { hex: passHex, L: passL, minRatio: passMinRatio };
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
  const normalizedTarget = normalizeRequiredHex(targetHex, 'target');
  const anchorLums = anchorHexes.map((hex) =>
    getRelativeLuminance(normalizeRequiredHex(hex, 'anchor')),
  );

  if (anchorLums.length === 0) {
    return {};
  }

  if (minContrastFromLums(getRelativeLuminance(normalizedTarget), anchorLums) >= minRatio) {
    return {};
  }

  const base = hexToOklch(normalizedTarget);
  const darker = searchDirection(base, anchorLums, 'darker', minRatio);
  const lighter = searchDirection(base, anchorLums, 'lighter', minRatio);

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

  return { suggestedFixHex: (darker ?? lighter)!.hex };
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
  const normalizedPrimary = normalizeRequiredHex(primaryHex, 'primary');
  const currentOnPrimary = ON_PRIMARY_HEX[currentMode];
  if (getContrastRatio(currentOnPrimary, normalizedPrimary) >= minRatio) {
    return {};
  }

  const alternateMode: PrimaryTextMode = currentMode === 'light' ? 'dark' : 'light';
  const alternateRatio = getContrastRatio(ON_PRIMARY_HEX[alternateMode], normalizedPrimary);
  const colorFix = solveColorForContrast(normalizedPrimary, [currentOnPrimary], minRatio);

  return {
    ...(alternateRatio >= minRatio ? { suggestedPrimaryTextMode: alternateMode } : {}),
    ...colorFix,
  };
}

function searchBackgroundForPolarity(
  baseHex: string,
  anchorLums: readonly number[],
  direction: 'darker' | 'lighter',
  minRatio: number,
): string {
  const base = hexToOklch(baseHex);
  let passL = direction === 'darker' ? 0 : 1;
  let passHex = direction === 'darker' ? '#000000' : '#FFFFFF';
  let failL = base.L;

  for (let i = 0; i < LIGHTNESS_SEARCH_ITERATIONS; i += 1) {
    const mid = (passL + failL) / 2;
    const candidateHex = oklchToGamutMappedHex({ L: mid, C: base.C, H: base.H });
    const candidateLum = getRelativeLuminance(candidateHex);
    const passesPolarity =
      direction === 'lighter'
        ? candidateLum >= DUAL_BG_DARK_LUMINANCE_LIMIT
        : candidateLum <= DUAL_BG_LIGHT_LUMINANCE_LIMIT;

    if (passesPolarity && minContrastFromLums(candidateLum, anchorLums) >= minRatio) {
      passL = mid;
      passHex = candidateHex;
    } else {
      failL = mid;
    }
  }

  return passHex;
}

/**
 * 偵測頁面底色（`background`）與卡片底色（`surface`）是否橫跨 WCAG AA 相對亮度分水嶺，
 * 若衝突則同時求解統一淺底／統一深底雙方案，並同步補齊不合規的主／次文字色碼。
 */
export function resolveDualBackgroundConflict(
  colors: Pick<DesignTokenConfig['colors'], 'background' | 'surface' | 'textPrimary' | 'textMuted'>,
): DualBackgroundConflict | null {
  const background = normalizeRequiredHex(colors.background, 'background');
  const surface = normalizeRequiredHex(colors.surface, 'surface');
  const textPrimary = normalizeRequiredHex(colors.textPrimary, 'textPrimary');
  const textMuted = normalizeRequiredHex(colors.textMuted, 'textMuted');

  const bgLum = getRelativeLuminance(background);
  const surfaceLum = getRelativeLuminance(surface);

  if (!(
    Math.min(bgLum, surfaceLum) < DUAL_BG_DARK_LUMINANCE_LIMIT &&
    Math.max(bgLum, surfaceLum) > DUAL_BG_LIGHT_LUMINANCE_LIMIT
  )) {
    return null;
  }

  const darkBgKey: DualBackgroundTargetKey = bgLum <= surfaceLum ? 'background' : 'surface';
  const lightBgKey: DualBackgroundTargetKey = darkBgKey === 'background' ? 'surface' : 'background';
  const darkBgHex = darkBgKey === 'background' ? background : surface;
  const lightBgHex = lightBgKey === 'background' ? background : surface;
  const textCandidates = [textPrimary, textMuted] as const;

  const buildOption = (polarity: DualBackgroundPolarity): DualBackgroundFixOption => {
    const isLight = polarity === 'light';
    const adjustedBgKey = isLight ? darkBgKey : lightBgKey;
    const preservedBgHex = isLight ? lightBgHex : darkBgHex;
    const baseBgHex = isLight ? darkBgHex : lightBgHex;
    const direction = isLight ? 'lighter' : 'darker';
    const fallbackAnchor = isLight ? ON_PRIMARY_HEX.dark : ON_PRIMARY_HEX.light;

    const anchors = textCandidates.filter(
      (hex) => getContrastRatio(hex, preservedBgHex) >= WCAG_AA_THRESHOLD,
    );
    const targetBgHex =
      anchors.length > 0
        ? searchBackgroundForPolarity(
            baseBgHex,
            anchors.map(getRelativeLuminance),
            direction,
            WCAG_AA_THRESHOLD,
          )
        : searchBackgroundForPolarity(
            baseBgHex,
            [getRelativeLuminance(fallbackAnchor)],
            direction,
            FALLBACK_BG_CONTRAST_RATIO,
          );

    const nextBackground = adjustedBgKey === 'background' ? targetBgHex : background;
    const nextSurface = adjustedBgKey === 'surface' ? targetBgHex : surface;
    const nextDualAnchors: readonly [string, string] = [nextBackground, nextSurface];

    const patch: DualBackgroundColorPatch = { [adjustedBgKey]: targetBgHex };
    const changedKeys: DualBackgroundFixColorKey[] = [adjustedBgKey];
    let previewTextHex = textPrimary;

    for (const [key, hex] of [
      ['textPrimary', textPrimary],
      ['textMuted', textMuted],
    ] as const) {
      const fix = solveColorForContrast(hex, nextDualAnchors, WCAG_AA_THRESHOLD);
      if (fix.suggestedFixHex !== undefined || fix.unfixableReason !== undefined) {
        const nextHex = fix.suggestedFixHex ?? (isLight ? '#000000' : '#FFFFFF');
        patch[key] = nextHex;
        changedKeys.push(key);
        if (key === 'textPrimary') {
          previewTextHex = nextHex;
        }
      }
    }

    return {
      polarity,
      adjustedBgKey,
      targetBgHex,
      previewTextHex,
      patch,
      changedKeys,
      changeCount: changedKeys.length,
    };
  };

  const lightOption = buildOption('light');
  const darkOption = buildOption('dark');
  const options: readonly [DualBackgroundFixOption, DualBackgroundFixOption] =
    darkOption.changeCount < lightOption.changeCount
      ? [darkOption, lightOption]
      : [lightOption, darkOption];

  return {
    darkBgKey,
    lightBgKey,
    description:
      darkBgKey === 'background'
        ? '頁面底色偏深、卡片底色偏淺，單一文字無法同時兼顧'
        : '卡片底色偏深、頁面底色偏淺，單一文字無法同時兼顧',
    options,
  };
}
