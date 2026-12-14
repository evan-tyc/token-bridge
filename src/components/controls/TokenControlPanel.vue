<script setup lang="ts">
import { RotateCcw } from 'lucide-vue-next';
import { computed, ref } from 'vue';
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
import { useTokenStore } from '@/stores/useTokenStore';
import type {
  DualBackgroundPolarity,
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

function snapshotWcagState(): {
  prevRatios: Record<WcagPairId, number>;
  prevPassAA: Record<WcagPairId, boolean>;
} {
  const prevRatios = {} as Record<WcagPairId, number>;
  const prevPassAA = {} as Record<WcagPairId, boolean>;
  for (const item of tokenStore.wcagResults) {
    prevRatios[item.pairId] = item.ratio;
    prevPassAA[item.pairId] = item.passAA;
  }
  return { prevRatios, prevPassAA };
}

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

function scopedId(base: string): string {
  return props.idPrefix ? `${props.idPrefix}-${base}` : base;
}

function handleSelectPreset(presetId: TokenPresetId): void {
  const applied = tokenStore.applyPreset(presetId);
  if (applied) {
    emit('preset-applied', applied);
  }
}

function handleApplyColorFix(pairId: WcagPairId): void {
  const snapshot = snapshotWcagState();
  const outcome = tokenStore.applyWcagColorFix(pairId);
  if (outcome) {
    fixAnimationNonce += 1;
    wcagFixAnimation.value = { nonce: fixAnimationNonce, ...snapshot };
    emit('wcag-fixed', outcome);
  }
}

function handleApplyPrimaryTextMode(): void {
  const snapshot = snapshotWcagState();
  const outcome = tokenStore.applyPrimaryTextModeFix();
  if (outcome) {
    fixAnimationNonce += 1;
    wcagFixAnimation.value = { nonce: fixAnimationNonce, ...snapshot };
    emit('wcag-fixed', outcome);
  }
}

function handleApplyDualBgFix(polarity: DualBackgroundPolarity): void {
  const snapshot = snapshotWcagState();
  const outcome = tokenStore.applyDualBackgroundFix(polarity);
  if (outcome) {
    fixAnimationNonce += 1;
    wcagFixAnimation.value = { nonce: fixAnimationNonce, ...snapshot };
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
              ? 'cursor-pointer border-zinc-900 bg-white text-zinc-900 hover:bg-zinc-100 dark:border-gorilla-border-strong dark:bg-gorilla-recess dark:text-zinc-100 dark:hover:bg-gorilla-hover'
              : 'cursor-not-allowed border-zinc-300 bg-zinc-50 text-zinc-400 dark:border-gorilla-divider dark:bg-gorilla-disabled dark:text-zinc-500'
          "
          @click="emit('reset')"
        >
          <RotateCcw class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>重設為預設色票與設定</span>
        </button>
      </div>

      <section :aria-labelledby="scopedId('section-colors-heading')" class="@container px-4 py-3.5">
        <div class="mb-2.5 flex items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <span
              class="bg-zinc-900 px-1.5 py-0.5 font-mono text-xs font-semibold text-white dark:bg-lava dark:text-lava-ink"
            >
              01
            </span>
            <h2
              :id="scopedId('section-colors-heading')"
              class="text-sm font-semibold tracking-wide text-zinc-900 dark:text-zinc-100"
            >
              色彩配置
            </h2>
          </div>
          <span class="font-mono text-xs text-zinc-500 dark:text-gorilla-muted">6 TOKENS</span>
        </div>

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
      @apply-color-fix="handleApplyColorFix"
      @apply-primary-text-mode="handleApplyPrimaryTextMode"
      @apply-dual-bg-fix="handleApplyDualBgFix"
    />

    <section :aria-labelledby="scopedId('section-scale-heading')" class="px-4 py-3.5">
      <div class="mb-2.5 flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span
            class="bg-zinc-900 px-1.5 py-0.5 font-mono text-xs font-semibold text-white dark:bg-lava dark:text-lava-ink"
          >
            03
          </span>
          <h2
            :id="scopedId('section-scale-heading')"
            class="text-sm font-semibold tracking-wide text-zinc-900 dark:text-zinc-100"
          >
            圓角與字級
          </h2>
        </div>
        <span class="font-mono text-xs text-zinc-500 dark:text-gorilla-muted">SCALE</span>
      </div>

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
