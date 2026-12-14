import { describe, expect, it } from 'vitest';
import { createDefaultTokens } from '@/constants/tokens';
import { clampTokenInt, sanitizeTokenConfig } from '@/utils/tokenSanitizer';

describe('tokenSanitizer', () => {
  it('clamps finite numbers and rejects non-finite numbers in clampTokenInt', () => {
    expect(clampTokenInt(11.6, 0, 24)).toBe(12);
    expect(clampTokenInt(-5, 0, 24)).toBe(0);
    expect(clampTokenInt(99, 0, 24)).toBe(24);
    expect(clampTokenInt(Number.NaN, 0, 24)).toBeNull();
    expect(clampTokenInt(Number.POSITIVE_INFINITY, 14, 18)).toBeNull();
  });

  it('normalizes hex colors, clamps ranges, and defaults missing primaryTextMode to light', () => {
    const sanitized = sanitizeTokenConfig({
      colors: {
        primary: ' #1d4ed8 ',
        secondary: '0369a1',
        background: '#f8fafc',
        surface: '#fff',
        textPrimary: '0f172a',
        textMuted: '#475569',
      },
      radiusPx: 42.4,
      fontSizeBasePx: 10.2,
    });

    expect(sanitized).toEqual({
      colors: {
        primary: '#1D4ED8',
        secondary: '#0369A1',
        background: '#F8FAFC',
        surface: '#FFFFFF',
        textPrimary: '#0F172A',
        textMuted: '#475569',
      },
      primaryTextMode: 'light',
      radiusPx: 24,
      fontSizeBasePx: 14,
      fontFamily: 'inter-noto-sans',
      spacingDensity: 'comfortable',
      shadowElevation: 'soft',
    });
  });

  it('preserves advanced tokens, maps legacy huninn to chiron-goround, and rejects invalid values', () => {
    const validCustom = sanitizeTokenConfig({
      ...createDefaultTokens(),
      fontFamily: 'chiron-goround',
      spacingDensity: 'spacious',
      shadowElevation: 'elevated',
    });
    expect(validCustom).toMatchObject({
      fontFamily: 'chiron-goround',
      spacingDensity: 'spacious',
      shadowElevation: 'elevated',
    });

    const legacyHuninn = sanitizeTokenConfig({
      ...createDefaultTokens(),
      fontFamily: 'huninn',
    });
    expect(legacyHuninn?.fontFamily).toBe('chiron-goround');

    const base = createDefaultTokens();
    expect(sanitizeTokenConfig({ ...base, fontFamily: 'comic-sans' })).toBeNull();
    expect(sanitizeTokenConfig({ ...base, spacingDensity: 'huge' })).toBeNull();
    expect(sanitizeTokenConfig({ ...base, shadowElevation: 'glow' })).toBeNull();
  });

  it('preserves dark primaryTextMode and rejects invalid payloads or corrupt colors', () => {
    const validDark = sanitizeTokenConfig({
      ...createDefaultTokens(),
      primaryTextMode: 'dark',
    });
    expect(validDark?.primaryTextMode).toBe('dark');

    expect(sanitizeTokenConfig(null)).toBeNull();
    expect(sanitizeTokenConfig([])).toBeNull();
    expect(sanitizeTokenConfig({ colors: [] })).toBeNull();

    const base = createDefaultTokens();
    expect(
      sanitizeTokenConfig({
        ...base,
        colors: { ...base.colors, primary: 'not-hex' },
      }),
    ).toBeNull();
    expect(
      sanitizeTokenConfig({
        ...base,
        primaryTextMode: 'auto',
      }),
    ).toBeNull();
    expect(
      sanitizeTokenConfig({
        ...base,
        radiusPx: Number.NaN,
      }),
    ).toBeNull();
    expect(
      sanitizeTokenConfig({
        ...base,
        fontSizeBasePx: Number.POSITIVE_INFINITY,
      }),
    ).toBeNull();
  });
});
