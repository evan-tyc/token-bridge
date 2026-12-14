<script setup lang="ts">
import { ChevronDown, ChevronUp, X } from 'lucide-vue-next';
import { AnimatePresence, Motion, type PanInfo, useDragControls } from 'motion-v';
import { nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { SPRING_DRAWER } from '@/utils/motion';
import { scrollElementInsideContainer } from '@/utils/scroll';

const BADGE_TONE_CLASS_MAP: Record<'success' | 'danger' | 'neutral', string> = {
  danger: 'bg-red-700 text-white dark:bg-red-600',
  success: 'bg-emerald-800 text-white dark:bg-emerald-700',
  neutral: 'bg-zinc-900 text-white dark:bg-lava dark:text-lava-ink',
};

const props = withDefaults(
  defineProps<{
    open: boolean;
    expanded: boolean;
    drawerId?: string;
    title?: string;
    badgeText?: string;
    badgeTone?: 'success' | 'danger' | 'neutral';
    disableEscape?: boolean;
    returnFocusEl?: HTMLElement | null;
    pendingScrollTargetId?: string | null;
  }>(),
  {
    drawerId: 'mobile-control-drawer',
    title: '調色與檢核',
    badgeText: undefined,
    badgeTone: 'neutral',
    disableEscape: false,
    returnFocusEl: null,
    pendingScrollTargetId: null,
  },
);

const emit = defineEmits<{
  close: [];
  'toggle-expand': [];
  'badge-click': [];
  'scroll-target-handled': [];
}>();

const expandButtonRef = ref<HTMLButtonElement | null>(null);
const scrollContainerRef = ref<HTMLDivElement | null>(null);
const dragControls = useDragControls();
let savedScrollTop = 0;
let pendingProgrammaticScrollTop: number | null = null;
let programmaticScrollTimer: ReturnType<typeof setTimeout> | null = null;
let previousFocused: HTMLElement | null = null;
let isKeydownBound = false;

function clearProgrammaticScrollGuard(): void {
  pendingProgrammaticScrollTop = null;
  if (programmaticScrollTimer !== null) {
    clearTimeout(programmaticScrollTimer);
    programmaticScrollTimer = null;
  }
}

function handleContentScroll(): void {
  const container = scrollContainerRef.value;
  if (!container) {
    return;
  }
  if (pendingProgrammaticScrollTop !== null) {
    if (Math.abs(container.scrollTop - pendingProgrammaticScrollTop) > 2) {
      return;
    }
    clearProgrammaticScrollGuard();
  }
  savedScrollTop = container.scrollTop;
}

function scrollToElementById(targetId: string, options?: { instant?: boolean }): boolean {
  const container = scrollContainerRef.value;
  if (!container) {
    return false;
  }
  const target = document.getElementById(targetId);
  if (!target || !container.contains(target)) {
    return false;
  }
  clearProgrammaticScrollGuard();
  const nextTop = scrollElementInsideContainer(container, target, 14, options);
  savedScrollTop = nextTop;
  if (!options?.instant) {
    pendingProgrammaticScrollTop = nextTop;
    programmaticScrollTimer = setTimeout(() => {
      clearProgrammaticScrollGuard();
    }, 450);
  }
  target.focus({ preventScroll: true });
  return true;
}

defineExpose({ scrollToElementById });

function handleWindowKeydown(event: KeyboardEvent): void {
  if (!props.disableEscape && event.key === 'Escape') {
    event.preventDefault();
    emit('close');
  }
}

function bindKeydown(): void {
  if (!isKeydownBound) {
    window.addEventListener('keydown', handleWindowKeydown);
    isKeydownBound = true;
  }
}

function unbindKeydown(): void {
  if (isKeydownBound) {
    window.removeEventListener('keydown', handleWindowKeydown);
    isKeydownBound = false;
  }
}

watch(
  [() => props.open, () => props.pendingScrollTargetId],
  async ([isOpen, pendingTargetId], prevTuple) => {
    const wasOpen = prevTuple?.[0] ?? false;
    const prevTargetId = prevTuple?.[1] ?? null;

    if (isOpen && !wasOpen) {
      previousFocused =
        props.returnFocusEl ??
        (document.activeElement instanceof HTMLElement ? document.activeElement : null);
      bindKeydown();
      await nextTick();
      if (!props.open) {
        return;
      }
      if (props.pendingScrollTargetId) {
        scrollToElementById(props.pendingScrollTargetId, { instant: true });
        emit('scroll-target-handled');
        return;
      }
      if (scrollContainerRef.value && savedScrollTop > 0) {
        scrollContainerRef.value.scrollTop = savedScrollTop;
      }
      expandButtonRef.value?.focus({ preventScroll: true });
    } else if (isOpen && wasOpen && pendingTargetId && pendingTargetId !== prevTargetId) {
      await nextTick();
      if (!props.open || !props.pendingScrollTargetId) {
        return;
      }
      scrollToElementById(props.pendingScrollTargetId);
      emit('scroll-target-handled');
    } else if (!isOpen && wasOpen) {
      unbindKeydown();
      clearProgrammaticScrollGuard();
      const target = props.returnFocusEl ?? previousFocused;
      previousFocused = null;
      await nextTick();
      if (!props.open) {
        target?.focus({ preventScroll: true });
      }
    }
  },
  { immediate: true },
);

function handleDragHandlePointerDown(event: PointerEvent): void {
  dragControls.start(event);
}

function handleDragEnd(_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo): void {
  if (info.offset.y > 70 || info.velocity.y > 420) {
    if (props.expanded) {
      emit('toggle-expand');
    } else {
      emit('close');
    }
    return;
  }
  if ((info.offset.y < -60 || info.velocity.y < -420) && !props.expanded) {
    emit('toggle-expand');
  }
}

onBeforeUnmount(() => {
  unbindKeydown();
  clearProgrammaticScrollGuard();
});
</script>

<template>
  <AnimatePresence>
    <Motion
      v-if="props.open"
      key="mobile-drawer-backdrop"
      data-testid="mobile-drawer-backdrop"
      aria-hidden="true"
      :initial="{ opacity: 0 }"
      :animate="{ opacity: 1 }"
      :exit="{ opacity: 0, pointerEvents: 'none' }"
      :transition="{ duration: 0.18, ease: 'easeOut' }"
      class="fixed inset-0 z-30 bg-zinc-950/35 backdrop-blur-[1px] lg:hidden"
      @click="emit('close')"
    />

    <Motion
      v-if="props.open"
      :id="props.drawerId"
      key="mobile-control-drawer"
      as="section"
      role="dialog"
      aria-modal="false"
      :aria-labelledby="`${props.drawerId}-title`"
      :data-testid="props.drawerId"
      :initial="{ y: '100%', scale: 0.96 }"
      :animate="{ y: 0, scale: 1 }"
      :exit="{ y: '100%', scale: 0.97, transition: { duration: 0.2, ease: 'easeIn' } }"
      :transition="SPRING_DRAWER"
      drag="y"
      :drag-controls="dragControls"
      :drag-listener="false"
      :drag-constraints="{ top: 0, bottom: 0 }"
      :drag-elastic="{ top: 0.14, bottom: 0.45 }"
      class="fixed inset-x-0 bottom-0 z-40 flex flex-col border-t-2 border-zinc-900 bg-white shadow-2xl transition-[height] duration-300 ease-[cubic-bezier(0.34,1.3,0.64,1)] motion-reduce:transition-none lg:hidden dark:border-lava dark:bg-gorilla"
      :class="props.expanded ? 'mobile-drawer-expanded' : 'mobile-drawer-half'"
      @drag-end="handleDragEnd"
    >
      <div
        data-testid="drawer-drag-handle"
        aria-hidden="true"
        class="flex shrink-0 cursor-grab touch-none items-center justify-center bg-zinc-50 pt-2 pb-1 active:cursor-grabbing dark:bg-gorilla-recess"
        @pointerdown="handleDragHandlePointerDown"
      >
        <span class="h-1 w-9 rounded-full bg-zinc-300 dark:bg-gorilla-border-strong" />
      </div>

      <div
        class="flex shrink-0 items-center justify-between gap-2 border-b border-zinc-900 bg-zinc-50 px-3.5 py-2 dark:border-gorilla-border-strong dark:bg-gorilla-recess"
      >
        <div class="flex min-w-0 items-center gap-2">
          <h2
            :id="`${props.drawerId}-title`"
            class="text-[13px] font-semibold tracking-wide text-zinc-900 dark:text-zinc-100"
          >
            {{ props.title }}
          </h2>
          <button
            v-if="props.badgeText"
            type="button"
            data-testid="drawer-badge"
            aria-label="跳至無障礙檢核"
            title="跳至無障礙檢核"
            class="inline-flex cursor-pointer items-center px-2 py-1 font-mono text-[11px] font-semibold tabular-nums transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:focus-visible:outline-lava"
            :class="BADGE_TONE_CLASS_MAP[props.badgeTone]"
            @click="emit('badge-click')"
          >
            {{ props.badgeText }}
          </button>
        </div>

        <div class="flex shrink-0 items-center gap-1.5">
          <button
            ref="expandButtonRef"
            type="button"
            data-testid="drawer-toggle-expand"
            :aria-expanded="props.expanded"
            :aria-label="
              props.expanded ? `收合${props.title}抽屜高度` : `展開${props.title}抽屜高度`
            "
            class="inline-flex h-9 cursor-pointer items-center gap-1 border border-zinc-900 bg-white px-3 font-mono text-xs font-medium text-zinc-900 transition-colors hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:border-gorilla-border-strong dark:bg-gorilla dark:text-zinc-100 dark:hover:bg-gorilla-hover dark:focus-visible:outline-lava"
            @click="emit('toggle-expand')"
          >
            <ChevronDown v-if="props.expanded" class="h-3.5 w-3.5" aria-hidden="true" />
            <ChevronUp v-else class="h-3.5 w-3.5" aria-hidden="true" />
            <span>{{ props.expanded ? '收合' : '展開' }}</span>
          </button>

          <button
            type="button"
            data-testid="drawer-close-button"
            :aria-label="`關閉${props.title}抽屜`"
            class="inline-flex h-9 w-9 cursor-pointer items-center justify-center border border-zinc-900 bg-white text-zinc-900 transition-colors hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:border-gorilla-border-strong dark:bg-gorilla dark:text-zinc-100 dark:hover:bg-gorilla-hover dark:focus-visible:outline-lava"
            @click="emit('close')"
          >
            <X class="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        ref="scrollContainerRef"
        class="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[calc(4rem+env(safe-area-inset-bottom,0px))]"
        @scroll="handleContentScroll"
        @wheel.passive="clearProgrammaticScrollGuard"
        @touchstart.passive="clearProgrammaticScrollGuard"
      >
        <slot />
      </div>
    </Motion>
  </AnimatePresence>
</template>
