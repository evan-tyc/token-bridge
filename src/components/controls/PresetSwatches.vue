<script setup lang="ts">
import type { TokenPreset, TokenPresetId } from '@/types/tokens';

const props = withDefaults(
  defineProps<{
    presets: readonly TokenPreset[];
    activePresetId: TokenPresetId | null;
    headingId?: string;
  }>(),
  {
    headingId: 'section-swatches-heading',
  },
);

const emit = defineEmits<{
  select: [presetId: TokenPresetId];
}>();
</script>

<template>
  <section :aria-labelledby="props.headingId" class="px-4 py-3.5">
    <div class="mb-2.5 flex items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <h2 :id="props.headingId" class="text-sm font-semibold tracking-wide text-zinc-900">
          基準色卡
        </h2>
        <span
          v-if="props.activePresetId === null"
          class="border border-zinc-300 bg-zinc-50 px-1.5 py-0.5 text-[11px] font-medium text-zinc-600"
        >
          自訂
        </span>
      </div>
      <span class="font-mono text-xs text-zinc-500">SWATCHES · 03</span>
    </div>

    <div class="grid grid-cols-3 gap-2">
      <button
        v-for="preset in props.presets"
        :key="preset.id"
        type="button"
        :data-testid="`preset-swatch-${preset.id}`"
        :aria-pressed="props.activePresetId === preset.id"
        class="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 border px-2 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
        :class="
          props.activePresetId === preset.id
            ? 'border-zinc-900 bg-zinc-900 text-white'
            : 'border-zinc-300 bg-white text-zinc-900 hover:border-zinc-900 hover:bg-zinc-50'
        "
        @click="emit('select', preset.id)"
      >
        <span
          class="inline-flex h-3.5 w-6 shrink-0 overflow-hidden border"
          :class="props.activePresetId === preset.id ? 'border-white/70' : 'border-zinc-400'"
          aria-hidden="true"
        >
          <span class="h-full flex-1" :style="{ backgroundColor: preset.colors.background }" />
          <span class="h-full flex-1" :style="{ backgroundColor: preset.colors.primary }" />
          <span class="h-full flex-1" :style="{ backgroundColor: preset.colors.secondary }" />
        </span>
        <span class="truncate font-mono text-xs tracking-tight">{{ preset.label }}</span>
      </button>
    </div>
  </section>
</template>
