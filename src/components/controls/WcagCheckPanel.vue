<script setup lang="ts">
import { computed } from 'vue';
import { WCAG_PAIR_TARGET_MAP } from '@/constants/tokens';
import type {
  DualBackgroundConflict,
  DualBackgroundFixOption,
  DualBackgroundPolarity,
  WcagCheckResult,
  WcagPairId,
} from '@/types/tokens';
import { formatContrastRatio } from '@/utils/wcag';

const props = withDefaults(
  defineProps<{
    results: readonly WcagCheckResult[];
    passCount: number;
    dualBackgroundConflict?: DualBackgroundConflict | null;
    idPrefix?: string;
  }>(),
  {
    dualBackgroundConflict: null,
    idPrefix: '',
  },
);

const emit = defineEmits<{
  'apply-color-fix': [pairId: WcagPairId];
  'apply-primary-text-mode': [];
  'apply-dual-bg-fix': [polarity: DualBackgroundPolarity];
}>();

const headingId = computed(() =>
  props.idPrefix ? `${props.idPrefix}-section-wcag-heading` : 'section-wcag-heading',
);

const allPassed = computed(
  () => props.results.length > 0 && props.passCount === props.results.length,
);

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
    return 'bg-red-600';
  }
  return item.passAAA ? 'bg-emerald-700' : 'bg-emerald-500';
}

function getBadgeLabel(item: WcagCheckResult): string {
  if (!item.passAA) {
    return '未通過';
  }
  return item.passAAA ? 'AAA' : 'AA';
}

function getBadgeClass(item: WcagCheckResult): string {
  if (!item.passAA) {
    return 'border-red-700 bg-red-700 text-white';
  }
  if (item.passAAA) {
    return 'border-emerald-800 bg-emerald-800 text-white';
  }
  return 'border-emerald-300 bg-emerald-50 text-emerald-800';
}
</script>

