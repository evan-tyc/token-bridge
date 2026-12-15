<script setup lang="ts">
import { SlidersHorizontal } from 'lucide-vue-next';
import { MotionConfig } from 'motion-v';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import AppToast from '@/components/common/AppToast.vue';
import HelpModal from '@/components/common/HelpModal.vue';
import InteractiveTourOverlay from '@/components/common/InteractiveTourOverlay.vue';
import ControlPanelTabs from '@/components/controls/ControlPanelTabs.vue';
import LocalBookmarksPanel from '@/components/controls/LocalBookmarksPanel.vue';
import TokenControlPanel from '@/components/controls/TokenControlPanel.vue';
import ExportCodeModal from '@/components/export/ExportCodeModal.vue';
import MobileControlDrawer from '@/components/layout/MobileControlDrawer.vue';
import WorkbenchHeader from '@/components/layout/WorkbenchHeader.vue';
import PreviewStage from '@/components/preview/PreviewStage.vue';
import { DESKTOP_TOUR_STEPS, type TourStepConfig } from '@/constants/tour';
import { type RemovedBookmarkPayload, useBookmarkStore } from '@/stores/useBookmarkStore';
import { useTokenStore } from '@/stores/useTokenStore';
import { useWorkbenchThemeStore } from '@/stores/useWorkbenchThemeStore';
import type {
  ExportFormat,
  LocalColorBookmark,
  PresetScanAnimationEvent,
  TokenColorKey,
  TokenPreset,
  WcagFixOutcome,
  WorkbenchControlTab,
} from '@/types/tokens';
import { runCircularThemeTransition } from '@/utils/motion';
import { scrollElementInsideContainer } from '@/utils/scroll';
import { clearShareParamFromLocation, parseShareTokensFromSearch } from '@/utils/shareUrl';
import { getExportFormatMeta } from '@/utils/tokenExport';

type ToastKind = 'undo' | 'notice';

interface ToastState {
  id: number;
  kind: ToastKind;
  message: string;
  actionLabel?: string;
  dismissible?: boolean;
  durationMs: number | null;
  boundRevision?: number;
  onAction?: () => void;
}

const tokenStore = useTokenStore();
const bookmarkStore = useBookmarkStore();
const themeStore = useWorkbenchThemeStore();
const activeControlTab = ref<WorkbenchControlTab>('controls');
const isExportOpen = ref(false);
const isHelpOpen = ref(false);
const isTourOpen = ref(false);
const tourPreviousTab = ref<WorkbenchControlTab | null>(null);
const isDrawerOpen = ref(false);
const isDrawerExpanded = ref(false);
const desktopAsideRef = ref<HTMLElement | null>(null);
const mobileDrawerRef = ref<InstanceType<typeof MobileControlDrawer> | null>(null);
const mobileTriggerRef = ref<HTMLButtonElement | null>(null);
const mobileWcagTriggerRef = ref<HTMLButtonElement | null>(null);
const lastDrawerTriggerEl = ref<HTMLElement | null>(null);
const pendingDrawerAnchorId = ref<string | null>(null);
const isWcagAnchored = ref(false);
const toastState = ref<ToastState | null>(null);
const highlightedColorKeys = ref<TokenColorKey[]>([]);
const presetScanEvent = ref<PresetScanAnimationEvent | null>(null);
const hasActiveShareQueryParam = ref(false);
let presetScanNonce = 0;
let toastSequence = 0;
let toastTimer: ReturnType<typeof setTimeout> | null = null;
let highlightTimer: ReturnType<typeof setTimeout> | null = null;
let anchorTimer: ReturnType<typeof setTimeout> | null = null;
let desktopMediaQuery: MediaQueryList | null = null;

function resolveIsDesktopViewport(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return true;
  }
  return window.matchMedia('(min-width: 1024px)').matches;
}

const isDesktopViewport = ref(resolveIsDesktopViewport());

