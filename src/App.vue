<script setup lang="ts">
import TokenControlPanel from '@/components/controls/TokenControlPanel.vue';
import PreviewStage from '@/components/preview/PreviewStage.vue';
</script>

<template>
  <div class="flex min-h-screen flex-col bg-white text-zinc-900">
    <header class="border-b border-zinc-900 bg-white px-5 py-3">
      <h1 class="text-sm font-semibold tracking-tight text-zinc-900">TokenBridge 設計對齊工作台</h1>
    </header>

    <div class="grid flex-1 grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)]">
      <aside class="border-b border-zinc-900 bg-white lg:border-r lg:border-b-0">
        <TokenControlPanel />
      </aside>
      <main class="min-w-0">
        <PreviewStage />
      </main>
    </div>
  </div>
</template>
