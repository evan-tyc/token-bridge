import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import {
  cloneTokens,
  createDefaultTokens,
  FONT_SIZE_RANGE,
  ON_PRIMARY_HEX,
  RADIUS_RANGE,
  TOKEN_PRESETS,
  WCAG_PAIR_TARGET_MAP,
} from '@/constants/tokens';
import type {
  DesignTokenConfig,
  DualBackgroundConflict,
  DualBackgroundFixOption,
  DualBackgroundFixOutcome,
  DualBackgroundPolarity,
  TokenColorKey,
  TokenPreset,
  TokenPresetId,
  WcagPairFixOutcome,
  WcagPairId,
} from '@/types/tokens';
import { normalizeHexColor } from '@/utils/color';
import {
  resolveOnPrimaryHex,
  toPreviewCssVars,
  toPreviewSurfaceSemanticVars,
} from '@/utils/tokenExport';
import { clampTokenInt, sanitizeTokenConfig } from '@/utils/tokenSanitizer';
import { evaluateDualBackgroundConflict, evaluateWcagChecks } from '@/utils/wcag';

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

function formatDualBackgroundToastMessage(option: DualBackgroundFixOption): string {
  const polarityLabel = option.polarity === 'light' ? '統一淺底' : '統一深底';
  const bgLabel = option.adjustedBgKey === 'background' ? '頁面底色' : '卡片底色';
  const changedPrimary = option.changedKeys.includes('textPrimary');
  const changedMuted = option.changedKeys.includes('textMuted');

  if (!changedPrimary && !changedMuted) {
    return `已${polarityLabel}：${bgLabel}改為 ${option.targetBgHex}`;
  }
  if (changedPrimary && changedMuted) {
    return `已${polarityLabel}：更新${bgLabel}與主／次文字`;
  }
  return `已${polarityLabel}：更新${bgLabel}與${changedPrimary ? '主文字' : '次文字'}`;
}

/** TokenBridge 設計 Token 核心狀態管理 */
export const useTokenStore = defineStore('tokens', () => {
  const tokens = ref<DesignTokenConfig>(createDefaultTokens());
  const previousSnapshot = ref<DesignTokenConfig | null>(null);

  const onPrimaryHex = computed(() => resolveOnPrimaryHex(tokens.value.primaryTextMode));
  const previewCssVars = computed(() => toPreviewCssVars(tokens.value));
  const previewSurfaceSemanticVars = computed(() =>
    toPreviewSurfaceSemanticVars(tokens.value.colors.surface),
  );
  const wcagResults = computed(() => evaluateWcagChecks(tokens.value));
  const dualBackgroundConflict = computed<DualBackgroundConflict | null>(() =>
    evaluateDualBackgroundConflict(tokens.value),
  );
  const wcagPassCount = computed(() => wcagResults.value.filter((item) => item.passAA).length);
  const wcagFailCount = computed(() => wcagResults.value.length - wcagPassCount.value);
  const canUndo = computed(() => previousSnapshot.value !== null);
  const isDefaultTokens = computed(() => areTokensEqual(tokens.value, createDefaultTokens()));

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
    const clamped = clampTokenInt(value, RADIUS_RANGE.min, RADIUS_RANGE.max);
    if (clamped === null || clamped === tokens.value.radiusPx) {
      return;
    }
    tokens.value.radiusPx = clamped;
    previousSnapshot.value = null;
  }

  function setFontSizeBasePx(value: number): void {
    const clamped = clampTokenInt(value, FONT_SIZE_RANGE.min, FONT_SIZE_RANGE.max);
    if (clamped === null || clamped === tokens.value.fontSizeBasePx) {
      return;
    }
    tokens.value.fontSizeBasePx = clamped;
    previousSnapshot.value = null;
  }

  function applyTokensSnapshot(next: DesignTokenConfig): boolean {
    const sanitized = sanitizeTokenConfig(next);
    if (!sanitized || areTokensEqual(tokens.value, sanitized)) {
      return false;
    }
    previousSnapshot.value = cloneTokens(tokens.value);
    tokens.value = sanitized;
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

  function applyWcagColorFix(pairId: WcagPairId): WcagPairFixOutcome | null {
    const result = wcagResults.value.find((item) => item.pairId === pairId);
    if (!result || result.passAA || !result.suggestedFixHex) {
      return null;
    }
    const target = WCAG_PAIR_TARGET_MAP[pairId];
    const next = cloneTokens(tokens.value);
    next.colors[target.key] = result.suggestedFixHex;
    if (!applyTokensSnapshot(next)) {
      return null;
    }
    return {
      pairId,
      kind: 'color',
      message: `已將${target.label}改為 ${result.suggestedFixHex}`,
      changedKeys: [target.key],
    };
  }

  function applyPrimaryTextModeFix(): WcagPairFixOutcome | null {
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
      message: `已將按鈕改為${mode === 'dark' ? '深字' : '白字'}（${ON_PRIMARY_HEX[mode]}）`,
    };
  }

  function applyDualBackgroundFix(
    polarity: DualBackgroundPolarity,
  ): DualBackgroundFixOutcome | null {
    const conflict = dualBackgroundConflict.value;
    if (!conflict) {
      return null;
    }
    const option = conflict.options.find((item) => item.polarity === polarity);
    if (!option) {
      return null;
    }
    const next = cloneTokens(tokens.value);
    next.colors = {
      ...next.colors,
      ...option.patch,
    };
    if (!applyTokensSnapshot(next)) {
      return null;
    }
    return {
      kind: 'dualBackground',
      polarity,
      changedKeys: option.changedKeys,
      message: formatDualBackgroundToastMessage(option),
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

  function applyResetToDefault(): boolean {
    return applyTokensSnapshot(createDefaultTokens());
  }

  return {
    tokens,
    previousSnapshot,
    onPrimaryHex,
    previewCssVars,
    previewSurfaceSemanticVars,
    wcagResults,
    dualBackgroundConflict,
    wcagPassCount,
    wcagFailCount,
    canUndo,
    isDefaultTokens,
    activePresetId,
    setColor,
    setRadiusPx,
    setFontSizeBasePx,
    applyTokensSnapshot,
    applyPreset,
    applyWcagColorFix,
    applyPrimaryTextModeFix,
    applyDualBackgroundFix,
    undoLastApply,
    clearUndoSnapshot,
    resetToDefault,
    applyResetToDefault,
  };
});
