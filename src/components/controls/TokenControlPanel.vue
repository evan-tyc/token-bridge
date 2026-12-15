<script setup lang="ts">
import { RotateCcw } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import SectionHeader from '@/components/common/SectionHeader.vue';
import AdvancedTokensPanel from '@/components/controls/AdvancedTokensPanel.vue';
import ColorHexInput from '@/components/controls/ColorHexInput.vue';
import FontSizeSegmentedControl from '@/components/controls/FontSizeSegmentedControl.vue';
import PresetSwatches from '@/components/controls/PresetSwatches.vue';
import RangeSliderField from '@/components/controls/RangeSliderField.vue';
import WcagCheckPanel from '@/components/controls/WcagCheckPanel.vue';
import {
  FONT_SIZE_OPTIONS,
  RADIUS_RANGE,
  TOKEN_COLOR_FIELDS,
  TOKEN_PRESETS,
} from '@/constants/tokens';
import { UI_BTN_OUTLINE_SM } from '@/constants/uiClasses';
import { useTokenStore } from '@/stores/useTokenStore';
import type {
  TokenColorKey,
  TokenPreset,
  TokenPresetId,
  WcagFixAnimationEvent,
  WcagFixOutcome,
  WcagPairId,
} from '@/types/tokens';

const PAIR_INVOLVED_KEYS: Record<WcagPairId, readonly TokenColorKey[]> = {
  textPrimaryOnBackground: ['textPrimary', 'background'],
  textPrimaryOnSurface: ['textPrimary', 'surface'],
  textMutedOnBackground: ['textMuted', 'background'],
  textMutedOnSurface: ['textMuted', 'surface'],
  onPrimaryOnPrimary: ['primary'],
};

const props = withDefaults(
  defineProps<{
    idPrefix?: string;
    highlightedKeys?: readonly TokenColorKey[];
    wcagAnchored?: boolean;
    showMobileReset?: boolean;
    canReset?: boolean;
  }>(),
  {
    idPrefix: '',
    highlightedKeys: () => [],
    wcagAnchored: false,
    showMobileReset: false,
    canReset: false,
  },
);

const emit = defineEmits<{
  'preset-applied': [preset: TokenPreset];
  'wcag-fixed': [outcome: WcagFixOutcome];
  reset: [];
}>();

const tokenStore = useTokenStore();
const wcagFixAnimation = ref<WcagFixAnimationEvent | null>(null);
let fixAnimationNonce = 0;

const failedColorKeys = computed<Set<TokenColorKey>>(() => {
  const keys = new Set<TokenColorKey>();
  for (const result of tokenStore.wcagResults) {
    if (!result.passAA) {
      for (const key of PAIR_INVOLVED_KEYS[result.pairId]) {
        keys.add(key);
      }
    }
  }
  return keys;
});

const scopedId = (base: string): string => (props.idPrefix ? `${props.idPrefix}-${base}` : base);

function handleSelectPreset(presetId: TokenPresetId): void {
  const applied = tokenStore.applyPreset(presetId);
  if (applied) {
    emit('preset-applied', applied);
  }
}

function runWcagFix(apply: () => WcagFixOutcome | null): void {
  const prevRatios = {} as Record<WcagPairId, number>;
  const prevPassAA = {} as Record<WcagPairId, boolean>;
  for (const item of tokenStore.wcagResults) {
    prevRatios[item.pairId] = item.ratio;
    prevPassAA[item.pairId] = item.passAA;
  }
  const outcome = apply();
  if (outcome) {
    fixAnimationNonce += 1;
    wcagFixAnimation.value = { nonce: fixAnimationNonce, prevRatios, prevPassAA };
    emit('wcag-fixed', outcome);
  }
}
</script>

