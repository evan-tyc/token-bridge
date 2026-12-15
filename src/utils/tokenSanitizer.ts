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
import type { DesignTokenConfig, PrimaryTextMode, TokenColorKey } from '@/types/tokens';
import { normalizeHexColor } from '@/utils/color';

const REQUIRED_COLOR_KEYS: readonly TokenColorKey[] = [
  'primary',
  'secondary',
  'background',
  'surface',
  'textPrimary',
  'textMuted',
];

export function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 將有限數值四捨五入並夾限至指定區間；非有限數回傳 `null` */
export function clampTokenInt(value: number, min: number, max: number): number | null {
  if (!Number.isFinite(value)) {
    return null;
  }
  return Math.min(max, Math.max(min, Math.round(value)));
}

function sanitizePrimaryTextMode(rawMode: unknown): PrimaryTextMode | null {
  if (rawMode === undefined || rawMode === null) {
    return 'light';
  }
  return rawMode === 'light' || rawMode === 'dark' ? rawMode : null;
}

function sanitizeOptionId<T extends string>(
  raw: unknown,
  options: ReadonlyArray<{ id: T }>,
  fallback: T,
  aliases?: Record<string, T>,
): T | null {
  if (raw === undefined || raw === null) {
    return fallback;
  }
  if (typeof raw !== 'string') {
    return null;
  }
  const mapped = aliases?.[raw] ?? raw;
  return options.find((item) => item.id === mapped)?.id ?? null;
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
  if (
    primaryTextMode === null ||
    typeof raw.radiusPx !== 'number' ||
    typeof raw.fontSizeBasePx !== 'number'
  ) {
    return null;
  }

  const radiusPx = clampTokenInt(raw.radiusPx, RADIUS_RANGE.min, RADIUS_RANGE.max);
  const fontSizeBasePx = clampTokenInt(
    raw.fontSizeBasePx,
    FONT_SIZE_RANGE.min,
    FONT_SIZE_RANGE.max,
  );
  const fontFamily = sanitizeOptionId(raw.fontFamily, TOKEN_FONT_OPTIONS, DEFAULT_FONT_FAMILY, {
    huninn: 'chiron-goround',
  });
  const spacingDensity = sanitizeOptionId(
    raw.spacingDensity,
    TOKEN_SPACING_OPTIONS,
    DEFAULT_SPACING_DENSITY,
  );
  const shadowElevation = sanitizeOptionId(
    raw.shadowElevation,
    TOKEN_SHADOW_OPTIONS,
    DEFAULT_SHADOW_ELEVATION,
  );

  if (
    radiusPx === null ||
    fontSizeBasePx === null ||
    fontFamily === null ||
    spacingDensity === null ||
    shadowElevation === null
  ) {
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
