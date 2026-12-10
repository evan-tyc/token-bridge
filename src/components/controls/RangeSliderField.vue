<script setup lang="ts">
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

function handleInput(event: Event): void {
  const target = event.target as HTMLInputElement;
  const parsed = Number(target.value);
  if (Number.isFinite(parsed)) {
    emit('update:modelValue', parsed);
  }
}
</script>

<template>
  <div class="space-y-1.5">
    <div class="flex items-center justify-between gap-2">
      <label :for="id" class="text-xs font-medium text-zinc-900">
        {{ props.label }}
      </label>
      <span class="w-14 text-right font-mono text-xs font-semibold text-zinc-900 tabular-nums">
        {{ props.modelValue }}{{ props.unit }}
      </span>
    </div>
    <input
      :id="id"
      type="range"
      class="console-slider w-full"
      :value="props.modelValue"
      :min="props.min"
      :max="props.max"
      :step="props.step"
      @input="handleInput"
    />
    <div class="flex justify-between font-mono text-[10px] text-zinc-500 tabular-nums">
      <span>{{ props.min }}{{ props.unit }}</span>
      <span>{{ props.max }}{{ props.unit }}</span>
    </div>
  </div>
</template>
