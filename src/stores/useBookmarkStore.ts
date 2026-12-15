import { defineStore } from 'pinia';
import { computed, shallowRef } from 'vue';
import { cloneTokens } from '@/constants/tokens';
import type { DesignTokenConfig, LocalColorBookmark } from '@/types/tokens';
import { isPlainRecord, sanitizeTokenConfig } from '@/utils/tokenSanitizer';

export const LOCAL_BOOKMARKS_STORAGE_KEY = 'tokenbridge:local-bookmarks';
export const MAX_LOCAL_BOOKMARKS = 12;

export type SaveBookmarkResult =
  { status: 'saved'; bookmark: LocalColorBookmark } | { status: 'limit' };

export type RemoveBookmarkResult =
  | { status: 'removed'; bookmark: LocalColorBookmark; index: number }
  | { status: 'locked'; bookmark: LocalColorBookmark }
  | { status: 'not_found' };

export type RestoreBookmarkResult =
  { status: 'restored'; bookmark: LocalColorBookmark } | { status: 'limit' } | { status: 'exists' };

export interface RemovedBookmarkPayload {
  bookmark: LocalColorBookmark;
  index: number;
}

function generateBookmarkId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `bm-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function sanitizeStoredBookmark(raw: unknown): LocalColorBookmark | null {
  if (!isPlainRecord(raw)) {
    return null;
  }
  if (typeof raw.id !== 'string' || raw.id.trim().length === 0) {
    return null;
  }
  if (typeof raw.name !== 'string' || raw.name.trim().length === 0) {
    return null;
  }
  const tokens = sanitizeTokenConfig(raw.tokens);
  if (!tokens) {
    return null;
  }
  const createdAt =
    typeof raw.createdAt === 'string' && !Number.isNaN(Date.parse(raw.createdAt))
      ? raw.createdAt
      : new Date(0).toISOString();

  return {
    id: raw.id,
    name: raw.name.trim().slice(0, 32),
    tokens,
    liked: Boolean(raw.liked),
    isFinal: Boolean(raw.isFinal),
    createdAt,
  };
}

function loadBookmarksFromStorage(): LocalColorBookmark[] {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return [];
  }
  try {
    const rawJson = window.localStorage.getItem(LOCAL_BOOKMARKS_STORAGE_KEY);
    if (!rawJson) {
      return [];
    }
    const parsed: unknown = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) {
      return [];
    }

    const result: LocalColorBookmark[] = [];
    let hasFinal = false;
    for (const item of parsed) {
      if (result.length >= MAX_LOCAL_BOOKMARKS) {
        break;
      }
      const sanitized = sanitizeStoredBookmark(item);
      if (!sanitized) {
        continue;
      }
      if (sanitized.isFinal) {
        if (hasFinal) {
          sanitized.isFinal = false;
        } else {
          hasFinal = true;
        }
      }
      result.push(sanitized);
    }
    return result;
  } catch {
    return [];
  }
}

function persistBookmarksToStorage(items: LocalColorBookmark[]): void {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(LOCAL_BOOKMARKS_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // 忽略 private mode 或配額滿寫入例外，維持本機記憶體狀態可用
  }
}

/** 本機配色書籤狀態管理（localStorage 持久化，作為單機比較與 Motion layout 載體） */
export const useBookmarkStore = defineStore('bookmarks', () => {
  const bookmarks = shallowRef<LocalColorBookmark[]>(loadBookmarksFromStorage());

  const isAtLimit = computed(() => bookmarks.value.length >= MAX_LOCAL_BOOKMARKS);

  const sortedBookmarks = computed<LocalColorBookmark[]>(() => {
    return bookmarks.value
      .map((item) => ({ item, ts: Date.parse(item.createdAt) }))
      .sort((a, b) => {
        if (a.item.isFinal !== b.item.isFinal) {
          return a.item.isFinal ? -1 : 1;
        }
        const timeDiff = b.ts - a.ts;
        return timeDiff !== 0 ? timeDiff : b.item.id.localeCompare(a.item.id);
      })
      .map((entry) => entry.item);
  });

  function resolveDefaultName(): string {
    const existingNames = new Set(bookmarks.value.map((item) => item.name));
    let index = bookmarks.value.length + 1;
    while (existingNames.has(`配色書籤 #${index}`)) {
      index += 1;
    }
    return `配色書籤 #${index}`;
  }

  function saveBookmark(tokens: DesignTokenConfig, rawName?: string): SaveBookmarkResult {
    if (bookmarks.value.length >= MAX_LOCAL_BOOKMARKS) {
      return { status: 'limit' };
    }
    const safeTokens = sanitizeTokenConfig(cloneTokens(tokens)) ?? cloneTokens(tokens);
    const trimmed = rawName?.trim() ?? '';
    const name = trimmed.length > 0 ? trimmed.slice(0, 32) : resolveDefaultName();

    const bookmark: LocalColorBookmark = {
      id: generateBookmarkId(),
      name,
      tokens: safeTokens,
      liked: false,
      isFinal: false,
      createdAt: new Date().toISOString(),
    };

    const next = [bookmark, ...bookmarks.value];
    bookmarks.value = next;
    persistBookmarksToStorage(next);
    return { status: 'saved', bookmark };
  }

  function toggleLike(id: string): LocalColorBookmark | null {
    let updated: LocalColorBookmark | null = null;
    const next = bookmarks.value.map((item) => {
      if (item.id !== id) {
        return item;
      }
      updated = { ...item, liked: !item.liked };
      return updated;
    });
    if (!updated) {
      return null;
    }
    bookmarks.value = next;
    persistBookmarksToStorage(next);
    return updated;
  }

  function toggleFinal(id: string): LocalColorBookmark | null {
    const target = bookmarks.value.find((item) => item.id === id);
    if (!target) {
      return null;
    }
    const nextFinal = !target.isFinal;
    let updated: LocalColorBookmark | null = null;
    const next = bookmarks.value.map((item) => {
      const isTarget = item.id === id;
      const itemFinal = isTarget ? nextFinal : false;
      if (isTarget) {
        updated = { ...item, isFinal: itemFinal };
        return updated;
      }
      return item.isFinal === itemFinal ? item : { ...item, isFinal: itemFinal };
    });
    bookmarks.value = next;
    persistBookmarksToStorage(next);
    return updated;
  }

  function removeBookmark(id: string): RemoveBookmarkResult {
    const index = bookmarks.value.findIndex((item) => item.id === id);
    if (index < 0) {
      return { status: 'not_found' };
    }
    const target = bookmarks.value[index]!;
    if (target.isFinal) {
      return { status: 'locked', bookmark: target };
    }
    const next = [...bookmarks.value.slice(0, index), ...bookmarks.value.slice(index + 1)];
    bookmarks.value = next;
    persistBookmarksToStorage(next);
    return { status: 'removed', bookmark: target, index };
  }

  function restoreBookmark(
    bookmark: LocalColorBookmark,
    preferredIndex = 0,
  ): RestoreBookmarkResult {
    if (bookmarks.value.some((item) => item.id === bookmark.id)) {
      return { status: 'exists' };
    }
    if (bookmarks.value.length >= MAX_LOCAL_BOOKMARKS) {
      return { status: 'limit' };
    }
    const safeTokens =
      sanitizeTokenConfig(cloneTokens(bookmark.tokens)) ?? cloneTokens(bookmark.tokens);
    const hasExistingFinal = bookmarks.value.some((item) => item.isFinal);
    const restored: LocalColorBookmark = {
      ...bookmark,
      tokens: safeTokens,
      isFinal: bookmark.isFinal && !hasExistingFinal,
    };
    const insertIndex = Math.min(Math.max(0, Math.trunc(preferredIndex)), bookmarks.value.length);
    const next = [
      ...bookmarks.value.slice(0, insertIndex),
      restored,
      ...bookmarks.value.slice(insertIndex),
    ];
    bookmarks.value = next;
    persistBookmarksToStorage(next);
    return { status: 'restored', bookmark: restored };
  }

  function clearAll(): void {
    bookmarks.value = [];
    persistBookmarksToStorage([]);
  }

  return {
    bookmarks,
    isAtLimit,
    sortedBookmarks,
    saveBookmark,
    toggleLike,
    toggleFinal,
    removeBookmark,
    restoreBookmark,
    clearAll,
  };
});
