import { resolveFontOption } from '@/constants/tokens';
import type { TokenFontFamilyId } from '@/types/tokens';

/** 按需將對應的 Google Fonts CSS2 樣式表動態注入至 document.head（首屏 0 阻塞） */
export function ensureTokenFontLoaded(fontId: TokenFontFamilyId): boolean {
  const option = resolveFontOption(fontId);
  if (!option.googleFontsHref || typeof document === 'undefined' || !document.head) {
    return false;
  }

  const existing = document.head.querySelector(`link[data-token-font="${fontId}"]`);
  if (existing) {
    return false;
  }

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = option.googleFontsHref;
  link.dataset.tokenFont = fontId;
  document.head.appendChild(link);
  return true;
}
