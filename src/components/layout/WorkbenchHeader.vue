<script setup lang="ts">
import { Code2, RotateCcw } from 'lucide-vue-next';
import { computed } from 'vue';

const props = withDefaults(
  defineProps<{
    wcagPassCount?: number;
    wcagTotalCount?: number;
    wcagFailCount?: number;
    canUndo?: boolean;
    canReset?: boolean;
  }>(),
  {
    wcagPassCount: 5,
    wcagTotalCount: 5,
    wcagFailCount: 0,
    canUndo: false,
    canReset: false,
  },
);

const emit = defineEmits<{
  'open-export': [];
  undo: [];
  reset: [];
  'focus-wcag': [];
}>();

const wcagStatusLabel = computed(() =>
  props.wcagFailCount > 0
    ? `${props.wcagFailCount} 項未通過`
    : `${props.wcagPassCount}/${props.wcagTotalCount} 通過`,
);
</script>

<template>
  <header
    class="flex shrink-0 items-center justify-between gap-2 border-b border-zinc-900 bg-white px-3.5 py-2.5 sm:gap-3 sm:px-5 sm:py-3"
  >
    <div class="flex min-w-0 items-center gap-2.5 sm:gap-3">
      <div
        class="flex h-7 w-7 shrink-0 items-center justify-center border border-zinc-900 bg-zinc-900 text-white"
        aria-hidden="true"
      >
        <span class="font-mono text-xs font-semibold tracking-tighter">TB</span>
      </div>
      <div class="flex min-w-0 items-baseline gap-x-2">
        <h1 class="truncate text-sm font-semibold tracking-tight text-zinc-900">
          TokenBridge<span class="hidden sm:inline"> 設計對齊工作台</span>
        </h1>
        <span class="shrink-0 font-mono text-xs text-zinc-500">v0.4</span>
      </div>
    </div>

    <div class="flex shrink-0 items-center gap-2">
      <button
        type="button"
        data-testid="header-wcag-badge"
        class="hidden cursor-pointer items-center gap-1.5 px-2.5 py-1.5 font-mono text-xs font-semibold tabular-nums transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 lg:inline-flex"
        :class="props.wcagFailCount > 0 ? 'bg-red-700 text-white' : 'bg-emerald-800 text-white'"
        title="跳至無障礙檢核"
        @click="emit('focus-wcag')"
      >
        <span>WCAG</span>
        <span>{{ wcagStatusLabel }}</span>
      </button>

      <button
        type="button"
        data-testid="header-undo-btn"
        :disabled="!props.canUndo"
        title="復原上一步 (Ctrl+Z)"
        class="hidden items-center gap-1.5 border px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 sm:inline-flex"
        :class="
          props.canUndo
            ? 'cursor-pointer border-zinc-900 bg-white text-zinc-900 hover:bg-zinc-100'
            : 'cursor-not-allowed border-zinc-300 bg-zinc-50 text-zinc-400'
        "
        @click="emit('undo')"
      >
        <RotateCcw class="h-3.5 w-3.5" aria-hidden="true" />
        <span>復原</span>
      </button>

      <button
        type="button"
        data-testid="header-reset-btn"
        :disabled="!props.canReset"
        title="重設為預設色票與設定"
        class="hidden items-center border px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 md:inline-flex"
        :class="
          props.canReset
            ? 'cursor-pointer border-zinc-900 bg-white text-zinc-900 hover:bg-zinc-100'
            : 'cursor-not-allowed border-zinc-300 bg-zinc-50 text-zinc-400'
        "
        @click="emit('reset')"
      >
        重設
      </button>

      <button
        type="button"
        class="inline-flex shrink-0 cursor-pointer items-center gap-1.5 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 sm:gap-2 sm:px-3.5 sm:py-2 sm:text-[13px]"
        @click="emit('open-export')"
      >
        <Code2 class="h-4 w-4" aria-hidden="true" />
        <span>匯出程式碼</span>
      </button>
    </div>
  </header>
</template>
