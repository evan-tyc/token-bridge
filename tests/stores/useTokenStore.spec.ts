import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { useTokenStore } from '@/stores/useTokenStore';

describe('useTokenStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('initializes with default A · 群青 tokens', () => {
    const store = useTokenStore();

    expect(store.tokens).toEqual({
      colors: {
        primary: '#1D4ED8',
        secondary: '#0369A1',
        background: '#F8FAFC',
        surface: '#FFFFFF',
        textPrimary: '#0F172A',
        textMuted: '#475569',
      },
      primaryTextMode: 'light',
      radiusPx: 6,
      fontSizeBasePx: 16,
    });
    expect(store.onPrimaryHex).toBe('#FFFFFF');
    expect(store.previewCssVars['--preview-primary']).toBe('#1D4ED8');
  });

  it('updates colors with normalization and rejects invalid hex values', () => {
    const store = useTokenStore();

    expect(store.setColor('primary', 'c2410c')).toBe(true);
    expect(store.tokens.colors.primary).toBe('#C2410C');
    expect(store.previewCssVars['--preview-primary']).toBe('#C2410C');

    expect(store.setColor('surface', '#eee')).toBe(true);
    expect(store.tokens.colors.surface).toBe('#EEEEEE');

    expect(store.setColor('primary', 'not-a-hex')).toBe(false);
    expect(store.tokens.colors.primary).toBe('#C2410C');
  });

  it('clamps radiusPx (0..24) and fontSizeBasePx (14..18) and ignores non-finite values', () => {
    const store = useTokenStore();

    store.setRadiusPx(99);
    expect(store.tokens.radiusPx).toBe(24);
    store.setRadiusPx(-5);
    expect(store.tokens.radiusPx).toBe(0);
    store.setRadiusPx(11.6);
    expect(store.tokens.radiusPx).toBe(12);
    store.setRadiusPx(Number.NaN);
    expect(store.tokens.radiusPx).toBe(12);

    store.setFontSizeBasePx(24);
    expect(store.tokens.fontSizeBasePx).toBe(18);
    store.setFontSizeBasePx(10);
    expect(store.tokens.fontSizeBasePx).toBe(14);
    store.setFontSizeBasePx(15.4);
    expect(store.tokens.fontSizeBasePx).toBe(15);
    store.setFontSizeBasePx(Number.POSITIVE_INFINITY);
    expect(store.tokens.fontSizeBasePx).toBe(15);
  });

  it('resets back to default tokens', () => {
    const store = useTokenStore();
    store.setColor('primary', '#15803D');
    store.setRadiusPx(20);
    store.setFontSizeBasePx(18);

    store.resetToDefault();

    expect(store.tokens.colors.primary).toBe('#1D4ED8');
    expect(store.tokens.radiusPx).toBe(6);
    expect(store.tokens.fontSizeBasePx).toBe(16);
  });

  it('derives 5 WCAG check results and passCount reactively', () => {
    const store = useTokenStore();

    expect(store.wcagResults).toHaveLength(5);
    expect(store.wcagPassCount).toBe(5);
    expect(store.wcagResults.slice(0, 4).every((item) => item.passAA && item.passAAA)).toBe(true);
    expect(store.wcagResults[4]?.pairId).toBe('onPrimaryOnPrimary');
    expect(store.wcagResults[4]?.passAA).toBe(true);
    expect(store.wcagResults[4]?.passAAA).toBe(false);

    store.setColor('primary', '#FACC15');
    expect(store.wcagResults[4]?.passAA).toBe(false);
    expect(store.wcagPassCount).toBe(4);

    store.setColor('textMuted', '#CBD5E1');
    expect(store.wcagPassCount).toBe(2);

    store.resetToDefault();
    expect(store.wcagPassCount).toBe(5);
  });
});
