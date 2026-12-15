<script setup lang="ts">
import { Motion } from 'motion-v';
import { ref, useId } from 'vue';
import { FONT_SIZE_OPTIONS } from '@/constants/tokens';
import { SPRING_SEGMENT } from '@/utils/motion';

const props = withDefaults(
  defineProps<{
    id: string;
    label: string;
    modelValue: number;
    options?: readonly number[];
  }>(),
  {
    options: () => FONT_SIZE_OPTIONS,
  },
);

const emit = defineEmits<{
  'update:modelValue': [value: number];
}>();

const optionRefs = ref<Array<HTMLButtonElement | null>>([]);
const pillLayoutId = `font-size-segmented-${useId()}`;

function setOptionRef(index: number, el: unknown): void {
  optionRefs.value[index] = el instanceof HTMLButtonElement ? el : null;
}

function selectByIndex(index: number): void {
  const option = props.options[index];
  if (option === undefined) {
    return;
  }
  emit('update:modelValue', option);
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
    class="space-y-2 border border-zinc-300 bg-white px-3 py-2.5 dark:border-gorilla-border dark:bg-gorilla-recess"
  >
    <div class="flex items-center justify-between gap-2">
      <span
        :id="`${props.id}-label`"
        class="text-[13px] font-medium text-zinc-900 dark:text-zinc-100"
      >
        {{ props.label }}
      </span>
      <span
        class="w-12 text-right font-mono text-[13px] font-semibold text-zinc-900 tabular-nums dark:text-zinc-100"
      >
        {{ props.modelValue }}px
      </span>
    </div>

    <div
      role="radiogroup"
      :aria-labelledby="`${props.id}-label`"
      class="isolate grid grid-cols-5 border border-zinc-300 bg-white dark:border-gorilla-border-strong dark:bg-gorilla"
    >
      <button
        v-for="(option, index) in props.options"
        :key="option"
        :ref="(el) => setOptionRef(index, el)"
        type="button"
        role="radio"
        :aria-checked="option === props.modelValue"
        :aria-label="`${option} px`"
        :tabindex="option === props.modelValue ? 0 : -1"
        class="relative min-h-10 cursor-pointer overflow-hidden font-mono text-[13px] font-medium tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-zinc-900 dark:focus-visible:outline-lava"
        :class="[
          index > 0 ? 'border-l border-zinc-300 dark:border-gorilla-border-strong' : '',
          option === props.modelValue
            ? 'text-white focus-visible:outline-white dark:text-lava-ink dark:focus-visible:outline-lava-ink'
            : 'text-zinc-800 hover:bg-zinc-100/80 dark:text-zinc-200 dark:hover:bg-gorilla-hover/80',
        ]"
        @click="selectByIndex(index)"
        @keydown="handleKeydown($event, index)"
      >
        <Motion
          v-if="option === props.modelValue"
          as="span"
          :layout-id="pillLayoutId"
          :transition="SPRING_SEGMENT"
          data-testid="segmented-active-pill"
          aria-hidden="true"
          class="pointer-events-none absolute inset-0 z-0 bg-zinc-900 dark:bg-lava"
        />
        <span class="relative z-10">{{ option }}</span>
      </button>
    </div>
  </div>
</template>