<template>
  <section :aria-labelledby="headingId" class="px-4 py-2.5">
    <div class="mb-2 flex items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <span class="bg-zinc-900 px-1.5 py-0.5 font-mono text-[11px] font-medium text-white">
          03
        </span>
        <h2 :id="headingId" class="text-xs font-semibold tracking-wide text-zinc-900">
          無障礙檢核
        </h2>
      </div>
      <span
        data-testid="wcag-summary"
        class="font-mono text-[11px] font-semibold tabular-nums"
        :class="allPassed ? 'text-emerald-800' : 'text-red-700'"
      >
        {{ props.passCount }}/{{ props.results.length }} 通過
      </span>
    </div>

    <div
      v-if="props.dualBackgroundConflict"
      data-testid="wcag-dual-bg-conflict"
      class="mb-2.5 rounded-none border border-zinc-900 bg-zinc-50 p-2"
    >
      <p
        data-testid="wcag-dual-bg-description"
        class="mb-2 text-[11px] leading-snug font-medium text-red-700"
      >
        {{ props.dualBackgroundConflict.description }}
      </p>

      <div class="grid grid-cols-1 gap-1.5 min-[340px]:grid-cols-2">
        <button
          v-for="(option, index) in props.dualBackgroundConflict.options"
          :key="option.polarity"
          type="button"
          :data-testid="`wcag-dual-bg-option-${option.polarity}`"
          :aria-label="getDualBgAriaLabel(option)"
          class="flex w-full cursor-pointer flex-col items-stretch gap-1 rounded-none border border-zinc-900 px-2 py-1.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
          :class="
            index === 0
              ? 'bg-zinc-900 text-white hover:bg-zinc-800'
              : 'bg-white text-zinc-900 hover:bg-zinc-100'
          "
          @click="emit('apply-dual-bg-fix', option.polarity)"
        >
          <span class="flex items-center justify-between gap-1.5">
            <span class="text-[11px] leading-none font-semibold">
              {{ getDualBgLabel(option) }}
            </span>
            <span
              data-testid="wcag-dual-bg-preview"
              class="inline-flex h-4 w-6 shrink-0 items-center justify-center rounded-none border font-sans text-[10px] leading-none font-semibold"
              :class="index === 0 ? 'border-white/50' : 'border-zinc-900/40'"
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
            class="truncate text-[10px] leading-tight"
            :class="index === 0 ? 'text-zinc-300' : 'text-zinc-600'"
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

    <ul class="space-y-1">
      <li
        v-for="item in props.results"
        :key="item.pairId"
        class="py-0.5"
        :class="!item.passAA && hasFixBlock(item) ? 'pb-1.5 last:pb-0.5' : ''"
      >
        <div
          data-testid="wcag-row"
          class="grid grid-cols-[minmax(0,1fr)_4.5rem_3.75rem] items-center gap-x-2"
        >
          <div class="flex min-w-0 items-center gap-2">
            <span
              class="h-2 w-2 shrink-0 rounded-full"
              :class="getDotClass(item)"
              aria-hidden="true"
            />
            <span class="truncate text-xs text-zinc-800">{{ item.pairName }}</span>
          </div>

          <span
            data-testid="wcag-ratio"
            class="text-right font-mono text-xs text-zinc-700 tabular-nums"
          >
            {{ formatContrastRatio(item.ratio) }}
          </span>

          <span
            data-testid="wcag-badge"
            class="inline-flex h-5 w-[3.75rem] items-center justify-center border font-mono text-[11px] leading-none font-semibold"
            :class="getBadgeClass(item)"
          >
            {{ getBadgeLabel(item) }}
          </span>
        </div>

        <div v-if="!item.passAA && hasFixBlock(item)" data-testid="wcag-fix-actions" class="mt-1">
          <div
            v-if="item.pairId === 'onPrimaryOnPrimary' && item.suggestedPrimaryTextMode"
            class="grid gap-1.5"
            :class="item.suggestedFixHex ? 'grid-cols-2' : 'grid-cols-1'"
          >
            <button
              type="button"
              data-testid="wcag-fix-primary-mode-btn"
              class="inline-flex min-h-7 w-full cursor-pointer items-center justify-center rounded-none border border-zinc-900 bg-zinc-900 px-2 py-1.5 text-[11px] leading-none font-medium text-white transition-colors hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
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
              class="inline-flex min-h-7 w-full cursor-pointer items-center justify-center gap-1.5 rounded-none border border-zinc-900 bg-white px-2 py-1.5 text-[11px] leading-none font-medium text-zinc-900 transition-colors hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
              @click="emit('apply-color-fix', item.pairId)"
            >
              <span>{{ getColorTargetLabel(item.pairId) }}改為</span>
              <span
                class="h-2.5 w-2.5 shrink-0 rounded-none border border-zinc-900/40"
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
            class="flex min-h-7 w-full cursor-pointer items-center justify-between gap-2 rounded-none border border-zinc-900 px-2.5 py-1.5 text-[11px] leading-none font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
            :class="
              item.pairId === 'onPrimaryOnPrimary'
                ? 'bg-zinc-900 text-white hover:bg-zinc-800'
                : 'bg-white text-zinc-900 hover:bg-zinc-100'
            "
            @click="emit('apply-color-fix', item.pairId)"
          >
            <span>{{ getColorTargetLabel(item.pairId) }}改為</span>
            <span class="inline-flex shrink-0 items-center gap-1.5">
              <span
                class="h-2.5 w-2.5 shrink-0 rounded-none border"
                :class="
                  item.pairId === 'onPrimaryOnPrimary' ? 'border-white/70' : 'border-zinc-900/40'
                "
                :style="{ backgroundColor: item.suggestedFixHex }"
                aria-hidden="true"
              />
              <span class="font-mono font-semibold tabular-nums">{{ item.suggestedFixHex }}</span>
            </span>
          </button>

          <div v-else-if="!props.dualBackgroundConflict && item.unfixableReason" class="space-y-1">
            <button
              type="button"
              disabled
              data-testid="wcag-unfixable-btn"
              class="flex min-h-7 w-full cursor-not-allowed items-center justify-center rounded-none border border-zinc-300 bg-zinc-100 px-2.5 py-1.5 text-[11px] leading-none font-medium text-zinc-400"
            >
              無法自動修正
            </button>
            <p data-testid="wcag-unfixable-reason" class="text-[11px] leading-snug text-red-700">
              {{ item.unfixableReason }}
            </p>
          </div>
        </div>
      </li>
    </ul>
  </section>
</template>
