import { ON_PRIMARY_HEX } from '@/constants/tokens';
import type { DesignTokenConfig, ExportFormat, PrimaryTextMode } from '@/types/tokens';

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
