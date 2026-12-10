<script setup lang="ts">
import { ArrowLeftRight, Wand2 } from 'lucide-vue-next';
import { computed } from 'vue';
import type { WcagCheckResult, WcagPairId } from '@/types/tokens';
import { formatContrastRatio } from '@/utils/wcag';

const COLOR_TARGET_LABELS: Record<WcagPairId, string> = {
  textPrimaryOnBackground: '主文字',
  textPrimaryOnSurface: '主文字',
  textMutedOnBackground: '次文字',
  textMutedOnSurface: '次文字',
  onPrimaryOnPrimary: '主色',
};

const props = withDefaults(
  defineProps<{
    results: readonly WcagCheckResult[];
    passCount: number;
    idPrefix?: string;
  }>(),
  {
    idPrefix: '',
  },
);

const emit = defineEmits<{
  'apply-color-fix': [pairId: WcagPairId];
  'apply-primary-text-mode': [];
}>();

const headingId = computed(() =>
  props.idPrefix ? `${props.idPrefix}-section-wcag-heading` : 'section-wcag-heading',
);

const allPassed = computed(
  () => props.results.length > 0 && props.passCount === props.results.length,
);

function hasFixBlock(item: WcagCheckResult): boolean {
  return Boolean(item.suggestedPrimaryTextMode || item.suggestedFixHex || item.unfixableReason);
}

function getColorTargetLabel(pairId: WcagPairId): string {
  return COLOR_TARGET_LABELS[pairId];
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

    <ul class="space-y-1">
      <li v-for="item in props.results" :key="item.pairId" class="space-y-1 py-0.5">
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

        <div
          v-if="!item.passAA && hasFixBlock(item)"
          data-testid="wcag-fix-actions"
          class="flex flex-wrap items-center gap-1.5 pt-0.5 pl-4"
        >
          <template v-if="item.pairId === 'onPrimaryOnPrimary' && item.suggestedPrimaryTextMode">
            <button
              type="button"
              data-testid="wcag-fix-primary-mode-btn"
              class="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-zinc-900 bg-zinc-900 px-2.5 py-1.5 text-[11px] leading-none font-medium text-white shadow-[0_1px_0_0_#09090b] transition-all hover:bg-zinc-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 active:translate-y-px active:shadow-none"
              @click="emit('apply-primary-text-mode')"
            >
              <ArrowLeftRight class="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>
                {{ item.suggestedPrimaryTextMode === 'dark' ? '按鈕改為深字' : '按鈕改為白字' }}
              </span>
            </button>

            <button
              v-if="item.suggestedFixHex"
              type="button"
              data-testid="wcag-fix-color-btn"
              :aria-label="`主色改為 ${item.suggestedFixHex}`"
              class="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-zinc-900 bg-zinc-50 px-2.5 py-1.5 text-[11px] leading-none font-medium text-zinc-900 shadow-[0_1px_0_0_#18181b] transition-all hover:bg-zinc-200/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 active:translate-y-px active:shadow-none"
              @click="emit('apply-color-fix', item.pairId)"
            >
              <Wand2 class="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>主色改為</span>
              <span
                class="h-2.5 w-2.5 shrink-0 rounded-[1px] border border-zinc-900/40"
                :style="{ backgroundColor: item.suggestedFixHex }"
                aria-hidden="true"
              />
              <span class="font-mono font-semibold">{{ item.suggestedFixHex }}</span>
            </button>
          </template>

          <button
            v-else-if="item.suggestedFixHex"
            type="button"
            data-testid="wcag-fix-color-btn"
            :aria-label="`${getColorTargetLabel(item.pairId)}改為 ${item.suggestedFixHex}`"
            class="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-zinc-900 px-2.5 py-1.5 text-[11px] leading-none font-medium transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 active:translate-y-px active:shadow-none"
            :class="
              item.pairId === 'onPrimaryOnPrimary'
                ? 'bg-zinc-900 text-white shadow-[0_1px_0_0_#09090b] hover:bg-zinc-700'
                : 'bg-zinc-50 text-zinc-900 shadow-[0_1px_0_0_#18181b] hover:bg-zinc-200/70'
            "
            @click="emit('apply-color-fix', item.pairId)"
          >
            <Wand2 class="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>{{ getColorTargetLabel(item.pairId) }}改為</span>
            <span
              class="h-2.5 w-2.5 shrink-0 rounded-[1px] border"
              :class="
                item.pairId === 'onPrimaryOnPrimary' ? 'border-white/70' : 'border-zinc-900/40'
              "
              :style="{ backgroundColor: item.suggestedFixHex }"
              aria-hidden="true"
            />
            <span class="font-mono font-semibold">{{ item.suggestedFixHex }}</span>
          </button>

          <template v-else-if="item.unfixableReason">
            <button
              type="button"
              disabled
              data-testid="wcag-unfixable-btn"
              class="inline-flex cursor-not-allowed items-center rounded-[3px] border border-zinc-300 bg-zinc-100 px-2.5 py-1.5 text-[11px] leading-none font-medium text-zinc-400"
            >
              無法自動修正
            </button>
            <span data-testid="wcag-unfixable-reason" class="text-[11px] leading-snug text-red-700">
              {{ item.unfixableReason }}
            </span>
          </template>
        </div>
      </li>
    </ul>
  </section>
</template>
