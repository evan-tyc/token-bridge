<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { WCAG_PAIR_TARGET_MAP } from '@/constants/tokens';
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
  killTweens,
  shouldAnimate,
} from '@/utils/motion';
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

const headingId = computed(() =>
  props.idPrefix ? `${props.idPrefix}-section-wcag-heading` : 'section-wcag-heading',
);

const allPassed = computed(
  () => props.results.length > 0 && props.passCount === props.results.length,
);

const displayedRatios = ref<Partial<Record<WcagPairId, number>>>({});
const rollingPairIds = ref<Set<WcagPairId>>(new Set());
const activeRatioTweens = new Map<WcagPairId, ReturnType<typeof animateContrastNumber>>();
const rowRefs = new Map<WcagPairId, HTMLElement>();
const dotWrapperRefs = new Map<WcagPairId, HTMLElement>();
const dotRefs = new Map<WcagPairId, HTMLElement>();
const ratioRefs = new Map<WcagPairId, HTMLElement>();
const badgeRefs = new Map<WcagPairId, HTMLElement>();
let lastHandledNonce = 0;

function setRowRef(pairId: WcagPairId, el: unknown): void {
  if (el instanceof HTMLElement) {
    rowRefs.set(pairId, el);
  } else {
    rowRefs.delete(pairId);
  }
}

function setDotWrapperRef(pairId: WcagPairId, el: unknown): void {
  if (el instanceof HTMLElement) {
    dotWrapperRefs.set(pairId, el);
  } else {
    dotWrapperRefs.delete(pairId);
  }
}

function setDotRef(pairId: WcagPairId, el: unknown): void {
  if (el instanceof HTMLElement) {
    dotRefs.set(pairId, el);
  } else {
    dotRefs.delete(pairId);
  }
}

function setBadgeRef(pairId: WcagPairId, el: unknown): void {
  if (el instanceof HTMLElement) {
    badgeRefs.set(pairId, el);
  } else {
    badgeRefs.delete(pairId);
  }
}

function setRatioRef(pairId: WcagPairId, el: unknown): void {
  if (el instanceof HTMLElement) {
    ratioRefs.set(pairId, el);
  } else {
    ratioRefs.delete(pairId);
  }
}

function getDisplayedRatio(item: WcagCheckResult): number {
  return displayedRatios.value[item.pairId] ?? item.ratio;
}

function stopAllAnimations(): void {
  for (const tween of activeRatioTweens.values()) {
    tween?.kill();
  }
  activeRatioTweens.clear();
  for (const el of rowRefs.values()) {
    el.querySelectorAll('[data-motion-temp]').forEach((node) => node.remove());
    killTweens(el);
  }
  for (const el of dotWrapperRefs.values()) {
    el.querySelectorAll('[data-motion-temp]').forEach((node) => node.remove());
  }
  for (const el of dotRefs.values()) {
    killTweens(el);
  }
  for (const el of ratioRefs.values()) {
    killTweens(el);
  }
  for (const el of badgeRefs.values()) {
    killTweens(el);
  }
  displayedRatios.value = {};
  if (rollingPairIds.value.size > 0) {
    rollingPairIds.value = new Set();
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

    if (!fixEvent || !shouldAnimate()) {
      return;
    }

    const newlyPassedIds: WcagPairId[] = [];
    const nextRolling = new Set<WcagPairId>();
    for (const item of results) {
      const prevRatio = fixEvent.prevRatios[item.pairId];
      if (prevRatio !== undefined && Math.abs(item.ratio - prevRatio) >= 0.01) {
        displayedRatios.value[item.pairId] = prevRatio;
        nextRolling.add(item.pairId);
        const tween = animateContrastNumber(
          prevRatio,
          item.ratio,
          (value) => {
            displayedRatios.value[item.pairId] = value;
          },
          () => {
            delete displayedRatios.value[item.pairId];
            activeRatioTweens.delete(item.pairId);
            if (rollingPairIds.value.has(item.pairId)) {
              const updated = new Set(rollingPairIds.value);
              updated.delete(item.pairId);
              rollingPairIds.value = updated;
            }
          },
        );
        if (tween) {
          activeRatioTweens.set(item.pairId, tween);
        }
      }
      if (fixEvent.prevPassAA[item.pairId] === false && item.passAA) {
        newlyPassedIds.push(item.pairId);
      }
    }
    if (nextRolling.size > 0) {
      rollingPairIds.value = nextRolling;
    }

    if (newlyPassedIds.length > 0) {
      await nextTick();
      if (lastHandledNonce !== nonce) {
        return;
      }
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
    }
  },
);

