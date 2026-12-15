import {
  resolveFontOption,
  resolveOnPrimaryHex,
  resolveShadowOption,
  resolveSpacingOption,
} from '@/constants/tokens';
import type { DesignTokenConfig, ExportFormat, ExportFormatMeta, WcagPairId } from '@/types/tokens';
import { normalizeHexColor, parseHexToRgb } from '@/utils/color';
import {
  evaluateDualBackgroundConflict,
  evaluateSurfaceSeparation,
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
  return EXPORT_FORMATS.find((item) => item.id === format) ?? EXPORT_FORMATS[0]!;
}

function detectDarkSurface(surfaceHex: string): boolean {
  try {
    return getRelativeLuminance(surfaceHex) < DARK_SURFACE_LUMINANCE_THRESHOLD;
  } catch {
    return false;
  }
}

function resolveCardBorderFromVisuals(
  config: DesignTokenConfig,
  option: ReturnType<typeof resolveShadowOption>,
  isDarkSurface: boolean,
): string {
  const opacity = isDarkSurface ? option.darkBorderOpacity : option.lightBorderOpacity;
  if (opacity <= 0) {
    return '1px solid transparent';
  }
  const baseHex =
    isDarkSurface && option.usePrimaryTextForDarkBorder
      ? config.colors.textPrimary
      : config.colors.textMuted;
  const rgb = parseHexToRgb(normalizeHexColor(baseHex) ?? baseHex);
  return rgb
    ? `${option.borderWidthPx}px solid rgb(${rgb.r} ${rgb.g} ${rgb.b} / ${opacity})`
    : `${option.borderWidthPx}px solid transparent`;
}

/** 依表面材質與卡片表面明暗解析卡片邊框 CSS 宣告 */
export function resolveCardBorderCss(config: DesignTokenConfig): string {
  return resolveCardBorderFromVisuals(
    config,
    resolveShadowOption(config.shadowElevation),
    detectDarkSurface(config.colors.surface),
  );
}

function resolveTokenVisuals(config: DesignTokenConfig) {
  const fontOption = resolveFontOption(config.fontFamily);
  const spacingOption = resolveSpacingOption(config.spacingDensity);
  const shadowOption = resolveShadowOption(config.shadowElevation);
  const isDarkSurface = detectDarkSurface(config.colors.surface);
  const onPrimary = resolveOnPrimaryHex(config.primaryTextMode);
  const shadowCss = isDarkSurface ? shadowOption.darkCss : shadowOption.lightCss;
  const borderCss = resolveCardBorderFromVisuals(config, shadowOption, isDarkSurface);
  return { fontOption, spacingOption, shadowOption, onPrimary, shadowCss, borderCss };
}

/** 將 Token 設定映射為右欄預覽舞台專用的局部 `--preview-*` CSS 變數 */
export function toPreviewCssVars(config: DesignTokenConfig): Record<string, string> {
  const { fontOption, spacingOption, onPrimary, shadowCss, borderCss } =
    resolveTokenVisuals(config);

  return {
    '--preview-primary': config.colors.primary,
    '--preview-secondary': config.colors.secondary,
    '--preview-background': config.colors.background,
    '--preview-surface': config.colors.surface,
    '--preview-text-primary': config.colors.textPrimary,
    '--preview-text-muted': config.colors.textMuted,
    '--preview-on-primary': onPrimary,
    '--preview-radius-base': `${config.radiusPx}px`,
    '--preview-text-base': `${config.fontSizeBasePx}px`,
    '--preview-font-sans': fontOption.cssStack,
    '--preview-spacing': `${spacingOption.unitPx}px`,
    '--preview-spacing-scale': String(spacingOption.scale),
    '--preview-shadow-card': shadowCss,
    '--preview-border-card': borderCss,
  };
}

