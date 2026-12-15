<script setup lang="ts">
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-vue-next';
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue';
import { useDialogA11y } from '@/composables/useDialogA11y';
import type { TourPlacement, TourStepConfig } from '@/constants/tour';
import { UI_BTN_OUTLINE_SM, UI_BTN_PRIMARY_SM } from '@/constants/uiClasses';
import { animateRectTo, enterModal, killTweens, leaveModal } from '@/utils/motion';

const props = withDefaults(
  defineProps<{
    open: boolean;
    steps: readonly TourStepConfig[];
    returnFocusEl?: HTMLElement | null;
    prepareStep?: (step: TourStepConfig) => Promise<void> | void;
  }>(),
  {
    returnFocusEl: null,
    prepareStep: undefined,
  },
);

const emit = defineEmits<{
  close: [];
  complete: [];
}>();

const CARD_WIDTH_PX = 320;
const CARD_ESTIMATED_HEIGHT_PX = 236;
const VIEWPORT_MARGIN_PX = 16;
const SPOTLIGHT_PADDING_PX = 6;
const POPOVER_GAP_PX = 14;

const maskId = `tour-mask-${useId()}`;
const currentIndex = ref(0);
const hasTarget = ref(false);
const dialogRef = ref<HTMLDivElement | null>(null);
const ringRef = ref<HTMLDivElement | null>(null);
const maskRectRef = ref<SVGRectElement | null>(null);
const nextButtonRef = ref<HTMLButtonElement | null>(null);
const closeButtonRef = ref<HTMLButtonElement | null>(null);

const spotlightRect = { x: 0, y: 0, width: 0, height: 0 };
const popoverPos = { left: VIEWPORT_MARGIN_PX, top: VIEWPORT_MARGIN_PX };

let isResizeBound = false;
let resizeRafId: number | null = null;
let syncRequestId = 0;
let isUnmounted = false;

const activeStep = computed<TourStepConfig | null>(() => props.steps[currentIndex.value] ?? null);
const isFirstStep = computed(() => currentIndex.value === 0);
const isLastStep = computed(() => currentIndex.value >= props.steps.length - 1);

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), Math.max(min, max));

function syncDomGeometry(): void {
  if (maskRectRef.value) {
    maskRectRef.value.setAttribute('x', String(spotlightRect.x));
    maskRectRef.value.setAttribute('y', String(spotlightRect.y));
    maskRectRef.value.setAttribute('width', String(spotlightRect.width));
    maskRectRef.value.setAttribute('height', String(spotlightRect.height));
  }
  if (ringRef.value) {
    ringRef.value.style.left = `${spotlightRect.x}px`;
    ringRef.value.style.top = `${spotlightRect.y}px`;
    ringRef.value.style.width = `${spotlightRect.width}px`;
    ringRef.value.style.height = `${spotlightRect.height}px`;
  }
  if (dialogRef.value) {
    dialogRef.value.style.left = `${popoverPos.left}px`;
    dialogRef.value.style.top = `${popoverPos.top}px`;
  }
}

function computeLayoutForStep(step: TourStepConfig) {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const cardWidth = Math.min(CARD_WIDTH_PX, Math.max(240, vw - VIEWPORT_MARGIN_PX * 2));
  const cardHeight = dialogRef.value?.offsetHeight || CARD_ESTIMATED_HEIGHT_PX;

  const targetEl =
    typeof document !== 'undefined'
      ? document.querySelector<HTMLElement>(step.targetSelector)
      : null;
  const rawRect = targetEl?.getBoundingClientRect();

  if (!targetEl || !rawRect || rawRect.width <= 0 || rawRect.height <= 0) {
    return {
      foundTarget: false,
      spot: { x: vw / 2, y: vh / 2, width: 0, height: 0 },
      card: {
        left: Math.round((vw - cardWidth) / 2),
        top: Math.round(
          clamp((vh - cardHeight) / 2, VIEWPORT_MARGIN_PX, vh - cardHeight - VIEWPORT_MARGIN_PX),
        ),
      },
    };
  }

  const x1 = clamp(rawRect.left - SPOTLIGHT_PADDING_PX, 8, vw - 8);
  const y1 = clamp(rawRect.top - SPOTLIGHT_PADDING_PX, 8, vh - 8);
  const x2 = clamp(rawRect.right + SPOTLIGHT_PADDING_PX, 8, vw - 8);
  const y2 = clamp(rawRect.bottom + SPOTLIGHT_PADDING_PX, 8, vh - 8);
  const spot = {
    x: Math.round(x1),
    y: Math.round(y1),
    width: Math.max(0, Math.round(x2 - x1)),
    height: Math.max(0, Math.round(y2 - y1)),
  };

  const placements: TourPlacement[] = [
    step.preferredPlacement,
    ...(['right', 'left', 'bottom', 'top'] as const).filter(
      (item) => item !== step.preferredPlacement,
    ),
  ];

  let left = spot.x;
  let top = spot.y - cardHeight - POPOVER_GAP_PX;
  for (const candidate of placements) {
    if (
      candidate === 'right' &&
      spot.x + spot.width + POPOVER_GAP_PX + cardWidth <= vw - VIEWPORT_MARGIN_PX
    ) {
      left = spot.x + spot.width + POPOVER_GAP_PX;
      top = spot.y;
      break;
    }
    if (candidate === 'left' && spot.x - POPOVER_GAP_PX - cardWidth >= VIEWPORT_MARGIN_PX) {
      left = spot.x - cardWidth - POPOVER_GAP_PX;
      top = spot.y;
      break;
    }
    if (
      candidate === 'bottom' &&
      spot.y + spot.height + POPOVER_GAP_PX + cardHeight <= vh - VIEWPORT_MARGIN_PX
    ) {
      left = spot.x + spot.width - cardWidth;
      top = spot.y + spot.height + POPOVER_GAP_PX;
      break;
    }
    if (candidate === 'top' && spot.y - POPOVER_GAP_PX - cardHeight >= VIEWPORT_MARGIN_PX) {
      left = spot.x;
      top = spot.y - cardHeight - POPOVER_GAP_PX;
      break;
    }
  }

  return {
    foundTarget: true,
    spot,
    card: {
      left: Math.round(clamp(left, VIEWPORT_MARGIN_PX, vw - cardWidth - VIEWPORT_MARGIN_PX)),
      top: Math.round(clamp(top, VIEWPORT_MARGIN_PX, vh - cardHeight - VIEWPORT_MARGIN_PX)),
    },
  };
}

