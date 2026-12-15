<script setup lang="ts">
import { Check, Copy, Download, Link2, X } from 'lucide-vue-next';
import { AnimatePresence, Motion } from 'motion-v';
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue';
import type { DesignTokenConfig, ExportFormat } from '@/types/tokens';
import { copyTextToClipboard } from '@/utils/clipboard';
import { downloadTextFile } from '@/utils/fileDownload';
import {
  SPRING_SEGMENT,
  SPRING_SNAPPY,
  animateModalContentStagger,
  createMotionContext,
  resolveElement,
} from '@/utils/motion';
import { acquireBodyScrollLock } from '@/utils/scroll';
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

const FOCUSABLE_SELECTOR = [
  'button:not([disabled]):not([tabindex="-1"])',
  '[href]:not([tabindex="-1"])',
  'input:not([disabled]):not([tabindex="-1"])',
  'select:not([disabled]):not([tabindex="-1"])',
  'textarea:not([disabled]):not([tabindex="-1"])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

const activeFormat = ref<ExportFormat>('root');
const justCopied = ref(false);
const copyError = ref<string | null>(null);
const downloadError = ref<string | null>(null);
const justCopiedShare = ref(false);
const shareCopyError = ref<string | null>(null);
const shareBaseHref = ref<string>('');
const dialogRef = ref<unknown>(null);
const bodyRef = ref<HTMLDivElement | null>(null);
const tabRefs = ref<Array<HTMLButtonElement | null>>([]);
const exportTabPillLayoutId = `export-format-tabs-${useId()}`;
const motionCtx = createMotionContext();
let previousFocused: HTMLElement | null = null;
let copiedResetTimer: ReturnType<typeof setTimeout> | null = null;
let shareCopiedResetTimer: ReturnType<typeof setTimeout> | null = null;
let releaseScrollLock: (() => void) | null = null;
let isKeydownBound = false;

const activeFormatMeta = computed(() => getExportFormatMeta(activeFormat.value));
const exportedCode = computed(() => formatTokenExport(props.tokens, activeFormat.value));
const shareUrl = computed(() => buildShareUrl(props.tokens, shareBaseHref.value || undefined));

function clearCopiedTimer(): void {
  if (copiedResetTimer !== null) {
    clearTimeout(copiedResetTimer);
    copiedResetTimer = null;
  }
}

function clearShareCopiedTimer(): void {
  if (shareCopiedResetTimer !== null) {
    clearTimeout(shareCopiedResetTimer);
    shareCopiedResetTimer = null;
  }
}

function getFocusableElements(): HTMLElement[] {
  const dialogEl = resolveElement(dialogRef.value);
  if (!dialogEl) {
    return [];
  }
  return Array.from(dialogEl.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
    (el): el is HTMLElement => el instanceof HTMLElement && el.tabIndex >= 0,
  );
}

function handleWindowKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault();
    emit('close');
    return;
  }

  if (event.key !== 'Tab') {
    return;
  }

  const focusables = getFocusableElements();
  if (focusables.length === 0) {
    return;
  }

  const first = focusables[0]!;
  const last = focusables[focusables.length - 1]!;
  const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const dialogEl = resolveElement(dialogRef.value);
  const isInside = active !== null && (dialogEl?.contains(active) ?? false);

  if (event.shiftKey) {
    if (!isInside || active === first) {
      event.preventDefault();
      last.focus();
    }
  } else if (!isInside || active === last) {
    event.preventDefault();
    first.focus();
  }
}

function bindKeydown(): void {
  if (!isKeydownBound) {
    window.addEventListener('keydown', handleWindowKeydown);
    isKeydownBound = true;
  }
}

function unbindKeydown(): void {
  if (isKeydownBound) {
    window.removeEventListener('keydown', handleWindowKeydown);
    isKeydownBound = false;
  }
}

function releaseBodyLock(): void {
  if (releaseScrollLock) {
    releaseScrollLock();
    releaseScrollLock = null;
  }
}

function focusTabByFormat(format: ExportFormat): void {
  const index = EXPORT_FORMATS.findIndex((item) => item.id === format);
  if (index >= 0) {
    tabRefs.value[index]?.focus({ preventScroll: true });
  }
}