const SURFACE_SEMANTIC_TABLE: ReadonlyArray<readonly [string, string, string]> = [
  ['--preview-danger-border', '#DC2626', '#F87171'],
  ['--preview-danger-text', '#991B1B', '#FEE2E2'],
  ['--preview-banner-success-stripe', '#15803D', '#4ADE80'],
  ['--preview-banner-success-bg', '#F0FDF4', '#052E16'],
  ['--preview-banner-success-border', '#BBF7D0', '#166534'],
  ['--preview-banner-success-text', '#14532D', '#DCFCE7'],
  ['--preview-banner-warning-stripe', '#B45309', '#FBBF24'],
  ['--preview-banner-warning-bg', '#FFFBEB', '#451A03'],
  ['--preview-banner-warning-border', '#FDE68A', '#92400E'],
  ['--preview-banner-warning-text', '#78350F', '#FEF3C7'],
  ['--preview-banner-error-stripe', '#B91C1C', '#F87171'],
  ['--preview-banner-error-bg', '#FEF2F2', '#450A0A'],
  ['--preview-banner-error-border', '#FECACA', '#991B1B'],
  ['--preview-banner-error-text', '#7F1D1D', '#FEE2E2'],
];

/** 依卡片表面（surface）明暗衍生高對比語意與狀態橫幅變數，支援深色主題自動適應 */
export function toPreviewSurfaceSemanticVars(surfaceHex: string): Record<string, string> {
  const isDark = detectDarkSurface(surfaceHex);
  return Object.fromEntries(
    SURFACE_SEMANTIC_TABLE.map(([key, light, dark]) => [key, isDark ? dark : light]),
  );
}

function buildStandardTokenEntries(config: DesignTokenConfig): Array<[string, string]> {
  const { fontOption, spacingOption, onPrimary, shadowCss, borderCss } =
    resolveTokenVisuals(config);

  return [
    ['--color-primary', config.colors.primary],
    ['--color-secondary', config.colors.secondary],
    ['--color-background', config.colors.background],
    ['--color-surface', config.colors.surface],
    ['--color-text-primary', config.colors.textPrimary],
    ['--color-text-muted', config.colors.textMuted],
    ['--color-on-primary', onPrimary],
    ['--radius-base', `${config.radiusPx}px`],
    ['--text-base', `${config.fontSizeBasePx}px`],
    ['--font-sans', fontOption.cssStack],
    ['--spacing', `${spacingOption.unitPx}px`],
    ['--shadow-card', shadowCss],
    ['--border-card', borderCss],
  ];
}

function formatBlock(selector: string, entries: Array<[string, string]>): string {
  return `${selector} {\n${entries.map(([name, value]) => `  ${name}: ${value};`).join('\n')}\n}`;
}

/** 產生標準 `:root` CSS 變數區塊（含 13 個標準變數） */
export function formatRootCssExport(config: DesignTokenConfig): string {
  return formatBlock(':root', buildStandardTokenEntries(config));
}

/** 產生 Tailwind CSS v4 `@theme` 設定區塊（含 13 個標準變數） */
export function formatTailwindThemeExport(config: DesignTokenConfig): string {
  return formatBlock('@theme', buildStandardTokenEntries(config));
}

type FigmaScope = 'CORNER_RADIUS' | 'FONT_SIZE' | 'GAP' | 'FONT_FAMILY';

function toNormalizedSrgbComponent(channel255: number): number {
  return Number((channel255 / 255).toFixed(6));
}

function createDtcgColorToken(rawHex: string, $description: string) {
  const hex = normalizeHexColor(rawHex) ?? '#000000';
  const rgb = parseHexToRgb(hex) ?? { r: 0, g: 0, b: 0 };
  return {
    $type: 'color' as const,
    $value: {
      colorSpace: 'srgb' as const,
      components: [
        toNormalizedSrgbComponent(rgb.r),
        toNormalizedSrgbComponent(rgb.g),
        toNormalizedSrgbComponent(rgb.b),
      ] as [number, number, number],
      alpha: 1,
      hex,
    },
    $description,
  };
}

function createDtcgScopedToken<T extends number | string>(
  $type: T extends number ? 'number' : 'string',
  $value: T,
  $description: string,
  scope: FigmaScope,
) {
  return {
    $type,
    $value,
    $description,
    $extensions: { 'com.figma.scopes': [scope] as [FigmaScope] },
  };
}