async function syncStepPosition(index: number, options?: { animate?: boolean }): Promise<void> {
  const step = props.steps[index];
  if (!step || !props.open) {
    return;
  }
  const requestId = ++syncRequestId;
  await props.prepareStep?.(step);
  await nextTick();
  if (isUnmounted || !props.open || requestId !== syncRequestId || currentIndex.value !== index) {
    return;
  }

  const layout = computeLayoutForStep(step);
  const hadTarget = hasTarget.value;
  const canAnimateStep = Boolean(options?.animate && hadTarget && layout.foundTarget);
  hasTarget.value = layout.foundTarget;

  if (canAnimateStep) {
    animateRectTo(spotlightRect, layout.spot, {
      duration: 0.32,
      ease: 'power3.out',
      onUpdate: syncDomGeometry,
    });
    animateRectTo(popoverPos, layout.card, {
      duration: 0.32,
      ease: 'power3.out',
      onUpdate: syncDomGeometry,
    });
  } else {
    killTweens(spotlightRect);
    killTweens(popoverPos);
    Object.assign(spotlightRect, layout.spot);
    Object.assign(popoverPos, layout.card);
    if (!hadTarget && layout.foundTarget) {
      await nextTick();
      if (isUnmounted || !props.open || requestId !== syncRequestId) {
        return;
      }
    }
    syncDomGeometry();
  }
}

function handlePrev(): void {
  if (!isFirstStep.value) {
    currentIndex.value -= 1;
  }
}

function handleNext(): void {
  if (isLastStep.value) {
    emit('complete');
    return;
  }
  currentIndex.value += 1;
}

function handleWindowResize(): void {
  if (!props.open || resizeRafId !== null) {
    return;
  }
  resizeRafId = window.requestAnimationFrame(() => {
    resizeRafId = null;
    if (props.open) {
      void syncStepPosition(currentIndex.value, { animate: false });
    }
  });
}

function unbindResize(): void {
  if (isResizeBound) {
    window.removeEventListener('resize', handleWindowResize);
    isResizeBound = false;
  }
  if (resizeRafId !== null) {
    window.cancelAnimationFrame(resizeRafId);
    resizeRafId = null;
  }
}

useDialogA11y({
  open: () => props.open,
  onCloseRequest: () => emit('close'),
  containerEl: () => dialogRef.value,
  returnFocusEl: () => props.returnFocusEl,
  onExtraKeydown: (event) => {
    if (event.key === 'ArrowRight' && !isLastStep.value) {
      event.preventDefault();
      handleNext();
    } else if (event.key === 'ArrowLeft' && !isFirstStep.value) {
      event.preventDefault();
      handlePrev();
    }
  },
  onOpen: async () => {
    currentIndex.value = 0;
    hasTarget.value = false;
    if (!isResizeBound) {
      window.addEventListener('resize', handleWindowResize);
      isResizeBound = true;
    }
    await syncStepPosition(0, { animate: false });
    await nextTick();
    if (props.open) {
      (nextButtonRef.value ?? closeButtonRef.value)?.focus({ preventScroll: true });
    }
  },
  onClose: () => {
    syncRequestId += 1;
    killTweens(spotlightRect);
    killTweens(popoverPos);
    unbindResize();
  },
});

