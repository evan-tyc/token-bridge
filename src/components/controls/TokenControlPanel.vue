<script setup lang="ts">
import ColorHexInput from '@/components/controls/ColorHexInput.vue';
import RangeSliderField from '@/components/controls/RangeSliderField.vue';
import WcagCheckPanel from '@/components/controls/WcagCheckPanel.vue';
import { FONT_SIZE_RANGE, RADIUS_RANGE, TOKEN_COLOR_FIELDS } from '@/constants/tokens';
import { useTokenStore } from '@/stores/useTokenStore';

const tokenStore = useTokenStore();
</script>

<template>
  <div class="divide-y divide-zinc-900 bg-white text-zinc-900">
    <section aria-labelledby="section-colors-heading" class="p-4">
      <div class="mb-3 flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span class="bg-zinc-900 px-1.5 py-0.5 font-mono text-[11px] font-medium text-white">
            01
          </span>
          <h2 id="section-colors-heading" class="text-xs font-semibold tracking-wide text-zinc-900">
            色彩配置
          </h2>
        </div>
        <span class="font-mono text-[11px] text-zinc-500">6 TOKENS</span>
      </div>

      <div class="grid grid-cols-2 gap-2.5">
        <ColorHexInput
          v-for="field in TOKEN_COLOR_FIELDS"
          :id="`token-color-${field.key}`"
          :key="field.key"
          :label="field.label"
          :model-value="tokenStore.tokens.colors[field.key]"
          @update:model-value="(hex) => tokenStore.setColor(field.key, hex)"
        />
      </div>
    </section>

    <section aria-labelledby="section-scale-heading" class="p-4">
      <div class="mb-3 flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span class="bg-zinc-900 px-1.5 py-0.5 font-mono text-[11px] font-medium text-white">
            02
          </span>
          <h2 id="section-scale-heading" class="text-xs font-semibold tracking-wide text-zinc-900">
            圓角與字級
          </h2>
        </div>
        <span class="font-mono text-[11px] text-zinc-500">SCALE</span>
      </div>

      <div class="space-y-4">
        <RangeSliderField
          id="token-radius-px"
          label="元件圓角"
          :model-value="tokenStore.tokens.radiusPx"
          :min="RADIUS_RANGE.min"
          :max="RADIUS_RANGE.max"
          :step="RADIUS_RANGE.step"
          @update:model-value="tokenStore.setRadiusPx"
        />

        <RangeSliderField
          id="token-font-size-base-px"
          label="基準字級"
          :model-value="tokenStore.tokens.fontSizeBasePx"
          :min="FONT_SIZE_RANGE.min"
          :max="FONT_SIZE_RANGE.max"
          :step="FONT_SIZE_RANGE.step"
          @update:model-value="tokenStore.setFontSizeBasePx"
        />
      </div>
    </section>

    <WcagCheckPanel :results="tokenStore.wcagResults" :pass-count="tokenStore.wcagPassCount" />
  </div>
</template>
