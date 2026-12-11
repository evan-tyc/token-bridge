import { ON_PRIMARY_HEX } from '@/constants/tokens';
import type { DesignTokenConfig, ExportFormat, PrimaryTextMode } from '@/types/tokens';
import { getRelativeLuminance } from '@/utils/wcagMath';

const DARK_SURFACE_LUMINANCE_THRESHOLD = 0.179;

/** 依 primaryTextMode 取得主色按鈕文字色碼 */
export function resolveOnPrimaryHex(mode: PrimaryTextMode): string {
  return ON_PRIMARY_HEX[mode];
}

/** 將 Token 設定映射為右欄預覽舞台專用的局部 `--preview-*` CSS 變數 */
export function toPreviewCssVars(config: DesignTokenConfig): Record<string, string> {
  return {
    '--preview-primary': config.colors.primary,
    '--preview-secondary': config.colors.secondary,
    '--preview-background': config.colors.background,
    '--preview-surface': config.colors.surface,
    '--preview-text-primary': config.colors.textPrimary,
    '--preview-text-muted': config.colors.textMuted,
    '--preview-on-primary': resolveOnPrimaryHex(config.primaryTextMode),
    '--preview-radius-base': `${config.radiusPx}px`,
    '--preview-text-base': `${config.fontSizeBasePx}px`,
  };
}

function detectDarkSurface(surfaceHex: string): boolean {
  try {
    return getRelativeLuminance(surfaceHex) < DARK_SURFACE_LUMINANCE_THRESHOLD;
  } catch {
    return false;
  }
}

/** 依卡片表面（surface）明暗衍生高對比語意與狀態橫幅變數，支援深色主題自動適應 */
export function toPreviewSurfaceSemanticVars(surfaceHex: string): Record<string, string> {
  if (detectDarkSurface(surfaceHex)) {
    return {
      '--preview-danger-border': '#F87171',
      '--preview-danger-text': '#FEE2E2',
      '--preview-banner-success-stripe': '#4ADE80',
      '--preview-banner-success-bg': '#052E16',
      '--preview-banner-success-border': '#166534',
      '--preview-banner-success-text': '#DCFCE7',
      '--preview-banner-warning-stripe': '#FBBF24',
      '--preview-banner-warning-bg': '#451A03',
      '--preview-banner-warning-border': '#92400E',
      '--preview-banner-warning-text': '#FEF3C7',
      '--preview-banner-error-stripe': '#F87171',
      '--preview-banner-error-bg': '#450A0A',
      '--preview-banner-error-border': '#991B1B',
      '--preview-banner-error-text': '#FEE2E2',
    };
  }

  return {
    '--preview-danger-border': '#DC2626',
    '--preview-danger-text': '#991B1B',
    '--preview-banner-success-stripe': '#15803D',
    '--preview-banner-success-bg': '#F0FDF4',
    '--preview-banner-success-border': '#BBF7D0',
    '--preview-banner-success-text': '#14532D',
    '--preview-banner-warning-stripe': '#B45309',
    '--preview-banner-warning-bg': '#FFFBEB',
    '--preview-banner-warning-border': '#FDE68A',
    '--preview-banner-warning-text': '#78350F',
    '--preview-banner-error-stripe': '#B91C1C',
    '--preview-banner-error-bg': '#FEF2F2',
    '--preview-banner-error-border': '#FECACA',
    '--preview-banner-error-text': '#7F1D1D',
  };
}

function buildStandardTokenEntries(config: DesignTokenConfig): Array<[string, string]> {
  return [
    ['--color-primary', config.colors.primary],
    ['--color-secondary', config.colors.secondary],
    ['--color-background', config.colors.background],
    ['--color-surface', config.colors.surface],
    ['--color-text-primary', config.colors.textPrimary],
    ['--color-text-muted', config.colors.textMuted],
    ['--color-on-primary', resolveOnPrimaryHex(config.primaryTextMode)],
    ['--radius-base', `${config.radiusPx}px`],
    ['--text-base', `${config.fontSizeBasePx}px`],
  ];
}

function formatBlock(selector: string, entries: Array<[string, string]>): string {
  const lines = entries.map(([name, value]) => `  ${name}: ${value};`);
  return `${selector} {\n${lines.join('\n')}\n}`;
}

/** 產生標準 `:root` CSS 變數區塊（含 9 個標準變數） */
export function formatRootCssExport(config: DesignTokenConfig): string {
  return formatBlock(':root', buildStandardTokenEntries(config));
}

/** 產生 Tailwind CSS v4 `@theme` 設定區塊（含 9 個標準變數） */
export function formatTailwindThemeExport(config: DesignTokenConfig): string {
  return formatBlock('@theme', buildStandardTokenEntries(config));
}

/** 依匯出格式輸出程式碼片段 */
export function formatTokenExport(config: DesignTokenConfig, format: ExportFormat): string {
  return format === 'tailwind' ? formatTailwindThemeExport(config) : formatRootCssExport(config);
}
