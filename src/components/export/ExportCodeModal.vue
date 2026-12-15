<script setup lang="ts">
import { Check, Copy, Download, Link2 } from 'lucide-vue-next';
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue';
import ActivePill from '@/components/common/ActivePill.vue';
import BaseModal from '@/components/common/BaseModal.vue';
import { UI_ALERT_ERROR_BOX, UI_BTN_OUTLINE_SM, UI_BTN_PRIMARY_SM } from '@/constants/uiClasses';
import type { DesignTokenConfig, ExportFormat } from '@/types/tokens';
import { copyTextToClipboard } from '@/utils/clipboard';
import { downloadTextFile } from '@/utils/fileDownload';
import { resolveRovingIndex, setButtonRef } from '@/utils/rovingFocus';
import { buildShareUrl } from '@/utils/shareUrl';
import { EXPORT_FORMATS, formatTokenExport, getExportFormatMeta } from '@/utils/tokenExport';

const props = defineProps<{
  open: boolean;
  tokens: DesignTokenConfig;
}>();

const emit = defineEmits<{
  close: [];
  copied: [format: ExportFormat];
  downloaded: [format: ExportFormat];
  'share-copied': [];
}>();

const activeFormat = ref<ExportFormat>('root');
const justCopied = ref(false);
const copyError = ref<string | null>(null);
const downloadError = ref<string | null>(null);
const justCopiedShare = ref(false);
const shareCopyError = ref<string | null>(null);
const shareBaseHref = ref<string>('');
const tabRefs: Array<HTMLButtonElement | null> = [];
const exportTabPillLayoutId = `export-format-tabs-${useId()}`;
let copiedResetTimer: ReturnType<typeof setTimeout> | null = null;
let shareCopiedResetTimer: ReturnType<typeof setTimeout> | null = null;

const activeFormatMeta = computed(() => getExportFormatMeta(activeFormat.value));
const exportedCode = computed(() => formatTokenExport(props.tokens, activeFormat.value));
const shareUrl = computed(() => buildShareUrl(props.tokens, shareBaseHref.value || undefined));

function clearTimer(timer: ReturnType<typeof setTimeout> | null): null {
  if (timer !== null) {
    clearTimeout(timer);
  }
  return null;
}

function focusTabByFormat(format: ExportFormat): void {
  const index = EXPORT_FORMATS.findIndex((item) => item.id === format);
  if (index >= 0) {
    tabRefs[index]?.focus({ preventScroll: true });
  }
}

watch(
  () => props.open,
  (isOpen, wasOpen) => {
    if (isOpen) {
      shareBaseHref.value =
        typeof window !== 'undefined' ? window.location.href : 'http://localhost/';
    } else if (wasOpen) {
      copiedResetTimer = clearTimer(copiedResetTimer);
      shareCopiedResetTimer = clearTimer(shareCopiedResetTimer);
      justCopied.value = false;
      copyError.value = null;
      downloadError.value = null;
      justCopiedShare.value = false;
      shareCopyError.value = null;
    }
  },
  { immediate: true },
);

watch(activeFormat, () => {
  copiedResetTimer = clearTimer(copiedResetTimer);
  justCopied.value = false;
  copyError.value = null;
  downloadError.value = null;
});

onBeforeUnmount(() => {
  copiedResetTimer = clearTimer(copiedResetTimer);
  shareCopiedResetTimer = clearTimer(shareCopiedResetTimer);
});

function handleTabKeydown(event: KeyboardEvent): void {
  const currentIndex = Math.max(
    0,
    EXPORT_FORMATS.findIndex((item) => item.id === activeFormat.value),
  );
  const nextIndex = resolveRovingIndex(event, currentIndex, EXPORT_FORMATS.length, {
    vertical: false,
  });
  const nextFormat = nextIndex !== null ? EXPORT_FORMATS[nextIndex]?.id : undefined;
  if (!nextFormat) {
    return;
  }
  event.preventDefault();
  activeFormat.value = nextFormat;
  focusTabByFormat(nextFormat);
}

function handleShareInputSelect(event: Event): void {
  if (event.target instanceof HTMLInputElement) {
    event.target.select();
  }
}

