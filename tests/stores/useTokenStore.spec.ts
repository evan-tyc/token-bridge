import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ON_PRIMARY_HEX } from '@/constants/tokens';
import { useTokenStore } from '@/stores/useTokenStore';
import type { DesignTokenConfig } from '@/types/tokens';

describe('useTokenStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  afterEach(() => {
    vi.useRealTimers();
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
      fontFamily: 'inter-noto-sans',
      spacingDensity: 'comfortable',
      shadowElevation: 'soft',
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
    expect(store.canUndo).toBe(true);
    expect(store.canRedo).toBe(true);
    expect(store.nextRedoLabel).toBe('套用「C · 松綠」');

    // applyTokensSnapshot ignores identical snapshot without changing undo/redo stacks
    const revisionBeforeNoop = store.historyRevision;
    const snapshot = {
      colors: { ...store.tokens.colors },
      primaryTextMode: store.tokens.primaryTextMode,
      radiusPx: store.tokens.radiusPx,
      fontSizeBasePx: store.tokens.fontSizeBasePx,
      fontFamily: store.tokens.fontFamily,
      spacingDensity: store.tokens.spacingDensity,
      shadowElevation: store.tokens.shadowElevation,
    };
    expect(store.applyTokensSnapshot(snapshot)).toBe(false);
    expect(store.historyRevision).toBe(revisionBeforeNoop);
    expect(store.canRedo).toBe(true);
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

  it('rejects primaryTextMode fix in mid-lightness dual-fail zone without mutating history', () => {
    const store = useTokenStore();
    store.setColor('primary', '#7A7A7A');
    const revBeforeReject = store.historyRevision;
    expect(store.wcagResults[4]?.suggestedPrimaryTextMode).toBeUndefined();
    expect(store.applyPrimaryTextModeFix()).toBeNull();
    expect(store.historyRevision).toBe(revBeforeReject);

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

    // Manual edits remain undoable, while unfixable fix stays a no-op
    store.setColor('background', '#0F172A');
    expect(store.canUndo).toBe(true);
    store.setColor('surface', '#FFFFFF');
    store.setColor('textPrimary', '#64748B');
    const revBeforeUnfixable = store.historyRevision;

    expect(store.applyWcagColorFix('textPrimaryOnBackground')).toBeNull();
    expect(store.historyRevision).toBe(revBeforeUnfixable);
  });

  it('records manual edits in 30-step undo/redo stack, coalesces rapid drags, cancels return-to-origin, and breaks chain after undo', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-12T00:00:00Z'));
    const store = useTokenStore();

    // 1. Rapid radius edits within 600ms sliding window coalesce into 1 step
    store.setRadiusPx(10);
    vi.advanceTimersByTime(300);
    store.setRadiusPx(14);
    vi.advanceTimersByTime(300);
    store.setRadiusPx(18);
    expect(store.nextUndoLabel).toBe('調整元件圓角');
    expect(store.undo()?.label).toBe('調整元件圓角');
    expect(store.tokens.radiusPx).toBe(6);
    expect(store.canUndo).toBe(false);
    expect(store.canRedo).toBe(true);
    expect(store.nextRedoLabel).toBe('調整元件圓角');

    // Redo restores 18px, and editing radius immediately after does NOT coalesce into previous step
    expect(store.redo()?.label).toBe('調整元件圓角');
    expect(store.tokens.radiusPx).toBe(18);
    store.setRadiusPx(20);
    expect(store.undo()?.label).toBe('調整元件圓角');
    expect(store.tokens.radiusPx).toBe(18);
    expect(store.undo()?.label).toBe('調整元件圓角');
    expect(store.tokens.radiusPx).toBe(6);

    // 2. Dragging back to origin within coalesce window cancels the empty step
    store.setRadiusPx(12);
    vi.advanceTimersByTime(200);
    store.setRadiusPx(6);
    expect(store.canUndo).toBe(false);

    // 3. New edit clears redo stack, and > 600ms creates distinct steps
    store.setColor('primary', '#C2410C');
    vi.advanceTimersByTime(700);
    store.setColor('primary', '#15803D');
    expect(store.undo()?.label).toBe('調整主色');
    expect(store.tokens.colors.primary).toBe('#C2410C');
    expect(store.canRedo).toBe(true);

    // Branching new edit clears redo stack
    store.setFontSizeBasePx(18);
    expect(store.canRedo).toBe(false);

    // 4. Cap at 30 steps
    store.clearHistory();
    for (let i = 0; i < 35; i += 1) {
      vi.advanceTimersByTime(700);
      store.setRadiusPx(i % 2 === 0 ? 8 : 12);
    }
    let undoCount = 0;
    while (store.undo() !== null) {
      undoCount += 1;
    }
    expect(undoCount).toBe(30);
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
      fontFamily: 'inter-noto-sans',
      spacingDensity: 'comfortable',
      shadowElevation: 'soft',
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
    expect(store.tokens.fontFamily).toBe('inter-noto-sans');
    expect(store.activePresetId).toBeNull();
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
      fontFamily: 'inter-noto-sans',
      spacingDensity: 'comfortable',
      shadowElevation: 'soft',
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

    // Undo restores #0001F7 and conflict state in one step while keeping earlier edit in history
    expect(store.undoLastApply()).toBe(true);
    expect(store.tokens.colors.background).toBe('#0001F7');
    expect(store.dualBackgroundConflict).not.toBeNull();
    expect(store.canUndo).toBe(true);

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
    expect(store.canUndo).toBe(true);
  });

  it('applies dark starter preset D · 墨夜 with dark primaryTextMode, adaptive semantic vars, and single-step undo', () => {
    const store = useTokenStore();
    store.setFontSizeBasePx(17);

    const applied = store.applyPreset('midnight');
    expect(applied?.id).toBe('midnight');
    expect(applied?.label).toBe('D · 墨夜');
    expect(store.activePresetId).toBe('midnight');
    expect(store.tokens.primaryTextMode).toBe('dark');
    expect(store.onPrimaryHex).toBe('#0F172A');
    expect(store.tokens.radiusPx).toBe(10);
    expect(store.tokens.fontSizeBasePx).toBe(17);
    expect(store.wcagPassCount).toBe(5);
    expect(store.wcagFailCount).toBe(0);
    expect(store.dualBackgroundConflict).toBeNull();
    expect(store.previewSurfaceSemanticVars['--preview-banner-success-bg']).toBe('#052E16');

    expect(store.undo()?.label).toBe('套用「D · 墨夜」');
    expect(store.tokens.primaryTextMode).toBe('light');
    expect(store.previewSurfaceSemanticVars['--preview-banner-success-bg']).toBe('#F0FDF4');
    expect(store.activePresetId).toBe('ultramarine');
  });

  it('hydrates tokens without pushing history or bumping historyRevision, and rejects invalid payloads', () => {
    const store = useTokenStore();
    store.setRadiusPx(14);
    expect(store.canUndo).toBe(true);
    const revBeforeHydrate = store.historyRevision;

    const customTokens: DesignTokenConfig = {
      colors: {
        primary: '#38BDF8',
        secondary: '#818CF8',
        background: '#0F172A',
        surface: '#1E293B',
        textPrimary: '#F8FAFC',
        textMuted: '#94A3B8',
      },
      primaryTextMode: 'dark',
      radiusPx: 10,
      fontSizeBasePx: 17,
      fontFamily: 'chiron-goround',
      spacingDensity: 'spacious',
      shadowElevation: 'elevated',
    };

    expect(store.hydrateTokens(customTokens)).toBe(true);
    expect(store.tokens).toEqual(customTokens);
    expect(store.canUndo).toBe(false);
    expect(store.canRedo).toBe(false);
    expect(store.isDefaultTokens).toBe(false);
    expect(store.historyRevision).toBe(revBeforeHydrate);

    const invalidPayload = {
      ...customTokens,
      colors: { ...customTokens.colors, primary: 'not-hex' },
    };
    expect(store.hydrateTokens(invalidPayload)).toBe(false);
    expect(store.tokens).toEqual(customTokens);
  });

  it('updates advanced tokens via Undo/Redo stack, applies full preset styles, and tracks surface separation warning', () => {
    const store = useTokenStore();
    store.setFontFamily('noto-serif-tc');
    expect(store.activePresetId).toBeNull();
    store.setSpacingDensity('compact');
    store.setShadowElevation('elevated');

    expect(store.tokens.fontFamily).toBe('noto-serif-tc');
    expect(store.tokens.spacingDensity).toBe('compact');
    expect(store.tokens.shadowElevation).toBe('elevated');
    expect(store.isDefaultTokens).toBe(false);

    store.applyPreset('pine');
    expect(store.tokens.fontFamily).toBe('chiron-goround');
    expect(store.tokens.spacingDensity).toBe('comfortable');
    expect(store.tokens.shadowElevation).toBe('soft');
    expect(store.activePresetId).toBe('pine');

    expect(store.undo()?.label).toBe('套用「C · 松綠」');
    expect(store.tokens.fontFamily).toBe('noto-serif-tc');
    expect(store.tokens.spacingDensity).toBe('compact');
    expect(store.tokens.shadowElevation).toBe('elevated');

    expect(store.undo()?.label).toBe('調整表面材質');
    expect(store.tokens.shadowElevation).toBe('soft');
    expect(store.redo()?.label).toBe('調整表面材質');
    expect(store.tokens.shadowElevation).toBe('elevated');

    store.setColor('background', '#FFFFFF');
    store.setColor('surface', '#FFFFFF');
    store.setShadowElevation('soft');
    expect(store.surfaceSeparationWarning).not.toBeNull();

    store.setShadowElevation('flat');
    expect(store.surfaceSeparationWarning).toBeNull();
  });

  it('keeps wcagResults and dualBackgroundConflict referentially stable across non-color-pair edits', () => {
    const store = useTokenStore();
    const initialWcag = store.wcagResults;
    const initialConflict = store.dualBackgroundConflict;

    store.setRadiusPx(16);
    store.setFontSizeBasePx(18);
    store.setFontFamily('noto-serif-tc');
    store.setSpacingDensity('compact');
    store.setShadowElevation('elevated');
    store.setColor('secondary', '#0F766E');

    expect(store.wcagResults).toBe(initialWcag);
    expect(store.dualBackgroundConflict).toBe(initialConflict);
  });
});
