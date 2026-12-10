<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';
import AppToast from '@/components/common/AppToast.vue';
import TokenControlPanel from '@/components/controls/TokenControlPanel.vue';
import ExportCodeModal from '@/components/export/ExportCodeModal.vue';
import WorkbenchHeader from '@/components/layout/WorkbenchHeader.vue';
import PreviewStage from '@/components/preview/PreviewStage.vue';
import { useTokenStore } from '@/stores/useTokenStore';
import type { ExportFormat, TokenPreset } from '@/types/tokens';

interface ToastState {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

const tokenStore = useTokenStore();
const isExportOpen = ref(false);
const toastState = ref<ToastState | null>(null);
let toastTimer: ReturnType<typeof setTimeout> | null = null;

function clearToastTimer(): void {
  if (toastTimer !== null) {
    clearTimeout(toastTimer);
    toastTimer = null;
  }
}

function showToast(
  message: string,
  options?: { actionLabel?: string; onAction?: () => void; durationMs?: number },
): void {
  clearToastTimer();
  toastState.value = {
    message,
    actionLabel: options?.actionLabel,
    onAction: options?.onAction,
  };
  const duration = options?.durationMs ?? (options?.actionLabel ? 5000 : 2400);
  toastTimer = setTimeout(() => {
    toastState.value = null;
    toastTimer = null;
  }, duration);
}

function handleToastAction(): void {
  const action = toastState.value?.onAction;
  if (action) {
    action();
  }
}

function handleExportCopied(format: ExportFormat): void {
  const formatLabel = format === 'tailwind' ? 'Tailwind v4 @theme' : ':root CSS 變數';
  showToast(`已複製 ${formatLabel} 程式碼`);
}

function handlePresetApplied(preset: TokenPreset): void {
  showToast(`已套用「${preset.label}」起手色票`, {
    actionLabel: '復原',
    durationMs: 5000,
    onAction: () => {
      if (tokenStore.undoLastApply()) {
        showToast('已復原先前草稿');
      }
    },
  });
}

onBeforeUnmount(() => {
  clearToastTimer();
});
</script>

<template>
  <div class="flex min-h-screen flex-col bg-white text-zinc-900">
    <WorkbenchHeader @open-export="isExportOpen = true" />

    <div class="grid flex-1 grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)]">
      <aside class="border-b border-zinc-900 bg-white lg:border-r lg:border-b-0">
        <TokenControlPanel @preset-applied="handlePresetApplied" />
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

    <AppToast
      :message="toastState?.message ?? null"
      :action-label="toastState?.actionLabel"
      @action="handleToastAction"
    />
  </div>
</template>