const toastOffsetClass = computed(() => {
  if (hasOpenModal.value) {
    return 'inset-x-3 top-3 sm:inset-x-auto sm:top-4 sm:right-5';
  }
  if (isDrawerOpen.value) {
    return isDrawerExpanded.value
      ? 'inset-x-3 top-2 sm:inset-x-auto sm:right-5 lg:top-auto lg:bottom-5'
      : 'inset-x-3 top-16 sm:inset-x-auto sm:right-5 lg:top-auto lg:bottom-5';
  }
  return 'inset-x-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] sm:inset-x-auto sm:right-5 lg:bottom-5';
});

const wcagTotalCount = computed(() => tokenStore.wcagResults.length);
const wcagBadgeText = computed(() =>
  tokenStore.wcagFailCount > 0
    ? `${tokenStore.wcagFailCount} 項未通過`
    : `${wcagTotalCount.value}/${wcagTotalCount.value} 通過`,
);
const wcagBadgeTone = computed<'danger' | 'success'>(() =>
  tokenStore.wcagFailCount > 0 ? 'danger' : 'success',
);
const hasOpenModal = computed(() => isExportOpen.value || isHelpOpen.value || isTourOpen.value);

function getHelpButtonEl(): HTMLElement | null {
  if (typeof document === 'undefined') {
    return null;
  }
  return document.querySelector<HTMLElement>('[data-testid="header-help-btn"]');
}

function openExportModal(): void {
  isHelpOpen.value = false;
  isTourOpen.value = false;
  isExportOpen.value = true;
}

function openHelpModal(): void {
  isExportOpen.value = false;
  isTourOpen.value = false;
  isHelpOpen.value = true;
}

async function startDesktopTour(): Promise<void> {
  tourPreviousTab.value = activeControlTab.value;
  isExportOpen.value = false;
  isHelpOpen.value = false;
  await nextTick();
  isTourOpen.value = true;
}

async function prepareTourStep(step: TourStepConfig): Promise<void> {
  if (step.requireTab && activeControlTab.value !== step.requireTab) {
    activeControlTab.value = step.requireTab;
  }
  await nextTick();
  if (step.scrollTargetId && desktopAsideRef.value) {
    const target = document.getElementById(step.scrollTargetId);
    if (target && desktopAsideRef.value.contains(target)) {
      scrollElementInsideContainer(desktopAsideRef.value, target, 16, { instant: true });
    }
  }
}

function closeDesktopTour(completed = false): void {
  isTourOpen.value = false;
  if (tourPreviousTab.value !== null) {
    activeControlTab.value = tourPreviousTab.value;
    tourPreviousTab.value = null;
  }
  if (completed) {
    showToast('已完成 4 步工作台導覽');
  }
}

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
    boundRevision?: number;
  },
): void {
  const nextKind: ToastKind = options?.kind ?? 'notice';
  const duration = options?.persistent ? null : (options?.durationMs ?? 2400);
  clearToastTimer();
  toastSequence += 1;
  toastState.value = {
    id: toastSequence,
    kind: nextKind,
    message,
    actionLabel: options?.actionLabel,
    dismissible: options?.dismissible,
    durationMs: duration,
    boundRevision: options?.boundRevision,
    onAction: options?.onAction,
  };
  if (duration === null) {
    return;
  }
  toastTimer = setTimeout(() => {
    toastState.value = null;
    toastTimer = null;
  }, duration);
}

function dismissToast(): void {
  clearToastTimer();
  toastState.value = null;
}

function handleToastAction(): void {
  const action = toastState.value?.onAction;
  if (action) {
    action();
  }
}

function handleExportCopied(format: ExportFormat): void {
  const { label } = getExportFormatMeta(format);
  showToast(`已複製 ${label}`);
}

function handleExportDownloaded(format: ExportFormat): void {
  const { filename } = getExportFormatMeta(format);
  showToast(`已下載 ${filename}`);
}

function handleShareUrlCopied(): void {
  showToast('已複製分享配色連結');
}

function showUndoToast(message: string): void {
  showToast(message, {
    kind: 'undo',
    actionLabel: '復原',
    dismissible: true,
    durationMs: 4000,
    boundRevision: tokenStore.historyRevision,
    onAction: () => {
      handleUndo();
    },
  });
}

