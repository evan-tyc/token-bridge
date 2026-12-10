import { describe, expect, it } from 'vitest';
import {
  gamutMapOklchToRgb,
  hexToOklch,
  isInSrgbGamut,
  linearRgbToOklab,
  oklabToLinearRgb,
  oklchToGamutMappedHex,
} from '@/utils/oklch';

function angularDistanceDeg(a: number, b: number): number {
  const diff = Math.abs(a - b) % 360;
  return diff > 180 ? 360 - diff : diff;
}

describe('oklch utilities', () => {
  it('round-trips pure black, pure white, primary edges, and vibrant colors without loss', () => {
    const samples = [
      '#000000',
      '#FFFFFF',
      '#FF0000',
      '#00FF00',
      '#0000FF',
      '#FACC15',
      '#06B6D4',
      '#1D4ED8',
      '#C2410C',
      '#15803D',
    ];

    for (const hex of samples) {
      const lch = hexToOklch(hex);
      expect(oklchToGamutMappedHex(lch)).toBe(hex);
    }
  });

  it('preserves achromatic neutrality for pure black, pure white, and neutral grays', () => {
    const black = hexToOklch('#000000');
    expect(black.L).toBeCloseTo(0, 6);
    expect(black.C).toBe(0);

    const white = hexToOklch('#FFFFFF');
    expect(white.L).toBeCloseTo(1, 6);
    expect(white.C).toBe(0);

    expect(oklchToGamutMappedHex({ L: -0.2, C: 0.3, H: 120 })).toBe('#000000');
    expect(oklchToGamutMappedHex({ L: 1.2, C: 0.3, H: 120 })).toBe('#FFFFFF');

    const grayRgb = gamutMapOklchToRgb({ L: 0.55, C: 0, H: 45 });
    expect(grayRgb.r).toBe(grayRgb.g);
    expect(grayRgb.g).toBe(grayRgb.b);
  });

  it('maps out-of-gamut high-chroma colors into sRGB while preserving hue', () => {
    const vibrantSamples = [
      { hex: '#FACC15', testL: 0.45 },
      { hex: '#FACC15', testL: 0.55 },
      { hex: '#06B6D4', testL: 0.45 },
      { hex: '#06B6D4', testL: 0.55 },
    ];

    for (const { hex, testL } of vibrantSamples) {
      const base = hexToOklch(hex);
      const mappedHex = oklchToGamutMappedHex({ L: testL, C: base.C, H: base.H });
      expect(mappedHex).toMatch(/^#[0-9A-F]{6}$/);

      const roundTripped = hexToOklch(mappedHex);
      expect(roundTripped.L).toBeCloseTo(testL, 1);
      // 8-bit sRGB quantization introduces minor hue step at low lightness, must stay close
      expect(angularDistanceDeg(roundTripped.H, base.H)).toBeLessThan(6);
    }
  });

  it('keeps sRGB boundary primaries within gamut tolerance after linear->OKLab->linear round-trip', () => {
    const linearEdges = [
      { r: 1, g: 0, b: 0 },
      { r: 0, g: 1, b: 0 },
      { r: 0, g: 0, b: 1 },
      { r: 1, g: 1, b: 0 },
    ];

    for (const edge of linearEdges) {
      const roundTripped = oklabToLinearRgb(linearRgbToOklab(edge));
      expect(isInSrgbGamut(roundTripped)).toBe(true);
    }
  });

  it('throws RangeError for invalid hex inputs', () => {
    expect(() => hexToOklch('not-a-hex')).toThrow(RangeError);
  });
});
