<script setup lang="ts">
import { Bookmark, Check, Heart, Pin, Trash2 } from 'lucide-vue-next';
import { Motion } from 'motion-v';
import { nextTick, onBeforeUnmount, ref } from 'vue';
import { resolveFontOption, resolveShadowOption, resolveSpacingOption } from '@/constants/tokens';
import {
  MAX_LOCAL_BOOKMARKS,
  type RemovedBookmarkPayload,
  useBookmarkStore,
} from '@/stores/useBookmarkStore';
import { useTokenStore } from '@/stores/useTokenStore';
import type { LocalColorBookmark } from '@/types/tokens';
import {
  SPRING_LAYOUT,
  SPRING_SNAPPY,
  animateBookmarkPinPromote,
  animateHeartToggle,
  createMotionContext,
  spawnHeartParticles,
} from '@/utils/motion';
import { scrollElementInsideContainer } from '@/utils/scroll';
import { evaluateWcagChecks } from '@/utils/wcag';

const props = withDefaults(
  defineProps<{
    idPrefix?: string;
  }>(),
  {
    idPrefix: '',
  },
);

const emit = defineEmits<{
  saved: [bookmark: LocalColorBookmark];
  applied: [bookmark: LocalColorBookmark];
  'toggled-like': [bookmark: LocalColorBookmark];
  'toggled-final': [bookmark: LocalColorBookmark];
  removed: [payload: RemovedBookmarkPayload];
  'limit-reached': [];
}>();

const CONFIRM_DELETE_TIMEOUT_MS = 2500;

const tokenStore = useTokenStore();
const bookmarkStore = useBookmarkStore();
const draftName = ref('');
const listSectionRef = ref<HTMLElement | null>(null);
const listRef = ref<HTMLDivElement | null>(null);
const promotedBookmarkId = ref<string | null>(null);
const confirmingDeleteId = ref<string | null>(null);
const heartIconRefs = new Map<string, HTMLElement>();
const heartButtonRefs = new Map<string, HTMLElement>();
const pinIconRefs = new Map<string, HTMLElement>();
const motionCtx = createMotionContext();
let promotedTimer: ReturnType<typeof setTimeout> | null = null;
let confirmDeleteTimer: ReturnType<typeof setTimeout> | null = null;
let isUnmounted = false;

function setHeartRef(id: string, el: unknown): void {
  if (el instanceof HTMLElement) {
    heartIconRefs.set(id, el);
  } else {
    heartIconRefs.delete(id);
  }
}

function setHeartButtonRef(id: string, el: unknown): void {
  if (el instanceof HTMLElement) {
    heartButtonRefs.set(id, el);
  } else {
    heartButtonRefs.delete(id);
  }
}

function setPinRef(id: string, el: unknown): void {
  if (el instanceof HTMLElement) {
    pinIconRefs.set(id, el);
  } else {
    pinIconRefs.delete(id);
  }
}

function clearPromotedTimer(): void {
  if (promotedTimer !== null) {
    clearTimeout(promotedTimer);
    promotedTimer = null;
  }
}

function clearConfirmDelete(): void {
  if (confirmDeleteTimer !== null) {
    clearTimeout(confirmDeleteTimer);
    confirmDeleteTimer = null;
  }
  confirmingDeleteId.value = null;
}

function armConfirmDelete(id: string): void {
  clearConfirmDelete();
  confirmingDeleteId.value = id;
  confirmDeleteTimer = setTimeout(() => {
    confirmingDeleteId.value = null;
    confirmDeleteTimer = null;
  }, CONFIRM_DELETE_TIMEOUT_MS);
}

function findScrollableAncestor(el: HTMLElement | null): HTMLElement | null {
  if (typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') {
    return null;
  }
  let current = el?.parentElement ?? null;
  while (current) {
    const overflowY = window.getComputedStyle(current).overflowY;
    if (
      (overflowY === 'auto' || overflowY === 'scroll') &&
      current.scrollHeight > current.clientHeight
    ) {
      return current;
    }
    current = current.parentElement;
  }
  return null;
}

function scopedId(base: string): string {
  return props.idPrefix ? `${props.idPrefix}-${base}` : base;
}

function getWcagSummary(item: LocalColorBookmark): { passCount: number; totalCount: number } {
  const results = evaluateWcagChecks(item.tokens);
  const passCount = results.filter((entry) => entry.passAA).length;
  return { passCount, totalCount: results.length };
}

function getAdvancedSummary(item: LocalColorBookmark): string {
  const font = resolveFontOption(item.tokens.fontFamily).shortLabel;
  const spacing = resolveSpacingOption(item.tokens.spacingDensity).label;
  const shadow = resolveShadowOption(item.tokens.shadowElevation).label;
  return `${font} · ${spacing} · ${shadow}`;
}

