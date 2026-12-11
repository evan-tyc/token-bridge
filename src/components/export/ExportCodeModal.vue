<script setup lang="ts">
import { Check, Copy, X } from 'lucide-vue-next';
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import type { DesignTokenConfig, ExportFormat } from '@/types/tokens';
import { formatTokenExport } from '@/utils/tokenExport';

const props = defineProps<{
  open: boolean;
  tokens: DesignTokenConfig;
}>();

const emit = defineEmits<{
  close: [];
  copied: [format: ExportFormat];
}>();

const FORMAT_TABS: ReadonlyArray<{ id: ExportFormat; label: string }> = [
  { id: 'root', label: ':root CSS 變數' },
  { id: 'tailwind', label: 'Tailwind v4 @theme' },
];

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
const dialogRef = ref<HTMLDivElement | null>(null);
const firstTabRef = ref<HTMLButtonElement | null>(null);
const secondTabRef = ref<HTMLButtonElement | null>(null);
let previousFocused: HTMLElement | null = null;
let copiedResetTimer: ReturnType<typeof setTimeout> | null = null;
let isKeydownBound = false;

const exportedCode = computed(() => formatTokenExport(props.tokens, activeFormat.value));

function getFocusableElements(): HTMLElement[] {
  if (!dialogRef.value) {
    return [];
  }
  return Array.from(dialogRef.value.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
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
  const isInside = active !== null && (dialogRef.value?.contains(active) ?? false);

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

watch(
  () => props.open,
  async (isOpen, wasOpen) => {
    if (isOpen) {
      previousFocused =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      bindKeydown();
      await nextTick();
      if (!props.open) {
        return;
      }
      const targetTab = activeFormat.value === 'root' ? firstTabRef.value : secondTabRef.value;
      targetTab?.focus();
    } else if (wasOpen) {
      unbindKeydown();
      justCopied.value = false;
      copyError.value = null;
      previousFocused?.focus();
      previousFocused = null;
    }
  },
  { immediate: true },
);

watch(activeFormat, () => {
  if (copiedResetTimer !== null) {
    clearTimeout(copiedResetTimer);
    copiedResetTimer = null;
  }
  justCopied.value = false;
  copyError.value = null;
});

onBeforeUnmount(() => {
  unbindKeydown();
  if (copiedResetTimer !== null) {
    clearTimeout(copiedResetTimer);
  }
});

function setTabRef(index: number, el: unknown): void {
  const buttonEl = el instanceof HTMLButtonElement ? el : null;
  if (index === 0) {
    firstTabRef.value = buttonEl;
  } else if (index === 1) {
    secondTabRef.value = buttonEl;
  }
}

function handleTabKeydown(event: KeyboardEvent): void {
  let nextFormat: ExportFormat | null = null;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    nextFormat = activeFormat.value === 'root' ? 'tailwind' : 'root';
  } else if (event.key === 'Home') {
    nextFormat = 'root';
  } else if (event.key === 'End') {
    nextFormat = 'tailwind';
  }
  if (!nextFormat) {
    return;
  }
  event.preventDefault();
  activeFormat.value = nextFormat;
  const targetTab = nextFormat === 'root' ? firstTabRef.value : secondTabRef.value;
  targetTab?.focus();
}

function copyViaTextareaFallback(text: string): boolean {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  const succeeded = document.execCommand('copy');
  document.body.removeChild(textarea);
  return succeeded;
}

async function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return copyViaTextareaFallback(text);
    }
  }
  return copyViaTextareaFallback(text);
}

async function handleCopy(): Promise<void> {
  copyError.value = null;
  const copied = await copyText(exportedCode.value);

  if (!copied) {
    copyError.value = '瀏覽器阻擋自動複製，請手動選取下方程式碼。';
    return;
  }

  justCopied.value = true;
  if (copiedResetTimer !== null) {
    clearTimeout(copiedResetTimer);
  }
  copiedResetTimer = setTimeout(() => {
    justCopied.value = false;
  }, 1800);

  emit('copied', activeFormat.value);
}
</script>

<template>
  <div
    v-if="open"
    class="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/50 p-4"
    @click.self="emit('close')"
  >
    <div
      ref="dialogRef"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      class="flex max-h-[calc(100dvh-2rem)] w-full max-w-xl flex-col overscroll-contain border border-zinc-900 bg-white text-zinc-900 shadow-lg"
    >
      <div
        class="flex shrink-0 items-center justify-between gap-3 border-b border-zinc-900 px-5 py-3.5"
      >
        <div>
          <h2 id="export-modal-title" class="text-sm font-semibold text-zinc-900">
            匯出設計變數程式碼
          </h2>
          <p class="mt-0.5 text-xs text-zinc-600">含 9 個標準變數，可直接貼入專案全域樣式表。</p>
        </div>

        <button
          type="button"
          aria-label="關閉匯出視窗"
          class="cursor-pointer border border-transparent p-1.5 text-zinc-600 transition-colors hover:border-zinc-900 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
          @click="emit('close')"
        >
          <X class="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div class="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-5">
        <div
          role="tablist"
          aria-label="選擇匯出格式"
          class="inline-flex border border-zinc-900 bg-white"
        >
          <button
            v-for="(tab, index) in FORMAT_TABS"
            :id="`export-tab-${tab.id}`"
            :key="tab.id"
            :ref="(el) => setTabRef(index, el)"
            type="button"
            role="tab"
            :aria-selected="activeFormat === tab.id"
            :aria-controls="`export-panel-${tab.id}`"
            :tabindex="activeFormat === tab.id ? 0 : -1"
            class="cursor-pointer px-3.5 py-1.5 font-mono text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
            :class="[
              index > 0 ? 'border-l border-zinc-900' : '',
              activeFormat === tab.id
                ? 'bg-zinc-900 text-white focus-visible:outline-white'
                : 'bg-white text-zinc-700 hover:bg-zinc-100 focus-visible:outline-zinc-900',
            ]"
            @click="activeFormat = tab.id"
            @keydown="handleTabKeydown"
          >
            {{ tab.label }}
          </button>
        </div>

        <p
          v-if="copyError"
          role="alert"
          data-testid="export-copy-error"
          class="border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
        >
          {{ copyError }}
        </p>

        <pre
          :id="`export-panel-${activeFormat}`"
          role="tabpanel"
          :aria-labelledby="`export-tab-${activeFormat}`"
          tabindex="0"
          class="overflow-x-auto border border-zinc-900 bg-zinc-50 p-4 font-mono text-xs leading-relaxed text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
        ><code>{{ exportedCode }}</code></pre>
      </div>

      <div
        class="flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-zinc-900 px-5 py-3.5"
      >
        <button
          type="button"
          class="cursor-pointer border border-zinc-900 bg-white px-3.5 py-2 text-xs font-medium text-zinc-900 transition-colors hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
          @click="emit('close')"
        >
          關閉
        </button>
        <button
          type="button"
          class="inline-flex cursor-pointer items-center gap-2 bg-zinc-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
          @click="handleCopy"
        >
          <Check v-if="justCopied" class="h-3.5 w-3.5" aria-hidden="true" />
          <Copy v-else class="h-3.5 w-3.5" aria-hidden="true" />
          <span>{{ justCopied ? '已複製' : '複製程式碼' }}</span>
        </button>
      </div>
    </div>
  </div>
</template>
