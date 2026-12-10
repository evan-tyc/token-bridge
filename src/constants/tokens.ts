import type { DesignTokenConfig, PrimaryTextMode, TokenColorKey } from '@/types/tokens';

/** 主色按鈕文字對應色碼（白字 / 深字） */
export const ON_PRIMARY_HEX: Record<PrimaryTextMode, string> = {
  light: '#FFFFFF',
  dark: '#0F172A',
};

/** 預設初始 Token（規格書 A · 群青） */
export const DEFAULT_TOKENS: DesignTokenConfig = {
  colors: {
    primary: '#1D4ED8',
    secondary: '#0369A1',
    background: '#F8FAFC',
    surface: '#FFFFFF',
    textPrimary: '#0F172A',
    textMuted: '#475569',
  },
  primaryTextMode: 'light',
  radiusPx: 6,
  fontSizeBasePx: 16,
};

/** 產生一份全新可變動的預設 Token 複本 */
export function createDefaultTokens(): DesignTokenConfig {
  return {
    colors: { ...DEFAULT_TOKENS.colors },
    primaryTextMode: DEFAULT_TOKENS.primaryTextMode,
    radiusPx: DEFAULT_TOKENS.radiusPx,
    fontSizeBasePx: DEFAULT_TOKENS.fontSizeBasePx,
  };
}

/** 左欄 01 色彩配置 6 色欄位順序與中文標籤 */
export const TOKEN_COLOR_FIELDS: ReadonlyArray<{ key: TokenColorKey; label: string }> = [
  { key: 'primary', label: '主色' },
  { key: 'secondary', label: '輔色' },
  { key: 'background', label: '頁面底色' },
  { key: 'surface', label: '卡片底色' },
  { key: 'textPrimary', label: '主文字' },
  { key: 'textMuted', label: '次文字' },
];

export const RADIUS_RANGE = {
  min: 0,
  max: 24,
  step: 1,
} as const;

export const FONT_SIZE_RANGE = {
  min: 14,
  max: 18,
  step: 1,
} as const;
