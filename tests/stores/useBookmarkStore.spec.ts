import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDefaultTokens } from '@/constants/tokens';
import {
  LOCAL_BOOKMARKS_STORAGE_KEY,
  MAX_LOCAL_BOOKMARKS,
  useBookmarkStore,
} from '@/stores/useBookmarkStore';

describe('useBookmarkStore', () => {
  beforeEach(() => {
    window.localStorage.clear();
    setActivePinia(createPinia());
  });

  afterEach(() => {
    vi.useRealTimers();
    window.localStorage.clear();
  });

  it('saves, toggles like, promotes unique final bookmark to top, and persists to localStorage', () => {
    vi.useFakeTimers();
    const store = useBookmarkStore();

    vi.setSystemTime(new Date('2026-12-14T01:00:00Z'));
    const firstTokens = createDefaultTokens();
    const res1 = store.saveBookmark(firstTokens, '方案甲');
    expect(res1.status).toBe('saved');
    if (res1.status !== 'saved') {
      return;
    }

    vi.setSystemTime(new Date('2026-12-14T02:00:00Z'));
    const secondTokens = createDefaultTokens();
    secondTokens.colors.primary = '#C2410C';
    const res2 = store.saveBookmark(secondTokens, '');
    expect(res2.status).toBe('saved');
    if (res2.status !== 'saved') {
      return;
    }
    expect(res2.bookmark.name).toBe('配色書籤 #2');

    // Newest first before any final is pinned
    expect(store.sortedBookmarks.map((item) => item.id)).toEqual([
      res2.bookmark.id,
      res1.bookmark.id,
    ]);

    // Toggle like & pin first bookmark as unique final
    store.toggleLike(res1.bookmark.id);
    store.toggleFinal(res1.bookmark.id);
    expect(store.sortedBookmarks.map((item) => item.id)).toEqual([
      res1.bookmark.id,
      res2.bookmark.id,
    ]);
    expect(store.sortedBookmarks[0]?.liked).toBe(true);
    expect(store.sortedBookmarks[0]?.isFinal).toBe(true);

    // Pinning second bookmark unpins the first
    store.toggleFinal(res2.bookmark.id);
    expect(store.sortedBookmarks.map((item) => item.id)).toEqual([
      res2.bookmark.id,
      res1.bookmark.id,
    ]);
    expect(store.sortedBookmarks[0]?.isFinal).toBe(true);
    expect(store.sortedBookmarks[1]?.isFinal).toBe(false);

    // Re-hydrating a fresh Pinia store restores persisted bookmarks safely
    setActivePinia(createPinia());
    const rehydrated = useBookmarkStore();
    expect(rehydrated.bookmarks).toHaveLength(2);
    expect(rehydrated.sortedBookmarks[0]?.id).toBe(res2.bookmark.id);
    expect(rehydrated.sortedBookmarks[0]?.isFinal).toBe(true);

    // Pinned final bookmark cannot be deleted until unpinned
    const lockedRes = rehydrated.removeBookmark(res2.bookmark.id);
    expect(lockedRes.status).toBe('locked');
    expect(rehydrated.bookmarks).toHaveLength(2);

    rehydrated.toggleFinal(res2.bookmark.id);
    const removedRes = rehydrated.removeBookmark(res2.bookmark.id);
    expect(removedRes.status).toBe('removed');
    if (removedRes.status !== 'removed') {
      return;
    }
    expect(rehydrated.bookmarks).toHaveLength(1);
    const storedRaw = window.localStorage.getItem(LOCAL_BOOKMARKS_STORAGE_KEY);
    expect(storedRaw).not.toBeNull();
    expect(JSON.parse(storedRaw!)).toHaveLength(1);

    // Restoring deleted bookmark brings it back at the original index
    const restoredRes = rehydrated.restoreBookmark(removedRes.bookmark, removedRes.index);
    expect(restoredRes.status).toBe('restored');
    expect(rehydrated.bookmarks).toHaveLength(2);
    expect(rehydrated.bookmarks[removedRes.index]?.id).toBe(res2.bookmark.id);
    expect(rehydrated.restoreBookmark(removedRes.bookmark, 0)).toEqual({ status: 'exists' });
  });

  it('enforces MAX_LOCAL_BOOKMARKS limit on save and restore, and recovers gracefully from corrupt storage', () => {
    window.localStorage.setItem(LOCAL_BOOKMARKS_STORAGE_KEY, '{corrupt-json');
    setActivePinia(createPinia());
    const store = useBookmarkStore();
    expect(store.bookmarks).toEqual([]);

    const tokens = createDefaultTokens();
    for (let i = 0; i < MAX_LOCAL_BOOKMARKS; i += 1) {
      const saved = store.saveBookmark(tokens, `書籤 ${i + 1}`);
      expect(saved.status).toBe('saved');
    }
    expect(store.isAtLimit).toBe(true);
    expect(store.saveBookmark(tokens, '溢出')).toEqual({ status: 'limit' });
    expect(
      store.restoreBookmark(
        {
          id: 'extra-bm',
          name: '額外書籤',
          tokens,
          liked: false,
          isFinal: false,
          createdAt: new Date().toISOString(),
        },
        0,
      ),
    ).toEqual({ status: 'limit' });

    store.clearAll();
    expect(store.bookmarks).toEqual([]);
    expect(store.isAtLimit).toBe(false);
  });
});
