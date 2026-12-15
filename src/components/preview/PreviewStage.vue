<script setup lang="ts">
import { ChevronDown, Eye, Monitor, Smartphone } from 'lucide-vue-next';
import { Motion } from 'motion-v';
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue';
import PreviewEventCard from '@/components/preview/PreviewEventCard.vue';
import PreviewMiniForm from '@/components/preview/PreviewMiniForm.vue';
import PreviewNavbar from '@/components/preview/PreviewNavbar.vue';
import PreviewSimSegmentedControl from '@/components/preview/PreviewSimSegmentedControl.vue';
import PreviewStatusBanners from '@/components/preview/PreviewStatusBanners.vue';
import {
  DEUTERANOPIA_FILTER_ID,
  DEUTERANOPIA_MATRIX_VALUES,
  TEXT_ZOOM_OPTIONS,
  VISION_FILTER_OPTIONS,
} from '@/constants/a11ySimulation';
import { useTokenStore } from '@/stores/useTokenStore';
import type {
  PresetScanAnimationEvent,
  PreviewA11ySimulationState,
  ViewportPreview,
} from '@/types/tokens';
import {
  countActiveA11ySimulations,
  createDefaultA11ySimulation,
  resolveVisionFilterCss,
  resolveZoomedFontSizePx,
} from '@/utils/a11ySimulation';
import { ensureTokenFontLoaded } from '@/utils/fontLoader';
import {
  SPRING_SEGMENT,
  animateDeviceChassisMorph,
  animatePresetStageScan,
  clearMotionProps,
  killTweens,
  shouldAnimate,
} from '@/utils/motion';

const VIEWPORT_OPTIONS: ReadonlyArray<{
  id: ViewportPreview;
  label: string;
  icon: typeof Monitor;
}> = [
  { id: 'desktop', label: '桌機', icon: Monitor },
  { id: 'mobile', label: '手機', icon: Smartphone },
];

const props = withDefaults(
  defineProps<{
    presetScanEvent?: PresetScanAnimationEvent | null;
    suppressPresetScan?: boolean;
  }>(),
  {
    presetScanEvent: null,
    suppressPresetScan: false,
  },
);

const tokenStore = useTokenStore();
const viewport = ref<ViewportPreview>('desktop');
const viewportFrameRef = ref<HTMLDivElement | null>(null);
const optionRefs = ref<Array<HTMLButtonElement | null>>([]);
const viewportPillLayoutId = `preview-viewport-pill-${useId()}`;
let activeMorphTimeline: ReturnType<typeof animateDeviceChassisMorph> = null;
let activePresetScanTimeline: ReturnType<typeof animatePresetStageScan> = null;
let isUnmounted = false;
let lastScanNonce = 0;
let viewportSwitchSeq = 0;

const isSimPanelOpen = ref(false);
const simulation = ref<PreviewA11ySimulationState>(createDefaultA11ySimulation());
const simToggleRef = ref<HTMLButtonElement | null>(null);
const activeSimCount = computed(() => countActiveA11ySimulations(simulation.value));
const isHighTextZoom = computed(() => simulation.value.textZoom >= 150);
const visionFilterCss = computed(() => resolveVisionFilterCss(simulation.value.visionFilter));
const zoomedFontSizePx = computed(() =>
  resolveZoomedFontSizePx(tokenStore.tokens.fontSizeBasePx, simulation.value.textZoom),
);

watch(
  () => tokenStore.tokens.fontFamily,
  (fontId) => {
    ensureTokenFontLoaded(fontId);
  },
  { immediate: true },
);

