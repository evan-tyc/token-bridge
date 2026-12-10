import { describe, expect, it } from 'vitest';
import { ON_PRIMARY_HEX } from '@/constants/tokens';
import { hexToOklch } from '@/utils/oklch';
import {
  UNFIXABLE_DUAL_BG_REASON,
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
  });

  it('returns empty suggestion when color already meets AA threshold', () => {
    expect(solveColorForContrast('#0F172A', ['#F8FAFC', '#FFFFFF'])).toEqual({});
    expect(resolvePrimaryButtonFix('#1D4ED8', 'light')).toEqual({});
  });
});
