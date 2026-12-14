import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  useWorkbenchThemeStore,
  WORKBENCH_THEME_STORAGE_KEY,
} from '@/stores/useWorkbenchThemeStore';

function mockMatchMedia(matchesDark: boolean): void {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-color-scheme: dark)' ? matchesDark : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

describe('useWorkbenchThemeStore', () => {
  const originalMatchMedia = Object.getOwnPropertyDescriptor(window, 'matchMedia');

  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove('dark');
    delete document.documentElement.dataset.workbenchTheme;
    setActivePinia(createPinia());
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    document.documentElement.classList.remove('dark');
    delete document.documentElement.dataset.workbenchTheme;
    if (originalMatchMedia) {
      Object.defineProperty(window, 'matchMedia', originalMatchMedia);
    } else {
      Reflect.deleteProperty(window, 'matchMedia');
    }
  });

  it('follows prefers-color-scheme when no saved preference exists', () => {
    mockMatchMedia(false);
    setActivePinia(createPinia());
    const lightStore = useWorkbenchThemeStore();
    expect(lightStore.theme).toBe('light');
    expect(lightStore.isDark).toBe(false);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(document.documentElement.dataset.workbenchTheme).toBe('light');

    mockMatchMedia(true);
    setActivePinia(createPinia());
    const darkStore = useWorkbenchThemeStore();
    expect(darkStore.theme).toBe('dark');
    expect(darkStore.isDark).toBe(true);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.dataset.workbenchTheme).toBe('dark');
  });

  it('toggles theme, updates document root and localStorage, and ignores corrupt stored values', () => {
    mockMatchMedia(true);
    window.localStorage.setItem(WORKBENCH_THEME_STORAGE_KEY, 'sepia');
    setActivePinia(createPinia());

    const store = useWorkbenchThemeStore();
    expect(store.theme).toBe('dark');

    store.toggleTheme();
    expect(store.theme).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(document.documentElement.dataset.workbenchTheme).toBe('light');
    expect(window.localStorage.getItem(WORKBENCH_THEME_STORAGE_KEY)).toBe('light');

    store.setTheme('dark');
    expect(store.isDark).toBe(true);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.dataset.workbenchTheme).toBe('dark');
    expect(window.localStorage.getItem(WORKBENCH_THEME_STORAGE_KEY)).toBe('dark');
  });
});