watch(
  () => props.presetScanEvent?.nonce ?? 0,
  async (nonce) => {
    const scanEvent = props.presetScanEvent;
    if (!nonce || !scanEvent || props.suppressPresetScan || !shouldAnimate()) {
      return;
    }
    lastScanNonce = nonce;
    await nextTick();
    const frameEl = viewportFrameRef.value;
    if (isUnmounted || nonce !== lastScanNonce || props.suppressPresetScan || !frameEl) {
      return;
    }
    if (activePresetScanTimeline) {
      activePresetScanTimeline.kill();
      activePresetScanTimeline = null;
    }
    frameEl
      .querySelectorAll('[data-motion-temp="preset-stage-scan"]')
      .forEach((node) => node.remove());
    const itemEls = Array.from(
      frameEl.querySelectorAll<HTMLElement>(
        '[data-testid="preview-bg-header"], [data-preview-flip]',
      ),
    );
    activePresetScanTimeline = animatePresetStageScan(
      frameEl,
      itemEls,
      scanEvent.primaryHex,
      scanEvent.secondaryHex,
    );
  },
);

function toggleSimPanel(): void {
  isSimPanelOpen.value = !isSimPanelOpen.value;
}

function resetSimulation(): void {
  simulation.value = createDefaultA11ySimulation();
}

async function handleSimPanelEscape(event: KeyboardEvent): Promise<void> {
  event.stopPropagation();
  isSimPanelOpen.value = false;
  await nextTick();
  simToggleRef.value?.focus();
}

function setOptionRef(index: number, el: unknown): void {
  optionRefs.value[index] = el instanceof HTMLButtonElement ? el : null;
}

async function selectViewport(next: ViewportPreview, focusIndex?: number): Promise<void> {
  if (next === viewport.value) {
    if (focusIndex !== undefined) {
      optionRefs.value[focusIndex]?.focus();
    }
    return;
  }

  const isDesktop =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(min-width: 1024px)').matches;
  const frameEl = viewportFrameRef.value;

  if (!isDesktop || !frameEl || !shouldAnimate()) {
    viewport.value = next;
    if (focusIndex !== undefined) {
      optionRefs.value[focusIndex]?.focus();
    }
    return;
  }

  const cardEls = Array.from(frameEl.querySelectorAll<HTMLElement>('[data-preview-flip]'));
  const prevAccentEls = Array.from(frameEl.querySelectorAll<HTMLElement>('[data-preview-accent]'));
  if (activePresetScanTimeline) {
    activePresetScanTimeline.kill();
    activePresetScanTimeline = null;
    frameEl
      .querySelectorAll('[data-motion-temp="preset-stage-scan"]')
      .forEach((node) => node.remove());
  }
  if (activeMorphTimeline) {
    activeMorphTimeline.kill();
    activeMorphTimeline = null;
    clearMotionProps(frameEl, 'width,maxWidth,borderRadius,borderWidth,transform');
    clearMotionProps([...cardEls, ...prevAccentEls], 'transform,opacity');
  }

  const fromRect = frameEl.getBoundingClientRect();
  const computed =
    typeof window.getComputedStyle === 'function' ? window.getComputedStyle(frameEl) : null;
  const fromWidth = fromRect.width;
  const fromRadius = computed ? Number.parseFloat(computed.borderTopLeftRadius) || 0 : 0;
  const fromBorder = computed ? Number.parseFloat(computed.borderTopWidth) || 1 : 1;

  const seq = ++viewportSwitchSeq;
  viewport.value = next;
  if (focusIndex !== undefined) {
    optionRefs.value[focusIndex]?.focus();
  }

  await nextTick();
  if (isUnmounted || seq !== viewportSwitchSeq || !viewportFrameRef.value || fromWidth <= 0) {
    return;
  }

  const targetFrame = viewportFrameRef.value;
  const toWidth = targetFrame.getBoundingClientRect().width;
  if (toWidth <= 0) {
    return;
  }

  const nextCardEls = Array.from(targetFrame.querySelectorAll<HTMLElement>('[data-preview-flip]'));
  const nextAccentEls = Array.from(
    targetFrame.querySelectorAll<HTMLElement>('[data-preview-accent]'),
  );

  activeMorphTimeline = animateDeviceChassisMorph({
    frameEl: targetFrame,
    cardEls: nextCardEls,
    accentEls: nextAccentEls,
    fromWidth,
    toWidth,
    fromRadius,
    toRadius: next === 'mobile' ? 18 : 0,
    fromBorder,
    toBorder: next === 'mobile' ? 6 : 1,
    toMobile: next === 'mobile',
    onComplete: () => {
      activeMorphTimeline = null;
    },
  });
}

