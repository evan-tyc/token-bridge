<script setup lang="ts">
import { computed } from 'vue';
import type { WcagCheckResult } from '@/types/tokens';
import { formatContrastRatio } from '@/utils/wcag';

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

const headingId = computed(() =>
  props.idPrefix ? `${props.idPrefix}-section-wcag-heading` : 'section-wcag-heading',
);

const allPassed = computed(
  () => props.results.length > 0 && props.passCount === props.results.length,
);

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
      <li
        v-for="item in props.results"
        :key="item.pairId"
        data-testid="wcag-row"
        class="grid grid-cols-[minmax(0,1fr)_4.5rem_3.75rem] items-center gap-x-2 py-0.5"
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
      </li>
    </ul>
  </section>
</template>