watch(
  () => tokenStore.historyRevision,
  (revision) => {
    if (hasActiveShareQueryParam.value) {
      clearShareParamFromLocation();
      hasActiveShareQueryParam.value = false;
    }
    if (toastState.value?.kind === 'undo' && toastState.value.boundRevision !== revision) {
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
  const undone = tokenStore.undo();
  if (undone) {
    showToast(`已復原：${undone.label}`);
  }
}

function handleRedo(): void {
  const redone = tokenStore.redo();
  if (redone) {
    showToast(`已重做：${redone.label}`);
  }
}

function handleReset(): void {
  if (tokenStore.applyResetToDefault()) {
    showUndoToast('已重設為預設色票與設定');
  }
}

function clearAnchorTimer(): void {
  if (anchorTimer !== null) {
    clearTimeout(anchorTimer);
    anchorTimer = null;
  }
}

function pulseWcagAnchor(): void {
  clearAnchorTimer();
  isWcagAnchored.value = true;
  anchorTimer = setTimeout(() => {
    isWcagAnchored.value = false;
    anchorTimer = null;
  }, 800);
}

async function handleFocusWcag(): Promise<void> {
  activeControlTab.value = 'controls';
  await nextTick();
  const asideEl = desktopAsideRef.value;
  const heading = document.getElementById('section-wcag-heading');
  if (!asideEl || !heading) {
    return;
  }
  scrollElementInsideContainer(asideEl, heading, 14);
  heading.focus({ preventScroll: true });
  pulseWcagAnchor();
}

const TEXT_INPUT_TYPES = new Set([
  '',
  'text',
  'email',
  'search',
  'password',
  'url',
  'tel',
  'number',
]);

function isTextInputElement(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) {
    return false;
  }
  if (el.isContentEditable || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') {
    return true;
  }
  if (el instanceof HTMLInputElement) {
    return TEXT_INPUT_TYPES.has(el.type.toLowerCase());
  }
  return false;
}

function handleGlobalKeydown(event: KeyboardEvent): void {
  if (
    hasOpenModal.value ||
    event.isComposing ||
    isTextInputElement(event.target) ||
    isTextInputElement(document.activeElement)
  ) {
    return;
  }

  if (event.key === '?' && !event.ctrlKey && !event.metaKey && !event.altKey && !event.repeat) {
    event.preventDefault();
    openHelpModal();
    return;
  }

  if (event.altKey || !(event.ctrlKey || event.metaKey)) {
    return;
  }

  const key = event.key.toLowerCase();
  if (key === 'z' && !event.shiftKey) {
    if (!tokenStore.canUndo) {
      return;
    }
    event.preventDefault();
    handleUndo();
    return;
  }

  const isRedoShortcut =
    (key === 'z' && event.shiftKey) ||
    (key === 'y' && event.ctrlKey && !event.metaKey && !event.shiftKey);
  if (isRedoShortcut && tokenStore.canRedo) {
    event.preventDefault();
    handleRedo();
  }
}

function handlePresetApplied(preset: TokenPreset): void {
  presetScanNonce += 1;
  presetScanEvent.value = {
    nonce: presetScanNonce,
    presetId: preset.id,
    primaryHex: preset.colors.primary,
    secondaryHex: preset.colors.secondary,
  };
  showUndoToast(`已套用「${preset.label}」起手色票`);
}

function handleToggleTheme(event?: MouseEvent): void {
  let origin: { x: number; y: number } | undefined;
  if (event && (event.clientX !== 0 || event.clientY !== 0)) {
    origin = { x: event.clientX, y: event.clientY };
  } else if (typeof document !== 'undefined') {
    const btn =
      event?.currentTarget instanceof HTMLElement
        ? event.currentTarget
        : document.querySelector<HTMLElement>('[data-testid="header-theme-toggle-btn"]');
    if (btn) {
      const rect = btn.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        origin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      }
    }
  }

  runCircularThemeTransition(() => {
    themeStore.toggleTheme();
  }, origin);
}

function handleWcagFixed(outcome: WcagFixOutcome): void {
  if (outcome.kind === 'dualBackground') {
    flashChangedColorKeys(outcome.changedKeys);
  } else if (outcome.changedKeys) {
    flashChangedColorKeys(outcome.changedKeys);
  }
  showUndoToast(outcome.message);
}

