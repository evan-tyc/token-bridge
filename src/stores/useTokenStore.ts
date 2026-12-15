import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import {
  cloneTokens,
  createDefaultTokens,
  FONT_SIZE_RANGE,
  ON_PRIMARY_HEX,
  RADIUS_RANGE,
  TOKEN_COLOR_FIELDS,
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
  TokenFontFamilyId,
  TokenHistoryEntry,
  TokenHistoryStepOutcome,
  TokenPreset,
  TokenPresetId,
  TokenShadowElevation,
  TokenSpacingDensity,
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
import {
  evaluateDualBackgroundConflict,
  evaluateSurfaceSeparation,
  evaluateWcagChecks,
} from '@/utils/wcag';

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
    a.fontSizeBasePx === b.fontSizeBasePx &&
    a.fontFamily === b.fontFamily &&
    a.spacingDensity === b.spacingDensity &&
    a.shadowElevation === b.shadowElevation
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

const MAX_HISTORY_STEPS = 30;
const COALESCE_WINDOW_MS = 600;
const DEFAULT_TOKENS: Readonly<DesignTokenConfig> = createDefaultTokens();

const COLOR_LABEL_MAP = Object.fromEntries(
  TOKEN_COLOR_FIELDS.map((field) => [field.key, field.label]),
) as Record<TokenColorKey, string>;

/** TokenBridge 設計 Token 核心狀態管理 */
export const useTokenStore = defineStore('tokens', () => {
  const tokens = ref<DesignTokenConfig>(createDefaultTokens());
  const undoStack = ref<TokenHistoryEntry[]>([]);
  const redoStack = ref<TokenHistoryEntry[]>([]);
  const historyRevision = ref(0);

  const primaryColor = computed(() => tokens.value.colors.primary);
  const backgroundColor = computed(() => tokens.value.colors.background);
  const surfaceColor = computed(() => tokens.value.colors.surface);
  const textPrimaryColor = computed(() => tokens.value.colors.textPrimary);
  const textMutedColor = computed(() => tokens.value.colors.textMuted);
  const primaryTextMode = computed(() => tokens.value.primaryTextMode);
  const shadowElevation = computed(() => tokens.value.shadowElevation);

  const onPrimaryHex = computed(() => resolveOnPrimaryHex(primaryTextMode.value));
  const previewCssVars = computed(() => toPreviewCssVars(tokens.value));
  const previewSurfaceSemanticVars = computed(() =>
    toPreviewSurfaceSemanticVars(surfaceColor.value),
  );
  const wcagResults = computed(() =>
    evaluateWcagChecks({
      ...DEFAULT_TOKENS,
      primaryTextMode: primaryTextMode.value,
      colors: {
        primary: primaryColor.value,
        secondary: DEFAULT_TOKENS.colors.secondary,
        background: backgroundColor.value,
        surface: surfaceColor.value,
        textPrimary: textPrimaryColor.value,
        textMuted: textMutedColor.value,
      },
    }),
  );
  const surfaceSeparationWarning = computed(() =>
    evaluateSurfaceSeparation({
      ...DEFAULT_TOKENS,
      shadowElevation: shadowElevation.value,
      colors: {
        ...DEFAULT_TOKENS.colors,
        background: backgroundColor.value,
        surface: surfaceColor.value,
      },
    }),
  );
  const dualBackgroundConflict = computed<DualBackgroundConflict | null>(() =>
    evaluateDualBackgroundConflict({
      ...DEFAULT_TOKENS,
      colors: {
        ...DEFAULT_TOKENS.colors,
        background: backgroundColor.value,
        surface: surfaceColor.value,
        textPrimary: textPrimaryColor.value,
        textMuted: textMutedColor.value,
      },
    }),
  );
  const wcagPassCount = computed(() => wcagResults.value.filter((item) => item.passAA).length);
  const wcagFailCount = computed(() => wcagResults.value.length - wcagPassCount.value);
  const canUndo = computed(() => undoStack.value.length > 0);
  const canRedo = computed(() => redoStack.value.length > 0);
  const nextUndoLabel = computed<string | null>(() => undoStack.value.at(-1)?.label ?? null);
  const nextRedoLabel = computed<string | null>(() => redoStack.value.at(-1)?.label ?? null);
  const previousSnapshot = computed<DesignTokenConfig | null>(
    () => undoStack.value.at(-1)?.snapshot ?? null,
  );
  const isDefaultTokens = computed(() => areTokensEqual(tokens.value, DEFAULT_TOKENS));

  const activePresetId = computed<TokenPresetId | null>(() => {
    const current = tokens.value;
    const matched = TOKEN_PRESETS.find(
      (preset) =>
        areColorsEqual(current.colors, preset.colors) &&
        current.primaryTextMode === preset.primaryTextMode &&
        current.radiusPx === preset.radiusPx &&
        current.fontFamily === preset.fontFamily &&
        current.spacingDensity === preset.spacingDensity &&
        current.shadowElevation === preset.shadowElevation,
    );
    return matched ? matched.id : null;
  });

  function commitTokens(
    next: DesignTokenConfig,
    label: string,
    options?: { coalesceKey?: string },
  ): boolean {
    const sanitized = sanitizeTokenConfig(next);
    if (!sanitized || areTokensEqual(tokens.value, sanitized)) {
      return false;
    }

    const now = Date.now();
    const top = undoStack.value.at(-1);

    if (
      options?.coalesceKey &&
      top &&
      top.coalesceKey === options.coalesceKey &&
      now - top.timestamp <= COALESCE_WINDOW_MS
    ) {
      if (areTokensEqual(sanitized, top.snapshot)) {
        undoStack.value.pop();
      } else {
        top.timestamp = now;
        top.label = label;
      }
    } else {
      undoStack.value.push({
        snapshot: cloneTokens(tokens.value),
        label,
        coalesceKey: options?.coalesceKey,
        timestamp: now,
      });
      if (undoStack.value.length > MAX_HISTORY_STEPS) {
        undoStack.value.shift();
      }
    }

    redoStack.value = [];
    tokens.value = sanitized;
    historyRevision.value += 1;
    return true;
  }

  function setColor(key: TokenColorKey, rawHex: string): boolean {
    const normalized = normalizeHexColor(rawHex);
    if (!normalized) {
      return false;
    }
    if (tokens.value.colors[key] === normalized) {
      return true;
    }
    const next = cloneTokens(tokens.value);
    next.colors[key] = normalized;
    return commitTokens(next, `調整${COLOR_LABEL_MAP[key]}`, { coalesceKey: `color:${key}` });
  }

  function setRadiusPx(value: number): void {
    const clamped = clampTokenInt(value, RADIUS_RANGE.min, RADIUS_RANGE.max);
    if (clamped === null || clamped === tokens.value.radiusPx) {
      return;
    }
    const next = cloneTokens(tokens.value);
    next.radiusPx = clamped;
    commitTokens(next, '調整元件圓角', { coalesceKey: 'radius' });
  }

  function setFontSizeBasePx(value: number): void {
    const clamped = clampTokenInt(value, FONT_SIZE_RANGE.min, FONT_SIZE_RANGE.max);
    if (clamped === null || clamped === tokens.value.fontSizeBasePx) {
      return;
    }
    const next = cloneTokens(tokens.value);
    next.fontSizeBasePx = clamped;
    commitTokens(next, '調整基準字級', { coalesceKey: 'fontSize' });
  }

  function setFontFamily(value: TokenFontFamilyId): void {
    if (tokens.value.fontFamily === value) {
      return;
    }
    const next = cloneTokens(tokens.value);
    next.fontFamily = value;
    commitTokens(next, '調整預覽字體', { coalesceKey: 'fontFamily' });
  }

  function setSpacingDensity(value: TokenSpacingDensity): void {
    if (tokens.value.spacingDensity === value) {
      return;
    }
    const next = cloneTokens(tokens.value);
    next.spacingDensity = value;
    commitTokens(next, '調整間距密度', { coalesceKey: 'spacingDensity' });
  }

  function setShadowElevation(value: TokenShadowElevation): void {
    if (tokens.value.shadowElevation === value) {
      return;
    }
    const next = cloneTokens(tokens.value);
    next.shadowElevation = value;
    commitTokens(next, '調整表面材質', { coalesceKey: 'shadowElevation' });
  }

  function applyTokensSnapshot(next: DesignTokenConfig, label = '套用樣式快照'): boolean {
    return commitTokens(next, label);
  }

  /** 非歷史寫入地載入外部配色（例如 URL 分享連結進場），不寫入 Undo 堆疊亦不遞增 historyRevision */
  function hydrateTokens(next: DesignTokenConfig): boolean {
    const sanitized = sanitizeTokenConfig(next);
    if (!sanitized) {
      return false;
    }
    tokens.value = sanitized;
    clearHistory();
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
      fontFamily: preset.fontFamily,
      spacingDensity: preset.spacingDensity,
      shadowElevation: preset.shadowElevation,
    };
    const applied = commitTokens(next, `套用「${preset.label}」`);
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
    if (!commitTokens(next, `WCAG 修正${target.label}`)) {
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
    const actionLabel = mode === 'dark' ? '按鈕改為深字' : '按鈕改為白字';
    const next = cloneTokens(tokens.value);
    next.primaryTextMode = mode;
    if (!commitTokens(next, actionLabel)) {
      return null;
    }
    return {
      pairId: 'onPrimaryOnPrimary',
      kind: 'primaryTextMode',
      message: `已將${actionLabel}（${ON_PRIMARY_HEX[mode]}）`,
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
    const actionLabel = polarity === 'light' ? '統一淺底修正' : '統一深底修正';
    if (!commitTokens(next, actionLabel)) {
      return null;
    }
    return {
      kind: 'dualBackground',
      polarity,
      changedKeys: option.changedKeys,
      message: formatDualBackgroundToastMessage(option),
    };
  }

  function undo(): TokenHistoryStepOutcome | null {
    const entry = undoStack.value.pop();
    if (!entry) {
      return null;
    }
    redoStack.value.push({
      snapshot: cloneTokens(tokens.value),
      label: entry.label,
      timestamp: 0,
    });
    if (redoStack.value.length > MAX_HISTORY_STEPS) {
      redoStack.value.shift();
    }
    const nextTop = undoStack.value.at(-1);
    if (nextTop) {
      nextTop.coalesceKey = undefined;
    }
    tokens.value = cloneTokens(entry.snapshot);
    historyRevision.value += 1;
    return { label: entry.label };
  }

  function redo(): TokenHistoryStepOutcome | null {
    const entry = redoStack.value.pop();
    if (!entry) {
      return null;
    }
    undoStack.value.push({
      snapshot: cloneTokens(tokens.value),
      label: entry.label,
      coalesceKey: undefined,
      timestamp: 0,
    });
    if (undoStack.value.length > MAX_HISTORY_STEPS) {
      undoStack.value.shift();
    }
    tokens.value = cloneTokens(entry.snapshot);
    historyRevision.value += 1;
    return { label: entry.label };
  }

  function undoLastApply(): boolean {
    return undo() !== null;
  }

  function clearHistory(): void {
    undoStack.value = [];
    redoStack.value = [];
  }

  function clearUndoSnapshot(): void {
    clearHistory();
  }

  function resetToDefault(): void {
    tokens.value = createDefaultTokens();
    clearHistory();
    historyRevision.value += 1;
  }

  function applyResetToDefault(): boolean {
    return commitTokens(createDefaultTokens(), '重設預設值');
  }

  return {
    tokens,
    previousSnapshot,
    historyRevision,
    onPrimaryHex,
    previewCssVars,
    previewSurfaceSemanticVars,
    wcagResults,
    surfaceSeparationWarning,
    dualBackgroundConflict,
    wcagPassCount,
    wcagFailCount,
    canUndo,
    canRedo,
    nextUndoLabel,
    nextRedoLabel,
    isDefaultTokens,
    activePresetId,
    setColor,
    setRadiusPx,
    setFontSizeBasePx,
    setFontFamily,
    setSpacingDensity,
    setShadowElevation,
    applyTokensSnapshot,
    hydrateTokens,
    applyPreset,
    applyWcagColorFix,
    applyPrimaryTextModeFix,
    applyDualBackgroundFix,
    undo,
    redo,
    undoLastApply,
    clearHistory,
    clearUndoSnapshot,
    resetToDefault,
    applyResetToDefault,
  };
});
