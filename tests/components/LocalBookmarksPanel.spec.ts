import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import LocalBookmarksPanel from '@/components/controls/LocalBookmarksPanel.vue';
import { useBookmarkStore } from '@/stores/useBookmarkStore';
import { useTokenStore } from '@/stores/useTokenStore';

describe('LocalBookmarksPanel', () => {
  beforeEach(() => {
    window.localStorage.clear();
    setActivePinia(createPinia());
  });

  afterEach(() => {
    vi.useRealTimers();
    window.localStorage.clear();
  });

  it('renders empty state, protects pinned final bookmark, and supports 2-step delete with Esc & timeout cancel', async () => {
    vi.useFakeTimers();
    const tokenStore = useTokenStore();
    const bookmarkStore = useBookmarkStore();
    const wrapper = mount(LocalBookmarksPanel);

    expect(wrapper.find('[data-testid="bookmarks-empty-state"]').exists()).toBe(true);
    expect(wrapper.get('[data-testid="bookmarks-count-badge"]').text()).toBe('0 / 12');

    // Verify XSS payload is escaped as plain text
    await wrapper.get('#bookmark-name-input').setValue('<img src=x onerror=alert(1)>');
    await wrapper.get('[data-testid="bookmark-save-btn"]').trigger('submit');
    await wrapper.vm.$nextTick();

    expect(bookmarkStore.bookmarks).toHaveLength(1);
    expect(wrapper.find('[data-testid="bookmarks-empty-state"]').exists()).toBe(false);
    expect(wrapper.get('[data-testid="bookmark-card"]').text()).toContain(
      '<img src=x onerror=alert(1)>',
    );
    expect(wrapper.find('img').exists()).toBe(false);

    // Save second bookmark with darker primary and pin as unique final
    vi.advanceTimersByTime(10);
    tokenStore.setColor('primary', '#15803D');
    await wrapper.get('#bookmark-name-input').setValue('松綠版本');
    await wrapper.get('[data-testid="bookmark-save-btn"]').trigger('submit');
    await wrapper.vm.$nextTick();

    const cards = wrapper.findAll('[data-testid="bookmark-card"]');
    expect(cards).toHaveLength(2);

    await cards[1]!.get('[data-testid="bookmark-like-btn"]').trigger('click');
    await cards[1]!.get('[data-testid="bookmark-final-btn"]').trigger('click');
    await cards[1]!.get('[data-testid="bookmark-apply-btn"]').trigger('click');

    expect(wrapper.emitted('saved')).toHaveLength(2);
    expect(wrapper.emitted('toggled-like')).toHaveLength(1);
    expect(wrapper.emitted('toggled-final')).toHaveLength(1);
    expect(wrapper.emitted('applied')).toHaveLength(1);
    expect(wrapper.get('[data-testid="bookmark-final-badge"]').text()).toBe('唯一定案');

    // Pinned final card (sorted to index 0) has disabled delete button
    const sortedCards = wrapper.findAll('[data-testid="bookmark-card"]');
    const pinnedDeleteBtn = sortedCards[0]!.get('[data-testid="bookmark-delete-btn"]');
    expect(pinnedDeleteBtn.attributes('disabled')).toBeDefined();
    expect(pinnedDeleteBtn.attributes('aria-label')).toContain('受保護');
    await pinnedDeleteBtn.trigger('click');
    expect(bookmarkStore.bookmarks).toHaveLength(2);

    // Unpinned card (index 1): 1st click arms confirm, Escape cancels
    const unpinnedDeleteBtn = sortedCards[1]!.get('[data-testid="bookmark-delete-btn"]');
    await unpinnedDeleteBtn.trigger('click');
    expect(unpinnedDeleteBtn.attributes('data-confirming')).toBe('true');
    expect(unpinnedDeleteBtn.text()).toContain('確認');
    expect(bookmarkStore.bookmarks).toHaveLength(2);

    await unpinnedDeleteBtn.trigger('keydown', { key: 'Escape' });
    expect(unpinnedDeleteBtn.attributes('data-confirming')).toBeUndefined();
    expect(bookmarkStore.bookmarks).toHaveLength(2);

    // Arm confirm again, wait 2500ms -> auto-cancels
    await unpinnedDeleteBtn.trigger('click');
    expect(unpinnedDeleteBtn.attributes('data-confirming')).toBe('true');
    vi.advanceTimersByTime(2500);
    await wrapper.vm.$nextTick();
    expect(unpinnedDeleteBtn.attributes('data-confirming')).toBeUndefined();
    expect(bookmarkStore.bookmarks).toHaveLength(2);

    // Two consecutive clicks delete and emit payload
    await unpinnedDeleteBtn.trigger('click');
    await unpinnedDeleteBtn.trigger('click');
    expect(bookmarkStore.bookmarks).toHaveLength(1);
    expect(wrapper.emitted('removed')).toHaveLength(1);
    expect(wrapper.emitted('removed')?.[0]?.[0]).toMatchObject({
      bookmark: { name: '松綠版本' },
    });
  });
});