function handleBookmarkSaved(bookmark: LocalColorBookmark): void {
  showToast(`已儲存書籤「${bookmark.name}」`);
}

function handleBookmarkApplied(bookmark: LocalColorBookmark): void {
  if (tokenStore.applyTokensSnapshot(bookmark.tokens, `套用書籤「${bookmark.name}」`)) {
    showUndoToast(`已套用書籤「${bookmark.name}」`);
  } else {
    showToast(`目前配色已與「${bookmark.name}」相同`);
  }
}

function handleBookmarkToggledLike(bookmark: LocalColorBookmark): void {
  showToast(bookmark.liked ? `已標記喜愛「${bookmark.name}」` : `已取消喜愛「${bookmark.name}」`);
}

function handleBookmarkToggledFinal(bookmark: LocalColorBookmark): void {
  showToast(
    bookmark.isFinal
      ? `已將「${bookmark.name}」設為唯一定案並置頂`
      : `已取消「${bookmark.name}」唯一定案`,
  );
}

function handleRestoreBookmark(payload: RemovedBookmarkPayload): void {
  const result = bookmarkStore.restoreBookmark(payload.bookmark, payload.index);
  if (result.status === 'restored') {
    showToast(`已復原書籤「${result.bookmark.name}」`);
  } else if (result.status === 'limit') {
    showToast('已達 12 筆書籤上限，無法復原該書籤。', { durationMs: 3200 });
  }
}

function handleBookmarkRemoved(payload: RemovedBookmarkPayload): void {
  showToast(`已刪除書籤「${payload.bookmark.name}」`, {
    kind: 'notice',
    actionLabel: '復原',
    dismissible: true,
    durationMs: 5000,
    onAction: () => {
      handleRestoreBookmark(payload);
    },
  });
}

function handleBookmarkLimitReached(): void {
  showToast('已達 12 筆書籤上限，請先刪除舊書籤後再儲存。', { durationMs: 3200 });
}

function openMobileDrawer(): void {
  lastDrawerTriggerEl.value = mobileTriggerRef.value;
  pendingDrawerAnchorId.value = null;
  isDrawerOpen.value = true;
}

function openMobileDrawerAtWcag(): void {
  activeControlTab.value = 'controls';
  lastDrawerTriggerEl.value = mobileWcagTriggerRef.value;
  pendingDrawerAnchorId.value = 'mobile-drawer-section-wcag-heading';
  isDrawerOpen.value = true;
  pulseWcagAnchor();
}

async function handleMobileDrawerWcagAnchor(): Promise<void> {
  activeControlTab.value = 'controls';
  await nextTick();
  if (mobileDrawerRef.value?.scrollToElementById('mobile-drawer-section-wcag-heading')) {
    pulseWcagAnchor();
  }
}

function closeMobileDrawer(): void {
  isDrawerOpen.value = false;
  isDrawerExpanded.value = false;
  pendingDrawerAnchorId.value = null;
}

function handleDesktopMediaChange(event: MediaQueryListEvent): void {
  isDesktopViewport.value = event.matches;
  if (event.matches && isDrawerOpen.value) {
    closeMobileDrawer();
  }
  if (!event.matches && isTourOpen.value) {
    closeDesktopTour(false);
  }
}

onMounted(() => {
  const shareResult = parseShareTokensFromSearch(window.location.search);
  if (shareResult.status === 'valid') {
    if (tokenStore.hydrateTokens(shareResult.tokens)) {
      hasActiveShareQueryParam.value = true;
      showToast('已載入分享配色連結', { durationMs: 2400 });
    }
  } else if (shareResult.status === 'invalid') {
    clearShareParamFromLocation();
    showToast('分享連結格式無效或已損毀，已還原預設配色。', { durationMs: 3600 });
  }

  if (typeof window.matchMedia === 'function') {
    desktopMediaQuery = window.matchMedia('(min-width: 1024px)');
    isDesktopViewport.value = desktopMediaQuery.matches;
    desktopMediaQuery.addEventListener('change', handleDesktopMediaChange);
  }
  window.addEventListener('keydown', handleGlobalKeydown);
});