watch(currentIndex, (nextIdx) => {
  if (props.open) {
    void syncStepPosition(nextIdx, { animate: true });
  }
});

onBeforeUnmount(() => {
  isUnmounted = true;
  syncRequestId += 1;
  killTweens(spotlightRect);
  killTweens(popoverPos);
  unbindResize();
});
</script>

<template>
  <Transition :css="false" @enter="enterModal" @leave="leaveModal">
    <div
      v-if="props.open && activeStep"
      data-testid="tour-overlay"
      class="fixed inset-0 z-50 hidden lg:block"
    >
      <svg
        aria-hidden="true"
        class="pointer-events-auto fixed inset-0 h-full w-full"
        @click="emit('close')"
      >
        <defs>
          <mask :id="maskId">
            <rect width="100%" height="100%" fill="white" />
            <rect v-if="hasTarget" ref="maskRectRef" fill="black" />
          </mask>
        </defs>
        <rect width="100%" height="100%" fill="rgba(9, 9, 11, 0.62)" :mask="`url(#${maskId})`" />
      </svg>

      <div
        v-if="hasTarget"
        ref="ringRef"
        data-testid="tour-spotlight-ring"
        aria-hidden="true"
        class="pointer-events-none fixed border-2 border-brand shadow-[0_0_0_1px_rgba(255,255,255,0.75)] dark:shadow-[0_0_0_1px_rgba(24,24,27,0.9)]"
      />

      <div
        ref="dialogRef"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-step-title"
        aria-describedby="tour-step-description"
        data-testid="tour-dialog"
        class="fixed z-10 flex w-80 max-w-[calc(100vw-2rem)] flex-col border border-zinc-900 bg-white text-zinc-900 shadow-xl dark:border-gorilla-border-strong dark:bg-gorilla dark:text-zinc-100"
      >
        <div
          class="flex items-center justify-between gap-2 border-b border-zinc-900 bg-zinc-50 px-3.5 py-2.5 dark:border-gorilla-border-strong dark:bg-gorilla-recess"
        >
          <div class="flex items-center gap-2">
            <span
              class="bg-zinc-900 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-white dark:bg-lava dark:text-lava-ink"
            >
              {{ activeStep.stepNumber }}
            </span>
            <span
              data-testid="tour-step-counter"
              class="font-mono text-xs font-semibold text-zinc-600 tabular-nums dark:text-gorilla-muted"
            >
              步驟 {{ currentIndex + 1 }} / {{ props.steps.length }}
            </span>
          </div>

          <button
            ref="closeButtonRef"
            type="button"
            data-testid="tour-close-btn"
            aria-label="結束互動導覽"
            class="inline-flex h-7 w-7 cursor-pointer items-center justify-center border border-transparent text-zinc-600 transition-colors hover:border-zinc-900 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:text-gorilla-muted dark:hover:border-gorilla-border-strong dark:hover:text-zinc-100 dark:focus-visible:outline-lava"
            @click="emit('close')"
          >
            <X class="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div class="space-y-2 p-3.5">
          <h3 id="tour-step-title" class="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {{ activeStep.title }}
          </h3>
          <p
            id="tour-step-description"
            class="text-xs leading-relaxed text-zinc-700 dark:text-zinc-300"
          >
            {{ activeStep.description }}
          </p>
        </div>

        <div
          class="flex items-center justify-between gap-2 border-t border-zinc-200 px-3.5 py-2.5 dark:border-gorilla-divider"
        >
          <div class="flex items-center gap-1.5" aria-hidden="true">
            <span
              v-for="(step, idx) in props.steps"
              :key="step.id"
              class="h-1.5 transition-all"
              :class="
                idx === currentIndex
                  ? 'w-4 bg-zinc-900 dark:bg-lava'
                  : 'w-1.5 bg-zinc-300 dark:bg-gorilla-border-strong'
              "
            />
          </div>

          <div class="flex items-center gap-1.5">
            <button
              v-if="!isFirstStep"
              type="button"
              data-testid="tour-prev-btn"
              class="inline-flex h-8 cursor-pointer items-center gap-1 px-2.5 text-xs font-medium"
              :class="UI_BTN_OUTLINE_SM"
              @click="handlePrev"
            >
              <ArrowLeft class="h-3.5 w-3.5" aria-hidden="true" />
              <span>上一步</span>
            </button>

            <button
              ref="nextButtonRef"
              type="button"
              data-testid="tour-next-btn"
              class="inline-flex h-8 cursor-pointer items-center gap-1 px-3 text-xs font-medium"
              :class="UI_BTN_PRIMARY_SM"
              @click="handleNext"
            >
              <span>{{ isLastStep ? '完成導覽' : '下一步' }}</span>
              <Check v-if="isLastStep" class="h-3.5 w-3.5" aria-hidden="true" />
              <ArrowRight v-else class="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  </Transition>
</template>