function handleSave(): void {
  clearConfirmDelete();
  const result = bookmarkStore.saveBookmark(tokenStore.tokens, draftName.value);
  if (result.status === 'limit') {
    emit('limit-reached');
    return;
  }
  draftName.value = '';
  emit('saved', result.bookmark);
}

function handleApply(item: LocalColorBookmark): void {
  clearConfirmDelete();
  emit('applied', item);
}

async function handleToggleLike(id: string): Promise<void> {
  const updated = bookmarkStore.toggleLike(id);
  if (!updated) {
    return;
  }
  emit('toggled-like', updated);
  await nextTick();
  if (isUnmounted) {
    return;
  }
  motionCtx.add(() => {
    animateHeartToggle(heartIconRefs.get(id) ?? null, updated.liked);
    if (updated.liked) {
      spawnHeartParticles(heartButtonRefs.get(id) ?? null);
    }
  });
}

async function handleToggleFinal(id: string): Promise<void> {
  clearConfirmDelete();
  const updated = bookmarkStore.toggleFinal(id);
  if (!updated) {
    return;
  }
  emit('toggled-final', updated);

  clearPromotedTimer();
  if (updated.isFinal) {
    promotedBookmarkId.value = id;
    promotedTimer = setTimeout(() => {
      promotedBookmarkId.value = null;
      promotedTimer = null;
    }, 650);
  } else if (promotedBookmarkId.value === id) {
    promotedBookmarkId.value = null;
  }

  await nextTick();
  if (isUnmounted) {
    return;
  }

  if (updated.isFinal) {
    const pinnedCard = listRef.value
      ? (Array.from(
          listRef.value.querySelectorAll<HTMLElement>('[data-testid="bookmark-card"]'),
        ).find((el) => el.dataset.bookmarkId === id) ?? null)
      : null;
    const badgeEl =
      pinnedCard?.querySelector<HTMLElement>('[data-testid="bookmark-final-badge"]') ?? null;
    motionCtx.add(() => {
      animateBookmarkPinPromote(pinnedCard, badgeEl, pinIconRefs.get(id) ?? null);
    });

    if (listSectionRef.value) {
      const scrollContainer = findScrollableAncestor(listSectionRef.value);
      if (
        scrollContainer &&
        listSectionRef.value.getBoundingClientRect().top <
          scrollContainer.getBoundingClientRect().top
      ) {
        scrollElementInsideContainer(scrollContainer, listSectionRef.value, 12);
      }
    }
  }
}

function handleRemoveClick(item: LocalColorBookmark): void {
  if (item.isFinal) {
    return;
  }
  if (confirmingDeleteId.value !== item.id) {
    armConfirmDelete(item.id);
    return;
  }
  clearConfirmDelete();
  const result = bookmarkStore.removeBookmark(item.id);
  if (result.status === 'removed') {
    emit('removed', { bookmark: result.bookmark, index: result.index });
  }
}

function handleDeleteKeydown(event: KeyboardEvent, id: string): void {
  if (event.key === 'Escape' && confirmingDeleteId.value === id) {
    event.preventDefault();
    event.stopPropagation();
    clearConfirmDelete();
  }
}

onBeforeUnmount(() => {
  isUnmounted = true;
  clearPromotedTimer();
  clearConfirmDelete();
  motionCtx.revert();
  for (const btn of heartButtonRefs.values()) {
    btn.querySelectorAll('[data-motion-temp]').forEach((node) => node.remove());
  }
  if (listRef.value) {
    listRef.value.querySelectorAll('[data-motion-temp]').forEach((node) => node.remove());
  }
});
</script>

