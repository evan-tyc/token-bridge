<script setup lang="ts">
import { Bookmark, Check, Heart, Pin, Trash2 } from 'lucide-vue-next';
import { ref } from 'vue';
import { resolveFontOption, resolveShadowOption, resolveSpacingOption } from '@/constants/tokens';
import { MAX_LOCAL_BOOKMARKS, useBookmarkStore } from '@/stores/useBookmarkStore';
import { useTokenStore } from '@/stores/useTokenStore';
import type { LocalColorBookmark } from '@/types/tokens';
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
  removed: [bookmark: LocalColorBookmark];
  'limit-reached': [];
}>();

const tokenStore = useTokenStore();
const bookmarkStore = useBookmarkStore();
const draftName = ref('');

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
  const result = bookmarkStore.saveBookmark(tokenStore.tokens, draftName.value);
  if (result.status === 'limit') {
    emit('limit-reached');
    return;
  }
  draftName.value = '';
  emit('saved', result.bookmark);
}

function handleApply(item: LocalColorBookmark): void {
  emit('applied', item);
}

function handleToggleLike(id: string): void {
  const updated = bookmarkStore.toggleLike(id);
  if (updated) {
    emit('toggled-like', updated);
  }
}

function handleToggleFinal(id: string): void {
  const updated = bookmarkStore.toggleFinal(id);
  if (updated) {
    emit('toggled-final', updated);
  }
}

function handleRemove(id: string): void {
  const removed = bookmarkStore.removeBookmark(id);
  if (removed) {
    emit('removed', removed);
  }
}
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

    <section :aria-labelledby="scopedId('bookmarks-list-heading')" class="px-4 py-3.5">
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

      <div v-else class="space-y-2.5" data-testid="bookmarks-list">
        <article
          v-for="item in bookmarkStore.sortedBookmarks"
          :key="item.id"
          data-testid="bookmark-card"
          :data-bookmark-id="item.id"
          class="border bg-white p-3 transition-colors dark:bg-gorilla-recess"
          :class="
            item.isFinal
              ? 'border-zinc-900 ring-1 ring-zinc-900 dark:border-lava dark:ring-lava'
              : 'border-zinc-300 dark:border-gorilla-border-strong'
          "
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
              type="button"
              data-testid="bookmark-like-btn"
              :aria-pressed="item.liked"
              :aria-label="item.liked ? `取消標記「${item.name}」` : `標記喜愛「${item.name}」`"
              :title="item.liked ? '取消喜愛標記' : '標記喜愛'"
              class="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:focus-visible:outline-lava"
              :class="
                item.liked
                  ? 'border-red-700 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-500 dark:bg-red-950/60 dark:text-red-300 dark:hover:bg-red-950'
                  : 'border-zinc-300 bg-white text-zinc-600 hover:bg-zinc-100 dark:border-gorilla-border-strong dark:bg-gorilla dark:text-gorilla-muted dark:hover:bg-gorilla-hover dark:hover:text-zinc-100'
              "
              @click="handleToggleLike(item.id)"
            >
              <Heart
                class="h-3.5 w-3.5"
                :class="item.liked ? 'fill-current' : ''"
                aria-hidden="true"
              />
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
              <Pin class="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              data-testid="bookmark-delete-btn"
              :aria-label="`刪除書籤「${item.name}」`"
              title="刪除書籤"
              class="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center border border-zinc-300 bg-white text-zinc-600 transition-colors hover:border-red-700 hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:border-gorilla-border-strong dark:bg-gorilla dark:text-gorilla-muted dark:hover:border-red-500 dark:hover:bg-red-950/60 dark:hover:text-red-300 dark:focus-visible:outline-lava"
              @click="handleRemove(item.id)"
            >
              <Trash2 class="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </article>
      </div>
    </section>
  </div>
</template>
