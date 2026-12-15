import type { DesignTokenConfig } from '@/types/tokens';
import { sanitizeTokenConfig } from '@/utils/tokenSanitizer';

export const TOKEN_DRAFT_STORAGE_KEY = 'tokenbridge:draft-tokens:v1';

function getSafeLocalStorage(): Storage | null {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return null;
  }
  return window.localStorage;
}

/** 讀取並清洗本機暫存的設計 Token 草稿，格式無效或環境不支援時回傳 null */
export function loadTokenDraft(): DesignTokenConfig | null {
  const storage = getSafeLocalStorage();
  if (!storage) {
    return null;
  }
  try {
    const raw = storage.getItem(TOKEN_DRAFT_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    return sanitizeTokenConfig(parsed);
  } catch {
    return null;
  }
}

/** 將當前編輯中的設計 Token 草稿寫入本機 localStorage */
export function saveTokenDraft(tokens: DesignTokenConfig): void {
  const storage = getSafeLocalStorage();
  if (!storage) {
    return;
  }
  try {
    storage.setItem(TOKEN_DRAFT_STORAGE_KEY, JSON.stringify(tokens));
  } catch {
    // 忽略無痕模式或配額已滿等儲存例外
  }
}

/** 清除本機暫存的設計 Token 草稿 */
export function clearTokenDraft(): void {
  const storage = getSafeLocalStorage();
  if (!storage) {
    return;
  }
  try {
    storage.removeItem(TOKEN_DRAFT_STORAGE_KEY);
  } catch {
    // 忽略無痕模式或無法存取 localStorage 的例外
  }
}
