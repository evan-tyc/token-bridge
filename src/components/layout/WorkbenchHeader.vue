<script setup lang="ts">
import { Code2 } from 'lucide-vue-next';

const emit = defineEmits<{
  'open-export': [];
}>();
</script>

<template>
  <header
    class="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-900 bg-white px-3.5 py-2.5 sm:gap-3 sm:px-5 sm:py-3"
  >
    <div class="flex min-w-0 items-center gap-2.5 sm:gap-3">
      <div
        class="flex h-7 w-7 shrink-0 items-center justify-center border border-zinc-900 bg-zinc-900 text-white"
        aria-hidden="true"
      >
        <span class="font-mono text-xs font-semibold tracking-tighter">TB</span>
      </div>
      <div class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <h1 class="text-xs font-semibold tracking-tight text-zinc-900 sm:text-sm">
          TokenBridge 設計對齊工作台
        </h1>
        <span class="font-mono text-[11px] text-zinc-500">v0.3</span>
      </div>
    </div>

    <button
      type="button"
      class="inline-flex shrink-0 cursor-pointer items-center gap-1.5 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 sm:gap-2 sm:px-3.5 sm:py-2"
      @click="emit('open-export')"
    >
      <Code2 class="h-4 w-4" aria-hidden="true" />
      <span>匯出程式碼</span>
    </button>
  </header>
</template>
