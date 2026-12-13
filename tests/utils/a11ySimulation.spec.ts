import { describe, expect, it } from 'vitest';
import { DEUTERANOPIA_MATRIX_VALUES } from '@/constants/a11ySimulation';
import {
  countActiveA11ySimulations,
  createDefaultA11ySimulation,
  resolveVisionFilterCss,
  resolveZoomedFontSizePx,
} from '@/utils/a11ySimulation';

describe('a11ySimulation utilities', () => {
  it('maps vision simulation filter modes to expected CSS filter values', () => {
    expect(resolveVisionFilterCss('none')).toBe('none');
    expect(resolveVisionFilterCss('deuteranopia')).toBe('url(#preview-sim-deuteranopia)');
    expect(resolveVisionFilterCss('grayscale')).toBe('grayscale(100%)');
    expect(resolveVisionFilterCss('blur')).toBe('blur(1.5px)');
  });

  it('computes real zoomed font sizes from base px without transform scaling', () => {
    expect(resolveZoomedFontSizePx(16, 100)).toBe(16);
    expect(resolveZoomedFontSizePx(16, 150)).toBe(24);
    expect(resolveZoomedFontSizePx(16, 200)).toBe(32);
    expect(resolveZoomedFontSizePx(14, 150)).toBe(21);
    expect(resolveZoomedFontSizePx(18, 200)).toBe(36);
  });

  it('counts active simulation dimensions accurately', () => {
    expect(countActiveA11ySimulations(createDefaultA11ySimulation())).toBe(0);
    expect(
      countActiveA11ySimulations({
        visionFilter: 'grayscale',
        textZoom: 200,
        textSpacingStress: true,
      }),
    ).toBe(3);
    expect(
      countActiveA11ySimulations({
        visionFilter: 'none',
        textZoom: 100,
        textSpacingStress: true,
      }),
    ).toBe(1);
  });

  it('uses a neutral-preserving 4x5 Deuteranopia color matrix', () => {
    const numbers = DEUTERANOPIA_MATRIX_VALUES.trim().split(/\s+/).map(Number);
    expect(numbers).toHaveLength(20);
    expect(numbers.every((value) => Number.isFinite(value))).toBe(true);

    // First 3 rows preserve white/neutral gray (RGB row sums ≈ 1)
    expect(numbers[0]! + numbers[1]! + numbers[2]!).toBeCloseTo(1, 4);
    expect(numbers[5]! + numbers[6]! + numbers[7]!).toBeCloseTo(1, 4);
    expect(numbers[10]! + numbers[11]! + numbers[12]!).toBeCloseTo(1, 4);

    // Alpha row stays identity
    expect(numbers.slice(15, 20)).toEqual([0, 0, 0, 1, 0]);
  });
});
