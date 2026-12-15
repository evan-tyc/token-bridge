<script setup lang="ts">
import { onBeforeUnmount } from 'vue';
import type { TokenPreset, TokenPresetId } from '@/types/tokens';
import { animatePresetCardScan, createMotionContext } from '@/utils/motion';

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

const buttonRefs = new Map<TokenPresetId, HTMLButtonElement>();
const motionCtx = createMotionContext();

function setButtonRef(presetId: TokenPresetId, el: unknown): void {
  if (el instanceof HTMLButtonElement) {
    buttonRefs.set(presetId, el);
  } else {
    buttonRefs.delete(presetId);
  }
}

function handleSelect(preset: TokenPreset): void {
  if (preset.id !== props.activePresetId) {
    motionCtx.add(() => {
      animatePresetCardScan(
        buttonRefs.get(preset.id) ?? null,
        preset.colors.primary,
        preset.colors.secondary,
      );
    });
  }
  emit('select', preset.id);
}

onBeforeUnmount(() => {
  motionCtx.revert();
  for (const el of buttonRefs.values()) {
    el.querySelectorAll('[data-motion-temp]').forEach((node) => node.remove());
  }
});
</script>

<template>
  <section :aria-labelledby="props.headingId" class="px-4 py-3.5">
    <div class="mb-2.5 flex h-6 items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <h2
          :id="props.headingId"
          class="text-sm font-semibold tracking-wide text-zinc-900 dark:text-zinc-100"
        >
          基準色卡
        </h2>
        <span
          v-if="props.activePresetId === null"
          class="inline-flex h-5 items-center border border-zinc-300 bg-zinc-50 px-1.5 text-[11px] leading-none font-medium text-zinc-600 dark:border-gorilla-border-strong dark:bg-gorilla-recess dark:text-zinc-300"
        >
          自訂
        </span>
      </div>
      <span class="font-mono text-xs text-zinc-500 dark:text-gorilla-muted">
        SWATCHES · {{ String(props.presets.length).padStart(2, '0') }}
      </span>
    </div>

    <div class="grid grid-cols-2 gap-2">
      <button
        v-for="preset in props.presets"
        :key="preset.id"
        :ref="(el) => setButtonRef(preset.id, el)"
        type="button"
        :data-testid="`preset-swatch-${preset.id}`"
        :aria-pressed="props.activePresetId === preset.id"
        :aria-label="`${preset.label} 起手色票`"
        :title="`${preset.label} · ${preset.tagline}`"
        class="group relative flex h-11 cursor-pointer flex-col overflow-hidden border text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:focus-visible:outline-lava"
        :class="
          props.activePresetId === preset.id
            ? 'border-zinc-300 bg-zinc-50/90 dark:border-lava dark:bg-gorilla-recess'
            : 'border-zinc-200 bg-white hover:border-zinc-400 hover:bg-zinc-50/60 dark:border-gorilla-border dark:bg-gorilla dark:hover:border-gorilla-border-strong dark:hover:bg-gorilla-hover'
        "
        @click="handleSelect(preset)"
      >
        <span class="flex flex-1 items-center gap-2 px-2.5 pb-1.5">
          <span
            data-testid="preset-code-badge"
            class="inline-flex h-5 w-5 shrink-0 items-center justify-center font-mono text-xs font-bold transition-colors"
            :class="
              props.activePresetId === preset.id
                ? 'bg-zinc-900 text-white dark:bg-lava dark:text-lava-ink'
                : 'bg-zinc-100 text-zinc-500 dark:bg-gorilla-recess dark:text-gorilla-muted'
            "
          >
            {{ preset.code }}
          </span>
          <span class="truncate text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">
            {{ preset.name }}
          </span>
        </span>
        <span
          class="pointer-events-none absolute inset-x-0 bottom-0 grid w-full grid-cols-10 transition-[height] duration-150 motion-reduce:transition-none"
          :class="props.activePresetId === preset.id ? 'h-1.5' : 'h-1 group-hover:h-1.5'"
          aria-hidden="true"
        >
          <span class="col-span-7" :style="{ backgroundColor: preset.colors.primary }" />
          <span class="col-span-3" :style="{ backgroundColor: preset.colors.secondary }" />
        </span>
      </button>
    </div>
  </section>
</template>
