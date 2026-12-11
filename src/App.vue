<script setup lang="ts">
import { SlidersHorizontal } from 'lucide-vue-next';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import AppToast from '@/components/common/AppToast.vue';
import TokenControlPanel from '@/components/controls/TokenControlPanel.vue';
import ExportCodeModal from '@/components/export/ExportCodeModal.vue';
import MobileControlDrawer from '@/components/layout/MobileControlDrawer.vue';
import WorkbenchHeader from '@/components/layout/WorkbenchHeader.vue';
import PreviewStage from '@/components/preview/PreviewStage.vue';
import { useTokenStore } from '@/stores/useTokenStore';
import type { ExportFormat, TokenColorKey, TokenPreset, WcagFixOutcome } from '@/types/tokens';

type ToastKind = 'undo' | 'notice';

interface ToastState {
  kind: ToastKind;
  message: string;
  actionLabel?: string;
  dismissible?: boolean;
  onAction?: () => void;
}

const tokenStore = useTokenStore();
const isExportOpen = ref(false);
const isDrawerOpen = ref(false);
const isDrawerExpanded = ref(false);
const mobileTriggerRef = ref<HTMLButtonElement | null>(null);
const toastState = ref<ToastState | null>(null);
const highlightedColorKeys = ref<TokenColorKey[]>([]);
let toastTimer: ReturnType<typeof setTimeout> | null = null;
let highlightTimer: ReturnType<typeof setTimeout> | null = null;
let desktopMediaQuery: MediaQueryList | null = null;

const toastOffsetClass = computed(() =>
  isDrawerOpen.value
    ? 'inset-x-3 top-14 lg:top-auto lg:inset-x-auto lg:right-5 lg:bottom-5'
    : 'inset-x-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] sm:inset-x-auto sm:right-5 lg:bottom-5',
);

const wcagTotalCount = computed(() => tokenStore.wcagResults.length);
const wcagBadgeText = computed(() =>
  tokenStore.wcagFailCount > 0
    ? `${tokenStore.wcagFailCount} 項未通過`
    : `${wcagTotalCount.value}/${wcagTotalCount.value} 通過`,
);
const wcagBadgeTone = computed<'danger' | 'success'>(() =>
  tokenStore.wcagFailCount > 0 ? 'danger' : 'success',
);
const hasOpenModal = computed(() => isExportOpen.value);

function clearToastTimer(): void {
  if (toastTimer !== null) {
    clearTimeout(toastTimer);
    toastTimer = null;
  }
}

function showToast(
  message: string,
  options?: {
    kind?: ToastKind;
    actionLabel?: string;
    onAction?: () => void;
    persistent?: boolean;
    dismissible?: boolean;
    durationMs?: number;
  },
): void {
  const nextKind: ToastKind = options?.kind ?? 'notice';
  const wasUndoToast = toastState.value?.kind === 'undo';
  clearToastTimer();
  toastState.value = {
    kind: nextKind,
    message,
    actionLabel: options?.actionLabel,
    dismissible: options?.dismissible,
    onAction: options?.onAction,
  };
  if (nextKind === 'notice' && wasUndoToast) {
    tokenStore.clearUndoSnapshot();
  }
  if (options?.persistent) {
    return;
  }
  const duration = options?.durationMs ?? 2400;
  toastTimer = setTimeout(() => {
    toastState.value = null;
    toastTimer = null;
  }, duration);
}