/** 產生符合 W3C DTCG 2025.10（對齊 Figma 原生 Variables Import）與 Style Dictionary 的 JSON 字串 */
export function formatDtcgJsonExport(config: DesignTokenConfig): string {
  const onPrimary = resolveOnPrimaryHex(config.primaryTextMode);
  const fontOption = resolveFontOption(config.fontFamily);
  const spacingOption = resolveSpacingOption(config.spacingDensity);

  const document = {
    color: {
      primary: createDtcgColorToken(config.colors.primary, 'Primary brand color (--color-primary)'),
      secondary: createDtcgColorToken(
        config.colors.secondary,
        'Secondary accent color for non-body UI elements (--color-secondary)',
      ),
      background: createDtcgColorToken(
        config.colors.background,
        'Page canvas background color (--color-background)',
      ),
      surface: createDtcgColorToken(
        config.colors.surface,
        'Card and elevated panel surface color (--color-surface)',
      ),
      'text-primary': createDtcgColorToken(
        config.colors.textPrimary,
        'Primary text color on background and surface (--color-text-primary)',
      ),
      'text-muted': createDtcgColorToken(
        config.colors.textMuted,
        'Muted / secondary text color on background and surface (--color-text-muted)',
      ),
      'on-primary': createDtcgColorToken(
        onPrimary,
        'Text color placed on primary color buttons (--color-on-primary)',
      ),
    },
    radius: {
      base: createDtcgScopedToken(
        'number',
        config.radiusPx,
        'Base component corner radius in px (--radius-base)',
        'CORNER_RADIUS',
      ),
    },
    text: {
      base: createDtcgScopedToken(
        'number',
        config.fontSizeBasePx,
        'Base body font size in px (--text-base)',
        'FONT_SIZE',
      ),
    },
    font: {
      sans: createDtcgScopedToken(
        'string',
        fontOption.figmaFamily,
        `Primary font family for Figma text layers (${fontOption.label}; CSS --font-sans)`,
        'FONT_FAMILY',
      ),
    },
    spacing: {
      unit: createDtcgScopedToken(
        'number',
        spacingOption.unitPx,
        `Base Tailwind v4 spacing unit in px (--spacing; density: ${spacingOption.id})`,
        'GAP',
      ),
      base: createDtcgScopedToken(
        'number',
        spacingOption.basePx,
        `Standard 4x spacing step in px (${spacingOption.label} ${spacingOption.scale}x)`,
        'GAP',
      ),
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

function buildStitchTypeScale(basePx: number) {
  const headlineSize = Math.round(basePx * 1.5);
  const titleSize = Math.round(basePx * 1.125);
  const bodyMdSize = Math.max(12, basePx - 2);
  const labelMdSize = Math.max(11, basePx - 4);

  return [
    ['headline-lg', headlineSize, 700, Math.round(headlineSize * 1.35), '-0.25px'],
    ['title-lg', titleSize, 600, Math.round(titleSize * 1.5), '0px'],
    ['body-lg', basePx, 400, Math.round(basePx * 1.5), '0px'],
    ['body-md', bodyMdSize, 400, Math.round(bodyMdSize * 1.5), '0px'],
    ['label-md', labelMdSize, 500, Math.round(labelMdSize * 1.5), '0.2px'],
  ] as const;
}

/** 產生 Google Stitch（Overview 卡片原生可解析）與 AI 開發代理專用的 `DESIGN.md` 規格文件 */
export function formatStitchDesignMdExport(config: DesignTokenConfig): string {
  const { fontOption, spacingOption, shadowOption, onPrimary, shadowCss, borderCss } =
    resolveTokenVisuals(config);
  const wcagChecks = evaluateWcagChecks(config);
  const dualConflict = evaluateDualBackgroundConflict(config);
  const surfaceWarning = evaluateSurfaceSeparation(config);

  const totalCount = wcagChecks.length;
  const passedCount = wcagChecks.filter((item) => item.passAA).length;
  const failCount = totalCount - passedCount;
  const allPass = failCount === 0;

  const conflictSuffix =
    dualConflict !== null ? '; dual-background polarity conflict detected' : '';
  const descriptionText = allPass
    ? `WCAG 2.1 AA validated design tokens exported from TokenBridge (${passedCount}/${totalCount} AA passed${conflictSuffix}).`
    : `Design tokens exported from TokenBridge (${passedCount}/${totalCount} AA passed; contrast fixes recommended${conflictSuffix}).`;

  const overviewNotices = [
    allPass
      ? `- **無障礙驗證狀態**：**${passedCount}/${totalCount} 通過 WCAG 2.1 AA**。`
      : `> [WARNING] 目前僅 **${passedCount}/${totalCount} 通過 WCAG 2.1 AA**（尚有 ${failCount} 項對比度低於 4.5:1），建議修正後再部署上線。`,
    ...(dualConflict !== null
      ? [`> [WARNING] 雙底色明暗基調衝突：${dualConflict.description}`]
      : []),
    ...(surfaceWarning !== null
      ? [`> [WARNING] 表面邊界清晰度提示：${surfaceWarning.reason}`]
      : []),
  ];

  const typographyLines = buildStitchTypeScale(config.fontSizeBasePx).flatMap(
    ([key, fontSize, fontWeight, lineHeight, letterSpacing]) => [
      `  ${key}:`,
      `    fontFamily: "${fontOption.stitchFamily}"`,
      `    fontSize: ${fontSize}px`,
      `    fontWeight: ${fontWeight}`,
      `    lineHeight: ${lineHeight}px`,
      `    letterSpacing: ${letterSpacing}`,
    ],
  );

  const radiusSm = config.radiusPx === 0 ? 0 : Math.max(2, Math.round(config.radiusPx / 2));
  const radiusLg = config.radiusPx === 0 ? 0 : Math.min(28, config.radiusPx + 4);

  const wcagRows = wcagChecks.map((check) => {
    const pairHexes = resolvePairColorHexes(config, check.pairId);
    const statusLabel = check.passAAA
      ? 'PASS (AAA)'
      : check.passAA
        ? 'PASS (AA)'
        : 'FAIL (< 4.5:1)';
    return `| ${check.pairName} | \`${pairHexes.foreground}\` / \`${pairHexes.background}\` | ${formatContrastRatio(check.ratio)} | ${statusLabel} |`;
  });

  return [
    '---',
    'version: "alpha"',
    'name: "TokenBridge Design System"',
    `description: "${descriptionText}"`,
    'omitted:',
    '  - section: motion',
    '    reason: "TokenBridge v1.1 focuses on static visual tokens and WCAG contrast; motion tokens are out of scope."',
    '  - section: components',
    '    reason: "TokenBridge exports platform-agnostic tokens without component-specific variant recipes."',
    '---',
    '',
    '# TokenBridge Design System',
    '',
    '## Overview',
    '',
    `本規範由 TokenBridge 匯出，包含 7 個語意色彩變數、字體（\`${fontOption.label}\`）、全域基準字級（\`${config.fontSizeBasePx}px\`）、基準圓角（\`${config.radiusPx}px\`）、間距密度（\`${spacingOption.label}\` \`${spacingOption.unitPx}px\`）與卡片表面材質（\`${shadowOption.label}\`），可直接供 Google Stitch 視覺解析與 AI 編碼代理實作。`,
    '',
    ...overviewNotices,
    '- **核心原則**：高對比可讀性（WCAG 2.1 AA）、元件彈性高度不寫死、顏色必搭配文字或圖示傳達狀態。',
    '',
    '## Colors',
    '',
    `- **Primary (\`${config.colors.primary}\` / \`--color-primary\`) & On Primary (\`${onPrimary}\` / \`--color-on-primary\`)**：主品牌色用於主要 CTA 按鈕與重點強調；實色主色容器內文字一律使用 \`--color-on-primary\` 維持對比。`,
    `- **Secondary (\`${config.colors.secondary}\` / \`--color-secondary\`)**：輔色僅限用於次按鈕外框、標籤點綴、導覽底線或非正文裝飾元素，**勿直接作為大段正文文字色**。`,
    `- **Background (\`${config.colors.background}\` / \`--color-background\`) & Surface (\`${config.colors.surface}\` / \`--color-surface\`)**：頁面畫布與卡片表面底色，**勿混用跨明暗極性背景**，以免單一文字色無法同時通過兩者之 4.5:1 AA 門檻。`,
    `- **Text Primary (\`${config.colors.textPrimary}\` / \`--color-text-primary\`) & Text Muted (\`${config.colors.textMuted}\` / \`--color-text-muted\`)**：分別映射為 Stitch 的 \`on-background\`／\`on-surface\`（主要文字）與 \`on-surface-variant\`（次要說明），須同時置於 \`background\` 或 \`surface\` 上保持高對比。`,
    '',
    '```yaml',
    'colors:',
    `  primary: "${config.colors.primary}"`,
    `  on-primary: "${onPrimary}"`,
    `  secondary: "${config.colors.secondary}"`,
    `  background: "${config.colors.background}"`,
    `  on-background: "${config.colors.textPrimary}"`,
    `  surface: "${config.colors.surface}"`,
    `  on-surface: "${config.colors.textPrimary}"`,
    `  on-surface-variant: "${config.colors.textMuted}"`,
    '```',
    '',
    '## Typography',
    '',
    `主字體採用 \`${fontOption.label}\`（\`--font-sans\`），以全域基準字級 \`${config.fontSizeBasePx}px\`（\`--text-base\`）衍生階層，內文行高採無單位倍數 \`>= 1.5\`，並確保在 WCAG 1.4.4（200% 文字縮放）與 1.4.12（文字間距壓力測試）下不裁切或重疊。`,
    '',
    '```yaml',
    'typography:',
    ...typographyLines,
    '```',
    '',
    '## Shapes',
    '',
    `以基準圓角 \`${config.radiusPx}px\`（\`--radius-base\`）統一元件轉角語言；所有卡片、按鈕與導覽列須保留彈性高度並允許自動換行，勿寫死固定高度。`,
    '',
    '```yaml',
    'rounded:',
    `  sm: ${radiusSm}px`,
    `  DEFAULT: ${config.radiusPx}px`,
    `  md: ${config.radiusPx}px`,
    `  lg: ${radiusLg}px`,
    '  full: 9999px',
    '```',
    '',
    '## Spacing',
    '',
    `間距密度設定為 **${spacingOption.label}**（\`${spacingOption.scale}x\`），以 \`--spacing: ${spacingOption.unitPx}px\` 為基準倍數單位（標準 4 單位卡片內距為 \`${spacingOption.basePx}px\`）。`,
    '',
    '```yaml',
    'spacing:',
    `  unit: ${spacingOption.unitPx}px`,
    `  sm: ${spacingOption.unitPx * 2}px`,
    `  md: ${spacingOption.basePx}px`,
    `  lg: ${spacingOption.unitPx * 6}px`,
    '```',
    '',
    '## Elevation',
    '',
    `卡片表面材質為 **${shadowOption.label}**（\`${shadowOption.shortHint}\`，依卡片表面明暗自動適配）：\`--border-card: ${borderCss}\`；\`--shadow-card: ${shadowCss}\`。`,
    '',
    '## Accessibility (WCAG 2.1 AA)',
    '',
    '| Pair | Foreground / Background | Contrast Ratio | Status |',
    '| :--- | :--- | :--- | :--- |',
    ...wcagRows,
    '',
    '- 互動元件（按鈕、連結、表單欄位）必須保留清晰的鍵盤 `focus-visible` 焦點環。',
    '- 狀態提示與表單驗證錯誤不可僅以顏色作為唯一辨識依據，須搭配明確文字或圖示。',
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
