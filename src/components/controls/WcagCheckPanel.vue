<script setup lang="ts">
import { computed } from 'vue';
import type { WcagCheckResult, WcagPairId } from '@/types/tokens';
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
          <template v-if="item.pairId === 'onPrimaryOnPrimary'">
            <template v-if="item.suggestedPrimaryTextMode">
              <button
                type="button"
                data-testid="wcag-fix-primary-mode-btn"
                class="inline-flex cursor-pointer items-center gap-1.5 border border-zinc-900 bg-zinc-900 px-2 py-1 text-[11px] leading-tight font-medium text-white transition-colors hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
                @click="emit('apply-primary-text-mode')"
              >
                {{
                  item.suggestedPrimaryTextMode === 'dark'
                    ? '改用深字（保留主色）'
                    : '改用白字（保留主色）'
                }}
              </button>

              <button
                v-if="item.suggestedFixHex"
                type="button"
                data-testid="wcag-fix-color-btn"
                :aria-label="`將主色調整為 ${item.suggestedFixHex}`"
                class="inline-flex cursor-pointer items-center gap-1.5 border border-zinc-400 bg-white px-2 py-1 text-[11px] leading-tight font-medium text-zinc-800 transition-colors hover:border-zinc-900 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
                @click="emit('apply-color-fix', item.pairId)"
              >
                <span
                  class="h-2.5 w-2.5 shrink-0 border border-zinc-900/40"
                  :style="{ backgroundColor: item.suggestedFixHex }"
                  aria-hidden="true"
                />
                <span>改調主色</span>
                <span class="font-mono">{{ item.suggestedFixHex }}</span>
              </button>
            </template>

            <button
              v-else-if="item.suggestedFixHex"
              type="button"
              data-testid="wcag-fix-color-btn"
              :aria-label="`調整主色明度為 ${item.suggestedFixHex}`"
              class="inline-flex cursor-pointer items-center gap-1.5 border border-zinc-900 bg-zinc-900 px-2 py-1 text-[11px] leading-tight font-medium text-white transition-colors hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
              @click="emit('apply-color-fix', item.pairId)"
            >
              <span
                class="h-2.5 w-2.5 shrink-0 border border-white/70"
                :style="{ backgroundColor: item.suggestedFixHex }"
                aria-hidden="true"
              />
              <span>調整主色明度</span>
              <span class="font-mono">{{ item.suggestedFixHex }}</span>
            </button>

            <template v-else-if="item.unfixableReason">
              <button
                type="button"
                disabled
                data-testid="wcag-unfixable-btn"
                class="inline-flex cursor-not-allowed items-center border border-zinc-300 bg-zinc-100 px-2 py-1 text-[11px] leading-tight font-medium text-zinc-400"
              >
                無法修正
              </button>
              <span
                data-testid="wcag-unfixable-reason"
                class="text-[11px] leading-snug text-red-700"
              >
                {{ item.unfixableReason }}
              </span>
            </template>
          </template>

          <template v-else>
            <button
              v-if="item.suggestedFixHex"
              type="button"
              data-testid="wcag-fix-color-btn"
              :aria-label="`一鍵修正${item.pairName}為 ${item.suggestedFixHex}`"
              class="inline-flex cursor-pointer items-center gap-1.5 border border-zinc-900 bg-white px-2 py-1 text-[11px] leading-tight font-medium text-zinc-900 transition-colors hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
              @click="emit('apply-color-fix', item.pairId)"
            >
              <span
                class="h-2.5 w-2.5 shrink-0 border border-zinc-900/40"
                :style="{ backgroundColor: item.suggestedFixHex }"
                aria-hidden="true"
              />
              <span>一鍵修正</span>
              <span class="font-mono">{{ item.suggestedFixHex }}</span>
            </button>

            <template v-else-if="item.unfixableReason">
              <button
                type="button"
                disabled
                data-testid="wcag-unfixable-btn"
                class="inline-flex cursor-not-allowed items-center border border-zinc-300 bg-zinc-100 px-2 py-1 text-[11px] leading-tight font-medium text-zinc-400"
              >
                無法修正
              </button>
              <span
                data-testid="wcag-unfixable-reason"
                class="text-[11px] leading-snug text-red-700"
              >
                {{ item.unfixableReason }}
              </span>
            </template>
          </template>
        </div>
      </li>
    </ul>
  </section>
</template>
