<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';
import AppToast from '@/components/common/AppToast.vue';
import TokenControlPanel from '@/components/controls/TokenControlPanel.vue';
import ExportCodeModal from '@/components/export/ExportCodeModal.vue';
import WorkbenchHeader from '@/components/layout/WorkbenchHeader.vue';
import PreviewStage from '@/components/preview/PreviewStage.vue';
import { useTokenStore } from '@/stores/useTokenStore';
import type { ExportFormat } from '@/types/tokens';

const tokenStore = useTokenStore();
const isExportOpen = ref(false);
const toastMessage = ref<string | null>(null);
let toastTimer: ReturnType<typeof setTimeout> | null = null;

function showToast(message: string): void {
  toastMessage.value = message;
  if (toastTimer !== null) {
    clearTimeout(toastTimer);
  }
  toastTimer = setTimeout(() => {
    toastMessage.value = null;
  }, 2400);
}

function handleExportCopied(format: ExportFormat): void {
  const formatLabel = format === 'tailwind' ? 'Tailwind v4 @theme' : ':root CSS 變數';
  showToast(`已複製 ${formatLabel} 程式碼`);
}

onBeforeUnmount(() => {
  if (toastTimer !== null) {
    clearTimeout(toastTimer);
  }
});
</script>

<template>
  <div class="flex min-h-screen flex-col bg-white text-zinc-900">
    <WorkbenchHeader @open-export="isExportOpen = true" />

    <div class="grid flex-1 grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)]">
      <aside class="border-b border-zinc-900 bg-white lg:border-r lg:border-b-0">
        <TokenControlPanel />
      </aside>
      <main class="min-w-0">
        <PreviewStage />
      </main>
    </div>

    <ExportCodeModal
      :open="isExportOpen"
      :tokens="tokenStore.tokens"
      @close="isExportOpen = false"
      @copied="handleExportCopied"
    />

    <AppToast :message="toastMessage" />
  </div>
</template>
