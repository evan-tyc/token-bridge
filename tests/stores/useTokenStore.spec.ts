import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { ON_PRIMARY_HEX } from '@/constants/tokens';
import { useTokenStore } from '@/stores/useTokenStore';
import type { DesignTokenConfig } from '@/types/tokens';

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
    expect(store.wcagFailCount).toBe(0);
  });

  it('applies starter presets with primaryTextMode and preserves fontSizeBasePx', () => {
    const store = useTokenStore();
    expect(store.activePresetId).toBe('ultramarine');

    store.setFontSizeBasePx(18);
    expect(store.activePresetId).toBe('ultramarine');

    const applied = store.applyPreset('terracotta');
    expect(applied?.id).toBe('terracotta');
    expect(store.tokens.colors.primary).toBe('#C2410C');
    expect(store.tokens.radiusPx).toBe(12);
    expect(store.tokens.primaryTextMode).toBe('light');
    expect(store.tokens.fontSizeBasePx).toBe(18);
    expect(store.activePresetId).toBe('terracotta');
    expect(store.canUndo).toBe(true);

    // Clicking the already-active preset returns null and does not overwrite previousSnapshot
    expect(store.applyPreset('terracotta')).toBeNull();
    expect(store.previousSnapshot?.colors.primary).toBe('#1D4ED8');
  });

  it('tracks wcagFailCount, applies custom snapshots, and restores draft via undoLastApply', () => {
    const store = useTokenStore();
    store.setColor('primary', '#FACC15');
    store.setRadiusPx(14);
    store.setFontSizeBasePx(17);

    expect(store.wcagPassCount).toBe(4);
    expect(store.wcagFailCount).toBe(1);
    expect(store.activePresetId).toBeNull();

    const preset = store.applyPreset('pine');
    expect(preset?.label).toBe('C · 松綠');
    expect(store.wcagFailCount).toBe(0);
    expect(store.tokens.fontSizeBasePx).toBe(17);
    expect(store.canUndo).toBe(true);

    expect(store.undoLastApply()).toBe(true);
    expect(store.tokens.colors.primary).toBe('#FACC15');
    expect(store.tokens.radiusPx).toBe(14);
    expect(store.tokens.fontSizeBasePx).toBe(17);
    expect(store.wcagFailCount).toBe(1);
    expect(store.canUndo).toBe(false);
    expect(store.undoLastApply()).toBe(false);

    // applyTokensSnapshot ignores identical snapshot
    const snapshot = {
      colors: { ...store.tokens.colors },
      primaryTextMode: store.tokens.primaryTextMode,
      radiusPx: store.tokens.radiusPx,
      fontSizeBasePx: store.tokens.fontSizeBasePx,
    };
    expect(store.applyTokensSnapshot(snapshot)).toBe(false);
    expect(store.canUndo).toBe(false);
  });

  it('applies primaryTextMode fix and color fix for #FACC15 with Undo support', () => {
    const store = useTokenStore();
    store.setColor('primary', '#FACC15');
    expect(store.wcagFailCount).toBe(1);

    const modeOutcome = store.applyPrimaryTextModeFix();
    expect(modeOutcome).toEqual({
      pairId: 'onPrimaryOnPrimary',
      kind: 'primaryTextMode',
      message: '已將按鈕改為深字（#0F172A）',
    });
    expect(store.tokens.primaryTextMode).toBe('dark');
    expect(store.onPrimaryHex).toBe('#0F172A');
    expect(store.wcagFailCount).toBe(0);
    expect(store.canUndo).toBe(true);

    expect(store.undoLastApply()).toBe(true);
    expect(store.tokens.primaryTextMode).toBe('light');
    expect(store.wcagFailCount).toBe(1);

    const colorOutcome = store.applyWcagColorFix('onPrimaryOnPrimary');
    expect(colorOutcome?.kind).toBe('color');
    expect(colorOutcome?.pairId).toBe('onPrimaryOnPrimary');
    expect(store.tokens.colors.primary).not.toBe('#FACC15');
    expect(store.wcagFailCount).toBe(0);

    expect(store.undoLastApply()).toBe(true);
    expect(store.tokens.colors.primary).toBe('#FACC15');
    expect(store.wcagFailCount).toBe(1);
  });

  it('rejects primaryTextMode fix in mid-lightness dual-fail zone and keeps previousSnapshot intact', () => {
    const store = useTokenStore();
    store.setColor('primary', '#7A7A7A');
    expect(store.wcagResults[4]?.suggestedPrimaryTextMode).toBeUndefined();
    expect(store.applyPrimaryTextModeFix()).toBeNull();
    expect(store.canUndo).toBe(false);

    const outcome = store.applyWcagColorFix('onPrimaryOnPrimary');
    expect(outcome?.kind).toBe('color');
    expect(store.wcagFailCount).toBe(0);
    expect(store.canUndo).toBe(true);
    expect(store.undoLastApply()).toBe(true);
    expect(store.tokens.colors.primary).toBe('#7A7A7A');
  });

  it('re-evaluates primaryTextMode symmetrically when primary is manually changed and resets on preset', () => {
    const store = useTokenStore();
    store.setColor('primary', '#FACC15');
    expect(store.applyPrimaryTextModeFix()?.kind).toBe('primaryTextMode');
    expect(store.tokens.primaryTextMode).toBe('dark');

    // Manually changing back to dark blue immediately exposes light-text recovery
    store.setColor('primary', '#1D4ED8');
    const primaryResult = store.wcagResults.find((item) => item.pairId === 'onPrimaryOnPrimary')!;
    expect(primaryResult.passAA).toBe(false);
    expect(primaryResult.suggestedPrimaryTextMode).toBe('light');

    const switchedBack = store.applyPrimaryTextModeFix();
    expect(switchedBack?.message).toBe(`已將按鈕改為白字（${ON_PRIMARY_HEX.light}）`);
    expect(store.tokens.primaryTextMode).toBe('light');
    expect(store.wcagFailCount).toBe(0);

    // Preset application also resets primaryTextMode to preset's mode
    store.setColor('primary', '#FACC15');
    store.applyPrimaryTextModeFix();
    expect(store.tokens.primaryTextMode).toBe('dark');
    store.applyPreset('pine');
    expect(store.tokens.primaryTextMode).toBe('light');
  });

  it('fixes dual-background textMuted simultaneously and returns null on unfixable backgrounds', () => {
    const store = useTokenStore();
    store.setColor('textMuted', '#CBD5E1');
    expect(store.wcagFailCount).toBe(2);

    const outcome = store.applyWcagColorFix('textMutedOnBackground');
    expect(outcome?.kind).toBe('color');
    expect(store.wcagFailCount).toBe(0);
    expect(store.canUndo).toBe(true);

    // Manual edits clear the pending undo snapshot, while unfixable fix stays a no-op
    store.setColor('background', '#0F172A');
    expect(store.canUndo).toBe(false);
    store.setColor('surface', '#FFFFFF');
    store.setColor('textPrimary', '#64748B');

    expect(store.applyWcagColorFix('textPrimaryOnBackground')).toBeNull();
    expect(store.canUndo).toBe(false);
  });

  it('clears undo snapshot only on actual manual token changes and supports clearUndoSnapshot', () => {
    const store = useTokenStore();
    store.applyPreset('terracotta');
    expect(store.canUndo).toBe(true);

    // No-op writes (same value on blur/re-emit) keep undo available
    store.setColor('primary', '#C2410C');
    store.setRadiusPx(12);
    store.setFontSizeBasePx(16);
    expect(store.canUndo).toBe(true);

    // Actual manual change clears undo snapshot
    store.setRadiusPx(14);
    expect(store.canUndo).toBe(false);

    store.applyPreset('pine');
    expect(store.canUndo).toBe(true);
    store.setFontSizeBasePx(18);
    expect(store.canUndo).toBe(false);

    store.applyPreset('ultramarine');
    expect(store.canUndo).toBe(true);
    store.clearUndoSnapshot();
    expect(store.canUndo).toBe(false);
  });

  it('sanitizes applyTokensSnapshot inputs, skips normalized no-ops, and rejects corrupt payloads safely', () => {
    const store = useTokenStore();

    // Equivalent after normalization -> returns false without polluting previousSnapshot
    const unnormalizedDefault: DesignTokenConfig = {
      colors: {
        primary: '1d4ed8',
        secondary: '#0369a1',
        background: '#f8fafc',
        surface: '#fff',
        textPrimary: '#0f172a',
        textMuted: '#475569',
      },
      primaryTextMode: 'light',
      radiusPx: 6,
      fontSizeBasePx: 16,
    };
    expect(store.applyTokensSnapshot(unnormalizedDefault)).toBe(false);
    expect(store.canUndo).toBe(false);

    // Dirty-but-valid remote snapshot -> normalizes colors, clamps ranges, defaults primaryTextMode
    const dirtyTerracotta = {
      colors: {
        primary: 'c2410c',
        secondary: '#0f766e',
        background: '#fffbf5',
        surface: '#fff',
        textPrimary: '#1c1917',
        textMuted: '#57534e',
      },
      radiusPx: 12,
      fontSizeBasePx: 99,
    } as unknown as DesignTokenConfig;

    expect(store.applyTokensSnapshot(dirtyTerracotta)).toBe(true);
    expect(store.tokens.colors.primary).toBe('#C2410C');
    expect(store.tokens.colors.surface).toBe('#FFFFFF');
    expect(store.tokens.primaryTextMode).toBe('light');
    expect(store.tokens.fontSizeBasePx).toBe(18);
    expect(store.activePresetId).toBe('terracotta');
    expect(store.canUndo).toBe(true);

    // Corrupt color -> rejected cleanly without throwing RangeError in wcagResults
    const corruptSnapshot: DesignTokenConfig = {
      colors: {
        ...store.tokens.colors,
        primary: 'invalid-color',
      },
      primaryTextMode: 'light',
      radiusPx: 8,
      fontSizeBasePx: 16,
    };
    expect(store.applyTokensSnapshot(corruptSnapshot)).toBe(false);
    expect(store.tokens.colors.primary).toBe('#C2410C');
    expect(() => store.wcagResults).not.toThrow();
    expect(store.wcagPassCount).toBe(5);
  });

  it('exposes dualBackgroundConflict reactively and restores all linked color edits in a single undoLastApply step', () => {
    const store = useTokenStore();
    expect(store.dualBackgroundConflict).toBeNull();
    expect(store.applyDualBackgroundFix('light')).toBeNull();

    store.setColor('background', '#0001F7');
    expect(store.dualBackgroundConflict).not.toBeNull();
    expect(store.dualBackgroundConflict?.options[0].polarity).toBe('light');
    expect(store.wcagFailCount).toBe(2);

    // 1. Apply single-color light option -> clears conflict & passes 5/5 with target hex toast
    const lightOutcome = store.applyDualBackgroundFix('light');
    expect(lightOutcome).not.toBeNull();
    expect(lightOutcome?.kind).toBe('dualBackground');
    expect(lightOutcome?.polarity).toBe('light');
    expect(lightOutcome?.changedKeys).toEqual(['background']);
    expect(lightOutcome?.message).toContain('已統一淺底：頁面底色改為');
    expect(lightOutcome?.message).toContain(store.tokens.colors.background);
    expect(store.dualBackgroundConflict).toBeNull();
    expect(store.wcagPassCount).toBe(5);
    expect(store.canUndo).toBe(true);

    // Undo restores #0001F7 and conflict state in one step
    expect(store.undoLastApply()).toBe(true);
    expect(store.tokens.colors.background).toBe('#0001F7');
    expect(store.dualBackgroundConflict).not.toBeNull();
    expect(store.canUndo).toBe(false);

    // 2. Apply multi-color dark option -> updates surface + textPrimary + textMuted atomically
    const darkOutcome = store.applyDualBackgroundFix('dark');
    expect(darkOutcome).not.toBeNull();
    expect(darkOutcome?.kind).toBe('dualBackground');
    expect(darkOutcome?.polarity).toBe('dark');
    expect(darkOutcome?.changedKeys).toEqual(['surface', 'textPrimary', 'textMuted']);
    expect(darkOutcome?.message).toBe('已統一深底：更新卡片底色與主／次文字');
    expect(store.dualBackgroundConflict).toBeNull();
    expect(store.wcagPassCount).toBe(5);
    expect(store.canUndo).toBe(true);

    // Single undo step restores all 3 modified tokens back to pre-fix draft
    expect(store.undoLastApply()).toBe(true);
    expect(store.tokens.colors.background).toBe('#0001F7');
    expect(store.tokens.colors.surface).toBe('#FFFFFF');
    expect(store.tokens.colors.textPrimary).toBe('#0F172A');
    expect(store.tokens.colors.textMuted).toBe('#475569');
    expect(store.dualBackgroundConflict).not.toBeNull();
    expect(store.wcagFailCount).toBe(2);
    expect(store.canUndo).toBe(false);
  });
});
