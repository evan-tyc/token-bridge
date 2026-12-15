<script setup lang="ts" generic="T extends string | number">
import { Motion } from 'motion-v';
import { ref, useId } from 'vue';
import type { SegmentedOption } from '@/types/tokens';
import { SPRING_SEGMENT } from '@/utils/motion';

const props = withDefaults(
  defineProps<{
    options: readonly SegmentedOption<T>[];
    modelValue: T;
    labelledby: string;
    testIdPrefix: string;
    mono?: boolean;
  }>(),
  {
    mono: false,
  },
);

const emit = defineEmits<{
  'update:modelValue': [value: T];
}>();

const optionRefs = ref<Array<HTMLButtonElement | null>>([]);
const pillLayoutId = `preview-sim-segmented-${useId()}`;

function setOptionRef(index: number, el: unknown): void {
  optionRefs.value[index] = el instanceof HTMLButtonElement ? el : null;
}

function selectByIndex(index: number): void {
  const option = props.options[index];
  if (!option) {
    return;
  }
  emit('update:modelValue', option.value);
  optionRefs.value[index]?.focus();
}

function handleKeydown(event: KeyboardEvent, currentIndex: number): void {
  const count = props.options.length;
  if (count === 0) {
    return;
  }

  let nextIndex: number | null = null;

  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
    nextIndex = (currentIndex + 1) % count;
  } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
    nextIndex = (currentIndex - 1 + count) % count;
  } else if (event.key === 'Home') {
    nextIndex = 0;
  } else if (event.key === 'End') {
    nextIndex = count - 1;
  }

  if (nextIndex === null) {
    return;
  }

  event.preventDefault();
  selectByIndex(nextIndex);
}
</script>

<template>
  <div
    role="radiogroup"
    :aria-labelledby="props.labelledby"
    class="isolate inline-grid min-h-9 auto-cols-[1fr] grid-flow-col items-stretch border border-zinc-900 bg-white dark:border-gorilla-border-strong dark:bg-gorilla"
  >
    <button
      v-for="(option, index) in props.options"
      :key="String(option.value)"
      :ref="(el) => setOptionRef(index, el)"
      type="button"
      role="radio"
      :data-testid="`${props.testIdPrefix}-${String(option.value)}`"
      :aria-checked="option.value === props.modelValue"
      :tabindex="option.value === props.modelValue ? 0 : -1"
      :title="option.title"
      class="relative inline-flex h-full cursor-pointer items-center justify-center overflow-hidden px-1 py-1 text-center text-xs leading-tight font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-zinc-900 sm:px-2.5 dark:focus-visible:outline-lava"
      :class="[
        props.mono ? 'font-mono tabular-nums' : '',
        index > 0 ? 'border-l border-zinc-900 dark:border-gorilla-border-strong' : '',
        option.value === props.modelValue
          ? 'text-white focus-visible:outline-white dark:text-lava-ink dark:focus-visible:outline-lava-ink'
          : 'text-zinc-700 hover:bg-zinc-100/80 dark:text-zinc-200 dark:hover:bg-gorilla-hover/80',
      ]"
      @click="selectByIndex(index)"
      @keydown="handleKeydown($event, index)"
    >
      <Motion
        v-if="option.value === props.modelValue"
        as="span"
        :layout-id="pillLayoutId"
        :transition="SPRING_SEGMENT"
        data-testid="segmented-active-pill"
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 z-0 bg-zinc-900 dark:bg-lava"
      />
      <span class="relative z-10">{{ option.label }}</span>
    </button>
  </div>
</template>
