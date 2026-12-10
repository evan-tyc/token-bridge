<script setup lang="ts">
import { ChevronDown, ChevronUp, X } from 'lucide-vue-next';
import { nextTick, onBeforeUnmount, ref, watch } from 'vue';

const props = withDefaults(
  defineProps<{
    open: boolean;
    expanded: boolean;
    failCount: number;
    disableEscape?: boolean;
    returnFocusEl?: HTMLElement | null;
  }>(),
  {
    disableEscape: false,
    returnFocusEl: null,
  },
);

const emit = defineEmits<{
  close: [];
  'toggle-expand': [];
}>();

const expandButtonRef = ref<HTMLButtonElement | null>(null);
let previousFocused: HTMLElement | null = null;

function handleWindowKeydown(event: KeyboardEvent): void {
  if (!props.disableEscape && event.key === 'Escape') {
    event.preventDefault();
    emit('close');
  }
}

watch(
  () => props.open,
  async (isOpen) => {
    if (isOpen) {
      previousFocused =
        props.returnFocusEl ??
        (document.activeElement instanceof HTMLElement ? document.activeElement : null);
      window.addEventListener('keydown', handleWindowKeydown);
      await nextTick();
      expandButtonRef.value?.focus();
    } else {
      window.removeEventListener('keydown', handleWindowKeydown);
      const target = props.returnFocusEl ?? previousFocused;
      previousFocused = null;
      await nextTick();
      target?.focus();
    }
  },
);

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleWindowKeydown);
});
</script>

<template>
  <section
    v-if="props.open"
    id="mobile-control-drawer"
    role="dialog"
    aria-modal="false"
    aria-labelledby="mobile-drawer-title"
    data-testid="mobile-control-drawer"
    class="fixed inset-x-0 bottom-0 z-50 flex flex-col border-t-2 border-zinc-900 bg-white shadow-2xl transition-[height] duration-200 lg:hidden"
    :class="props.expanded ? 'h-[85vh] h-[85dvh]' : 'h-[55vh] h-[55dvh]'"
  >
    <div
      class="flex shrink-0 items-center justify-between gap-2 border-b border-zinc-900 bg-zinc-50 px-3.5 py-2.5"
    >
      <div class="flex min-w-0 items-center gap-2">
        <h2 id="mobile-drawer-title" class="text-xs font-semibold tracking-wide text-zinc-900">
          調色與檢核
        </h2>
        <span
          data-testid="drawer-wcag-badge"
          class="inline-flex items-center px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums"
          :class="props.failCount > 0 ? 'bg-red-700 text-white' : 'bg-emerald-800 text-white'"
        >
          {{ props.failCount > 0 ? `${props.failCount} 項未通過` : '5/5 通過' }}
        </span>
      </div>

      <div class="flex shrink-0 items-center gap-1.5">
        <button
          ref="expandButtonRef"
          type="button"
          data-testid="drawer-toggle-expand"
          :aria-expanded="props.expanded"
          :aria-label="props.expanded ? '收合控制抽屜高度' : '展開控制抽屜高度'"
          class="inline-flex cursor-pointer items-center gap-1 border border-zinc-900 bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-zinc-900 transition-colors hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
          @click="emit('toggle-expand')"
        >
          <ChevronDown v-if="props.expanded" class="h-3.5 w-3.5" aria-hidden="true" />
          <ChevronUp v-else class="h-3.5 w-3.5" aria-hidden="true" />
          <span>{{ props.expanded ? '收合' : '展開' }}</span>
        </button>

        <button
          type="button"
          data-testid="drawer-close-button"
          aria-label="關閉調色與檢核抽屜"
          class="cursor-pointer border border-zinc-900 bg-white p-1.5 text-zinc-900 transition-colors hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
          @click="emit('close')"
        >
          <X class="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>

    <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-16">
      <slot />
    </div>
  </section>
</template>
