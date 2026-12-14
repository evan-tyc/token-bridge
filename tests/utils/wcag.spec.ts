import { describe, expect, it } from 'vitest';
import {
  createDefaultTokens,
  DEFAULT_FONT_FAMILY,
  DEFAULT_SHADOW_ELEVATION,
  DEFAULT_SPACING_DENSITY,
  TOKEN_PRESETS,
} from '@/constants/tokens';
import {
  evaluateDualBackgroundConflict,
  evaluateSurfaceSeparation,
  evaluateWcagChecks,
  formatContrastRatio,
  getContrastRatio,
  getRelativeLuminance,
  parseHexToRgb,
} from '@/utils/wcag';

describe('wcag utilities', () => {
  it('computes relative luminance and 21:1 contrast for pure black and pure white', () => {
    expect(getRelativeLuminance('#000000')).toBe(0);
    expect(getRelativeLuminance('#FFFFFF')).toBe(1);

    expect(getContrastRatio('#000000', '#FFFFFF')).toBe(21);
    expect(getContrastRatio('#FFFFFF', '#000000')).toBe(21);
    expect(formatContrastRatio(getContrastRatio('#000000', '#FFFFFF'))).toBe('21.00:1');
  });

  it('computes 1:1 contrast for identical colors and supports shorthand/lowercase hex', () => {
    expect(getContrastRatio('#1D4ED8', '#1D4ED8')).toBe(1);
    expect(getContrastRatio('#FFFFFF', '#FFFFFF')).toBe(1);
    expect(getContrastRatio('#000000', '#000000')).toBe(1);
    expect(formatContrastRatio(getContrastRatio('#1D4ED8', '#1D4ED8'))).toBe('1.00:1');

    expect(getContrastRatio('#fff', '000')).toBe(21);
  });

  it('evaluates 4.5 AA and 7.0 AAA thresholds accurately', () => {
    const config = createDefaultTokens();

    // #777777 on #FFFFFF -> ~4.478 (below AA)
    config.colors.textMuted = '#777777';
    config.colors.surface = '#FFFFFF';
    const failResult = evaluateWcagChecks(config).find(
      (item) => item.pairId === 'textMutedOnSurface',
    )!;
    expect(formatContrastRatio(failResult.ratio)).toBe('4.47:1');
    expect(failResult.passAA).toBe(false);
    expect(failResult.passAAA).toBe(false);

    // #767676 on #FFFFFF -> ~4.542 (AA pass, AAA fail)
    config.colors.textMuted = '#767676';
    const aaResult = evaluateWcagChecks(config).find(
      (item) => item.pairId === 'textMutedOnSurface',
    )!;
    expect(formatContrastRatio(aaResult.ratio)).toBe('4.54:1');
    expect(aaResult.passAA).toBe(true);
    expect(aaResult.passAAA).toBe(false);

    // #5A5A5A on #FFFFFF -> ~6.896 (AA pass, AAA fail)
    config.colors.textMuted = '#5A5A5A';
    const nearAaaResult = evaluateWcagChecks(config).find(
      (item) => item.pairId === 'textMutedOnSurface',
    )!;
    expect(formatContrastRatio(nearAaaResult.ratio)).toBe('6.89:1');
    expect(nearAaaResult.passAA).toBe(true);
    expect(nearAaaResult.passAAA).toBe(false);

    // #595959 on #FFFFFF -> ~7.004 (AA + AAA pass)
    config.colors.textMuted = '#595959';
    const aaaResult = evaluateWcagChecks(config).find(
      (item) => item.pairId === 'textMutedOnSurface',
    )!;
    expect(formatContrastRatio(aaaResult.ratio)).toBe('7.00:1');
    expect(aaaResult.passAA).toBe(true);
    expect(aaaResult.passAAA).toBe(true);
  });

  it('floors formatted contrast ratios so displayed values never contradict AA/AAA', () => {
    expect(formatContrastRatio(4.496)).toBe('4.49:1');
    expect(formatContrastRatio(4.5)).toBe('4.50:1');
    expect(formatContrastRatio(6.999)).toBe('6.99:1');
    expect(formatContrastRatio(7.0)).toBe('7.00:1');
    expect(formatContrastRatio(21)).toBe('21.00:1');
  });

  it('matches all 5 expected pairs for default A · 群青 tokens', () => {
    const results = evaluateWcagChecks(createDefaultTokens());

    expect(
      results.map((item) => ({
        pairId: item.pairId,
        formatted: formatContrastRatio(item.ratio),
        passAA: item.passAA,
        passAAA: item.passAAA,
      })),
    ).toEqual([
      { pairId: 'textPrimaryOnBackground', formatted: '17.06:1', passAA: true, passAAA: true },
      { pairId: 'textPrimaryOnSurface', formatted: '17.85:1', passAA: true, passAAA: true },
      { pairId: 'textMutedOnBackground', formatted: '7.24:1', passAA: true, passAAA: true },
      { pairId: 'textMutedOnSurface', formatted: '7.57:1', passAA: true, passAAA: true },
      { pairId: 'onPrimaryOnPrimary', formatted: '6.70:1', passAA: true, passAAA: false },
    ]);
  });

  it('uses #0F172A for onPrimaryOnPrimary when primaryTextMode is dark', () => {
    const config = createDefaultTokens();
    config.colors.primary = '#FACC15';
    config.primaryTextMode = 'dark';

    const results = evaluateWcagChecks(config);
    const primaryPair = results.find((item) => item.pairId === 'onPrimaryOnPrimary')!;
    expect(primaryPair.ratio).toBeCloseTo(getContrastRatio('#0F172A', '#FACC15'), 10);
    expect(primaryPair.passAA).toBe(true);
    expect(primaryPair.passAAA).toBe(true);
  });

  it('handles invalid hex colors and invalid ratios cleanly', () => {
    expect(parseHexToRgb('not-hex')).toBeNull();
    expect(() => getRelativeLuminance('not-hex')).toThrow(RangeError);
    expect(() => getContrastRatio('#FFFFFF', 'invalid')).toThrow(RangeError);
    expect(() => formatContrastRatio(Number.NaN)).toThrow(RangeError);
    expect(() => formatContrastRatio(-1)).toThrow(RangeError);
  });

  it('passes WCAG AA across all 5 pairs for all 4 built-in starter presets', () => {
    const expectedKeyRatios = {
      ultramarine: {
        textPrimaryOnBackground: '17.06:1',
        textMutedOnBackground: '7.24:1',
        onPrimaryOnPrimary: '6.70:1',
      },
      terracotta: {
        textPrimaryOnBackground: '16.96:1',
        textMutedOnBackground: '7.40:1',
        onPrimaryOnPrimary: '5.17:1',
      },
      pine: {
        textPrimaryOnBackground: '15.06:1',
        textMutedOnBackground: '6.59:1',
        onPrimaryOnPrimary: '5.01:1',
      },
      midnight: {
        textPrimaryOnBackground: '17.06:1',
        textMutedOnBackground: '6.96:1',
        onPrimaryOnPrimary: '8.33:1',
      },
    } as const;

    expect(TOKEN_PRESETS).toHaveLength(4);

    for (const preset of TOKEN_PRESETS) {
      const config = {
        colors: { ...preset.colors },
        primaryTextMode: preset.primaryTextMode,
        radiusPx: preset.radiusPx,
        fontSizeBasePx: 16,
        fontFamily: DEFAULT_FONT_FAMILY,
        spacingDensity: DEFAULT_SPACING_DENSITY,
        shadowElevation: DEFAULT_SHADOW_ELEVATION,
      };
      const results = evaluateWcagChecks(config);

      expect(evaluateDualBackgroundConflict(config)).toBeNull();
      expect(results).toHaveLength(5);
      expect(results.every((item) => item.passAA)).toBe(true);

      const byId = Object.fromEntries(
        results.map((item) => [item.pairId, formatContrastRatio(item.ratio)]),
      );
      const expected = expectedKeyRatios[preset.id];
      expect(byId.textPrimaryOnBackground).toBe(expected.textPrimaryOnBackground);
      expect(byId.textMutedOnBackground).toBe(expected.textMutedOnBackground);
      expect(byId.onPrimaryOnPrimary).toBe(expected.onPrimaryOnPrimary);

      if (preset.id === 'midnight') {
        expect(byId.textPrimaryOnSurface).toBe('13.98:1');
        expect(byId.textMutedOnSurface).toBe('5.70:1');
      }
    }
  });

  it('attaches OKLCH autofix suggestions only to failing pairs and omits them when passing', () => {
    const defaultResults = evaluateWcagChecks(createDefaultTokens());
    for (const item of defaultResults) {
      expect(item.passAA).toBe(true);
      expect(item.suggestedFixHex).toBeUndefined();
      expect(item.suggestedPrimaryTextMode).toBeUndefined();
      expect(item.unfixableReason).toBeUndefined();
    }

    const failingConfig = createDefaultTokens();
    failingConfig.colors.primary = '#FACC15';
    failingConfig.colors.textMuted = '#CBD5E1';

    const results = evaluateWcagChecks(failingConfig);
    const mutedBg = results.find((item) => item.pairId === 'textMutedOnBackground')!;
    const mutedSurface = results.find((item) => item.pairId === 'textMutedOnSurface')!;
    const primaryBtn = results.find((item) => item.pairId === 'onPrimaryOnPrimary')!;

    expect(mutedBg.passAA).toBe(false);
    expect(mutedSurface.passAA).toBe(false);
    expect(mutedBg.suggestedFixHex).toBeDefined();
    expect(mutedBg.suggestedFixHex).toBe(mutedSurface.suggestedFixHex);

    expect(primaryBtn.passAA).toBe(false);
    expect(primaryBtn.suggestedPrimaryTextMode).toBe('dark');
    expect(primaryBtn.suggestedFixHex).toBeDefined();
  });

  it('attaches unfixableReason when background and surface diverge across dark and light', () => {
    const config = createDefaultTokens();
    config.colors.background = '#0F172A';
    config.colors.surface = '#FFFFFF';
    config.colors.textMuted = '#64748B';

    const results = evaluateWcagChecks(config);
    const mutedBg = results.find((item) => item.pairId === 'textMutedOnBackground')!;
    expect(mutedBg.passAA).toBe(false);
    expect(mutedBg.suggestedFixHex).toBeUndefined();
    expect(mutedBg.unfixableReason).toBeTruthy();
  });

  it('evaluates dual-background conflict via wrapper and guarantees all 4 text pairs pass AA after applying either option', () => {
    expect(evaluateDualBackgroundConflict(createDefaultTokens())).toBeNull();

    const conflictPairs: ReadonlyArray<[string, string]> = [
      ['#0001F7', '#FFFFFF'],
      ['#FFFFFF', '#0001F7'],
      ['#727272', '#787878'],
      ['#000000', '#FFFFFF'],
    ];

    for (const [background, surface] of conflictPairs) {
      const config = createDefaultTokens();
      config.colors.background = background;
      config.colors.surface = surface;

      const conflict = evaluateDualBackgroundConflict(config);
      expect(conflict).not.toBeNull();

      for (const option of conflict!.options) {
        const nextConfig = {
          ...config,
          colors: {
            ...config.colors,
            ...option.patch,
          },
        };
        expect(evaluateDualBackgroundConflict(nextConfig)).toBeNull();
        const textChecks = evaluateWcagChecks(nextConfig).slice(0, 4);
        expect(textChecks.every((item) => item.passAA)).toBe(true);
      }
    }
  });

  it('evaluates surface separation across presets, same-color light surface, and low-contrast dark surface', () => {
    for (const preset of TOKEN_PRESETS) {
      const presetConfig = {
        colors: { ...preset.colors },
        primaryTextMode: preset.primaryTextMode,
        radiusPx: preset.radiusPx,
        fontSizeBasePx: 16,
        fontFamily: preset.fontFamily,
        spacingDensity: preset.spacingDensity,
        shadowElevation: preset.shadowElevation,
      };
      expect(evaluateSurfaceSeparation(presetConfig)).toBeNull();
    }

    const lightSame = createDefaultTokens();
    lightSame.colors.background = '#FFFFFF';
    lightSame.colors.surface = '#FFFFFF';
    lightSame.shadowElevation = 'soft';
    expect(evaluateSurfaceSeparation(lightSame)?.recommendedElevation).toBe('flat');

    lightSame.shadowElevation = 'elevated';
    expect(evaluateSurfaceSeparation(lightSame)).toBeNull();

    lightSame.shadowElevation = 'flat';
    expect(evaluateSurfaceSeparation(lightSame)).toBeNull();

    const darkLowContrast = createDefaultTokens();
    darkLowContrast.colors.background = '#0F172A';
    darkLowContrast.colors.surface = '#111827';
    darkLowContrast.shadowElevation = 'elevated';
    expect(evaluateSurfaceSeparation(darkLowContrast)?.recommendedElevation).toBe('flat');

    darkLowContrast.shadowElevation = 'flat';
    expect(evaluateSurfaceSeparation(darkLowContrast)).toBeNull();
  });
});