watch(
  () => props.open,
  async (isOpen, wasOpen) => {
    if (isOpen) {
      shareBaseHref.value =
        typeof window !== 'undefined' ? window.location.href : 'http://localhost/';
      previousFocused =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      bindKeydown();
      if (!releaseScrollLock) {
        releaseScrollLock = acquireBodyScrollLock();
      }
      await nextTick();
      if (!props.open) {
        return;
      }
      if (bodyRef.value) {
        bodyRef.value.scrollTop = 0;
        motionCtx.revert();
        motionCtx.add(() => {
          animateModalContentStagger(bodyRef.value);
        });
      }
      focusTabByFormat(activeFormat.value);
    } else if (wasOpen) {
      motionCtx.revert();
      unbindKeydown();
      releaseBodyLock();
      clearCopiedTimer();
      clearShareCopiedTimer();
      justCopied.value = false;
      copyError.value = null;
      downloadError.value = null;
      justCopiedShare.value = false;
      shareCopyError.value = null;
      const target = previousFocused;
      previousFocused = null;
      if (target?.isConnected) {
        target.focus({ preventScroll: true });
      }
    }
  },
  { immediate: true },
);

watch(activeFormat, () => {
  clearCopiedTimer();
  justCopied.value = false;
  copyError.value = null;
  downloadError.value = null;
});

onBeforeUnmount(() => {
  motionCtx.revert();
  unbindKeydown();
  releaseBodyLock();
  clearCopiedTimer();
  clearShareCopiedTimer();
  previousFocused = null;
});

function setTabRef(index: number, el: unknown): void {
  tabRefs.value[index] = el instanceof HTMLButtonElement ? el : null;
}

function handleTabKeydown(event: KeyboardEvent): void {
  const currentIndex = EXPORT_FORMATS.findIndex((item) => item.id === activeFormat.value);
  const safeIndex = currentIndex >= 0 ? currentIndex : 0;
  let nextIndex: number | null = null;

  if (event.key === 'ArrowRight') {
    nextIndex = (safeIndex + 1) % EXPORT_FORMATS.length;
  } else if (event.key === 'ArrowLeft') {
    nextIndex = (safeIndex - 1 + EXPORT_FORMATS.length) % EXPORT_FORMATS.length;
  } else if (event.key === 'Home') {
    nextIndex = 0;
  } else if (event.key === 'End') {
    nextIndex = EXPORT_FORMATS.length - 1;
  }

  if (nextIndex === null) {
    return;
  }

  const nextFormat = EXPORT_FORMATS[nextIndex]?.id;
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
  const copied = await copyTextToClipboard(shareUrl.value);

  if (!copied) {
    shareCopyError.value = '瀏覽器阻擋自動複製，請點擊上方連結手動複製。';
    return;
  }

  justCopiedShare.value = true;
  clearShareCopiedTimer();
  shareCopiedResetTimer = setTimeout(() => {
    justCopiedShare.value = false;
  }, 1800);

  emit('share-copied');
}

async function handleCopy(): Promise<void> {
  copyError.value = null;
  const copied = await copyTextToClipboard(exportedCode.value);

  if (!copied) {
    copyError.value = '瀏覽器阻擋自動複製，請手動選取下方內容。';
    return;
  }

  justCopied.value = true;
  clearCopiedTimer();
  copiedResetTimer = setTimeout(() => {
    justCopied.value = false;
  }, 1800);

  emit('copied', activeFormat.value);
}

function handleDownload(): void {
  downloadError.value = null;
  const meta = activeFormatMeta.value;
  const succeeded = downloadTextFile({
    content: exportedCode.value,
    filename: meta.filename,
    mimeType: meta.mimeType,
  });

  if (!succeeded) {
    downloadError.value = '目前環境無法觸發下載，請改用複製內容。';
    return;
  }

  emit('downloaded', activeFormat.value);
}
</script>