onBeforeUnmount(() => {
  stopAllAnimations();
});

function getDuplicateSourcePair(item: WcagCheckResult): WcagCheckResult | null {
  const sourceId = DUPLICATE_SURFACE_SOURCE_MAP[item.pairId];
  if (!sourceId || !item.suggestedFixHex) {
    return null;
  }
  const sourceItem = props.results.find((entry) => entry.pairId === sourceId);
  if (sourceItem && !sourceItem.passAA && sourceItem.suggestedFixHex === item.suggestedFixHex) {
    return sourceItem;
  }
  return null;
}

function hasFixBlock(item: WcagCheckResult): boolean {
  if (item.suggestedPrimaryTextMode || item.suggestedFixHex) {
    return true;
  }
  return Boolean(!props.dualBackgroundConflict && item.unfixableReason);
}

function getColorTargetLabel(pairId: WcagPairId): string {
  return WCAG_PAIR_TARGET_MAP[pairId].label;
}

function getDualBgLabel(option: DualBackgroundFixOption): string {
  return option.polarity === 'light' ? '改為淺底' : '改為深底';
}

function getDualBgTargetLabel(option: DualBackgroundFixOption): string {
  return option.adjustedBgKey === 'background' ? '頁面底色' : '卡片底色';
}

function getDualBgAffectedSummary(option: DualBackgroundFixOption): string | null {
  const changedPrimary = option.changedKeys.includes('textPrimary');
  const changedMuted = option.changedKeys.includes('textMuted');
  if (!changedPrimary && !changedMuted) {
    return null;
  }
  const shortBg = option.adjustedBgKey === 'background' ? '頁底' : '卡片';
  if (changedPrimary && changedMuted) {
    return `調${shortBg}＋主／次文字`;
  }
  return `調${shortBg}＋${changedPrimary ? '主文字' : '次文字'}`;
}

function getDualBgAriaLabel(option: DualBackgroundFixOption): string {
  const actionTitle = getDualBgLabel(option);
  const bgLabel = getDualBgTargetLabel(option);
  const changedPrimary = option.changedKeys.includes('textPrimary');
  const changedMuted = option.changedKeys.includes('textMuted');

  if (!changedPrimary && !changedMuted) {
    return `${actionTitle}：將${bgLabel}改為 ${option.targetBgHex}`;
  }
  if (changedPrimary && changedMuted) {
    return `${actionTitle}：調整${bgLabel}、主文字與次文字`;
  }
  return `${actionTitle}：調整${bgLabel}與${changedPrimary ? '主文字' : '次文字'}`;
}

function getDotClass(item: WcagCheckResult): string {
  if (!item.passAA) {
    return 'bg-red-600 dark:bg-red-500';
  }
  return item.passAAA ? 'bg-emerald-700 dark:bg-emerald-500' : 'bg-emerald-500 dark:bg-emerald-400';
}

function getBadgeLabel(item: WcagCheckResult): string {
  if (!item.passAA) {
    return '未通過';
  }
  return item.passAAA ? 'AAA' : 'AA';
}

