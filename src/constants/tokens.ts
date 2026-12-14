import type {
  DesignTokenConfig,
  PrimaryTextMode,
  TokenColorKey,
  TokenFontFamilyId,
  TokenFontOption,
  TokenPreset,
  TokenShadowElevation,
  TokenShadowOption,
  TokenSpacingDensity,
  TokenSpacingOption,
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

/** 內建 4 組起手風格（全項通過 WCAG AA，含 1 組深色系） */
export const TOKEN_PRESETS: readonly TokenPreset[] = [
  {
    id: 'ultramarine',
    code: 'A',
    name: '群青',
    label: 'A · 群青',
    tagline: '現代 SaaS',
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
    fontFamily: 'inter-noto-sans',
    spacingDensity: 'comfortable',
    shadowElevation: 'soft',
  },
  {
    id: 'terracotta',
    code: 'B',
    name: '赤陶',
    label: 'B · 赤陶',
    tagline: '人文編輯',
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
    fontFamily: 'noto-serif-tc',
    spacingDensity: 'spacious',
    shadowElevation: 'elevated',
  },
  {
    id: 'pine',
    code: 'C',
    name: '松綠',
    label: 'C · 松綠',
    tagline: '親切社群',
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
    fontFamily: 'chiron-goround',
    spacingDensity: 'comfortable',
    shadowElevation: 'soft',
  },
  {
    id: 'midnight',
    code: 'D',
    name: '墨夜',
    label: 'D · 墨夜',
    tagline: '深色工具',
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
    fontFamily: 'system',
    spacingDensity: 'compact',
    shadowElevation: 'flat',
  },
];

const FIRST_PRESET = TOKEN_PRESETS[0]!;

export const DEFAULT_FONT_FAMILY: TokenFontFamilyId = 'inter-noto-sans';
export const DEFAULT_SPACING_DENSITY: TokenSpacingDensity = 'comfortable';
export const DEFAULT_SHADOW_ELEVATION: TokenShadowElevation = 'soft';

export const TOKEN_FONT_OPTIONS: readonly TokenFontOption[] = [
  {
    id: 'system',
    label: '系統預設黑體',
    shortLabel: '系統黑體',
    cssStack:
      "-apple-system, BlinkMacSystemFont, 'PingFang TC', 'Microsoft JhengHei', ui-sans-serif, system-ui, sans-serif",
    figmaFamily: 'PingFang TC',
    stitchFamily: 'system-ui, PingFang TC, Microsoft JhengHei',
    shareCode: 's',
  },
  {
    id: 'inter-noto-sans',
    label: 'Inter + Noto Sans TC',
    shortLabel: '思源黑體',
    cssStack:
      "'Inter', 'Noto Sans TC', 'PingFang TC', 'Microsoft JhengHei', ui-sans-serif, system-ui, sans-serif",
    figmaFamily: 'Noto Sans TC',
    stitchFamily: 'Inter, Noto Sans TC',
    shareCode: 'n',
  },
  {
    id: 'noto-serif-tc',
    label: 'Noto Serif TC',
    shortLabel: '思源宋體',
    cssStack: "'Noto Serif TC', 'Songti TC', 'PMingLiU', ui-serif, Georgia, serif",
    figmaFamily: 'Noto Serif TC',
    stitchFamily: 'Noto Serif TC',
    shareCode: 'r',
    googleFontsHref:
      'https://fonts.googleapis.com/css2?family=Noto+Serif+TC:wght@400;600;700&display=swap',
  },
  {
    id: 'chiron-goround',
    label: 'Chiron GoRound TC',
    shortLabel: '昭源圓體',
    cssStack: "'Chiron GoRound TC', 'Noto Sans TC', 'PingFang TC', ui-sans-serif, sans-serif",
    figmaFamily: 'Chiron GoRound TC',
    stitchFamily: 'Chiron GoRound TC',
    shareCode: 'h',
    googleFontsHref:
      'https://fonts.googleapis.com/css2?family=Chiron+GoRound+TC:wght@400;600;700&display=swap',
  },
];

export const TOKEN_SPACING_OPTIONS: readonly TokenSpacingOption[] = [
  {
    id: 'compact',
    label: '緊湊',
    scale: 0.75,
    unitPx: 3,
    basePx: 12,
    shareCode: 'c',
  },
  {
    id: 'comfortable',
    label: '標準',
    scale: 1,
    unitPx: 4,
    basePx: 16,
    shareCode: 'm',
  },
  {
    id: 'spacious',
    label: '寬鬆',
    scale: 1.25,
    unitPx: 5,
    basePx: 20,
    shareCode: 'p',
  },
];

export const TOKEN_SHADOW_OPTIONS: readonly TokenShadowOption[] = [
  {
    id: 'flat',
    label: '線框',
    shortHint: '實線・無影',
    borderWidthPx: 1.5,
    lightBorderOpacity: 0.42,
    darkBorderOpacity: 0.48,
    lightCss: 'none',
    darkCss: 'none',
    shareCode: 'f',
  },
  {
    id: 'soft',
    label: '微浮',
    shortHint: '淡框・柔影',
    borderWidthPx: 1,
    lightBorderOpacity: 0.16,
    darkBorderOpacity: 0.22,
    lightCss: '0 1px 2px 0 rgb(15 23 42 / 0.06), 0 1px 3px 0 rgb(15 23 42 / 0.08)',
    darkCss: '0 1px 3px 0 rgb(0 0 0 / 0.35), 0 1px 2px -1px rgb(0 0 0 / 0.3)',
    shareCode: 's',
  },
  {
    id: 'elevated',
    label: '立體',
    shortHint: '無框・深影',
    borderWidthPx: 1,
    lightBorderOpacity: 0,
    darkBorderOpacity: 0.1,
    usePrimaryTextForDarkBorder: true,
    lightCss: '0 10px 26px -6px rgb(15 23 42 / 0.14), 0 4px 10px -4px rgb(15 23 42 / 0.08)',
    darkCss: '0 16px 32px -6px rgb(0 0 0 / 0.6), 0 6px 14px -4px rgb(0 0 0 / 0.42)',
    shareCode: 'e',
  },
];

const DEFAULT_FONT_OPTION = TOKEN_FONT_OPTIONS[1]!;
const DEFAULT_SPACING_OPTION = TOKEN_SPACING_OPTIONS[1]!;
const DEFAULT_SHADOW_OPTION = TOKEN_SHADOW_OPTIONS[1]!;

export function resolveFontOption(id: TokenFontFamilyId): TokenFontOption {
  return TOKEN_FONT_OPTIONS.find((item) => item.id === id) ?? DEFAULT_FONT_OPTION;
}

export function resolveSpacingOption(id: TokenSpacingDensity): TokenSpacingOption {
  return TOKEN_SPACING_OPTIONS.find((item) => item.id === id) ?? DEFAULT_SPACING_OPTION;
}

export function resolveShadowOption(id: TokenShadowElevation): TokenShadowOption {
  return TOKEN_SHADOW_OPTIONS.find((item) => item.id === id) ?? DEFAULT_SHADOW_OPTION;
}

/** 預設初始 Token（規格書 A · 群青） */
export const DEFAULT_TOKENS: DesignTokenConfig = {
  colors: { ...FIRST_PRESET.colors },
  primaryTextMode: FIRST_PRESET.primaryTextMode,
  radiusPx: FIRST_PRESET.radiusPx,
  fontSizeBasePx: 16,
  fontFamily: FIRST_PRESET.fontFamily,
  spacingDensity: FIRST_PRESET.spacingDensity,
  shadowElevation: FIRST_PRESET.shadowElevation,
};

/** 深拷貝 DesignTokenConfig，避免快照與狀態共用參考 */
export function cloneTokens(source: DesignTokenConfig): DesignTokenConfig {
  return {
    colors: { ...source.colors },
    primaryTextMode: source.primaryTextMode,
    radiusPx: source.radiusPx,
    fontSizeBasePx: source.fontSizeBasePx,
    fontFamily: source.fontFamily,
    spacingDensity: source.spacingDensity,
    shadowElevation: source.shadowElevation,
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