async function handleCopyShareUrl(): Promise<void> {
  shareCopyError.value = null;
  if (!(await copyTextToClipboard(shareUrl.value))) {
    shareCopyError.value = '瀏覽器阻擋自動複製，請點擊上方連結手動複製。';
    return;
  }
  justCopiedShare.value = true;
  shareCopiedResetTimer = clearTimer(shareCopiedResetTimer);
  shareCopiedResetTimer = setTimeout(() => {
    justCopiedShare.value = false;
  }, 1800);
  emit('share-copied');
}

async function handleCopy(): Promise<void> {
  copyError.value = null;
  if (!(await copyTextToClipboard(exportedCode.value))) {
    copyError.value = '瀏覽器阻擋自動複製，請手動選取下方內容。';
    return;
  }
  justCopied.value = true;
  copiedResetTimer = clearTimer(copiedResetTimer);
  copiedResetTimer = setTimeout(() => {
    justCopied.value = false;
  }, 1800);
  emit('copied', activeFormat.value);
}

function handleDownload(): void {
  downloadError.value = null;
  const meta = activeFormatMeta.value;
  if (
    !downloadTextFile({
      content: exportedCode.value,
      filename: meta.filename,
      mimeType: meta.mimeType,
    })
  ) {
    downloadError.value = '目前環境無法觸發下載，請改用複製內容。';
    return;
  }
  emit('downloaded', activeFormat.value);
}
</script>

