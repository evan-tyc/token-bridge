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

function handleInput(event: Event): void {
  const target = event.target as HTMLInputElement;
  const parsed = Number(target.value);
  if (Number.isFinite(parsed)) {
    emit('update:modelValue', parsed);
  }
}
</script>

<template>
  <div class="space-y-1.5 border border-zinc-300 bg-white px-3 py-2.5">
    <div class="flex items-center justify-between gap-2">
      <label :for="id" class="text-[13px] font-medium text-zinc-900">
        {{ props.label }}
      </label>
      <div class="flex items-center gap-2">
        <span
          class="h-4 w-4 border-2 border-zinc-900 bg-zinc-100"
          :style="{ borderRadius: `${Math.min(props.modelValue, 8)}px` }"
          aria-hidden="true"
        />
        <span
          class="w-12 text-right font-mono text-[13px] font-semibold text-zinc-900 tabular-nums"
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
    <div class="flex justify-between font-mono text-xs leading-none text-zinc-500 tabular-nums">
      <span>{{ props.min }}{{ props.unit }}</span>
      <span>{{ props.max }}{{ props.unit }}</span>
    </div>
  </div>
</template>
