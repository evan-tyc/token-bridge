<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(
  defineProps<{
    id: string;
    label: string;
    modelValue: number;
    min: number;
    max: number;
    step?: number;
    unit?: string;
  }>(),
  {
    step: 1,
    unit: 'px',
  },
);

const emit = defineEmits<{
  'update:modelValue': [value: number];
}>();

const progressPercent = computed(() => {
  const span = props.max - props.min;
  if (span <= 0) {
    return '0%';
  }
  const ratio = Math.min(1, Math.max(0, (props.modelValue - props.min) / span));
  return `${(ratio * 100).toFixed(2)}%`;
});

const clampedRadius = computed(() => Math.min(24, Math.max(0, props.modelValue)));

const cadArcPath = computed(() => {
  const r = clampedRadius.value;
  if (r <= 0) {
    return 'M 2 26 L 2 2 L 26 2';
  }
  return `M 2 26 L 2 ${2 + r} A ${r} ${r} 0 0 1 ${2 + r} 2 L 26 2`;
});

const cadFillPath = computed(() => `${cadArcPath.value} L 26 26 Z`);

function handleInput(event: Event): void {
  const target = event.target as HTMLInputElement;
  const parsed = Number(target.value);
  if (Number.isFinite(parsed)) {
    emit('update:modelValue', parsed);
  }
}
</script>

<template>
  <div
    class="space-y-1.5 border border-zinc-300 bg-white px-3 py-2.5 select-none dark:border-gorilla-border dark:bg-gorilla-recess"
  >
    <div class="flex items-center justify-between gap-2">
      <label :for="id" class="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
        {{ props.label }}
      </label>
      <div class="flex items-center gap-2.5">
        <svg
          data-testid="radius-cad-gauge"
          width="28"
          height="28"
          viewBox="0 0 28 28"
          class="shrink-0 overflow-visible"
          aria-hidden="true"
        >
          <path :d="cadFillPath" class="fill-zinc-100 dark:fill-gorilla-canvas" />
          <path
            d="M 2 26 L 2 2 L 26 2"
            fill="none"
            class="stroke-zinc-300 dark:stroke-gorilla-border-strong"
            stroke-width="1"
            stroke-dasharray="2 2"
          />
          <path
            data-testid="radius-cad-arc"
            :d="cadArcPath"
            fill="none"
            class="stroke-zinc-900 dark:stroke-lava"
            stroke-width="2"
            stroke-linecap="square"
          />
        </svg>
        <span
          class="w-11 text-right font-mono text-[13px] font-semibold text-zinc-900 tabular-nums dark:text-zinc-100"
        >
          {{ props.modelValue }}{{ props.unit }}
        </span>
      </div>
    </div>
    <input
      :id="id"
      type="range"
      class="console-slider w-full"
      :value="props.modelValue"
      :min="props.min"
      :max="props.max"
      :step="props.step"
      :style="{ '--slider-progress': progressPercent }"
      @input="handleInput"
    />
    <div
      class="flex justify-between font-mono text-xs leading-none text-zinc-500 tabular-nums dark:text-gorilla-muted"
    >
      <span>{{ props.min }}{{ props.unit }}</span>
      <span>{{ props.max }}{{ props.unit }}</span>
    </div>
  </div>
</template>
