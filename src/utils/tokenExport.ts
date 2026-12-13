import { resolveOnPrimaryHex } from '@/constants/tokens';
import type { DesignTokenConfig, ExportFormat, ExportFormatMeta, WcagPairId } from '@/types/tokens';
import {
  evaluateDualBackgroundConflict,
  evaluateWcagChecks,
  formatContrastRatio,
} from '@/utils/wcag';
import { getRelativeLuminance } from '@/utils/wcagMath';

export { resolveOnPrimaryHex };

const DARK_SURFACE_LUMINANCE_THRESHOLD = 0.179;

/** 匯出格式清單與對應下載檔名／MIME 型別（單一來源） */
export const EXPORT_FORMATS: readonly ExportFormatMeta[] = [
  {
    id: 'root',
    label: ':root CSS 變數',
    shortLabel: ':root',
    filename: 'tokens.css',
    mimeType: 'text/css;charset=utf-8',
  },
  {
    id: 'tailwind',
    label: 'Tailwind v4 @theme',
    shortLabel: '@theme',
    filename: 'theme.css',
    mimeType: 'text/css;charset=utf-8',
  },
  {
    id: 'dtcg',
    label: 'Figma (W3C JSON)',
    shortLabel: 'Figma JSON',
    filename: 'tokens.json',
    mimeType: 'application/json;charset=utf-8',
  },
  {
    id: 'stitch',
    label: 'Stitch (DESIGN.md)',
    shortLabel: 'DESIGN.md',
    filename: 'DESIGN.md',
    mimeType: 'text/markdown;charset=utf-8',
  },
];

