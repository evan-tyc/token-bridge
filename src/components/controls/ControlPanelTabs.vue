<script setup lang="ts">
import { Motion } from 'motion-v';
import { ref, useId } from 'vue';
import type { WorkbenchControlTab } from '@/types/tokens';
import { SPRING_SEGMENT } from '@/utils/motion';

const TAB_ITEMS: ReadonlyArray<{ id: WorkbenchControlTab; label: string }> = [
  { id: 'controls', label: '調色與檢核' },
  { id: 'bookmarks', label: '配色書籤' },
];

const props = withDefaults(
  defineProps<{
    modelValue: WorkbenchControlTab;
    bookmarkCount: number;
    idPrefix?: string;
    testIdPrefix?: string;
  }>(),
  {
    idPrefix: '',
    testIdPrefix: 'sidebar-tab',
  },
);

const emit = defineEmits<{
  'update:modelValue': [tab: WorkbenchControlTab];
}>();

const tabRefs = ref<Array<HTMLButtonElement | null>>([]);
const pillLayoutId = `control-panel-tabs-${useId()}`;

function scopedId(base: string): string {
  return props.idPrefix ? `${props.idPrefix}-${base}` : base;
}

function setTabRef(index: number, el: unknown): void {
  tabRefs.value[index] = el instanceof HTMLButtonElement ? el : null;
}

function selectTab(index: number): void {
  const item = TAB_ITEMS[index];
  if (!item) {
    return;
  }
  emit('update:modelValue', item.id);
  tabRefs.value[index]?.focus();
}

function handleKeydown(event: KeyboardEvent, currentIndex: number): void {
  let nextIndex: number | null = null;
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
    nextIndex = (currentIndex + 1) % TAB_ITEMS.length;
  } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
    nextIndex = (currentIndex - 1 + TAB_ITEMS.length) % TAB_ITEMS.length;
  } else if (event.key === 'Home') {
    nextIndex = 0;
  } else if (event.key === 'End') {
    nextIndex = TAB_ITEMS.length - 1;
  }

  if (nextIndex === null) {
    return;
  }
  event.preventDefault();
  selectTab(nextIndex);
}
</script>

<template>
  <div
    role="tablist"
    aria-label="工作台控制頁籤"
    class="isolate grid shrink-0 grid-cols-2 border-b border-zinc-900 bg-zinc-50 dark:border-gorilla-border-strong dark:bg-gorilla-recess"
  >
    <button
      v-for="(tab, index) in TAB_ITEMS"
      :id="scopedId(`tab-${tab.id}`)"
      :key="tab.id"
      :ref="(el) => setTabRef(index, el)"
      type="button"
      role="tab"
      :data-testid="`${props.testIdPrefix}-${tab.id}`"
      :aria-selected="props.modelValue === tab.id"
      :aria-controls="scopedId(`tabpanel-${tab.id}`)"
      :tabindex="props.modelValue === tab.id ? 0 : -1"
      class="relative inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 overflow-hidden px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-zinc-900 dark:focus-visible:outline-lava"
      :class="[
        index > 0 ? 'border-l border-zinc-900 dark:border-gorilla-border-strong' : '',
        props.modelValue === tab.id
          ? 'text-white focus-visible:outline-white dark:text-lava-ink dark:focus-visible:outline-lava-ink'
          : 'text-zinc-700 hover:bg-zinc-100/80 dark:text-zinc-200 dark:hover:bg-gorilla-hover/80',
      ]"
      @click="emit('update:modelValue', tab.id)"
      @keydown="handleKeydown($event, index)"
    >
      <Motion
        v-if="props.modelValue === tab.id"
        as="span"
        :layout-id="pillLayoutId"
        :transition="SPRING_SEGMENT"
        data-testid="segmented-active-pill"
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 z-0 bg-zinc-900 dark:bg-lava"
      />
      <span class="relative z-10 inline-flex items-center gap-1.5">
        <span>{{ tab.label }}</span>
        <span
          v-if="tab.id === 'bookmarks'"
          class="inline-flex min-w-4 items-center justify-center px-1 font-mono text-[10px] leading-4 tabular-nums"
          :class="
            props.modelValue === tab.id
              ? 'bg-white text-zinc-900 dark:bg-lava-ink dark:text-lava'
              : 'bg-zinc-200 text-zinc-800 dark:bg-gorilla-hover dark:text-zinc-200'
          "
        >
          {{ props.bookmarkCount }}
        </span>
      </span>
    </button>
  </div>
</template>
