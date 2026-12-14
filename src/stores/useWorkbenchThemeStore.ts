import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import type { WorkbenchTheme } from '@/types/tokens';

export const WORKBENCH_THEME_STORAGE_KEY = 'tokenbridge:workbench-theme';

/** 依 localStorage 與系統 prefers-color-scheme 解析初始工作台主題 */
export function resolveInitialWorkbenchTheme(): WorkbenchTheme {
  if (typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem(WORKBENCH_THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') {
        return saved;
      }
    } catch {
      // 忽略無法存取 localStorage 的環境例外
    }

    if (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    ) {
      return 'dark';
    }
  }
  return 'light';
}

/** 將工作台主題同步套用至根節點 class 與 dataset */
export function applyWorkbenchThemeToDocument(theme: WorkbenchTheme): void {
  if (typeof document === 'undefined') {
    return;
  }
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.dataset.workbenchTheme = theme;
}

function persistWorkbenchTheme(theme: WorkbenchTheme): void {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(WORKBENCH_THEME_STORAGE_KEY, theme);
  } catch {
    // 忽略 private mode 或配額滿寫入例外
  }
}

/** 工作台外殼明暗主題狀態（與預覽舞台 Token 及 Undo 堆疊完全解耦） */
export const useWorkbenchThemeStore = defineStore('workbenchTheme', () => {
  const theme = ref<WorkbenchTheme>(resolveInitialWorkbenchTheme());
  applyWorkbenchThemeToDocument(theme.value);

  const isDark = computed(() => theme.value === 'dark');

  function setTheme(next: WorkbenchTheme): void {
    theme.value = next;
    applyWorkbenchThemeToDocument(next);
    persistWorkbenchTheme(next);
  }

  function toggleTheme(): void {
    setTheme(theme.value === 'dark' ? 'light' : 'dark');
  }

  return {
    theme,
    isDark,
    setTheme,
    toggleTheme,
  };
});
