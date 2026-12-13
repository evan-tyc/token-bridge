<script setup lang="ts">
import { CircleHelp, Code2, RotateCcw, RotateCw } from 'lucide-vue-next';
import { computed } from 'vue';

const props = withDefaults(
  defineProps<{
    wcagPassCount?: number;
    wcagTotalCount?: number;
    wcagFailCount?: number;
    canUndo?: boolean;
    canRedo?: boolean;
    undoLabel?: string | null;
    redoLabel?: string | null;
    canReset?: boolean;
  }>(),
  {
    wcagPassCount: 5,
    wcagTotalCount: 5,
    wcagFailCount: 0,
    canUndo: false,
    canRedo: false,
    undoLabel: null,
    redoLabel: null,
    canReset: false,
  },
);

const emit = defineEmits<{
  'open-help': [];
  'open-export': [];
  undo: [];
  redo: [];
  reset: [];
  'focus-wcag': [];
}>();

const wcagStatusLabel = computed(() =>
  props.wcagFailCount > 0
    ? `${props.wcagFailCount} 項未通過`
    : `${props.wcagPassCount}/${props.wcagTotalCount} 通過`,
);

const undoTitle = computed(() =>
  props.canUndo && props.undoLabel ? `復原：${props.undoLabel} (Ctrl+Z)` : '目前無可復原步驟',
);

const undoAriaLabel = computed(() =>
  props.canUndo && props.undoLabel ? `復原：${props.undoLabel}` : '復原',
);

const redoTitle = computed(() =>
  props.canRedo && props.redoLabel ? `重做：${props.redoLabel} (Ctrl+Shift+Z)` : '目前無可重做步驟',
);

const redoAriaLabel = computed(() =>
  props.canRedo && props.redoLabel ? `重做：${props.redoLabel}` : '重做',
);
</script>

<template>
  <header
    class="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-zinc-900 bg-white px-4 py-2.5 sm:gap-3 sm:px-5 sm:py-3"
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
        <span class="hidden shrink-0 font-mono text-xs text-zinc-500 sm:inline">v1.0</span>
      </div>
    </div>

    <div class="flex shrink-0 flex-wrap items-center gap-1.5 sm:gap-2">
      <button
        type="button"
        data-testid="header-wcag-badge"
        class="hidden h-9 cursor-pointer items-center gap-1.5 border px-2.5 font-mono text-xs font-semibold tabular-nums transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 lg:inline-flex"
        :class="
          props.wcagFailCount > 0
            ? 'border-red-700 bg-red-700 text-white'
            : 'border-emerald-800 bg-emerald-800 text-white'
        "
        title="跳至無障礙檢核"
        @click="emit('focus-wcag')"
      >
        <span>WCAG</span>
        <span>{{ wcagStatusLabel }}</span>
      </button>

      <div
        class="inline-flex h-9 shrink-0 items-stretch border bg-white"
        :class="props.canUndo || props.canRedo ? 'border-zinc-900' : 'border-zinc-300'"
      >
        <button
          type="button"
          data-testid="header-undo-btn"
          :disabled="!props.canUndo"
          :title="undoTitle"
          :aria-label="undoAriaLabel"
          class="inline-flex h-full w-9 items-center justify-center gap-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-zinc-900 sm:w-auto sm:px-2.5"
          :class="
            props.canUndo
              ? 'cursor-pointer bg-white text-zinc-900 hover:bg-zinc-100'
              : 'cursor-not-allowed bg-zinc-50 text-zinc-400'
          "
          @click="emit('undo')"
        >
          <RotateCcw class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span class="hidden sm:inline">復原</span>
        </button>

        <button
          type="button"
          data-testid="header-redo-btn"
          :disabled="!props.canRedo"
          :title="redoTitle"
          :aria-label="redoAriaLabel"
          class="inline-flex h-full w-9 items-center justify-center gap-1 border-l text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-zinc-900 sm:w-auto sm:px-2.5"
          :class="[
            props.canUndo || props.canRedo ? 'border-zinc-900' : 'border-zinc-300',
            props.canRedo
              ? 'cursor-pointer bg-white text-zinc-900 hover:bg-zinc-100'
              : 'cursor-not-allowed bg-zinc-50 text-zinc-400',
          ]"
          @click="emit('redo')"
        >
          <RotateCw class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span class="hidden sm:inline">重做</span>
        </button>
      </div>

      <button
        type="button"
        data-testid="header-reset-btn"
        :disabled="!props.canReset"
        title="重設為預設色票與設定"
        class="hidden h-9 items-center border px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 md:inline-flex"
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
        data-testid="header-help-btn"
        aria-label="使用說明與快捷鍵"
        title="使用說明與快捷鍵 (?)"
        aria-haspopup="dialog"
        class="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center border border-zinc-900 bg-white text-zinc-900 transition-colors hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
        @click="emit('open-help')"
      >
        <CircleHelp class="h-4 w-4 shrink-0" aria-hidden="true" />
      </button>

      <button
        type="button"
        data-testid="header-export-btn"
        class="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 border border-zinc-900 bg-zinc-900 px-2.5 text-xs font-medium text-white transition-colors hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 sm:gap-2 sm:px-3.5 sm:text-[13px]"
        @click="emit('open-export')"
      >
        <Code2 class="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>匯出<span class="hidden min-[400px]:inline">／分享</span></span>
      </button>
    </div>
  </header>
</template>
