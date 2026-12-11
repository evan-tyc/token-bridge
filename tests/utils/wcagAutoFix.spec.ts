import { describe, expect, it } from 'vitest';
import { ON_PRIMARY_HEX } from '@/constants/tokens';
import type { DualBackgroundConflict, DualBackgroundFixOption } from '@/types/tokens';
import { hexToOklch } from '@/utils/oklch';
import {
  UNFIXABLE_DUAL_BG_REASON,
  resolveDualBackgroundConflict,
  resolvePrimaryButtonFix,
  solveColorForContrast,
} from '@/utils/wcagAutoFix';
import { WCAG_AA_THRESHOLD, formatContrastRatio, getContrastRatio } from '@/utils/wcagMath';

function circularHueDiff(a: number, b: number): number {
  const diff = Math.abs(a - b) % 360;
  return Math.min(diff, 360 - diff);
}

function expectValidAaHex(fixHex: string | undefined, anchors: readonly string[]): string {
  expect(fixHex).toBeDefined();
  expect(fixHex).toMatch(/^#[0-9A-F]{6}$/);
  for (const anchor of anchors) {
    const ratio = getContrastRatio(fixHex!, anchor);
    expect(ratio).toBeGreaterThanOrEqual(WCAG_AA_THRESHOLD);
    const formatted = formatContrastRatio(ratio);
    expect(Number.parseFloat(formatted)).toBeGreaterThanOrEqual(4.5);
  }
  return fixHex!;
}

describe('wcagAutoFix utilities', () => {
  it('fixes pure black on dark background and pure white on light background', () => {
    const blackOnDark = solveColorForContrast('#000000', ['#0F172A']);
    const fixedBlack = expectValidAaHex(blackOnDark.suggestedFixHex, ['#0F172A']);
    expect(fixedBlack).not.toBe('#000000');

    const whiteOnLight = solveColorForContrast('#FFFFFF', ['#F8FAFC', '#FFFFFF']);
    const fixedWhite = expectValidAaHex(whiteOnLight.suggestedFixHex, ['#F8FAFC', '#FFFFFF']);
    expect(fixedWhite).not.toBe('#FFFFFF');
  });

  it('fixes vibrant yellow #FACC15 and vibrant cyan #06B6D4 for white text while staying near target hue', () => {
    const yellowFix = solveColorForContrast('#FACC15', ['#FFFFFF']);
    const fixedYellow = expectValidAaHex(yellowFix.suggestedFixHex, ['#FFFFFF']);
    expect(circularHueDiff(hexToOklch(fixedYellow).H, hexToOklch('#FACC15').H)).toBeLessThan(8);

    const cyanFix = solveColorForContrast('#06B6D4', ['#FFFFFF']);
    const fixedCyan = expectValidAaHex(cyanFix.suggestedFixHex, ['#FFFFFF']);
    expect(circularHueDiff(hexToOklch(fixedCyan).H, hexToOklch('#06B6D4').H)).toBeLessThan(8);
  });

  it('preserves hue across 0/360 wraparound for vivid red and boundary rose-red', () => {
    const redFix = solveColorForContrast('#EF4444', ['#FFFFFF']);
    const fixedRed = expectValidAaHex(redFix.suggestedFixHex, ['#FFFFFF']);
    expect(circularHueDiff(hexToOklch(fixedRed).H, hexToOklch('#EF4444').H)).toBeLessThan(8);

    // #FF1F7A sits right near the OKLCH 0/360 degree boundary (~354.7 deg)
    const boundaryHue = hexToOklch('#FF1F7A').H;
    expect(circularHueDiff(boundaryHue, 0)).toBeLessThanOrEqual(6);

    const roseFix = solveColorForContrast('#FF1F7A', ['#FFFFFF']);
    const fixedRose = expectValidAaHex(roseFix.suggestedFixHex, ['#FFFFFF']);
    expect(circularHueDiff(hexToOklch(fixedRose).H, boundaryHue)).toBeLessThan(8);
  });

  it('throws RangeError on invalid targetHex or invalid anchorHexes and returns {} for empty anchors', () => {
    expect(() => solveColorForContrast('bad-hex', ['#FFFFFF'])).toThrow(RangeError);
    expect(() => solveColorForContrast('#1D4ED8', ['#FFFFFF', 'bad-anchor'])).toThrow(RangeError);
    expect(solveColorForContrast('#1D4ED8', [])).toEqual({});
  });

  it('prioritizes primaryTextMode switch when alternate mode passes AA, symmetrically for light and dark', () => {
    const yellowSuggestion = resolvePrimaryButtonFix('#FACC15', 'light');
    expect(yellowSuggestion.suggestedPrimaryTextMode).toBe('dark');
    expectValidAaHex(yellowSuggestion.suggestedFixHex, [ON_PRIMARY_HEX.light]);

    const blueSuggestion = resolvePrimaryButtonFix('#1D4ED8', 'dark');
    expect(blueSuggestion.suggestedPrimaryTextMode).toBe('light');
    expectValidAaHex(blueSuggestion.suggestedFixHex, [ON_PRIMARY_HEX.dark]);
  });

  it('omits suggestedPrimaryTextMode in mid-lightness dual-fail zone and yields valid OKLCH fix', () => {
    const dualFailCandidates = ['#7A7A7A', '#00869B', '#D94848', '#0284C7'];

    for (const hex of dualFailCandidates) {
      expect(getContrastRatio(hex, ON_PRIMARY_HEX.light)).toBeLessThan(WCAG_AA_THRESHOLD);
      expect(getContrastRatio(hex, ON_PRIMARY_HEX.dark)).toBeLessThan(WCAG_AA_THRESHOLD);

      for (const mode of ['light', 'dark'] as const) {
        const suggestion = resolvePrimaryButtonFix(hex, mode);
        expect(suggestion.suggestedPrimaryTextMode).toBeUndefined();
        expectValidAaHex(suggestion.suggestedFixHex, [ON_PRIMARY_HEX[mode]]);
      }
    }
  });

  it('solves dual-background contrast simultaneously for text colors', () => {
    // Both #F8FAFC and #FFFFFF fail with #CBD5E1
    const bothFail = solveColorForContrast('#CBD5E1', ['#F8FAFC', '#FFFFFF']);
    expect(bothFail.unfixableReason).toBeUndefined();
    expectValidAaHex(bothFail.suggestedFixHex, ['#F8FAFC', '#FFFFFF']);

    // Only #E2E8F0 fails with #767676 (#FFFFFF already passes 4.54:1) — still solves for both
    expect(getContrastRatio('#767676', '#FFFFFF')).toBeGreaterThanOrEqual(WCAG_AA_THRESHOLD);
    expect(getContrastRatio('#767676', '#E2E8F0')).toBeLessThan(WCAG_AA_THRESHOLD);
    const singleSideFail = solveColorForContrast('#767676', ['#E2E8F0', '#FFFFFF']);
    expect(singleSideFail.unfixableReason).toBeUndefined();
    expectValidAaHex(singleSideFail.suggestedFixHex, ['#E2E8F0', '#FFFFFF']);
  });

  it('returns unfixableReason without suggestedFixHex when dual backgrounds conflict across polarity', () => {
    const unfixable = solveColorForContrast('#64748B', ['#0F172A', '#FFFFFF']);
    expect(unfixable.suggestedFixHex).toBeUndefined();
    expect(unfixable.unfixableReason).toBe(UNFIXABLE_DUAL_BG_REASON);
    expect(unfixable.unfixableReason).toContain('一深一淺');
  });

  it('returns empty suggestion when color already meets AA threshold', () => {
    expect(solveColorForContrast('#0F172A', ['#F8FAFC', '#FFFFFF'])).toEqual({});
    expect(resolvePrimaryButtonFix('#1D4ED8', 'light')).toEqual({});
  });
});

function applyOptionToColors(
  base: { background: string; surface: string; textPrimary: string; textMuted: string },
  option: DualBackgroundFixOption,
) {
  return {
    ...base,
    ...option.patch,
  };
}

function expectAllFourTextPairsPass(colors: {
  background: string;
  surface: string;
  textPrimary: string;
  textMuted: string;
}): void {
  expect(getContrastRatio(colors.textPrimary, colors.background)).toBeGreaterThanOrEqual(
    WCAG_AA_THRESHOLD,
  );
  expect(getContrastRatio(colors.textPrimary, colors.surface)).toBeGreaterThanOrEqual(
    WCAG_AA_THRESHOLD,
  );
  expect(getContrastRatio(colors.textMuted, colors.background)).toBeGreaterThanOrEqual(
    WCAG_AA_THRESHOLD,
  );
  expect(getContrastRatio(colors.textMuted, colors.surface)).toBeGreaterThanOrEqual(
    WCAG_AA_THRESHOLD,
  );
  expect(resolveDualBackgroundConflict(colors)).toBeNull();
}

function expectSortedByChangeCount(conflict: DualBackgroundConflict): void {
  const [first, second] = conflict.options;
  expect(first.changeCount).toBeLessThanOrEqual(second.changeCount);
  if (first.changeCount === second.changeCount) {
    expect(first.polarity).toBe('light');
  }
}

describe('resolveDualBackgroundConflict', () => {
  it('returns null when backgrounds do not straddle the AA luminance watershed and throws on invalid hex', () => {
    expect(
      resolveDualBackgroundConflict({
        background: '#F8FAFC',
        surface: '#FFFFFF',
        textPrimary: '#0F172A',
        textMuted: '#475569',
      }),
    ).toBeNull();

    expect(
      resolveDualBackgroundConflict({
        background: '#0F172A',
        surface: '#1E293B',
        textPrimary: '#F8FAFC',
        textMuted: '#CBD5E1',
      }),
    ).toBeNull();

    // #757575 has luminance ~0.1778 (> 0.175) -> no conflict with #FFFFFF
    expect(
      resolveDualBackgroundConflict({
        background: '#757575',
        surface: '#FFFFFF',
        textPrimary: '#0F172A',
        textMuted: '#475569',
      }),
    ).toBeNull();

    // #757575 has luminance ~0.1778 (< 11/60 ≈ 0.1833) -> no conflict with #000000
    expect(
      resolveDualBackgroundConflict({
        background: '#000000',
        surface: '#757575',
        textPrimary: '#FFFFFF',
        textMuted: '#CBD5E1',
      }),
    ).toBeNull();

    expect(() =>
      resolveDualBackgroundConflict({
        background: 'invalid',
        surface: '#FFFFFF',
        textPrimary: '#0F172A',
        textMuted: '#475569',
      }),
    ).toThrow(RangeError);
  });

  it('solves normal conflict (#0001F7 + #FFFFFF) with light option prioritized (1 change vs 3)', () => {
    const base = {
      background: '#0001F7',
      surface: '#FFFFFF',
      textPrimary: '#0F172A',
      textMuted: '#475569',
    };
    const conflict = resolveDualBackgroundConflict(base);
    expect(conflict).not.toBeNull();
    expect(conflict!.darkBgKey).toBe('background');
    expect(conflict!.lightBgKey).toBe('surface');
    expect(conflict!.description).toContain('頁面底色偏深、卡片底色偏淺');
    expectSortedByChangeCount(conflict!);

    const [primary, secondary] = conflict!.options;
    expect(primary.polarity).toBe('light');
    expect(primary.adjustedBgKey).toBe('background');
    expect(primary.changedKeys).toEqual(['background']);
    expect(primary.changeCount).toBe(1);

    expect(secondary.polarity).toBe('dark');
    expect(secondary.adjustedBgKey).toBe('surface');
    expect(secondary.changedKeys).toEqual(['surface', 'textPrimary', 'textMuted']);
    expect(secondary.changeCount).toBe(3);

    expectAllFourTextPairsPass(applyOptionToColors(base, primary));
    expectAllFourTextPairsPass(applyOptionToColors(base, secondary));
  });

  it('solves reverse conflict (#FFFFFF + #0001F7) identifying surface as dark and prioritizing light', () => {
    const base = {
      background: '#FFFFFF',
      surface: '#0001F7',
      textPrimary: '#0F172A',
      textMuted: '#475569',
    };
    const conflict = resolveDualBackgroundConflict(base);
    expect(conflict).not.toBeNull();
    expect(conflict!.darkBgKey).toBe('surface');
    expect(conflict!.lightBgKey).toBe('background');
    expect(conflict!.description).toContain('卡片底色偏深、頁面底色偏淺');
    expectSortedByChangeCount(conflict!);

    const [primary, secondary] = conflict!.options;
    expect(primary.polarity).toBe('light');
    expect(primary.adjustedBgKey).toBe('surface');
    expect(primary.changeCount).toBe(1);
    expect(secondary.polarity).toBe('dark');
    expect(secondary.adjustedBgKey).toBe('background');
    expect(secondary.changeCount).toBe(3);

    expectAllFourTextPairsPass(applyOptionToColors(base, primary));
    expectAllFourTextPairsPass(applyOptionToColors(base, secondary));
  });

  it('prioritizes dark polarity when light-text dark theme has one light surface', () => {
    const base = {
      background: '#0F172A',
      surface: '#FFFFFF',
      textPrimary: '#F8FAFC',
      textMuted: '#CBD5E1',
    };
    const conflict = resolveDualBackgroundConflict(base);
    expect(conflict).not.toBeNull();
    expectSortedByChangeCount(conflict!);

    const [primary, secondary] = conflict!.options;
    expect(primary.polarity).toBe('dark');
    expect(primary.adjustedBgKey).toBe('surface');
    expect(primary.changeCount).toBe(1);
    expect(secondary.polarity).toBe('light');
    expect(secondary.changeCount).toBe(3);

    expectAllFourTextPairsPass(applyOptionToColors(base, primary));
    expectAllFourTextPairsPass(applyOptionToColors(base, secondary));
  });

  it('solves tight mid-gray watershed boundary (#727272 + #787878) using >= 10:1 fallback anchors', () => {
    const base = {
      background: '#727272',
      surface: '#787878',
      textPrimary: '#0F172A',
      textMuted: '#475569',
    };
    const conflict = resolveDualBackgroundConflict(base);
    expect(conflict).not.toBeNull();
    expectSortedByChangeCount(conflict!);

    const [primary, secondary] = conflict!.options;
    // Neither text passes on #787878 nor #727272 -> both options use >= 10:1 anchor and tie at 3 changes (light first)
    expect(primary.polarity).toBe('light');
    expect(primary.changeCount).toBe(3);
    expect(secondary.polarity).toBe('dark');
    expect(secondary.changeCount).toBe(3);

    expect(getContrastRatio('#0F172A', primary.targetBgHex)).toBeGreaterThanOrEqual(10);
    expect(getContrastRatio('#FFFFFF', secondary.targetBgHex)).toBeGreaterThanOrEqual(10);
    expectAllFourTextPairsPass(applyOptionToColors(base, primary));
    expectAllFourTextPairsPass(applyOptionToColors(base, secondary));
  });

  it('solves extreme black-and-white conflict (#000000 + #FFFFFF) across text polarity combinations', () => {
    const cases = [
      {
        background: '#000000',
        surface: '#FFFFFF',
        textPrimary: '#0F172A',
        textMuted: '#475569',
      },
      {
        background: '#000000',
        surface: '#FFFFFF',
        textPrimary: '#0F172A',
        textMuted: '#FFFFFF',
      },
      {
        background: '#000000',
        surface: '#FFFFFF',
        textPrimary: '#757575',
        textMuted: '#757575',
      },
    ];

    for (const base of cases) {
      const conflict = resolveDualBackgroundConflict(base);
      expect(conflict).not.toBeNull();
      expectSortedByChangeCount(conflict!);
      for (const option of conflict!.options) {
        expectAllFourTextPairsPass(applyOptionToColors(base, option));
      }
    }
  });
});