<template>
  <AnimatePresence>
    <Motion
      v-if="open"
      key="export-modal-backdrop"
      :initial="{ opacity: 0 }"
      :animate="{ opacity: 1 }"
      :exit="{ opacity: 0, pointerEvents: 'none' }"
      :transition="{ duration: 0.16, ease: 'easeOut' }"
      class="fixed inset-0 z-50 flex items-center justify-center overscroll-contain bg-zinc-900/50 p-3 backdrop-blur-[5px] [perspective:1200px] sm:p-4 dark:bg-black/70"
      @click.self="emit('close')"
    >
      <Motion
        ref="dialogRef"
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-modal-title"
        aria-describedby="export-modal-description"
        :initial="{ opacity: 0, y: 48, scale: 0.86, rotateX: 8 }"
        :animate="{ opacity: 1, y: 0, scale: 1, rotateX: 0 }"
        :exit="{
          opacity: 0,
          y: 26,
          scale: 0.92,
          transition: { duration: 0.16, ease: 'easeIn' },
        }"
        :transition="SPRING_SNAPPY"
        class="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl flex-col overflow-hidden overscroll-contain border border-zinc-900 bg-white text-zinc-900 shadow-lg sm:max-h-[calc(100dvh-2rem)] dark:border-gorilla-border-strong dark:bg-gorilla dark:text-zinc-100"
      >
        <div
          class="flex shrink-0 items-center justify-between gap-3 border-b border-zinc-900 px-4 py-3.5 sm:px-5 dark:border-gorilla-border-strong"
        >
          <div class="min-w-0">
            <h2
              id="export-modal-title"
              class="text-sm font-semibold text-zinc-900 dark:text-zinc-100"
            >
              匯出與分享設計變數
            </h2>
            <p
              id="export-modal-description"
              class="mt-0.5 text-xs text-zinc-600 dark:text-gorilla-muted"
            >
              複製免登入配色分享連結，或匯出 4 種標準格式（含 12 個設計變數）。
            </p>
          </div>

          <button
            type="button"
            aria-label="關閉匯出視窗"
            class="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center border border-transparent text-zinc-600 transition-colors hover:border-zinc-900 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:text-gorilla-muted dark:hover:border-gorilla-border-strong dark:hover:text-zinc-100 dark:focus-visible:outline-lava"
            @click="emit('close')"
          >
            <X class="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div
          ref="bodyRef"
          data-testid="export-modal-body"
          class="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-5"
        >
          <section
            aria-labelledby="share-url-heading"
            class="border border-zinc-900 bg-zinc-50 p-3.5 dark:border-gorilla-border-strong dark:bg-gorilla-recess"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-1.5">
                <Link2 class="h-3.5 w-3.5 text-zinc-900 dark:text-lava" aria-hidden="true" />
                <h3
                  id="share-url-heading"
                  class="text-xs font-semibold text-zinc-900 dark:text-zinc-100"
                >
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
                class="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 border border-zinc-900 bg-zinc-900 px-3 text-xs font-medium text-white transition-colors hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:border-lava dark:bg-lava dark:text-lava-ink dark:hover:bg-lava-hover dark:focus-visible:outline-white"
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
              class="mt-2 border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300"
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
                :ref="(el) => setTabRef(index, el)"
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
                <Motion
                  v-if="activeFormat === tab.id"
                  as="span"
                  :layout-id="exportTabPillLayoutId"
                  :transition="SPRING_SEGMENT"
                  data-testid="segmented-active-pill"
                  aria-hidden="true"
                  class="pointer-events-none absolute inset-0 z-0 bg-zinc-900 dark:bg-lava"
                />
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

            <p
              v-if="copyError"
              role="alert"
              data-testid="export-copy-error"
              class="border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300"
            >
              {{ copyError }}
            </p>

            <p
              v-if="downloadError"
              role="alert"
              data-testid="export-download-error"
              class="border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300"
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
        </div>

        <div
          class="flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-zinc-900 px-4 py-3 sm:px-5 dark:border-gorilla-border-strong"
        >
          <button
            type="button"
            class="inline-flex h-9 cursor-pointer items-center justify-center border border-zinc-900 bg-white px-3.5 text-xs font-medium text-zinc-900 transition-colors hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:border-gorilla-border-strong dark:bg-gorilla-recess dark:text-zinc-100 dark:hover:bg-gorilla-hover dark:focus-visible:outline-lava"
            @click="emit('close')"
          >
            關閉
          </button>
          <button
            type="button"
            data-testid="export-download-btn"
            :title="`下載 ${activeFormatMeta.filename}`"
            class="inline-flex h-9 cursor-pointer items-center justify-center gap-2 border border-zinc-900 bg-white px-3.5 text-xs font-medium text-zinc-900 transition-colors hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:border-gorilla-border-strong dark:bg-gorilla-recess dark:text-zinc-100 dark:hover:bg-gorilla-hover dark:focus-visible:outline-lava"
            @click="handleDownload"
          >
            <Download class="h-3.5 w-3.5" aria-hidden="true" />
            <span>下載檔案</span>
          </button>
          <button
            type="button"
            data-testid="export-copy-btn"
            class="inline-flex h-9 cursor-pointer items-center justify-center gap-2 border border-zinc-900 bg-zinc-900 px-4 text-xs font-medium text-white transition-colors hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:border-lava dark:bg-lava dark:text-lava-ink dark:hover:bg-lava-hover dark:focus-visible:outline-white"
            @click="handleCopy"
          >
            <Check v-if="justCopied" class="h-3.5 w-3.5" aria-hidden="true" />
            <Copy v-else class="h-3.5 w-3.5" aria-hidden="true" />
            <span>{{ justCopied ? '已複製' : '複製內容' }}</span>
          </button>
        </div>
      </Motion>
    </Motion>
  </AnimatePresence>
</template>
