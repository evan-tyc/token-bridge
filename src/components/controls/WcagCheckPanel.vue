<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, watch } from 'vue';
import SectionHeader from '@/components/common/SectionHeader.vue';
import { WCAG_PAIR_TARGET_MAP } from '@/constants/tokens';
import { UI_BTN_OUTLINE_SM, UI_BTN_PRIMARY_SM } from '@/constants/uiClasses';
import type {
  DualBackgroundConflict,
  DualBackgroundFixOption,
  DualBackgroundPolarity,
  WcagCheckResult,
  WcagFixAnimationEvent,
  WcagPairId,
} from '@/types/tokens';
import {
  animateBadgeStamp,
  animateContrastNumber,
  animateDotRipple,
  animatePulse,
  animateWcagRowSweep,
  clearMotionTempNodes,
  createMotionContext,
  shouldAnimate,
} from '@/utils/motion';
import { setMapElRef } from '@/utils/rovingFocus';
import { formatContrastRatio } from '@/utils/wcag';

const props = withDefaults(
  defineProps<{
    results: readonly WcagCheckResult[];
    passCount: number;
    dualBackgroundConflict?: DualBackgroundConflict | null;
    fixAnimation?: WcagFixAnimationEvent | null;
    idPrefix?: string;
    stepNumber?: string;
    anchored?: boolean;
  }>(),
  {
    dualBackgroundConflict: null,
    fixAnimation: null,
    idPrefix: '',
    stepNumber: '02',
    anchored: false,
  },
);

const emit = defineEmits<{
  'apply-color-fix': [pairId: WcagPairId];
  'apply-primary-text-mode': [];
  'apply-dual-bg-fix': [polarity: DualBackgroundPolarity];
}>();

const DUPLICATE_SURFACE_SOURCE_MAP: Partial<Record<WcagPairId, WcagPairId>> = {
  textPrimaryOnSurface: 'textPrimaryOnBackground',
  textMutedOnSurface: 'textMutedOnBackground',
};

const IDLE_RATIO_CLASSES = ['text-zinc-700', 'dark:text-zinc-300'] as const;
const ROLLING_RATIO_CLASSES = [
  'font-semibold',
  'text-emerald-700',
  'dark:text-emerald-400',
] as const;

const headingId = computed(() =>
  props.idPrefix ? `${props.idPrefix}-section-wcag-heading` : 'section-wcag-heading',
);
const allPassed = computed(
  () => props.results.length > 0 && props.passCount === props.results.length,
);

const duplicatePairIds = computed(() => {
  const byId = new Map(props.results.map((item) => [item.pairId, item]));
  const dupes = new Set<WcagPairId>();
  for (const item of props.results) {
    const sourceId = DUPLICATE_SURFACE_SOURCE_MAP[item.pairId];
    if (!sourceId || !item.suggestedFixHex) {
      continue;
    }
    const source = byId.get(sourceId);
    if (source && !source.passAA && source.suggestedFixHex === item.suggestedFixHex) {
      dupes.add(item.pairId);
    }
  }
  return dupes;
});

const motionCtx = createMotionContext();
const rowRefs = new Map<WcagPairId, HTMLElement>();
const dotWrapperRefs = new Map<WcagPairId, HTMLElement>();
const dotRefs = new Map<WcagPairId, HTMLElement>();
const ratioRefs = new Map<WcagPairId, HTMLElement>();
const badgeRefs = new Map<WcagPairId, HTMLElement>();
let lastHandledNonce = 0;
let isUnmounted = false;

function setRatioRollingStyle(el: HTMLElement | undefined, rolling: boolean): void {
  if (!el) {
    return;
  }
  el.classList.remove(...(rolling ? IDLE_RATIO_CLASSES : ROLLING_RATIO_CLASSES));
  el.classList.add(...(rolling ? ROLLING_RATIO_CLASSES : IDLE_RATIO_CLASSES));
}