<template>
  <div
    class="divide-y divide-zinc-200 bg-white text-zinc-900 dark:divide-gorilla-divider dark:bg-gorilla dark:text-zinc-100"
  >
    <section :aria-labelledby="scopedId('bookmarks-save-heading')" class="px-4 py-3.5">
      <div class="mb-2.5 flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <Bookmark class="h-3.5 w-3.5 text-zinc-700 dark:text-lava" aria-hidden="true" />
          <h2
            :id="scopedId('bookmarks-save-heading')"
            class="text-sm font-semibold tracking-wide text-zinc-900 dark:text-zinc-100"
          >
            本機配色書籤
          </h2>
        </div>
        <span
          data-testid="bookmarks-count-badge"
          class="font-mono text-xs text-zinc-500 tabular-nums dark:text-gorilla-muted"
        >
          {{ bookmarkStore.bookmarks.length }} / {{ MAX_LOCAL_BOOKMARKS }}
        </span>
      </div>

      <form class="space-y-2" @submit.prevent="handleSave">
        <label :for="scopedId('bookmark-name-input')" class="sr-only">書籤名稱</label>
        <input
          :id="scopedId('bookmark-name-input')"
          v-model="draftName"
          type="text"
          maxlength="32"
          placeholder="輸入書籤名稱（選填，預設自動編號）"
          class="h-9 w-full border border-zinc-300 bg-white px-2.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-zinc-900 dark:border-gorilla-border-strong dark:bg-gorilla-recess dark:text-zinc-100 dark:placeholder:text-gorilla-muted dark:focus-visible:outline-lava"
        />
        <button
          type="submit"
          data-testid="bookmark-save-btn"
          :disabled="bookmarkStore.isAtLimit"
          class="inline-flex h-9 w-full items-center justify-center border text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:focus-visible:outline-white"
          :class="
            bookmarkStore.isAtLimit
              ? 'cursor-not-allowed border-zinc-300 bg-zinc-100 text-zinc-400 dark:border-gorilla-divider dark:bg-gorilla-disabled dark:text-zinc-500'
              : 'cursor-pointer border-zinc-900 bg-zinc-900 text-white hover:bg-zinc-800 dark:border-lava dark:bg-lava dark:text-lava-ink dark:hover:bg-lava-hover'
          "
        >
          {{ bookmarkStore.isAtLimit ? '已達 12 筆上限，請先刪除舊書籤' : '儲存目前配色為書籤' }}
        </button>
      </form>
    </section>

    <section
      ref="listSectionRef"
      :aria-labelledby="scopedId('bookmarks-list-heading')"
      class="px-4 py-3.5"
    >
      <h3 :id="scopedId('bookmarks-list-heading')" class="sr-only">已儲存書籤清單</h3>

      <div
        v-if="bookmarkStore.sortedBookmarks.length === 0"
        data-testid="bookmarks-empty-state"
        class="border border-dashed border-zinc-300 bg-zinc-50 px-3 py-6 text-center dark:border-gorilla-border-strong dark:bg-gorilla-recess"
      >
        <p class="text-xs font-medium text-zinc-700 dark:text-zinc-200">尚未儲存任何配色書籤</p>
        <p class="mt-1 text-[11px] leading-relaxed text-zinc-500 dark:text-gorilla-muted">
          調完一組滿意配色後可存於本機（localStorage），方便隨時比對、標記愛心與設為唯一定案。
        </p>
      </div>

      <div v-else ref="listRef" class="space-y-2.5" data-testid="bookmarks-list">
        <Motion
          v-for="item in bookmarkStore.sortedBookmarks"
          :key="item.id"
          as="article"
          layout
          :transition="SPRING_LAYOUT"
          data-testid="bookmark-card"
          :data-bookmark-id="item.id"
          class="border bg-white p-3 transition-colors dark:bg-gorilla-recess"
          :class="[
            item.isFinal
              ? 'border-zinc-900 ring-1 ring-zinc-900 dark:border-lava dark:ring-lava'
              : 'border-zinc-300 dark:border-gorilla-border-strong',
            promotedBookmarkId === item.id ? 'relative z-20 shadow-2xl' : 'relative z-0',
          ]"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-1.5">
                <h4 class="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  {{ item.name }}
                </h4>
                <span
                  v-if="item.isFinal"
                  data-testid="bookmark-final-badge"
                  class="bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white dark:bg-lava dark:text-lava-ink"
                >
                  唯一定案
                </span>
              </div>
              <p class="mt-0.5 font-mono text-[11px] text-zinc-500 dark:text-gorilla-muted">
                {{ getAdvancedSummary(item) }} · {{ item.tokens.radiusPx }}px /
                {{ item.tokens.fontSizeBasePx }}px
              </p>
            </div>

            <span
              class="shrink-0 px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums"
              :class="
                getWcagSummary(item).passCount === getWcagSummary(item).totalCount
                  ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                  : 'bg-red-50 text-red-700 dark:bg-red-950/70 dark:text-red-300'
              "
            >
              {{ getWcagSummary(item).passCount }}/{{ getWcagSummary(item).totalCount }} AA
            </span>
          </div>

          <div
            class="mt-2.5 grid h-2.5 grid-cols-6 overflow-hidden border border-zinc-200 dark:border-gorilla-border-strong"
            aria-hidden="true"
          >
            <span :style="{ backgroundColor: item.tokens.colors.primary }" />
            <span :style="{ backgroundColor: item.tokens.colors.secondary }" />
            <span :style="{ backgroundColor: item.tokens.colors.background }" />
            <span :style="{ backgroundColor: item.tokens.colors.surface }" />
            <span :style="{ backgroundColor: item.tokens.colors.textPrimary }" />
            <span :style="{ backgroundColor: item.tokens.colors.textMuted }" />
          </div>

          <div class="mt-2.5 flex items-center gap-1.5">
            <button
              type="button"
              data-testid="bookmark-apply-btn"
              :aria-label="`套用書籤「${item.name}」`"
              class="inline-flex h-8 flex-1 cursor-pointer items-center justify-center gap-1 border border-zinc-900 bg-white px-2 text-xs font-medium text-zinc-900 transition-colors hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:border-gorilla-border-strong dark:bg-gorilla dark:text-zinc-100 dark:hover:bg-gorilla-hover dark:focus-visible:outline-lava"
              @click="handleApply(item)"
            >
              <Check class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>套用</span>
            </button>

            <button
              :ref="(el) => setHeartButtonRef(item.id, el)"
              type="button"
              data-testid="bookmark-like-btn"
              :aria-pressed="item.liked"
              :aria-label="item.liked ? `取消標記「${item.name}」` : `標記喜愛「${item.name}」`"
              :title="item.liked ? '取消喜愛標記' : '標記喜愛'"
              class="relative inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center overflow-visible border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:focus-visible:outline-lava"
              :class="
                item.liked
                  ? 'border-red-700 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-500 dark:bg-red-950/60 dark:text-red-300 dark:hover:bg-red-950'
                  : 'border-zinc-300 bg-white text-zinc-600 hover:bg-zinc-100 dark:border-gorilla-border-strong dark:bg-gorilla dark:text-gorilla-muted dark:hover:bg-gorilla-hover dark:hover:text-zinc-100'
              "
              @click="handleToggleLike(item.id)"
            >
              <span :ref="(el) => setHeartRef(item.id, el)" class="inline-flex">
                <Heart
                  class="h-3.5 w-3.5"
                  :class="item.liked ? 'fill-current' : ''"
                  aria-hidden="true"
                />
              </span>
            </button>

            <button
              type="button"
              data-testid="bookmark-final-btn"
              :aria-pressed="item.isFinal"
              :aria-label="
                item.isFinal ? `取消「${item.name}」唯一定案` : `設「${item.name}」為唯一定案`
              "
              :title="item.isFinal ? '取消唯一定案' : '設為唯一定案並置頂'"
              class="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:focus-visible:outline-lava"
              :class="
                item.isFinal
                  ? 'border-zinc-900 bg-zinc-900 text-white hover:bg-zinc-800 dark:border-lava dark:bg-lava dark:text-lava-ink dark:hover:bg-lava-hover dark:focus-visible:outline-white'
                  : 'border-zinc-300 bg-white text-zinc-600 hover:bg-zinc-100 dark:border-gorilla-border-strong dark:bg-gorilla dark:text-gorilla-muted dark:hover:bg-gorilla-hover dark:hover:text-zinc-100'
              "
              @click="handleToggleFinal(item.id)"
            >
              <span :ref="(el) => setPinRef(item.id, el)" class="inline-flex">
                <Pin class="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </button>

            <Motion
              as="button"
              layout
              :transition="SPRING_SNAPPY"
              type="button"
              data-testid="bookmark-delete-btn"
              :disabled="item.isFinal"
              :data-confirming="confirmingDeleteId === item.id ? 'true' : undefined"
              :aria-label="
                item.isFinal
                  ? `唯一定案「${item.name}」受保護，請先取消釘選後再刪除`
                  : confirmingDeleteId === item.id
                    ? `再次點擊以確認刪除書籤「${item.name}」`
                    : `刪除書籤「${item.name}」`
              "
              :title="
                item.isFinal
                  ? '唯一定案受保護，請先取消釘選後再刪除'
                  : confirmingDeleteId === item.id
                    ? '再次點擊確認刪除（2.5 秒後或按 Esc 取消）'
                    : '刪除書籤'
              "
              class="inline-flex h-8 shrink-0 items-center justify-center border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:focus-visible:outline-lava"
              :class="
                item.isFinal
                  ? 'w-8 cursor-not-allowed border-zinc-200 bg-zinc-50 text-zinc-300 dark:border-gorilla-divider dark:bg-gorilla-disabled dark:text-zinc-600'
                  : confirmingDeleteId === item.id
                    ? 'cursor-pointer gap-1 border-red-700 bg-red-700 px-2.5 text-xs font-semibold text-white hover:bg-red-800 dark:border-red-500 dark:bg-red-600 dark:hover:bg-red-500'
                    : 'w-8 cursor-pointer border-zinc-300 bg-white text-zinc-600 hover:border-red-700 hover:bg-red-50 hover:text-red-700 dark:border-gorilla-border-strong dark:bg-gorilla dark:text-gorilla-muted dark:hover:border-red-500 dark:hover:bg-red-950/60 dark:hover:text-red-300'
              "
              @click="handleRemoveClick(item)"
              @keydown="handleDeleteKeydown($event, item.id)"
            >
              <Trash2 class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span v-if="confirmingDeleteId === item.id && !item.isFinal">確認</span>
            </Motion>
          </div>
        </Motion>
      </div>
    </section>
  </div>
</template>