/** 依匯出格式識別碼取得對應中繼資料 */
export function getExportFormatMeta(format: ExportFormat): ExportFormatMeta {
  const matched = EXPORT_FORMATS.find((item) => item.id === format);
  return matched ?? EXPORT_FORMATS[0]!;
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

interface StandardTokenSpec {
  cssVar: string;
  yamlKey: string;
  value: string;
  role: string;
}

function buildStandardTokenSpecs(config: DesignTokenConfig): StandardTokenSpec[] {
  return [
    {
      cssVar: '--color-primary',
      yamlKey: 'color-primary',
      value: config.colors.primary,
      role: '主品牌色（主要 CTA 按鈕、重點直條與聚焦強調）',
    },
    {
      cssVar: '--color-secondary',
      yamlKey: 'color-secondary',
      value: config.colors.secondary,
      role: '輔色（僅用於次按鈕外框、標籤底飾或導覽底線等非正文元素）',
    },
    {
      cssVar: '--color-background',
      yamlKey: 'color-background',
      value: config.colors.background,
      role: '頁面主背景底色',
    },
    {
      cssVar: '--color-surface',
      yamlKey: 'color-surface',
      value: config.colors.surface,
      role: '卡片與表單面板表面底色',
    },
    {
      cssVar: '--color-text-primary',
      yamlKey: 'color-text-primary',
      value: config.colors.textPrimary,
      role: '主要標題與內文文字色（需對 background 與 surface 皆達 WCAG AA）',
    },
    {
      cssVar: '--color-text-muted',
      yamlKey: 'color-text-muted',
      value: config.colors.textMuted,
      role: '次要說明與輔助資訊文字色（需對 background 與 surface 皆達 WCAG AA）',
    },
    {
      cssVar: '--color-on-primary',
      yamlKey: 'color-on-primary',
      value: resolveOnPrimaryHex(config.primaryTextMode),
      role: '主色按鈕與主色背景上承載的文字色（#FFFFFF 或 #0F172A）',
    },
    {
      cssVar: '--radius-base',
      yamlKey: 'radius-base',
      value: `${config.radiusPx}px`,
      role: '元件基準圓角半徑（0–24px）',
    },
    {
      cssVar: '--text-base',
      yamlKey: 'text-base',
      value: `${config.fontSizeBasePx}px`,
      role: '全域基準字級（14–18px）',
    },
  ];
}

function buildStandardTokenEntries(config: DesignTokenConfig): Array<[string, string]> {
  return buildStandardTokenSpecs(config).map((item) => [item.cssVar, item.value]);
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

interface DtcgLeafToken {
  $type: 'color' | 'dimension';
  $value: string;
  $description: string;
}

interface DtcgDocument {
  color: {
    primary: DtcgLeafToken;
    secondary: DtcgLeafToken;
    background: DtcgLeafToken;
    surface: DtcgLeafToken;
    'text-primary': DtcgLeafToken;
    'text-muted': DtcgLeafToken;
    'on-primary': DtcgLeafToken;
  };
  radius: {
    base: DtcgLeafToken;
  };
  text: {
    base: DtcgLeafToken;
  };
}

/** 產生符合 W3C DTCG 結構的 Figma / Tokens Studio / Style Dictionary JSON 字串 */
export function formatDtcgJsonExport(config: DesignTokenConfig): string {
  const onPrimary = resolveOnPrimaryHex(config.primaryTextMode);
  const document: DtcgDocument = {
    color: {
      primary: {
        $type: 'color',
        $value: config.colors.primary,
        $description: 'Primary brand color (--color-primary)',
      },
      secondary: {
        $type: 'color',
        $value: config.colors.secondary,
        $description: 'Secondary accent color for non-body UI elements (--color-secondary)',
      },
      background: {
        $type: 'color',
        $value: config.colors.background,
        $description: 'Page canvas background color (--color-background)',
      },
      surface: {
        $type: 'color',
        $value: config.colors.surface,
        $description: 'Card and elevated panel surface color (--color-surface)',
      },
      'text-primary': {
        $type: 'color',
        $value: config.colors.textPrimary,
        $description: 'Primary text color on background and surface (--color-text-primary)',
      },
      'text-muted': {
        $type: 'color',
        $value: config.colors.textMuted,
        $description: 'Muted / secondary text color on background and surface (--color-text-muted)',
      },
      'on-primary': {
        $type: 'color',
        $value: onPrimary,
        $description: 'Text color placed on primary color buttons (--color-on-primary)',
      },
    },
    radius: {
      base: {
        $type: 'dimension',
        $value: `${config.radiusPx}px`,
        $description: 'Base component corner radius (--radius-base)',
      },
    },
    text: {
      base: {
        $type: 'dimension',
        $value: `${config.fontSizeBasePx}px`,
        $description: 'Base body font size (--text-base)',
      },
    },
  };

  return JSON.stringify(document, null, 2);
}

function resolvePairColorHexes(
  config: DesignTokenConfig,
  pairId: WcagPairId,
): { foreground: string; background: string } {
  switch (pairId) {
    case 'textPrimaryOnBackground':
      return { foreground: config.colors.textPrimary, background: config.colors.background };
    case 'textPrimaryOnSurface':
      return { foreground: config.colors.textPrimary, background: config.colors.surface };
    case 'textMutedOnBackground':
      return { foreground: config.colors.textMuted, background: config.colors.background };
    case 'textMutedOnSurface':
      return { foreground: config.colors.textMuted, background: config.colors.surface };
    case 'onPrimaryOnPrimary':
      return {
        foreground: resolveOnPrimaryHex(config.primaryTextMode),
        background: config.colors.primary,
      };
  }
}

/** 產生 Google Stitch 與 AI 開發代理專用的 `DESIGN.md` 規格文件 */
export function formatStitchDesignMdExport(config: DesignTokenConfig): string {
  const tokenSpecs = buildStandardTokenSpecs(config);
  const wcagChecks = evaluateWcagChecks(config);
  const dualConflict = evaluateDualBackgroundConflict(config);

  const totalCount = wcagChecks.length;
  const passedCount = wcagChecks.filter((item) => item.passAA).length;
  const failCount = totalCount - passedCount;
  const allPass = failCount === 0;

  const yamlLines = [
    '---',
    'generator: TokenBridge',
    'standard: WCAG 2.1 AA',
    'wcagAA:',
    `  passed: ${passedCount}`,
    `  total: ${totalCount}`,
    `  allPass: ${allPass}`,
    `  dualBackgroundConflict: ${dualConflict !== null}`,
    'tokens:',
    ...tokenSpecs.map((item) => `  ${item.yamlKey}: "${item.value}"`),
    '---',
  ];

  const tokenRows = tokenSpecs.map(
    (item) => `| \`${item.cssVar}\` | \`${item.value}\` | ${item.role} |`,
  );

  const wcagRows = wcagChecks.map((check) => {
    const pairHexes = resolvePairColorHexes(config, check.pairId);
    const statusLabel = check.passAAA
      ? 'PASS (AAA)'
      : check.passAA
        ? 'PASS (AA)'
        : 'FAIL (< 4.5:1)';
    return `| ${check.pairName} | \`${pairHexes.foreground}\` / \`${pairHexes.background}\` | ${formatContrastRatio(check.ratio)} | ${statusLabel} |`;
  });

  const auditCallouts: string[] = [];
  if (allPass) {
    auditCallouts.push(`通過摘要：**${passedCount}/${totalCount} 通過 WCAG 2.1 AA**。`);
  } else {
    auditCallouts.push(
      `> [WARNING] 目前僅 **${passedCount}/${totalCount} 通過 WCAG 2.1 AA**（尚有 ${failCount} 項對比度低於 4.5:1），建議套用修正後再部署上線。`,
    );
  }
  if (dualConflict !== null) {
    auditCallouts.push(`> [WARNING] 雙底色明暗基調衝突：${dualConflict.description}`);
  }

  return [
    ...yamlLines,
    '',
    '# Design System Specification (DESIGN.md)',
    '',
    '由 TokenBridge 匯出之設計變數與 WCAG 2.1 AA 無障礙對比度規範，可直接提供 Google Stitch 或 AI 編碼代理實作使用。',
    '',
    '## 1. Design Tokens',
    '',
    '| CSS Variable | Value | Role |',
    '| :--- | :--- | :--- |',
    ...tokenRows,
    '',
    '## 2. WCAG 2.1 AA Accessibility Audit',
    '',
    ...auditCallouts,
    '',
    '| Pair | Foreground / Background | Contrast Ratio | Status |',
    '| :--- | :--- | :--- | :--- |',
    ...wcagRows,
    '',
    "## 3. Do's & Don'ts",
    '',
    '### Do',
    '- 正文與標題一律使用 `--color-text-primary`（主要）與 `--color-text-muted`（次要），並置於 `--color-background` 或 `--color-surface` 上。',
    '- 主色按鈕與實色主色容器內的文字一律使用 `--color-on-primary`，確保與 `--color-primary` 維持可讀對比。',
    '- 版面元件保留彈性高度、按鈕與導覽列允許自動換行，行高採無單位倍數（建議 `>= 1.5`）以通過 WCAG 1.4.4（200% 縮放）與 1.4.12（文字間距）檢核。',
    '- 互動元件保留清楚的鍵盤 Focus Ring，並以 `--radius-base` 與 `--text-base` 維持全域圓角與字級一致性。',
    '',
    "### Don't",
    '- 勿將 `--color-secondary` 直接作為大段正文文字色，輔色僅限用於次按鈕外框、標籤點綴、導覽底線或非正文裝飾元素。',
    '- 勿將 `--color-background` 與 `--color-surface` 混用跨明暗極性的背景，以免單一文字色無法同時通過兩者之 4.5:1 AA 門檻。',
    '- 勿寫死卡片與按鈕高度，或以純顏色作為唯一的狀態／錯誤辨識依據（須搭配文字或圖示）。',
  ].join('\n');
}

/** 依匯出格式輸出程式碼或設計規範文件 */
export function formatTokenExport(config: DesignTokenConfig, format: ExportFormat): string {
  switch (format) {
    case 'root':
      return formatRootCssExport(config);
    case 'tailwind':
      return formatTailwindThemeExport(config);
    case 'dtcg':
      return formatDtcgJsonExport(config);
    case 'stitch':
      return formatStitchDesignMdExport(config);
  }
}