function stopAllAnimations(): void {
  motionCtx.revert();
  for (const el of rowRefs.values()) {
    clearMotionTempNodes(el);
  }
  for (const el of dotWrapperRefs.values()) {
    clearMotionTempNodes(el);
  }
  for (const item of props.results) {
    const ratioEl = ratioRefs.get(item.pairId);
    if (ratioEl) {
      setRatioRollingStyle(ratioEl, false);
      ratioEl.textContent = formatContrastRatio(item.ratio);
    }
  }
}

watch(
  [() => props.results, () => props.fixAnimation?.nonce ?? 0] as const,
  async ([results, nonce]) => {
    if (nonce === lastHandledNonce) {
      stopAllAnimations();
      return;
    }

    lastHandledNonce = nonce;
    const fixEvent = props.fixAnimation;
    stopAllAnimations();

    if (isUnmounted || !fixEvent || !shouldAnimate()) {
      return;
    }

    const newlyPassedIds: WcagPairId[] = [];
    motionCtx.add(() => {
      for (const item of results) {
        const prevRatio = fixEvent.prevRatios[item.pairId];
        const ratioEl = ratioRefs.get(item.pairId);
        if (ratioEl && prevRatio !== undefined && Math.abs(item.ratio - prevRatio) >= 0.01) {
          setRatioRollingStyle(ratioEl, true);
          ratioEl.textContent = formatContrastRatio(prevRatio);
          animateContrastNumber(
            prevRatio,
            item.ratio,
            (value) => {
              ratioEl.textContent = formatContrastRatio(value);
            },
            () => {
              ratioEl.textContent = formatContrastRatio(item.ratio);
              setRatioRollingStyle(ratioEl, false);
            },
          );
        }
        if (fixEvent.prevPassAA[item.pairId] === false && item.passAA) {
          newlyPassedIds.push(item.pairId);
        }
      }
    });

    if (newlyPassedIds.length > 0) {
      await nextTick();
      if (isUnmounted || lastHandledNonce !== nonce) {
        return;
      }
      motionCtx.add(() => {
        for (const pairId of newlyPassedIds) {
          animateWcagRowSweep(rowRefs.get(pairId) ?? null);
          animateDotRipple(dotWrapperRefs.get(pairId) ?? null);
          animatePulse(dotRefs.get(pairId) ?? null, {
            fromScale: 0.4,
            duration: 0.48,
            ease: 'back.out(3.4)',
          });
          animatePulse(ratioRefs.get(pairId) ?? null, {
            fromScale: 1.24,
            duration: 0.44,
            ease: 'back.out(2.2)',
          });
          animateBadgeStamp(badgeRefs.get(pairId) ?? null);
        }
      });
    }
  },
);

onBeforeUnmount(() => {
  isUnmounted = true;
  stopAllAnimations();
});

const hasFixBlock = (item: WcagCheckResult): boolean =>
  Boolean(
    item.suggestedPrimaryTextMode ||
    item.suggestedFixHex ||
    (!props.dualBackgroundConflict && item.unfixableReason),
  );

const getColorTargetLabel = (pairId: WcagPairId): string => WCAG_PAIR_TARGET_MAP[pairId].label;

function describeDualBgOption(option: DualBackgroundFixOption) {
  const actionTitle = option.polarity === 'light' ? '改為淺底' : '改為深底';
  const bgLabel = option.adjustedBgKey === 'background' ? '頁面底色' : '卡片底色';
  const shortBg = option.adjustedBgKey === 'background' ? '頁底' : '卡片';
  const changedPrimary = option.changedKeys.includes('textPrimary');
  const changedMuted = option.changedKeys.includes('textMuted');

  if (!changedPrimary && !changedMuted) {
    return {
      actionTitle,
      bgLabel,
      summary: null,
      ariaLabel: `${actionTitle}：將${bgLabel}改為 ${option.targetBgHex}`,
    };
  }
  if (changedPrimary && changedMuted) {
    return {
      actionTitle,
      bgLabel,
      summary: `調${shortBg}＋主／次文字`,
      ariaLabel: `${actionTitle}：調整${bgLabel}、主文字與次文字`,
    };
  }
  const textLabel = changedPrimary ? '主文字' : '次文字';
  return {
    actionTitle,
    bgLabel,
    summary: `調${shortBg}＋${textLabel}`,
    ariaLabel: `${actionTitle}：調整${bgLabel}與${textLabel}`,
  };
}

