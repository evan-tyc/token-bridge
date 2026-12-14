import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { cloneTokens } from '@/constants/tokens';
import type { DesignTokenConfig, LocalColorBookmark } from '@/types/tokens';
import { sanitizeTokenConfig } from '@/utils/tokenSanitizer';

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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function generateBookmarkId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `bm-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function sanitizeStoredBookmark(raw: unknown): LocalColorBookmark | null {
  if (!isRecord(raw)) {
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

/** 本機配色書籤狀態管理（localStorage 持久化，作為單機比較與 GSAP Flip 載體） */
export const useBookmarkStore = defineStore('bookmarks', () => {
  const bookmarks = ref<LocalColorBookmark[]>(loadBookmarksFromStorage());

  const isAtLimit = computed(() => bookmarks.value.length >= MAX_LOCAL_BOOKMARKS);

  const sortedBookmarks = computed<LocalColorBookmark[]>(() => {
    return [...bookmarks.value].sort((a, b) => {
      if (a.isFinal !== b.isFinal) {
        return a.isFinal ? -1 : 1;
      }
      const timeDiff = Date.parse(b.createdAt) - Date.parse(a.createdAt);
      if (timeDiff !== 0) {
        return timeDiff;
      }
      return b.id.localeCompare(a.id);
    });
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
    const sanitized = sanitizeTokenConfig(cloneTokens(tokens));
    const safeTokens = sanitized ?? cloneTokens(tokens);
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

    bookmarks.value = [bookmark, ...bookmarks.value];
    persistBookmarksToStorage(bookmarks.value);
    return { status: 'saved', bookmark };
  }

  function toggleLike(id: string): LocalColorBookmark | null {
    const target = bookmarks.value.find((item) => item.id === id);
    if (!target) {
      return null;
    }
    target.liked = !target.liked;
    persistBookmarksToStorage(bookmarks.value);
    return target;
  }

  function toggleFinal(id: string): LocalColorBookmark | null {
    const target = bookmarks.value.find((item) => item.id === id);
    if (!target) {
      return null;
    }
    const nextFinal = !target.isFinal;
    for (const item of bookmarks.value) {
      item.isFinal = item.id === id ? nextFinal : false;
    }
    persistBookmarksToStorage(bookmarks.value);
    return target;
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
    const [removed] = bookmarks.value.splice(index, 1);
    persistBookmarksToStorage(bookmarks.value);
    return { status: 'removed', bookmark: removed!, index };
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
    const sanitized = sanitizeTokenConfig(cloneTokens(bookmark.tokens));
    const safeTokens = sanitized ?? cloneTokens(bookmark.tokens);
    const hasExistingFinal = bookmarks.value.some((item) => item.isFinal);
    const restored: LocalColorBookmark = {
      ...bookmark,
      tokens: safeTokens,
      isFinal: bookmark.isFinal && !hasExistingFinal,
    };
    const insertIndex = Math.min(Math.max(0, Math.trunc(preferredIndex)), bookmarks.value.length);
    bookmarks.value.splice(insertIndex, 0, restored);
    persistBookmarksToStorage(bookmarks.value);
    return { status: 'restored', bookmark: restored };
  }

  function clearAll(): void {
    bookmarks.value = [];
    persistBookmarksToStorage(bookmarks.value);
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