<template>
  <div
    class="divide-y divide-zinc-200 bg-white text-zinc-900 dark:divide-gorilla-divider dark:bg-gorilla dark:text-zinc-100"
  >
    <div
      :data-tour-target="props.idPrefix ? undefined : 'colors'"
      class="divide-y divide-zinc-200 dark:divide-gorilla-divider"
    >
      <PresetSwatches
        :presets="TOKEN_PRESETS"
        :active-preset-id="tokenStore.activePresetId"
        :heading-id="scopedId('section-swatches-heading')"
        @select="handleSelectPreset"
      />

      <div v-if="props.showMobileReset" class="px-4 py-2.5 md:hidden">
        <button
          type="button"
          data-testid="mobile-reset-btn"
          :disabled="!props.canReset"
          title="重設為預設色票與設定"
          class="inline-flex h-9 w-full items-center justify-center gap-1.5 border text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:focus-visible:outline-lava"
          :class="
            props.canReset
              ? `cursor-pointer ${UI_BTN_OUTLINE_SM}`
              : 'cursor-not-allowed border-zinc-300 bg-zinc-50 text-zinc-400 dark:border-gorilla-divider dark:bg-gorilla-disabled dark:text-zinc-500'
          "
          @click="emit('reset')"
        >
          <RotateCcw class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>重設為預設色票與設定</span>
        </button>
      </div>

      <section :aria-labelledby="scopedId('section-colors-heading')" class="@container px-4 py-3.5">
        <SectionHeader
          step="01"
          title="色彩配置"
          :heading-id="scopedId('section-colors-heading')"
          meta="6 TOKENS"
          class="mb-2.5"
        />

        <div class="grid grid-cols-1 gap-2.5 @[20rem]:grid-cols-2 lg:grid-cols-2">
          <ColorHexInput
            v-for="field in TOKEN_COLOR_FIELDS"
            :id="scopedId(`token-color-${field.key}`)"
            :key="field.key"
            :label="field.label"
            :model-value="tokenStore.tokens.colors[field.key]"
            :highlighted="props.highlightedKeys.includes(field.key)"
            :has-wcag-warning="failedColorKeys.has(field.key)"
            @update:model-value="(hex) => tokenStore.setColor(field.key, hex)"
          />
        </div>
      </section>
    </div>

    <WcagCheckPanel
      :results="tokenStore.wcagResults"
      :pass-count="tokenStore.wcagPassCount"
      :dual-background-conflict="tokenStore.dualBackgroundConflict"
      :fix-animation="wcagFixAnimation"
      :id-prefix="props.idPrefix"
      :anchored="props.wcagAnchored"
      step-number="02"
      @apply-color-fix="(pairId) => runWcagFix(() => tokenStore.applyWcagColorFix(pairId))"
      @apply-primary-text-mode="() => runWcagFix(() => tokenStore.applyPrimaryTextModeFix())"
      @apply-dual-bg-fix="
        (polarity) => runWcagFix(() => tokenStore.applyDualBackgroundFix(polarity))
      "
    />

    <section :aria-labelledby="scopedId('section-scale-heading')" class="px-4 py-3.5">
      <SectionHeader
        step="03"
        title="圓角與字級"
        :heading-id="scopedId('section-scale-heading')"
        meta="SCALE"
        class="mb-2.5"
      />

      <div class="space-y-3">
        <RangeSliderField
          :id="scopedId('token-radius-px')"
          label="元件圓角"
          :model-value="tokenStore.tokens.radiusPx"
          :min="RADIUS_RANGE.min"
          :max="RADIUS_RANGE.max"
          :step="RADIUS_RANGE.step"
          @update:model-value="tokenStore.setRadiusPx"
        />

        <FontSizeSegmentedControl
          :id="scopedId('token-font-size-base-px')"
          label="基準字級"
          :model-value="tokenStore.tokens.fontSizeBasePx"
          :options="FONT_SIZE_OPTIONS"
          @update:model-value="tokenStore.setFontSizeBasePx"
        />
      </div>
    </section>

    <AdvancedTokensPanel :id-prefix="props.idPrefix" step-number="04" />
  </div>
</template>
