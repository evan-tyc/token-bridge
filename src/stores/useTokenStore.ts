import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import {
  cloneTokens,
  createDefaultTokens,
  FONT_SIZE_RANGE,
  RADIUS_RANGE,
  TOKEN_PRESETS,
} from '@/constants/tokens';
import type {
  DesignTokenConfig,
  TokenColorKey,
  TokenPreset,
  TokenPresetId,
  WcagFixOutcome,
  WcagPairId,
} from '@/types/tokens';
import { normalizeHexColor } from '@/utils/color';
import { resolveOnPrimaryHex, toPreviewCssVars } from '@/utils/tokenExport';
import { evaluateWcagChecks } from '@/utils/wcag';

const PAIR_TARGET_COLOR_MAP: Record<WcagPairId, { key: TokenColorKey; label: string }> = {
  textPrimaryOnBackground: { key: 'textPrimary', label: '主文字' },
  textPrimaryOnSurface: { key: 'textPrimary', label: '主文字' },
  textMutedOnBackground: { key: 'textMuted', label: '次文字' },
  textMutedOnSurface: { key: 'textMuted', label: '次文字' },
  onPrimaryOnPrimary: { key: 'primary', label: '主色' },
};

function clampInt(value: number, min: number, max: number): number | null {
  if (!Number.isFinite(value)) {
    return null;
  }
  const rounded = Math.round(value);
  return Math.min(max, Math.max(min, rounded));
}

function areColorsEqual(a: DesignTokenConfig['colors'], b: DesignTokenConfig['colors']): boolean {
  return (
    a.primary === b.primary &&
    a.secondary === b.secondary &&
    a.background === b.background &&
    a.surface === b.surface &&
    a.textPrimary === b.textPrimary &&
    a.textMuted === b.textMuted
  );
}

function areTokensEqual(a: DesignTokenConfig, b: DesignTokenConfig): boolean {
  return (
    areColorsEqual(a.colors, b.colors) &&
    a.primaryTextMode === b.primaryTextMode &&
    a.radiusPx === b.radiusPx &&
    a.fontSizeBasePx === b.fontSizeBasePx
  );
}

/** TokenBridge 設計 Token 核心狀態管理 */
export const useTokenStore = defineStore('tokens', () => {
  const tokens = ref<DesignTokenConfig>(createDefaultTokens());
  const previousSnapshot = ref<DesignTokenConfig | null>(null);

  const onPrimaryHex = computed(() => resolveOnPrimaryHex(tokens.value.primaryTextMode));
  const previewCssVars = computed(() => toPreviewCssVars(tokens.value));
  const wcagResults = computed(() => evaluateWcagChecks(tokens.value));
  const wcagPassCount = computed(() => wcagResults.value.filter((item) => item.passAA).length);
  const wcagFailCount = computed(() => wcagResults.value.length - wcagPassCount.value);
  const canUndo = computed(() => previousSnapshot.value !== null);

  const activePresetId = computed<TokenPresetId | null>(() => {
    const current = tokens.value;
    const matched = TOKEN_PRESETS.find(
      (preset) =>
        areColorsEqual(current.colors, preset.colors) &&
        current.primaryTextMode === preset.primaryTextMode &&
        current.radiusPx === preset.radiusPx,
    );
    return matched ? matched.id : null;
  });

  function setColor(key: TokenColorKey, rawHex: string): boolean {
    const normalized = normalizeHexColor(rawHex);
    if (!normalized) {
      return false;
    }
    if (tokens.value.colors[key] === normalized) {
      return true;
    }
    tokens.value.colors[key] = normalized;
    previousSnapshot.value = null;
    return true;
  }

  function setRadiusPx(value: number): void {
    const clamped = clampInt(value, RADIUS_RANGE.min, RADIUS_RANGE.max);
    if (clamped === null || clamped === tokens.value.radiusPx) {
      return;
    }
    tokens.value.radiusPx = clamped;
    previousSnapshot.value = null;
  }

  function setFontSizeBasePx(value: number): void {
    const clamped = clampInt(value, FONT_SIZE_RANGE.min, FONT_SIZE_RANGE.max);
    if (clamped === null || clamped === tokens.value.fontSizeBasePx) {
      return;
    }
    tokens.value.fontSizeBasePx = clamped;
    previousSnapshot.value = null;
  }

  function applyTokensSnapshot(next: DesignTokenConfig): boolean {
    if (areTokensEqual(tokens.value, next)) {
      return false;
    }
    previousSnapshot.value = cloneTokens(tokens.value);
    tokens.value = cloneTokens(next);
    return true;
  }

  function applyPreset(presetId: TokenPresetId): TokenPreset | null {
    const preset = TOKEN_PRESETS.find((item) => item.id === presetId);
    if (!preset) {
      return null;
    }
    const next: DesignTokenConfig = {
      colors: { ...preset.colors },
      primaryTextMode: preset.primaryTextMode,
      radiusPx: preset.radiusPx,
      fontSizeBasePx: tokens.value.fontSizeBasePx,
    };
    const applied = applyTokensSnapshot(next);
    return applied ? preset : null;
  }

  function applyWcagColorFix(pairId: WcagPairId): WcagFixOutcome | null {
    const result = wcagResults.value.find((item) => item.pairId === pairId);
    if (!result || result.passAA || !result.suggestedFixHex) {
      return null;
    }
    const target = PAIR_TARGET_COLOR_MAP[pairId];
    const next = cloneTokens(tokens.value);
    next.colors[target.key] = result.suggestedFixHex;
    if (!applyTokensSnapshot(next)) {
      return null;
    }
    return {
      pairId,
      kind: 'color',
      message: `已將${target.label}修正為 ${result.suggestedFixHex}`,
    };
  }

  function applyPrimaryTextModeFix(): WcagFixOutcome | null {
    const result = wcagResults.value.find((item) => item.pairId === 'onPrimaryOnPrimary');
    if (!result || result.passAA || !result.suggestedPrimaryTextMode) {
      return null;
    }
    const mode = result.suggestedPrimaryTextMode;
    const next = cloneTokens(tokens.value);
    next.primaryTextMode = mode;
    if (!applyTokensSnapshot(next)) {
      return null;
    }
    return {
      pairId: 'onPrimaryOnPrimary',
      kind: 'primaryTextMode',
      message:
        mode === 'dark' ? '已將主色按鈕切換為深字（#0F172A）' : '已將主色按鈕切換為白字（#FFFFFF）',
    };
  }

  function undoLastApply(): boolean {
    if (previousSnapshot.value === null) {
      return false;
    }
    tokens.value = cloneTokens(previousSnapshot.value);
    previousSnapshot.value = null;
    return true;
  }

  function clearUndoSnapshot(): void {
    previousSnapshot.value = null;
  }

  function resetToDefault(): void {
    tokens.value = createDefaultTokens();
    previousSnapshot.value = null;
  }

  return {
    tokens,
    previousSnapshot,
    onPrimaryHex,
    previewCssVars,
    wcagResults,
    wcagPassCount,
    wcagFailCount,
    canUndo,
    activePresetId,
    setColor,
    setRadiusPx,
    setFontSizeBasePx,
    applyTokensSnapshot,
    applyPreset,
    applyWcagColorFix,
    applyPrimaryTextModeFix,
    undoLastApply,
    clearUndoSnapshot,
    resetToDefault,
  };
});