function handleViewportKeydown(event: KeyboardEvent, currentIndex: number): void {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
    return;
  }
  event.preventDefault();
  const nextIndex = currentIndex === 0 ? 1 : 0;
  const nextOption = VIEWPORT_OPTIONS[nextIndex];
  if (nextOption) {
    void selectViewport(nextOption.id, nextIndex);
  }
}

onBeforeUnmount(() => {
  isUnmounted = true;
  lastScanNonce += 1;
  viewportSwitchSeq += 1;
  if (activeMorphTimeline) {
    activeMorphTimeline.kill();
    activeMorphTimeline = null;
  }
  if (activePresetScanTimeline) {
    activePresetScanTimeline.kill();
    activePresetScanTimeline = null;
  }
  if (viewportFrameRef.value) {
    killTweens(viewportFrameRef.value);
    viewportFrameRef.value.querySelectorAll('[data-motion-temp]').forEach((node) => node.remove());
  }
});
</script>

<template>
  <div data-tour-target="preview" class="flex min-h-0 flex-1 flex-col">
    <svg
      aria-hidden="true"
      focusable="false"
      width="0"
      height="0"
      class="pointer-events-none absolute h-0 w-0 overflow-hidden"
    >
      <defs>
        <filter
          :id="DEUTERANOPIA_FILTER_ID"
          x="0"
          y="0"
          width="100%"
          height="100%"
          color-interpolation-filters="linearRGB"
        >
          <feColorMatrix type="matrix" :values="DEUTERANOPIA_MATRIX_VALUES" />
        </filter>
      </defs>
    </svg>

    <div
      class="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-zinc-900 bg-white px-4 py-2 sm:px-5 dark:border-gorilla-border-strong dark:bg-gorilla"
    >
      <div class="flex items-center gap-2">
        <span
          class="hidden font-mono text-xs font-medium text-zinc-700 lg:inline dark:text-zinc-300"
        >
          即時預覽 · {{ viewport === 'desktop' ? '桌機寬幅' : '手機 375px' }}
        </span>
        <span class="font-mono text-xs font-medium text-zinc-700 lg:hidden dark:text-zinc-300">
          即時預覽
        </span>
      </div>

      <div class="flex items-center gap-2">
        <button
          ref="simToggleRef"
          type="button"
          data-testid="a11y-sim-toggle"
          :aria-expanded="isSimPanelOpen"
          aria-controls="preview-a11y-sim-panel"
          class="inline-flex h-9 cursor-pointer items-center gap-1.5 border border-zinc-900 px-2.5 font-mono text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:border-gorilla-border-strong dark:focus-visible:outline-lava"
          :class="
            isSimPanelOpen
              ? 'bg-zinc-900 text-white dark:border-lava dark:bg-lava dark:text-lava-ink dark:focus-visible:outline-white'
              : 'bg-white text-zinc-900 hover:bg-zinc-100 dark:bg-gorilla-recess dark:text-zinc-100 dark:hover:bg-gorilla-hover'
          "
          @click="toggleSimPanel"
        >
          <Eye class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>無障礙模擬</span>
          <span
            v-if="activeSimCount > 0"
            data-testid="a11y-sim-active-count"
            class="inline-flex min-w-4 items-center justify-center px-1 font-mono text-[11px] leading-4 font-semibold tabular-nums"
            :class="
              isSimPanelOpen
                ? 'bg-white text-zinc-900 dark:bg-lava-ink dark:text-lava'
                : 'bg-zinc-900 text-white dark:bg-lava dark:text-lava-ink'
            "
          >
            {{ activeSimCount }}
          </span>
          <span v-if="activeSimCount > 0" class="sr-only">項模擬啟用中</span>
          <ChevronDown
            class="h-3.5 w-3.5 shrink-0 transition-transform motion-reduce:transition-none"
            :class="isSimPanelOpen ? 'rotate-180' : ''"
            aria-hidden="true"
          />
        </button>

        <div
          role="radiogroup"
          aria-label="預覽視角切換"
          class="isolate hidden h-9 min-w-[168px] grid-cols-2 border border-zinc-900 bg-white lg:grid dark:border-gorilla-border-strong dark:bg-gorilla-recess"
        >
          <button
            v-for="(option, index) in VIEWPORT_OPTIONS"
            :key="option.id"
            :ref="(el) => setOptionRef(index, el)"
            type="button"
            role="radio"
            :data-testid="`viewport-option-${option.id}`"
            :aria-checked="viewport === option.id"
            :tabindex="viewport === option.id ? 0 : -1"
            class="relative inline-flex h-full w-full cursor-pointer items-center justify-center gap-1.5 overflow-hidden px-3 font-mono text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-zinc-900 dark:focus-visible:outline-lava"
            :class="[
              index > 0 ? 'border-l border-zinc-900 dark:border-gorilla-border-strong' : '',
              viewport === option.id
                ? 'text-white focus-visible:outline-white dark:text-lava-ink dark:focus-visible:outline-lava-ink'
                : 'text-zinc-700 hover:bg-zinc-100/80 dark:text-zinc-200 dark:hover:bg-gorilla-hover/80',
            ]"
            @click="selectViewport(option.id)"
            @keydown="handleViewportKeydown($event, index)"
          >
            <Motion
              v-if="viewport === option.id"
              as="span"
              :layout-id="viewportPillLayoutId"
              :transition="SPRING_SEGMENT"
              data-testid="segmented-active-pill"
              aria-hidden="true"
              class="pointer-events-none absolute inset-0 z-0 bg-zinc-900 dark:bg-lava"
            />
            <span class="relative z-10 inline-flex items-center gap-1.5">
              <component :is="option.icon" class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{{ option.label }}</span>
            </span>
          </button>
        </div>
      </div>

      <p
        data-testid="viewport-narrow-hint"
        class="w-full text-xs text-zinc-600 lg:hidden dark:text-gorilla-muted"
      >
        於較寬螢幕開啟可切換桌機／手機雙視角
      </p>
    </div>

    <div
      v-if="isSimPanelOpen"
      id="preview-a11y-sim-panel"
      data-testid="a11y-sim-panel"
      role="group"
      aria-label="無障礙檢視模擬（僅影響預覽，不改變 Token）"
      class="flex shrink-0 flex-col gap-2 border-b border-zinc-900 bg-zinc-50 px-4 py-2.5 sm:px-5 lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-4 lg:gap-y-2 lg:py-2 dark:border-gorilla-border-strong dark:bg-gorilla-recess"
      @keydown.esc="handleSimPanelEscape"
    >
      <div data-testid="a11y-sim-row-vision" class="flex w-full items-center gap-2 lg:w-auto">
        <span
          id="preview-sim-vision-label"
          class="w-14 shrink-0 font-mono text-xs font-semibold whitespace-nowrap text-zinc-600 lg:w-auto dark:text-gorilla-muted"
        >
          視覺
        </span>
        <PreviewSimSegmentedControl
          v-model="simulation.visionFilter"
          :options="VISION_FILTER_OPTIONS"
          labelledby="preview-sim-vision-label"
          test-id-prefix="a11y-vision-option"
          class="min-w-0 flex-1 lg:flex-initial"
        />
      </div>

      <div data-testid="a11y-sim-row-zoom" class="flex w-full items-center gap-2 lg:w-auto">
        <span
          id="preview-sim-zoom-label"
          class="w-14 shrink-0 font-mono text-xs font-semibold whitespace-nowrap text-zinc-600 lg:w-auto dark:text-gorilla-muted"
        >
          文字縮放
        </span>
        <PreviewSimSegmentedControl
          v-model="simulation.textZoom"
          :options="TEXT_ZOOM_OPTIONS"
          labelledby="preview-sim-zoom-label"
          test-id-prefix="a11y-zoom-option"
          mono
          class="min-w-0 flex-1 lg:flex-initial"
        />
      </div>

      <div
        data-testid="a11y-sim-row-actions"
        class="grid w-full grid-cols-2 gap-2 lg:flex lg:flex-1 lg:items-center lg:gap-4"
      >
        <button
          type="button"
          data-testid="a11y-spacing-toggle"
          :aria-pressed="simulation.textSpacingStress"
          title="WCAG 1.4.12 文字間距壓力測試：行高 1.5、段距 2em、字距 0.12em、詞距 0.16em"
          class="inline-flex h-9 w-full cursor-pointer items-center justify-center border border-zinc-900 px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 lg:w-auto dark:border-gorilla-border-strong dark:focus-visible:outline-lava"
          :class="
            simulation.textSpacingStress
              ? 'bg-zinc-900 text-white dark:border-lava dark:bg-lava dark:text-lava-ink dark:focus-visible:outline-white'
              : 'bg-white text-zinc-700 hover:bg-zinc-100 dark:bg-gorilla dark:text-zinc-200 dark:hover:bg-gorilla-hover'
          "
          @click="simulation.textSpacingStress = !simulation.textSpacingStress"
        >
          文字間距
        </button>

        <button
          type="button"
          data-testid="a11y-sim-reset"
          :disabled="activeSimCount === 0"
          class="inline-flex h-9 w-full items-center justify-center border px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 lg:ml-auto lg:w-auto dark:focus-visible:outline-lava"
          :class="
            activeSimCount > 0
              ? 'cursor-pointer border-zinc-900 bg-white text-zinc-900 hover:bg-zinc-100 dark:border-gorilla-border-strong dark:bg-gorilla dark:text-zinc-100 dark:hover:bg-gorilla-hover'
              : 'cursor-not-allowed border-zinc-300 bg-zinc-50 text-zinc-400 dark:border-gorilla-divider dark:bg-gorilla-disabled dark:text-zinc-500'
          "
          @click="resetSimulation"
        >
          還原
        </button>
      </div>
    </div>

    <div
      class="workbench-dot-grid min-h-0 flex-1 p-3 sm:p-4 lg:flex lg:flex-col lg:items-center lg:overflow-hidden lg:p-5 xl:p-7"
      :class="viewport === 'mobile' ? 'lg:justify-center' : ''"
    >
      <h2 class="sr-only">即時介面預覽</h2>

      <div
        ref="viewportFrameRef"
        data-testid="preview-viewport-frame"
        :data-viewport="viewport"
        class="@container relative mx-auto flex w-full flex-col overflow-hidden border border-zinc-900/25 shadow-md ring-1 ring-zinc-900/10 lg:mx-0 lg:min-h-0 lg:max-h-full dark:border-gorilla-border-strong dark:ring-black/30"
        :class="
          viewport === 'mobile'
            ? 'max-w-4xl lg:max-w-[375px] lg:rounded-[18px] lg:border-[6px] lg:border-zinc-900 lg:shadow-xl dark:lg:border-gorilla-border-strong'
            : 'max-w-4xl'
        "
        :style="[tokenStore.previewCssVars, tokenStore.previewSurfaceSemanticVars]"
      >
        <div
          v-if="viewport === 'mobile'"
          data-testid="preview-mobile-notch"
          data-preview-accent="notch"
          aria-hidden="true"
          class="hidden shrink-0 items-center justify-center border-b border-zinc-200 bg-zinc-100 py-1.5 lg:flex dark:border-gorilla-divider dark:bg-gorilla-recess"
        >
          <span class="h-1.5 w-14 rounded-full bg-zinc-300 dark:bg-gorilla-border-strong" />
        </div>

        <div
          data-testid="preview-demo-chrome"
          class="flex shrink-0 items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-100 px-3 py-2 text-xs text-zinc-700 dark:border-gorilla-divider dark:bg-gorilla-recess dark:text-zinc-300"
          style="font-size: 12px"
        >
          <div class="flex shrink-0 items-center gap-1.5" aria-hidden="true">
            <span class="h-2.5 w-2.5 rounded-full bg-zinc-300 dark:bg-gorilla-border-strong" />
            <span class="h-2.5 w-2.5 rounded-full bg-zinc-300 dark:bg-gorilla-border-strong" />
            <span class="h-2.5 w-2.5 rounded-full bg-zinc-300 dark:bg-gorilla-border-strong" />
          </div>

          <div
            class="min-w-0 truncate border border-zinc-300 bg-white px-2.5 py-0.5 text-[11px] font-medium text-zinc-600 dark:border-gorilla-border dark:bg-gorilla dark:text-zinc-200"
          >
            <span class="hidden @lg:inline">示範預覽 · 虛構公部門介面（非官方網站）</span>
            <span class="@lg:hidden">示範預覽 · 虛構介面（非官網）</span>
          </div>

          <span
            data-testid="preview-demo-viewport-label"
            class="shrink-0 font-mono text-[11px] font-medium text-zinc-500 tabular-nums dark:text-gorilla-muted"
          >
            <span class="hidden lg:inline">{{ viewport === 'mobile' ? '375px' : '寬幅' }}</span>
            <span class="lg:hidden">自適應</span>
          </span>
        </div>

        <div
          data-testid="preview-scroll-viewport"
          class="flex min-h-0 flex-1 flex-col overflow-x-hidden lg:overflow-y-auto lg:overscroll-contain"
          :style="{ backgroundColor: 'var(--preview-background)' }"
        >
          <div
            data-testid="preview-simulation-surface"
            class="flex-1"
            :class="{ 'preview-text-spacing-stress': simulation.textSpacingStress }"
            :style="{
              backgroundColor: 'var(--preview-background)',
              color: 'var(--preview-text-primary)',
              fontFamily: 'var(--preview-font-sans)',
              fontSize: `${zoomedFontSizePx}px`,
              filter: visionFilterCss,
            }"
          >
            <PreviewNavbar />

            <div
              class="flex flex-col gap-[calc(var(--preview-spacing)*4)] p-[calc(var(--preview-spacing)*4)] @lg:gap-[calc(var(--preview-spacing)*5)] @lg:p-[calc(var(--preview-spacing)*6)]"
            >
              <div data-testid="preview-bg-header">
                <p
                  class="text-[1.125em] leading-[1.35] font-bold tracking-tight"
                  style="color: var(--preview-text-primary)"
                >
                  創業補助與線上申辦專區
                </p>
                <p
                  data-preview-paragraph
                  class="mt-1 text-[0.875em] leading-[1.5]"
                  style="color: var(--preview-text-muted)"
                >
                  瀏覽最新徵件公告、確認申請聯絡方式並追蹤案件審查狀態。
                </p>
              </div>

              <div
                data-testid="preview-cards-grid"
                class="grid grid-cols-1 gap-[calc(var(--preview-spacing)*4)] @lg:gap-[calc(var(--preview-spacing)*5)]"
                :class="isHighTextZoom ? '' : '@2xl:grid-cols-12 @2xl:items-start'"
              >
                <div
                  data-preview-flip="event-card"
                  :class="isHighTextZoom ? '' : '@2xl:col-span-7'"
                >
                  <PreviewEventCard />
                </div>
                <div data-preview-flip="mini-form" :class="isHighTextZoom ? '' : '@2xl:col-span-5'">
                  <PreviewMiniForm />
                </div>
              </div>

              <PreviewStatusBanners :single-column="isHighTextZoom" />

              <footer
                data-testid="preview-bg-footer"
                class="border-t pt-3 text-[0.8125em] leading-[1.5]"
                style="
                  border-color: color-mix(in srgb, var(--preview-text-muted) 20%, transparent);
                  color: var(--preview-text-muted);
                "
              >
                臺中市政府青年局 · 服務時間 週一至週五 08:30–17:30
              </footer>
            </div>
          </div>
        </div>

        <div
          v-if="viewport === 'mobile'"
          data-testid="preview-mobile-home-bar"
          data-preview-accent="home-bar"
          aria-hidden="true"
          class="hidden shrink-0 items-center justify-center border-t border-zinc-200 bg-zinc-100 py-2 lg:flex dark:border-gorilla-divider dark:bg-gorilla-recess"
        >
          <span class="h-1 w-24 rounded-full bg-zinc-400/80 dark:bg-gorilla-border-strong" />
        </div>
      </div>
    </div>
  </div>
</template>