function getDotClass(item: WcagCheckResult): string {
  if (!item.passAA) {
    return 'bg-red-600 dark:bg-red-500';
  }
  return item.passAAA ? 'bg-emerald-700 dark:bg-emerald-500' : 'bg-emerald-500 dark:bg-emerald-400';
}

function getBadgeClass(item: WcagCheckResult): string {
  if (!item.passAA) {
    return 'border-red-700 bg-red-700 text-white dark:border-red-500 dark:bg-red-600';
  }
  return item.passAAA
    ? 'border-emerald-700 bg-emerald-50 text-emerald-900 dark:border-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-200'
    : 'border-emerald-300 bg-emerald-50/60 text-emerald-800 dark:border-emerald-700/80 dark:bg-emerald-950/50 dark:text-emerald-300';
}
</script>

<template>
  <section
    :aria-labelledby="headingId"
    :data-tour-target="props.idPrefix ? undefined : 'wcag'"
    class="@container px-4 py-3.5 transition-colors"
    :class="
      props.anchored
        ? 'bg-zinc-50 ring-2 ring-zinc-900/25 ring-inset dark:bg-gorilla-recess dark:ring-lava/45'
        : ''
    "
  >
    <SectionHeader
      :step="props.stepNumber"
      title="無障礙檢核"
      :heading-id="headingId"
      focusable
      class="mb-3"
    >
      <template #meta>
        <span
          data-testid="wcag-summary"
          class="font-mono text-xs font-semibold tabular-nums"
          :class="
            allPassed ? 'text-emerald-800 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'
          "
        >
          {{ props.passCount }}/{{ props.results.length }} 通過
        </span>
      </template>
    </SectionHeader>

    <div
      v-if="props.dualBackgroundConflict"
      data-testid="wcag-dual-bg-conflict"
      class="mb-3 rounded-none border border-zinc-900 bg-zinc-50 p-3 dark:border-gorilla-border-strong dark:bg-gorilla-recess"
    >
      <p
        data-testid="wcag-dual-bg-description"
        class="mb-2.5 text-xs leading-relaxed font-medium text-red-700 dark:text-red-400"
      >
        {{ props.dualBackgroundConflict.description }}
      </p>

      <div class="grid grid-cols-1 gap-2 @[320px]:grid-cols-2">
        <button
          v-for="(option, index) in props.dualBackgroundConflict.options"
          :key="option.polarity"
          type="button"
          :data-testid="`wcag-dual-bg-option-${option.polarity}`"
          :aria-label="describeDualBgOption(option).ariaLabel"
          class="flex w-full cursor-pointer flex-col items-stretch gap-1.5 rounded-none border px-2.5 py-2 text-left"
          :class="
            index === 0
              ? UI_BTN_PRIMARY_SM
              : 'border-zinc-900 bg-white text-zinc-900 transition-colors hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:border-gorilla-border-strong dark:bg-gorilla dark:text-zinc-100 dark:hover:bg-gorilla-hover dark:focus-visible:outline-lava'
          "
          @click="emit('apply-dual-bg-fix', option.polarity)"
        >
          <span class="flex items-center justify-between gap-1.5">
            <span class="inline-flex items-center gap-1.5">
              <span class="text-xs leading-none font-semibold">
                {{ describeDualBgOption(option).actionTitle }}
              </span>
              <span
                v-if="index === 0"
                class="border border-white/40 px-1 py-0.5 text-[10px] leading-none font-medium text-white dark:border-lava-ink/30 dark:text-lava-ink"
              >
                推薦
              </span>
            </span>
            <span
              data-testid="wcag-dual-bg-preview"
              class="inline-flex h-5 w-7 shrink-0 items-center justify-center rounded-none border font-sans text-[11px] leading-none font-semibold"
              :class="
                index === 0
                  ? 'border-white/50 dark:border-lava-ink/35'
                  : 'border-zinc-900/40 dark:border-gorilla-border-strong'
              "
              :style="{ backgroundColor: option.targetBgHex, color: option.previewTextHex }"
              aria-hidden="true"
            >
              Aa
            </span>
          </span>

          <span
            data-testid="wcag-dual-bg-meta"
            class="truncate text-[11px] leading-tight"
            :class="
              index === 0
                ? 'text-zinc-300 dark:text-lava-ink/80'
                : 'text-zinc-600 dark:text-gorilla-muted'
            "
          >
            <template v-if="describeDualBgOption(option).summary">
              {{ describeDualBgOption(option).summary }}
            </template>
            <template v-else>
              {{ describeDualBgOption(option).bgLabel }}
              <span class="font-mono font-semibold tabular-nums">{{ option.targetBgHex }}</span>
            </template>
          </span>
        </button>
      </div>
    </div>

    <ul class="space-y-2">
      <li
        v-for="item in props.results"
        :key="item.pairId"
        :ref="(el) => setMapElRef(rowRefs, item.pairId, el)"
        class="relative overflow-hidden border px-2.5 py-2 transition-colors @[320px]:px-3"
        :class="
          item.passAA
            ? 'border-zinc-200 bg-white dark:border-gorilla-border dark:bg-gorilla-recess'
            : 'border-red-300 bg-red-50/70 dark:border-red-800 dark:bg-red-950/40'
        "
      >
        <div
          data-testid="wcag-row"
          class="grid grid-cols-[minmax(0,1fr)_3.75rem_4rem] items-center gap-x-1.5"
        >
          <div class="flex min-w-0 items-center gap-1.5 @[300px]:gap-2">
            <span
              :ref="(el) => setMapElRef(dotWrapperRefs, item.pairId, el)"
              class="relative inline-flex shrink-0 items-center justify-center"
            >
              <span
                :ref="(el) => setMapElRef(dotRefs, item.pairId, el)"
                class="h-2.5 w-2.5 shrink-0 rounded-full"
                :class="getDotClass(item)"
                aria-hidden="true"
              />
            </span>
            <span class="truncate text-xs text-zinc-800 @[300px]:text-[13px] dark:text-zinc-200">{{
              item.pairName
            }}</span>
          </div>

          <span
            :ref="(el) => setMapElRef(ratioRefs, item.pairId, el)"
            data-testid="wcag-ratio"
            class="text-right font-mono text-xs text-zinc-700 tabular-nums transition-colors @[300px]:text-[13px] dark:text-zinc-300"
          >
            {{ formatContrastRatio(item.ratio) }}
          </span>

          <span
            :ref="(el) => setMapElRef(badgeRefs, item.pairId, el)"
            data-testid="wcag-badge"
            class="inline-flex h-6 w-16 items-center justify-center border font-mono text-xs leading-none font-semibold"
            :class="getBadgeClass(item)"
          >
            {{ !item.passAA ? '未通過' : item.passAAA ? 'AAA' : 'AA' }}
          </span>
        </div>

        <div v-if="!item.passAA && hasFixBlock(item)" data-testid="wcag-fix-actions" class="mt-2">
          <p
            v-if="duplicatePairIds.has(item.pairId)"
            data-testid="wcag-dedup-hint"
            class="text-xs leading-snug text-zinc-600 dark:text-gorilla-muted"
          >
            將隨上方「{{ getColorTargetLabel(item.pairId) }}」修正一併調整為
            <span class="font-mono font-semibold tabular-nums">{{ item.suggestedFixHex }}</span>
          </p>

          <div
            v-else-if="item.pairId === 'onPrimaryOnPrimary' && item.suggestedPrimaryTextMode"
            class="grid gap-2"
            :class="item.suggestedFixHex ? 'grid-cols-1 @[320px]:grid-cols-2' : 'grid-cols-1'"
          >
            <button
              type="button"
              data-testid="wcag-fix-primary-mode-btn"
              class="inline-flex min-h-9 w-full cursor-pointer items-center justify-center rounded-none px-2.5 py-2 text-xs leading-snug font-medium"
              :class="UI_BTN_PRIMARY_SM"
              @click="emit('apply-primary-text-mode')"
            >
              <span>
                {{ item.suggestedPrimaryTextMode === 'dark' ? '按鈕改為深字' : '按鈕改為白字' }}
              </span>
            </button>

            <button
              v-if="item.suggestedFixHex"
              type="button"
              data-testid="wcag-fix-color-btn"
              :aria-label="`${getColorTargetLabel(item.pairId)}改為 ${item.suggestedFixHex}`"
              class="inline-flex min-h-9 w-full cursor-pointer flex-wrap items-center justify-center gap-x-1.5 gap-y-1 rounded-none border border-zinc-900 bg-white px-2.5 py-2 text-xs leading-snug font-medium text-zinc-900 transition-colors hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:border-gorilla-border-strong dark:bg-gorilla dark:text-zinc-100 dark:hover:bg-gorilla-hover dark:focus-visible:outline-lava"
              @click="emit('apply-color-fix', item.pairId)"
            >
              <span>{{ getColorTargetLabel(item.pairId) }}改為</span>
              <span
                class="h-3 w-3 shrink-0 rounded-none border border-zinc-900/40 dark:border-gorilla-border-strong"
                :style="{ backgroundColor: item.suggestedFixHex }"
                aria-hidden="true"
              />
              <span class="font-mono font-semibold tabular-nums">{{ item.suggestedFixHex }}</span>
            </button>
          </div>

          <button
            v-else-if="item.suggestedFixHex"
            type="button"
            data-testid="wcag-fix-color-btn"
            :aria-label="`${getColorTargetLabel(item.pairId)}改為 ${item.suggestedFixHex}`"
            class="flex min-h-9 w-full cursor-pointer flex-wrap items-center justify-between gap-2 rounded-none px-3 py-2 text-xs leading-snug font-medium"
            :class="
              item.pairId === 'onPrimaryOnPrimary'
                ? UI_BTN_PRIMARY_SM
                : `${UI_BTN_OUTLINE_SM} dark:bg-gorilla`
            "
            @click="emit('apply-color-fix', item.pairId)"
          >
            <span>{{ getColorTargetLabel(item.pairId) }}改為</span>
            <span class="inline-flex shrink-0 items-center gap-1.5">
              <span
                class="h-3 w-3 shrink-0 rounded-none border"
                :class="
                  item.pairId === 'onPrimaryOnPrimary'
                    ? 'border-white/70 dark:border-lava-ink/40'
                    : 'border-zinc-900/40 dark:border-gorilla-border-strong'
                "
                :style="{ backgroundColor: item.suggestedFixHex }"
                aria-hidden="true"
              />
              <span class="font-mono font-semibold tabular-nums">{{ item.suggestedFixHex }}</span>
            </span>
          </button>

          <div
            v-else-if="!props.dualBackgroundConflict && item.unfixableReason"
            class="space-y-1.5"
          >
            <button
              type="button"
              disabled
              data-testid="wcag-unfixable-btn"
              class="flex min-h-9 w-full cursor-not-allowed items-center justify-center rounded-none border border-zinc-300 bg-zinc-100 px-3 py-2 text-xs leading-snug font-medium text-zinc-400 dark:border-gorilla-divider dark:bg-gorilla-disabled dark:text-zinc-500"
            >
              無法自動修正
            </button>
            <p
              data-testid="wcag-unfixable-reason"
              class="text-xs leading-snug text-red-700 dark:text-red-400"
            >
              {{ item.unfixableReason }}
            </p>
          </div>
        </div>
      </li>
    </ul>
  </section>
</template>