function getBadgeClass(item: WcagCheckResult): string {
  if (!item.passAA) {
    return 'border-red-700 bg-red-700 text-white dark:border-red-500 dark:bg-red-600';
  }
  if (item.passAAA) {
    return 'border-emerald-700 bg-emerald-50 text-emerald-900 dark:border-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-200';
  }
  return 'border-emerald-300 bg-emerald-50/60 text-emerald-800 dark:border-emerald-700/80 dark:bg-emerald-950/50 dark:text-emerald-300';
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
    <div class="mb-3 flex items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <span
          class="bg-zinc-900 px-1.5 py-0.5 font-mono text-xs font-semibold text-white dark:bg-lava dark:text-lava-ink"
        >
          {{ props.stepNumber }}
        </span>
        <h2
          :id="headingId"
          tabindex="-1"
          class="text-sm font-semibold tracking-wide text-zinc-900 focus:outline-2 focus:outline-offset-2 focus:outline-zinc-900 dark:text-zinc-100 dark:focus:outline-lava"
        >
          無障礙檢核
        </h2>
      </div>
      <span
        data-testid="wcag-summary"
        class="font-mono text-xs font-semibold tabular-nums"
        :class="
          allPassed ? 'text-emerald-800 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'
        "
      >
        {{ props.passCount }}/{{ props.results.length }} 通過
      </span>
    </div>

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
          :aria-label="getDualBgAriaLabel(option)"
          class="flex w-full cursor-pointer flex-col items-stretch gap-1.5 rounded-none border border-zinc-900 px-2.5 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:border-gorilla-border-strong dark:focus-visible:outline-lava"
          :class="
            index === 0
              ? 'bg-zinc-900 text-white hover:bg-zinc-800 dark:border-lava dark:bg-lava dark:text-lava-ink dark:hover:bg-lava-hover dark:focus-visible:outline-white'
              : 'bg-white text-zinc-900 hover:bg-zinc-100 dark:bg-gorilla dark:text-zinc-100 dark:hover:bg-gorilla-hover'
          "
          @click="emit('apply-dual-bg-fix', option.polarity)"
        >
          <span class="flex items-center justify-between gap-1.5">
            <span class="inline-flex items-center gap-1.5">
              <span class="text-xs leading-none font-semibold">
                {{ getDualBgLabel(option) }}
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
              :style="{
                backgroundColor: option.targetBgHex,
                color: option.previewTextHex,
              }"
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
            <template v-if="getDualBgAffectedSummary(option)">
              {{ getDualBgAffectedSummary(option) }}
            </template>
            <template v-else>
              {{ getDualBgTargetLabel(option) }}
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
        :ref="(el) => setRowRef(item.pairId, el)"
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
              :ref="(el) => setDotWrapperRef(item.pairId, el)"
              class="relative inline-flex shrink-0 items-center justify-center"
            >
              <span
                :ref="(el) => setDotRef(item.pairId, el)"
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
            :ref="(el) => setRatioRef(item.pairId, el)"
            data-testid="wcag-ratio"
            class="text-right font-mono text-xs tabular-nums transition-colors @[300px]:text-[13px]"
            :class="
              rollingPairIds.has(item.pairId)
                ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                : 'text-zinc-700 dark:text-zinc-300'
            "
          >
            {{ formatContrastRatio(getDisplayedRatio(item)) }}
          </span>

          <span
            :ref="(el) => setBadgeRef(item.pairId, el)"
            data-testid="wcag-badge"
            class="inline-flex h-6 w-16 items-center justify-center border font-mono text-xs leading-none font-semibold"
            :class="getBadgeClass(item)"
          >
            {{ getBadgeLabel(item) }}
          </span>
        </div>

        <div v-if="!item.passAA && hasFixBlock(item)" data-testid="wcag-fix-actions" class="mt-2">
          <p
            v-if="getDuplicateSourcePair(item)"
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
              class="inline-flex min-h-9 w-full cursor-pointer items-center justify-center rounded-none border border-zinc-900 bg-zinc-900 px-2.5 py-2 text-xs leading-snug font-medium text-white transition-colors hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:border-lava dark:bg-lava dark:text-lava-ink dark:hover:bg-lava-hover dark:focus-visible:outline-white"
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
            class="flex min-h-9 w-full cursor-pointer flex-wrap items-center justify-between gap-2 rounded-none border border-zinc-900 px-3 py-2 text-xs leading-snug font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:border-gorilla-border-strong dark:focus-visible:outline-lava"
            :class="
              item.pairId === 'onPrimaryOnPrimary'
                ? 'bg-zinc-900 text-white hover:bg-zinc-800 dark:border-lava dark:bg-lava dark:text-lava-ink dark:hover:bg-lava-hover dark:focus-visible:outline-white'
                : 'bg-white text-zinc-900 hover:bg-zinc-100 dark:bg-gorilla dark:text-zinc-100 dark:hover:bg-gorilla-hover'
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
