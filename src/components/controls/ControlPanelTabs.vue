<script setup lang="ts">
import { useId } from 'vue';
import ActivePill from '@/components/common/ActivePill.vue';
import type { WorkbenchControlTab } from '@/types/tokens';
import { resolveRovingIndex, setButtonRef } from '@/utils/rovingFocus';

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

const tabRefs: Array<HTMLButtonElement | null> = [];
const pillLayoutId = `control-panel-tabs-${useId()}`;

const scopedId = (base: string): string => (props.idPrefix ? `${props.idPrefix}-${base}` : base);

function handleKeydown(event: KeyboardEvent, currentIndex: number): void {
  const nextIndex = resolveRovingIndex(event, currentIndex, TAB_ITEMS.length);
  const item = nextIndex !== null ? TAB_ITEMS[nextIndex] : undefined;
  if (!item || nextIndex === null) {
    return;
  }
  event.preventDefault();
  emit('update:modelValue', item.id);
  tabRefs[nextIndex]?.focus();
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
      :ref="(el) => setButtonRef(tabRefs, index, el)"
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
      <ActivePill v-if="props.modelValue === tab.id" :layout-id="pillLayoutId" />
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
