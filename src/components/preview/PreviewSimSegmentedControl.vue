<script setup lang="ts" generic="T extends string | number">
import { useId } from 'vue';
import ActivePill from '@/components/common/ActivePill.vue';
import type { SegmentedOption } from '@/types/tokens';
import { resolveRovingIndex, setButtonRef } from '@/utils/rovingFocus';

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

const optionRefs: Array<HTMLButtonElement | null> = [];
const pillLayoutId = `preview-sim-segmented-${useId()}`;

function selectByIndex(index: number): void {
  const option = props.options[index];
  if (!option) {
    return;
  }
  emit('update:modelValue', option.value);
  optionRefs[index]?.focus();
}

function handleKeydown(event: KeyboardEvent, currentIndex: number): void {
  const nextIndex = resolveRovingIndex(event, currentIndex, props.options.length);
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
      :ref="(el) => setButtonRef(optionRefs, index, el)"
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
      <ActivePill v-if="option.value === props.modelValue" :layout-id="pillLayoutId" />
      <span class="relative z-10">{{ option.label }}</span>
    </button>
  </div>
</template>
