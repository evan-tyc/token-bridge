import {
  DEFAULT_FONT_FAMILY,
  DEFAULT_SHADOW_ELEVATION,
  DEFAULT_SPACING_DENSITY,
  FONT_SIZE_RANGE,
  RADIUS_RANGE,
  TOKEN_FONT_OPTIONS,
  TOKEN_SHADOW_OPTIONS,
  TOKEN_SPACING_OPTIONS,
} from '@/constants/tokens';
import type {
  DesignTokenConfig,
  PrimaryTextMode,
  TokenColorKey,
  TokenFontFamilyId,
  TokenShadowElevation,
  TokenSpacingDensity,
} from '@/types/tokens';
import { normalizeHexColor } from '@/utils/color';

const REQUIRED_COLOR_KEYS: readonly TokenColorKey[] = [
  'primary',
  'secondary',
  'background',
  'surface',
  'textPrimary',
  'textMuted',
];

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 將有限數值四捨五入並夾限至指定區間；非有限數回傳 `null` */
export function clampTokenInt(value: number, min: number, max: number): number | null {
  if (!Number.isFinite(value)) {
    return null;
  }
  const rounded = Math.round(value);
  return Math.min(max, Math.max(min, rounded));
}

function sanitizePrimaryTextMode(rawMode: unknown): PrimaryTextMode | null {
  if (rawMode === undefined || rawMode === null) {
    return 'light';
  }
  if (rawMode === 'light' || rawMode === 'dark') {
    return rawMode;
  }
  return null;
}

function sanitizeFontFamily(rawFont: unknown): TokenFontFamilyId | null {
  if (rawFont === undefined || rawFont === null) {
    return DEFAULT_FONT_FAMILY;
  }
  if (typeof rawFont !== 'string') {
    return null;
  }
  if (rawFont === 'huninn') {
    return 'chiron-goround';
  }
  const matched = TOKEN_FONT_OPTIONS.find((item) => item.id === rawFont);
  return matched ? matched.id : null;
}

function sanitizeSpacingDensity(rawSpacing: unknown): TokenSpacingDensity | null {
  if (rawSpacing === undefined || rawSpacing === null) {
    return DEFAULT_SPACING_DENSITY;
  }
  if (typeof rawSpacing !== 'string') {
    return null;
  }
  const matched = TOKEN_SPACING_OPTIONS.find((item) => item.id === rawSpacing);
  return matched ? matched.id : null;
}

function sanitizeShadowElevation(rawShadow: unknown): TokenShadowElevation | null {
  if (rawShadow === undefined || rawShadow === null) {
    return DEFAULT_SHADOW_ELEVATION;
  }
  if (typeof rawShadow !== 'string') {
    return null;
  }
  const matched = TOKEN_SHADOW_OPTIONS.find((item) => item.id === rawShadow);
  return matched ? matched.id : null;
}

/**
 * 驗證並正規化外部或快照傳入的 DesignTokenConfig：
 * 統一轉換 6 色為大寫 `#RRGGBB`、夾限 `radiusPx` / `fontSizeBasePx` 並補齊 `primaryTextMode ?? 'light'` 及進階 Token 預設值；
 * 任一必要欄位缺漏或格式非法即回傳 `null`。
 */
export function sanitizeTokenConfig(raw: unknown): DesignTokenConfig | null {
  if (!isPlainRecord(raw) || !isPlainRecord(raw.colors)) {
    return null;
  }

  const rawColors = raw.colors;
  const normalizedColors: Partial<DesignTokenConfig['colors']> = {};

  for (const key of REQUIRED_COLOR_KEYS) {
    const candidate = rawColors[key];
    if (typeof candidate !== 'string') {
      return null;
    }
    const normalized = normalizeHexColor(candidate);
    if (!normalized) {
      return null;
    }
    normalizedColors[key] = normalized;
  }

  const primaryTextMode = sanitizePrimaryTextMode(raw.primaryTextMode);
  if (primaryTextMode === null) {
    return null;
  }

  if (typeof raw.radiusPx !== 'number') {
    return null;
  }
  const radiusPx = clampTokenInt(raw.radiusPx, RADIUS_RANGE.min, RADIUS_RANGE.max);
  if (radiusPx === null) {
    return null;
  }

  if (typeof raw.fontSizeBasePx !== 'number') {
    return null;
  }
  const fontSizeBasePx = clampTokenInt(
    raw.fontSizeBasePx,
    FONT_SIZE_RANGE.min,
    FONT_SIZE_RANGE.max,
  );
  if (fontSizeBasePx === null) {
    return null;
  }

  const fontFamily = sanitizeFontFamily(raw.fontFamily);
  const spacingDensity = sanitizeSpacingDensity(raw.spacingDensity);
  const shadowElevation = sanitizeShadowElevation(raw.shadowElevation);
  if (fontFamily === null || spacingDensity === null || shadowElevation === null) {
    return null;
  }

  return {
    colors: {
      primary: normalizedColors.primary!,
      secondary: normalizedColors.secondary!,
      background: normalizedColors.background!,
      surface: normalizedColors.surface!,
      textPrimary: normalizedColors.textPrimary!,
      textMuted: normalizedColors.textMuted!,
    },
    primaryTextMode,
    radiusPx,
    fontSizeBasePx,
    fontFamily,
    spacingDensity,
    shadowElevation,
  };
}