onBeforeUnmount(() => {
  clearToastTimer();
  clearHighlightTimer();
  clearAnchorTimer();
  desktopMediaQuery?.removeEventListener('change', handleDesktopMediaChange);
  window.removeEventListener('keydown', handleGlobalKeydown);
});

defineExpose({ showToast });
</script>

<template>
  <MotionConfig reduced-motion="user">
    <div
      class="workbench-app-shell flex min-h-screen flex-col bg-white text-zinc-900 dark:bg-gorilla dark:text-zinc-100"
    >
      <WorkbenchHeader
        :wcag-pass-count="tokenStore.wcagPassCount"
        :wcag-total-count="wcagTotalCount"
        :wcag-fail-count="tokenStore.wcagFailCount"
        :can-undo="tokenStore.canUndo"
        :can-redo="tokenStore.canRedo"
        :undo-label="tokenStore.nextUndoLabel"
        :redo-label="tokenStore.nextRedoLabel"
        :can-reset="!tokenStore.isDefaultTokens"
        :workbench-theme="themeStore.theme"
        @open-help="openHelpModal"
        @open-export="openExportModal"
        @toggle-theme="handleToggleTheme"
        @undo="handleUndo"
        @redo="handleRedo"
        @reset="handleReset"
        @focus-wcag="handleFocusWcag"
      />

      <div
        class="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[348px_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)] xl:grid-cols-[380px_minmax(0,1fr)]"
      >
        <aside
          v-if="isDesktopViewport"
          class="hidden border-b border-zinc-900 bg-white lg:flex lg:min-h-0 lg:flex-col lg:overflow-x-hidden lg:border-r lg:border-b-0 dark:border-gorilla-border-strong dark:bg-gorilla"
        >
          <ControlPanelTabs
            v-model="activeControlTab"
            :bookmark-count="bookmarkStore.bookmarks.length"
          />

          <div
            ref="desktopAsideRef"
            data-testid="desktop-aside-scroll"
            class="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain [scrollbar-gutter:stable]"
          >
            <div
              v-if="activeControlTab === 'controls'"
              id="tabpanel-controls"
              role="tabpanel"
              aria-labelledby="tab-controls"
            >
              <TokenControlPanel
                :highlighted-keys="highlightedColorKeys"
                :wcag-anchored="isWcagAnchored"
                @preset-applied="handlePresetApplied"
                @wcag-fixed="handleWcagFixed"
              />
            </div>

            <div v-else id="tabpanel-bookmarks" role="tabpanel" aria-labelledby="tab-bookmarks">
              <LocalBookmarksPanel
                @saved="handleBookmarkSaved"
                @applied="handleBookmarkApplied"
                @toggled-like="handleBookmarkToggledLike"
                @toggled-final="handleBookmarkToggledFinal"
                @removed="handleBookmarkRemoved"
                @limit-reached="handleBookmarkLimitReached"
              />
            </div>
          </div>
        </aside>
        <main
          class="flex min-h-0 min-w-0 flex-col pb-[calc(5rem+env(safe-area-inset-bottom,0px))] lg:pb-0"
        >
          <PreviewStage :preset-scan-event="presetScanEvent" :suppress-preset-scan="isDrawerOpen" />
        </main>
      </div>

      <div
        v-if="!isDesktopViewport"
        data-testid="mobile-bottom-action-bar"
        :inert="isDrawerOpen"
        class="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-900 bg-white px-3 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom,0px))] lg:hidden dark:border-gorilla-border-strong dark:bg-gorilla"
      >
        <div class="flex border border-zinc-900 bg-zinc-900 dark:border-lava dark:bg-lava">
          <button
            ref="mobileTriggerRef"
            type="button"
            data-testid="mobile-drawer-trigger"
            :aria-expanded="isDrawerOpen"
            aria-controls="mobile-control-drawer"
            class="flex min-h-11 flex-1 cursor-pointer items-center gap-2 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white dark:bg-lava dark:text-lava-ink dark:hover:bg-lava-hover dark:focus-visible:outline-lava-ink"
            @click="openMobileDrawer"
          >
            <SlidersHorizontal class="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>調色與檢核</span>
          </button>

          <button
            ref="mobileWcagTriggerRef"
            type="button"
            data-testid="mobile-wcag-badge"
            aria-label="開啟抽屜並跳至無障礙檢核"
            title="開啟並跳至無障礙檢核"
            class="inline-flex min-h-11 shrink-0 cursor-pointer items-center border-l border-white/25 px-3 py-2 font-mono text-xs font-semibold tabular-nums transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white dark:border-lava-ink/25"
            :class="
              tokenStore.wcagFailCount > 0
                ? 'bg-red-700 text-white dark:bg-red-600'
                : 'bg-emerald-800 text-white dark:bg-emerald-700'
            "
            @click="openMobileDrawerAtWcag"
          >
            {{ wcagBadgeText }}
          </button>
        </div>
      </div>

      <MobileControlDrawer
        v-if="!isDesktopViewport"
        ref="mobileDrawerRef"
        :open="isDrawerOpen"
        :expanded="isDrawerExpanded"
        drawer-id="mobile-control-drawer"
        title="調色與檢核"
        :badge-text="wcagBadgeText"
        :badge-tone="wcagBadgeTone"
        :disable-escape="hasOpenModal"
        :return-focus-el="lastDrawerTriggerEl ?? mobileTriggerRef"
        :pending-scroll-target-id="pendingDrawerAnchorId"
        @close="closeMobileDrawer"
        @toggle-expand="isDrawerExpanded = !isDrawerExpanded"
        @badge-click="handleMobileDrawerWcagAnchor"
        @scroll-target-handled="pendingDrawerAnchorId = null"
      >
        <template #tabs>
          <ControlPanelTabs
            v-model="activeControlTab"
            :bookmark-count="bookmarkStore.bookmarks.length"
            id-prefix="mobile-drawer"
            test-id-prefix="mobile-drawer-tab"
          />
        </template>

        <div
          v-if="activeControlTab === 'controls'"
          id="mobile-drawer-tabpanel-controls"
          role="tabpanel"
          aria-labelledby="mobile-drawer-tab-controls"
        >
          <TokenControlPanel
            id-prefix="mobile-drawer"
            :highlighted-keys="highlightedColorKeys"
            :wcag-anchored="isWcagAnchored"
            :show-mobile-reset="true"
            :can-reset="!tokenStore.isDefaultTokens"
            @preset-applied="handlePresetApplied"
            @wcag-fixed="handleWcagFixed"
            @reset="handleReset"
          />
        </div>

        <div
          v-else
          id="mobile-drawer-tabpanel-bookmarks"
          role="tabpanel"
          aria-labelledby="mobile-drawer-tab-bookmarks"
        >
          <LocalBookmarksPanel
            id-prefix="mobile-drawer"
            @saved="handleBookmarkSaved"
            @applied="handleBookmarkApplied"
            @toggled-like="handleBookmarkToggledLike"
            @toggled-final="handleBookmarkToggledFinal"
            @removed="handleBookmarkRemoved"
            @limit-reached="handleBookmarkLimitReached"
          />
        </div>
      </MobileControlDrawer>

      <ExportCodeModal
        :open="isExportOpen"
        :tokens="tokenStore.tokens"
        @close="isExportOpen = false"
        @copied="handleExportCopied"
        @downloaded="handleExportDownloaded"
        @share-copied="handleShareUrlCopied"
      />

      <HelpModal :open="isHelpOpen" @close="isHelpOpen = false" @start-tour="startDesktopTour" />

      <InteractiveTourOverlay
        v-if="isDesktopViewport"
        :open="isTourOpen"
        :steps="DESKTOP_TOUR_STEPS"
        :prepare-step="prepareTourStep"
        :return-focus-el="getHelpButtonEl()"
        @close="closeDesktopTour(false)"
        @complete="closeDesktopTour(true)"
      />

      <AppToast
        :message="
          hasOpenModal && toastState?.kind === 'undo' ? null : (toastState?.message ?? null)
        "
        :toast-key="toastState?.id ?? 0"
        :duration-ms="toastState?.durationMs ?? null"
        :action-label="toastState?.actionLabel"
        :dismissible="toastState?.dismissible ?? false"
        :offset-class="toastOffsetClass"
        @action="handleToastAction"
        @dismiss="dismissToast"
      />
    </div>
  </MotionConfig>
</template>