<template>
  <BaseModal
    :open="open"
    title-id="export-modal-title"
    description-id="export-modal-description"
    body-test-id="export-modal-body"
    close-aria-label="關閉匯出視窗"
    body-class="space-y-4 p-4 sm:p-5"
    footer-class="justify-end"
    :on-after-open="() => focusTabByFormat(activeFormat)"
    @close="emit('close')"
  >
    <template #title>匯出與分享設計變數</template>
    <template #description
      >複製免登入配色分享連結，或匯出 4 種標準格式（含 12 個設計變數）。</template
    >

    <section
      aria-labelledby="share-url-heading"
      class="border border-zinc-900 bg-zinc-50 p-3.5 dark:border-gorilla-border-strong dark:bg-gorilla-recess"
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-1.5">
          <Link2 class="h-3.5 w-3.5 text-zinc-900 dark:text-lava" aria-hidden="true" />
          <h3 id="share-url-heading" class="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
            分享配色連結
          </h3>
        </div>
        <span class="text-[11px] text-zinc-600 dark:text-gorilla-muted"
          >免登入・開啟即套用目前配色</span
        >
      </div>

      <div class="mt-2.5 flex flex-col gap-2 sm:flex-row">
        <input
          data-testid="share-url-input"
          type="text"
          readonly
          aria-label="配色分享連結"
          :value="shareUrl"
          class="h-9 min-w-0 flex-1 border border-zinc-900 bg-white px-2.5 font-mono text-xs text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:border-gorilla-border-strong dark:bg-gorilla-canvas dark:text-zinc-100 dark:focus-visible:outline-lava"
          @focus="handleShareInputSelect"
          @click="handleShareInputSelect"
        />
        <button
          type="button"
          data-testid="copy-share-url-btn"
          class="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 px-3 text-xs font-medium"
          :class="UI_BTN_PRIMARY_SM"
          @click="handleCopyShareUrl"
        >
          <Check v-if="justCopiedShare" class="h-3.5 w-3.5" aria-hidden="true" />
          <Copy v-else class="h-3.5 w-3.5" aria-hidden="true" />
          <span>{{ justCopiedShare ? '已複製連結' : '複製連結' }}</span>
        </button>
      </div>

      <p
        v-if="shareCopyError"
        role="alert"
        data-testid="share-copy-error"
        class="mt-2 px-3 py-1.5"
        :class="UI_ALERT_ERROR_BOX"
      >
        {{ shareCopyError }}
      </p>
    </section>

    <div class="space-y-3 border-t border-zinc-200 pt-4 dark:border-gorilla-divider">
      <div
        role="tablist"
        aria-label="選擇匯出格式"
        class="grid grid-cols-2 border border-zinc-900 bg-white sm:grid-cols-4 dark:border-gorilla-border-strong dark:bg-gorilla-recess"
      >
        <button
          v-for="(tab, index) in EXPORT_FORMATS"
          :id="`export-tab-${tab.id}`"
          :key="tab.id"
          :ref="(el) => setButtonRef(tabRefs, index, el)"
          type="button"
          role="tab"
          :title="tab.label"
          :aria-selected="activeFormat === tab.id"
          :aria-controls="`export-panel-${tab.id}`"
          :tabindex="activeFormat === tab.id ? 0 : -1"
          class="relative inline-flex min-h-9 cursor-pointer items-center justify-center overflow-hidden border-zinc-900 px-2 py-1.5 text-center font-mono text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] dark:border-gorilla-border-strong"
          :class="[
            index % 2 === 1 ? 'border-l' : '',
            index >= 2 ? 'border-t sm:border-t-0' : '',
            index > 0 ? 'sm:border-l' : '',
            activeFormat === tab.id
              ? 'text-white focus-visible:outline-white dark:text-lava-ink dark:focus-visible:outline-lava-ink'
              : 'text-zinc-700 hover:bg-zinc-100/80 focus-visible:outline-zinc-900 dark:text-zinc-200 dark:hover:bg-gorilla-hover/80 dark:focus-visible:outline-lava',
          ]"
          @click="activeFormat = tab.id"
          @keydown="handleTabKeydown"
        >
          <ActivePill v-if="activeFormat === tab.id" :layout-id="exportTabPillLayoutId" />
          <span class="relative z-10 hidden md:inline">{{ tab.label }}</span>
          <span class="relative z-10 md:hidden">{{ tab.shortLabel }}</span>
        </button>
      </div>

      <div
        class="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600 dark:text-gorilla-muted"
      >
        <span>{{ activeFormatMeta.label }}</span>
        <span
          data-testid="export-filename"
          class="border border-zinc-300 bg-zinc-50 px-2 py-0.5 font-mono text-[11px] font-medium text-zinc-800 dark:border-gorilla-border-strong dark:bg-gorilla-recess dark:text-zinc-200"
        >
          {{ activeFormatMeta.filename }}
        </span>
      </div>

      <p v-if="copyError" role="alert" data-testid="export-copy-error" :class="UI_ALERT_ERROR_BOX">
        {{ copyError }}
      </p>

      <p
        v-if="downloadError"
        role="alert"
        data-testid="export-download-error"
        :class="UI_ALERT_ERROR_BOX"
      >
        {{ downloadError }}
      </p>

      <pre
        :id="`export-panel-${activeFormat}`"
        role="tabpanel"
        :aria-labelledby="`export-tab-${activeFormat}`"
        tabindex="0"
        class="overflow-x-auto border border-zinc-900 bg-zinc-50 p-4 font-mono text-xs leading-relaxed text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:border-gorilla-border-strong dark:bg-gorilla-canvas dark:text-zinc-100 dark:focus-visible:outline-lava"
      ><code>{{ exportedCode }}</code></pre>
    </div>

    <template #footer>
      <button
        type="button"
        class="inline-flex h-9 cursor-pointer items-center justify-center px-3.5 text-xs font-medium"
        :class="UI_BTN_OUTLINE_SM"
        @click="emit('close')"
      >
        關閉
      </button>
      <button
        type="button"
        data-testid="export-download-btn"
        :title="`下載 ${activeFormatMeta.filename}`"
        class="inline-flex h-9 cursor-pointer items-center justify-center gap-2 px-3.5 text-xs font-medium"
        :class="UI_BTN_OUTLINE_SM"
        @click="handleDownload"
      >
        <Download class="h-3.5 w-3.5" aria-hidden="true" />
        <span>下載檔案</span>
      </button>
      <button
        type="button"
        data-testid="export-copy-btn"
        class="inline-flex h-9 cursor-pointer items-center justify-center gap-2 px-4 text-xs font-medium"
        :class="UI_BTN_PRIMARY_SM"
        @click="handleCopy"
      >
        <Check v-if="justCopied" class="h-3.5 w-3.5" aria-hidden="true" />
        <Copy v-else class="h-3.5 w-3.5" aria-hidden="true" />
        <span>{{ justCopied ? '已複製' : '複製內容' }}</span>
      </button>
    </template>
  </BaseModal>
</template>
