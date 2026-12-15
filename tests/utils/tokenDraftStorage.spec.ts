import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDefaultTokens } from '@/constants/tokens';
import {
  clearTokenDraft,
  loadTokenDraft,
  saveTokenDraft,
  TOKEN_DRAFT_STORAGE_KEY,
} from '@/utils/tokenDraftStorage';

describe('tokenDraftStorage', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it('saves, loads, and clears sanitized token drafts in localStorage', () => {
    const tokens = createDefaultTokens();
    tokens.colors.primary = '#C2410C';
    tokens.radiusPx = 16;

    saveTokenDraft(tokens);
    const loaded = loadTokenDraft();

    expect(loaded).not.toBeNull();
    expect(loaded?.colors.primary).toBe('#C2410C');
    expect(loaded?.radiusPx).toBe(16);

    clearTokenDraft();
    expect(loadTokenDraft()).toBeNull();
  });

  it('returns null when stored draft JSON is corrupted or invalid', () => {
    window.localStorage.setItem(TOKEN_DRAFT_STORAGE_KEY, '{broken-json');
    expect(loadTokenDraft()).toBeNull();

    window.localStorage.setItem(TOKEN_DRAFT_STORAGE_KEY, JSON.stringify({ colors: 'invalid' }));
    expect(loadTokenDraft()).toBeNull();
  });
});
