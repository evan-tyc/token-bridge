import type {
  DesignTokenConfig,
  PrimaryTextMode,
  TokenColorKey,
  TokenPreset,
  WcagPairId,
} from '@/types/tokens';

/** 主色按鈕文字對應色碼（白字 / 深字） */
export const ON_PRIMARY_HEX: Record<PrimaryTextMode, string> = {
  light: '#FFFFFF',
  dark: '#0F172A',
};

/** 依 primaryTextMode 取得主色按鈕文字色碼 */
export function resolveOnPrimaryHex(mode: PrimaryTextMode): string {
  return ON_PRIMARY_HEX[mode];
}

/** WCAG 檢核配對對應的可調色目標欄位與中文標籤（單一來源） */
export const WCAG_PAIR_TARGET_MAP: Record<WcagPairId, { key: TokenColorKey; label: string }> = {
  textPrimaryOnBackground: { key: 'textPrimary', label: '主文字' },
  textPrimaryOnSurface: { key: 'textPrimary', label: '主文字' },
  textMutedOnBackground: { key: 'textMuted', label: '次文字' },
  textMutedOnSurface: { key: 'textMuted', label: '次文字' },
  onPrimaryOnPrimary: { key: 'primary', label: '主色' },
};

/** 內建 4 組起手色票（全項通過 WCAG AA，含 1 組深色系） */
export const TOKEN_PRESETS: readonly TokenPreset[] = [
  {
    id: 'ultramarine',
    code: 'A',
    name: '群青',
    label: 'A · 群青',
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
  },
  {
    id: 'terracotta',
    code: 'B',
    name: '赤陶',
    label: 'B · 赤陶',
    colors: {
      primary: '#C2410C',
      secondary: '#0F766E',
      background: '#FFFBF5',
      surface: '#FFFFFF',
      textPrimary: '#1C1917',
      textMuted: '#57534E',
    },
    primaryTextMode: 'light',
    radiusPx: 12,
  },
  {
    id: 'pine',
    code: 'C',
    name: '松綠',
    label: 'C · 松綠',
    colors: {
      primary: '#15803D',
      secondary: '#0E7490',
      background: '#F6FAF7',
      surface: '#FFFFFF',
      textPrimary: '#14261C',
      textMuted: '#4B5E52',
    },
    primaryTextMode: 'light',
    radiusPx: 8,
  },
  {
    id: 'midnight',
    code: 'D',
    name: '墨夜',
    label: 'D · 墨夜',
    colors: {
      primary: '#38BDF8',
      secondary: '#818CF8',
      background: '#0F172A',
      surface: '#1E293B',
      textPrimary: '#F8FAFC',
      textMuted: '#94A3B8',
    },
    primaryTextMode: 'dark',
    radiusPx: 10,
  },
];

const FIRST_PRESET = TOKEN_PRESETS[0]!;

/** 預設初始 Token（規格書 A · 群青） */
export const DEFAULT_TOKENS: DesignTokenConfig = {
  colors: { ...FIRST_PRESET.colors },
  primaryTextMode: FIRST_PRESET.primaryTextMode,
  radiusPx: FIRST_PRESET.radiusPx,
  fontSizeBasePx: 16,
};

/** 深拷貝 DesignTokenConfig，避免快照與狀態共用參考 */
export function cloneTokens(source: DesignTokenConfig): DesignTokenConfig {
  return {
    colors: { ...source.colors },
    primaryTextMode: source.primaryTextMode,
    radiusPx: source.radiusPx,
    fontSizeBasePx: source.fontSizeBasePx,
  };
}

/** 產生一份全新可變動的預設 Token 複本 */
export function createDefaultTokens(): DesignTokenConfig {
  return cloneTokens(DEFAULT_TOKENS);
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

export const FONT_SIZE_OPTIONS = [14, 15, 16, 17, 18] as const;