function dismissToast(): void {
  const wasUndoToast = toastState.value?.kind === 'undo';
  clearToastTimer();
  toastState.value = null;
  if (wasUndoToast) {
    tokenStore.clearUndoSnapshot();
  }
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

function showUndoToast(message: string): void {
  showToast(message, {
    kind: 'undo',
    actionLabel: '復原',
    persistent: true,
    dismissible: true,
    onAction: () => {
      if (tokenStore.undoLastApply()) {
        showToast('已復原先前草稿');
      }
    },
  });
}

watch(
  () => tokenStore.canUndo,
  (canUndo) => {
    if (!canUndo && toastState.value?.kind === 'undo') {
      clearToastTimer();
      toastState.value = null;
    }
  },
);

function clearHighlightTimer(): void {
  if (highlightTimer !== null) {
    clearTimeout(highlightTimer);
    highlightTimer = null;
  }
}

function flashChangedColorKeys(keys: readonly TokenColorKey[] | undefined): void {
  clearHighlightTimer();
  if (!keys || keys.length === 0) {
    highlightedColorKeys.value = [];
    return;
  }
  highlightedColorKeys.value = [...keys];
  highlightTimer = setTimeout(() => {
    highlightedColorKeys.value = [];
    highlightTimer = null;
  }, 1400);
}

function handleUndo(): void {
  if (tokenStore.undoLastApply()) {
    showToast('已復原先前草稿');
  }
}

function handleReset(): void {
  if (tokenStore.applyResetToDefault()) {
    showUndoToast('已重設為預設色票與設定');
  }
}

function handleFocusWcag(): void {
  document.getElementById('section-wcag-heading')?.scrollIntoView({
    behavior: 'smooth',
    block: 'start',
  });
}

function isEditableElement(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) {
    return false;
  }
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

function handleGlobalUndoKeydown(event: KeyboardEvent): void {
  if (
    isExportOpen.value ||
    event.altKey ||
    event.shiftKey ||
    !(event.ctrlKey || event.metaKey) ||
    event.key.toLowerCase() !== 'z' ||
    isEditableElement(event.target) ||
    !tokenStore.canUndo
  ) {
    return;
  }
  event.preventDefault();
  handleUndo();
}

function handlePresetApplied(preset: TokenPreset): void {
  showUndoToast(`已套用「${preset.label}」起手色票`);
}

function handleWcagFixed(outcome: WcagFixOutcome): void {
  if (outcome.kind === 'dualBackground') {
    flashChangedColorKeys(outcome.changedKeys);
  } else if (outcome.changedKeys) {
    flashChangedColorKeys(outcome.changedKeys);
  }
  showUndoToast(outcome.message);
}

function openMobileDrawer(): void {
  isDrawerOpen.value = true;
}

function closeMobileDrawer(): void {
  isDrawerOpen.value = false;
  isDrawerExpanded.value = false;
}

function handleDesktopMediaChange(event: MediaQueryListEvent): void {
  if (event.matches && isDrawerOpen.value) {
    closeMobileDrawer();
  }
}

onMounted(() => {
  if (typeof window.matchMedia === 'function') {
    desktopMediaQuery = window.matchMedia('(min-width: 1024px)');
    desktopMediaQuery.addEventListener('change', handleDesktopMediaChange);
  }
  window.addEventListener('keydown', handleGlobalUndoKeydown);
});

onBeforeUnmount(() => {
  clearToastTimer();
  clearHighlightTimer();
  desktopMediaQuery?.removeEventListener('change', handleDesktopMediaChange);
  window.removeEventListener('keydown', handleGlobalUndoKeydown);
});

defineExpose({ showToast });
</script>

<template>
  <div class="workbench-app-shell flex min-h-screen flex-col bg-white text-zinc-900">
    <WorkbenchHeader
      :wcag-pass-count="tokenStore.wcagPassCount"
      :wcag-total-count="wcagTotalCount"
      :wcag-fail-count="tokenStore.wcagFailCount"
      :can-undo="tokenStore.canUndo"
      :can-reset="!tokenStore.isDefaultTokens"
      @open-export="isExportOpen = true"
      @undo="handleUndo"
      @reset="handleReset"
      @focus-wcag="handleFocusWcag"
    />

    <div
      class="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[348px_minmax(0,1fr)] xl:grid-cols-[380px_minmax(0,1fr)]"
    >
      <aside
        class="hidden border-b border-zinc-900 bg-white lg:block lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:border-r lg:border-b-0"
      >
        <TokenControlPanel
          :highlighted-keys="highlightedColorKeys"
          @preset-applied="handlePresetApplied"
          @wcag-fixed="handleWcagFixed"
        />
      </aside>
      <main
        class="flex min-h-0 min-w-0 flex-col"
        :class="
          isDrawerOpen
            ? isDrawerExpanded
              ? 'pb-[88vh] lg:pb-0'
              : 'pb-[58vh] lg:pb-0'
            : 'pb-20 lg:pb-0'
        "
      >
        <PreviewStage />
      </main>
    </div>

    <div
      class="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-900 bg-white px-3 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom,0px))] lg:hidden"
    >
      <div class="flex gap-2">
        <button
          ref="mobileTriggerRef"
          type="button"
          data-testid="mobile-drawer-trigger"
          :aria-expanded="isDrawerOpen"
          aria-controls="mobile-control-drawer"
          class="flex min-h-11 flex-1 cursor-pointer items-center justify-between gap-2 border border-zinc-900 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
          @click="openMobileDrawer"
        >
          <span class="inline-flex items-center gap-2">
            <SlidersHorizontal class="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>調色與檢核</span>
          </span>
          <span
            data-testid="mobile-wcag-badge"
            class="px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums"
            :class="
              tokenStore.wcagFailCount > 0 ? 'bg-red-700 text-white' : 'bg-emerald-800 text-white'
            "
          >
            {{ wcagBadgeText }}
          </span>
        </button>
      </div>
    </div>

    <MobileControlDrawer
      :open="isDrawerOpen"
      :expanded="isDrawerExpanded"
      drawer-id="mobile-control-drawer"
      title="調色與檢核"
      :badge-text="wcagBadgeText"
      :badge-tone="wcagBadgeTone"
      :disable-escape="hasOpenModal"
      :return-focus-el="mobileTriggerRef"
      @close="closeMobileDrawer"
      @toggle-expand="isDrawerExpanded = !isDrawerExpanded"
    >
      <TokenControlPanel
        id-prefix="mobile-drawer"
        :highlighted-keys="highlightedColorKeys"
        @preset-applied="handlePresetApplied"
        @wcag-fixed="handleWcagFixed"
      />
    </MobileControlDrawer>

    <ExportCodeModal
      :open="isExportOpen"
      :tokens="tokenStore.tokens"
      @close="isExportOpen = false"
      @copied="handleExportCopied"
    />

    <AppToast
      :message="isExportOpen && toastState?.kind === 'undo' ? null : (toastState?.message ?? null)"
      :action-label="toastState?.actionLabel"
      :dismissible="toastState?.dismissible ?? false"
      :offset-class="toastOffsetClass"
      @action="handleToastAction"
      @dismiss="dismissToast"
    />
  </div>
</template>
