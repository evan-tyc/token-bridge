import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { createDefaultTokens, FONT_SIZE_RANGE, RADIUS_RANGE } from '@/constants/tokens';
import type { DesignTokenConfig, TokenColorKey } from '@/types/tokens';
import { normalizeHexColor } from '@/utils/color';
import { resolveOnPrimaryHex, toPreviewCssVars } from '@/utils/tokenExport';
import { evaluateWcagChecks } from '@/utils/wcag';

function clampInt(value: number, min: number, max: number): number | null {
  if (!Number.isFinite(value)) {
    return null;
  }
  const rounded = Math.round(value);
  return Math.min(max, Math.max(min, rounded));
}

/** TokenBridge 設計 Token 核心狀態管理 */
export const useTokenStore = defineStore('tokens', () => {
  const tokens = ref<DesignTokenConfig>(createDefaultTokens());

  const onPrimaryHex = computed(() => resolveOnPrimaryHex(tokens.value.primaryTextMode));
  const previewCssVars = computed(() => toPreviewCssVars(tokens.value));
  const wcagResults = computed(() => evaluateWcagChecks(tokens.value));
  const wcagPassCount = computed(() => wcagResults.value.filter((item) => item.passAA).length);

  function setColor(key: TokenColorKey, rawHex: string): boolean {
    const normalized = normalizeHexColor(rawHex);
    if (!normalized) {
      return false;
    }
    tokens.value.colors[key] = normalized;
    return true;
  }

  function setRadiusPx(value: number): void {
    const clamped = clampInt(value, RADIUS_RANGE.min, RADIUS_RANGE.max);
    if (clamped === null) {
      return;
    }
    tokens.value.radiusPx = clamped;
  }

  function setFontSizeBasePx(value: number): void {
    const clamped = clampInt(value, FONT_SIZE_RANGE.min, FONT_SIZE_RANGE.max);
    if (clamped === null) {
      return;
    }
    tokens.value.fontSizeBasePx = clamped;
  }

  function resetToDefault(): void {
    tokens.value = createDefaultTokens();
  }

  return {
    tokens,
    onPrimaryHex,
    previewCssVars,
    wcagResults,
    wcagPassCount,
    setColor,
    setRadiusPx,
    setFontSizeBasePx,
    resetToDefault,
  };
});
