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
  <section :aria-labelledby="props.headingId" class="px-4 py-2.5">
    <div class="mb-2 flex items-center justify-between gap-2">
      <h2 :id="props.headingId" class="text-xs font-semibold tracking-wide text-zinc-900">
        基準色卡
      </h2>
      <span class="font-mono text-[11px] text-zinc-500">SWATCHES · 03</span>
    </div>

    <div class="grid grid-cols-3 gap-1.5">
      <button
        v-for="preset in props.presets"
        :key="preset.id"
        type="button"
        :data-testid="`preset-swatch-${preset.id}`"
        :aria-pressed="props.activePresetId === preset.id"
        class="inline-flex min-h-[34px] cursor-pointer items-center justify-center gap-1.5 border border-zinc-900 px-2 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
        :class="
          props.activePresetId === preset.id
            ? 'bg-zinc-900 text-white'
            : 'bg-white text-zinc-900 hover:bg-zinc-100'
        "
        @click="emit('select', preset.id)"
      >
        <span class="inline-flex shrink-0 items-center -space-x-1" aria-hidden="true">
          <span
            class="h-2.5 w-2.5 rounded-full border"
            :class="props.activePresetId === preset.id ? 'border-white/70' : 'border-zinc-900/30'"
            :style="{ backgroundColor: preset.colors.primary }"
          />
          <span
            class="h-2.5 w-2.5 rounded-full border"
            :class="props.activePresetId === preset.id ? 'border-white/70' : 'border-zinc-900/30'"
            :style="{ backgroundColor: preset.colors.secondary }"
          />
        </span>
        <span class="truncate font-mono text-[11px] tracking-tight">{{ preset.label }}</span>
      </button>
    </div>
  </section>
</template>
