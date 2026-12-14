import { describe, expect, it } from 'vitest';
import { createDefaultTokens, TOKEN_PRESETS } from '@/constants/tokens';
import { parseHexToRgb } from '@/utils/color';
import {
  EXPORT_FORMATS,
  formatDtcgJsonExport,
  formatRootCssExport,
  formatStitchDesignMdExport,
  formatTailwindThemeExport,
  formatTokenExport,
  getExportFormatMeta,
  resolveOnPrimaryHex,
  toPreviewCssVars,
  toPreviewSurfaceSemanticVars,
} from '@/utils/tokenExport';
import { formatContrastRatio, getContrastRatio } from '@/utils/wcagMath';

describe('tokenExport utils', () => {
  it('resolves on-primary hex for light and dark modes', () => {
    expect(resolveOnPrimaryHex('light')).toBe('#FFFFFF');
    expect(resolveOnPrimaryHex('dark')).toBe('#0F172A');
  });

  it('exposes metadata and filenames for all 4 export formats', () => {
    expect(EXPORT_FORMATS.map((item) => item.id)).toEqual(['root', 'tailwind', 'dtcg', 'stitch']);
    expect(getExportFormatMeta('root').filename).toBe('tokens.css');
    expect(getExportFormatMeta('tailwind').filename).toBe('theme.css');
    expect(getExportFormatMeta('dtcg').filename).toBe('tokens.json');
    expect(getExportFormatMeta('stitch').filename).toBe('DESIGN.md');
  });

  it('maps tokens to 14 scoped --preview-* CSS variables including advanced tokens', () => {
    const config = createDefaultTokens();
    const vars = toPreviewCssVars(config);

    expect(vars).toEqual({
      '--preview-primary': '#1D4ED8',
      '--preview-secondary': '#0369A1',
      '--preview-background': '#F8FAFC',
      '--preview-surface': '#FFFFFF',
      '--preview-text-primary': '#0F172A',
      '--preview-text-muted': '#475569',
      '--preview-on-primary': '#FFFFFF',
      '--preview-radius-base': '6px',
      '--preview-text-base': '16px',
      '--preview-font-sans':
        "'Inter', 'Noto Sans TC', 'PingFang TC', 'Microsoft JhengHei', ui-sans-serif, system-ui, sans-serif",
      '--preview-spacing': '4px',
      '--preview-spacing-scale': '1',
      '--preview-shadow-card': '0 1px 2px 0 rgb(15 23 42 / 0.06), 0 1px 3px 0 rgb(15 23 42 / 0.08)',
      '--preview-border-card': '1px solid rgb(71 85 105 / 0.16)',
    });
  });

  it('formats :root CSS variables block with all 13 standard variables', () => {
    const config = createDefaultTokens();
    const output = formatRootCssExport(config);

    expect(output).toBe(
      `:root {\n` +
        `  --color-primary: #1D4ED8;\n` +
        `  --color-secondary: #0369A1;\n` +
        `  --color-background: #F8FAFC;\n` +
        `  --color-surface: #FFFFFF;\n` +
        `  --color-text-primary: #0F172A;\n` +
        `  --color-text-muted: #475569;\n` +
        `  --color-on-primary: #FFFFFF;\n` +
        `  --radius-base: 6px;\n` +
        `  --text-base: 16px;\n` +
        `  --font-sans: 'Inter', 'Noto Sans TC', 'PingFang TC', 'Microsoft JhengHei', ui-sans-serif, system-ui, sans-serif;\n` +
        `  --spacing: 4px;\n` +
        `  --shadow-card: 0 1px 2px 0 rgb(15 23 42 / 0.06), 0 1px 3px 0 rgb(15 23 42 / 0.08);\n` +
        `  --border-card: 1px solid rgb(71 85 105 / 0.16);\n` +
        `}`,
    );
  });

  it('formats Tailwind v4 @theme block with all 13 standard variables', () => {
    const config = createDefaultTokens();
    config.primaryTextMode = 'dark';
    config.radiusPx = 12;
    config.fontSizeBasePx = 18;
    config.fontFamily = 'chiron-goround';
    config.spacingDensity = 'spacious';
    config.shadowElevation = 'flat';

    const output = formatTailwindThemeExport(config);

    expect(output).toBe(
      `@theme {\n` +
        `  --color-primary: #1D4ED8;\n` +
        `  --color-secondary: #0369A1;\n` +
        `  --color-background: #F8FAFC;\n` +
        `  --color-surface: #FFFFFF;\n` +
        `  --color-text-primary: #0F172A;\n` +
        `  --color-text-muted: #475569;\n` +
        `  --color-on-primary: #0F172A;\n` +
        `  --radius-base: 12px;\n` +
        `  --text-base: 18px;\n` +
        `  --font-sans: 'Chiron GoRound TC', 'Noto Sans TC', 'PingFang TC', ui-sans-serif, sans-serif;\n` +
        `  --spacing: 5px;\n` +
        `  --shadow-card: none;\n` +
        `  --border-card: 1.5px solid rgb(71 85 105 / 0.42);\n` +
        `}`,
    );
    expect(formatTokenExport(config, 'root')).toBe(formatRootCssExport(config));
    expect(formatTokenExport(config, 'tailwind')).toBe(output);
  });

  it('formats Figma W3C DTCG 2025.10 JSON with sRGB color objects, scoped numbers/strings, and zero unsupported shadow tokens', () => {
    const midnight = TOKEN_PRESETS.find((preset) => preset.id === 'midnight')!;
    const config = {
      ...createDefaultTokens(),
      colors: { ...midnight.colors },
      primaryTextMode: midnight.primaryTextMode,
      radiusPx: midnight.radiusPx,
      fontSizeBasePx: 17,
      fontFamily: 'noto-serif-tc' as const,
      spacingDensity: 'compact' as const,
      shadowElevation: 'elevated' as const,
    };

    const rawJson = formatDtcgJsonExport(config);
    expect(formatTokenExport(config, 'dtcg')).toBe(rawJson);
    expect(rawJson).not.toContain('com.figma.variableId');

    interface DtcgColorValueNode {
      colorSpace: string;
      components: number[];
      alpha: number;
      hex: string;
    }
    interface DtcgColorNode {
      $type: string;
      $value: DtcgColorValueNode;
      $description: string;
    }
    interface DtcgNumberNode {
      $type: string;
      $value: number;
      $description: string;
      $extensions: {
        'com.figma.scopes': string[];
      };
    }
    interface DtcgStringNode {
      $type: string;
      $value: string;
      $description: string;
      $extensions: {
        'com.figma.scopes': string[];
      };
    }
    const parsed = JSON.parse(rawJson) as {
      color: {
        primary: DtcgColorNode;
        secondary: DtcgColorNode;
        background: DtcgColorNode;
        surface: DtcgColorNode;
        'text-primary': DtcgColorNode;
        'text-muted': DtcgColorNode;
        'on-primary': DtcgColorNode;
      };
      radius: { base: DtcgNumberNode };
      text: { base: DtcgNumberNode };
      font: { sans: DtcgStringNode };
      spacing: { unit: DtcgNumberNode; base: DtcgNumberNode };
      shadow?: unknown;
    };

    expect(Object.keys(parsed.color)).toEqual([
      'primary',
      'secondary',
      'background',
      'surface',
      'text-primary',
      'text-muted',
      'on-primary',
    ]);
    expect(parsed.color.primary.$type).toBe('color');
    expect(parsed.color.primary.$value.hex).toBe('#38BDF8');
    expect(parsed.color['on-primary'].$value.hex).toBe('#0F172A');

    for (const colorToken of Object.values(parsed.color)) {
      expect(colorToken.$type).toBe('color');
      expect(colorToken.$value.colorSpace).toBe('srgb');
      expect(colorToken.$value.alpha).toBe(1);
      expect(colorToken.$value.components).toHaveLength(3);
      for (const component of colorToken.$value.components) {
        expect(component).toBeGreaterThanOrEqual(0);
        expect(component).toBeLessThanOrEqual(1);
      }
      const expectedRgb = parseHexToRgb(colorToken.$value.hex)!;
      expect(colorToken.$value.components.map((c) => Math.round(c * 255))).toEqual([
        expectedRgb.r,
        expectedRgb.g,
        expectedRgb.b,
      ]);
      expect(colorToken.$description.trim().length).toBeGreaterThan(0);
    }

    expect(parsed.radius.base).toMatchObject({
      $type: 'number',
      $value: 10,
      $extensions: { 'com.figma.scopes': ['CORNER_RADIUS'] },
    });
    expect(parsed.text.base).toMatchObject({
      $type: 'number',
      $value: 17,
      $extensions: { 'com.figma.scopes': ['FONT_SIZE'] },
    });
    expect(parsed.radius.base.$description.trim().length).toBeGreaterThan(0);
    expect(parsed.text.base.$description.trim().length).toBeGreaterThan(0);
    expect(parsed.font.sans).toMatchObject({
      $type: 'string',
      $value: 'Noto Serif TC',
      $extensions: { 'com.figma.scopes': ['FONT_FAMILY'] },
    });
    expect(parsed.spacing.unit).toMatchObject({
      $type: 'number',
      $value: 3,
      $extensions: { 'com.figma.scopes': ['GAP'] },
    });
    expect(parsed.spacing.base).toMatchObject({
      $type: 'number',
      $value: 12,
      $extensions: { 'com.figma.scopes': ['GAP'] },
    });
    expect(parsed.shadow).toBeUndefined();

    const defaultParsed = JSON.parse(formatDtcgJsonExport(createDefaultTokens())) as {
      color: { surface: DtcgColorNode };
    };
    expect(defaultParsed.color.surface.$value).toEqual({
      colorSpace: 'srgb',
      components: [1, 1, 1],
      alpha: 1,
      hex: '#FFFFFF',
    });
  });

  it('formats Stitch DESIGN.md with official google-labs-code/design.md front matter allowlist, YAML blocks, and 5-pair WCAG audit', () => {
    const config = createDefaultTokens();
    const markdown = formatStitchDesignMdExport(config);
    expect(formatTokenExport(config, 'stitch')).toBe(markdown);

    const frontMatterMatch = markdown.match(/^---\n([\s\S]*?)\n---/);
    expect(frontMatterMatch).not.toBeNull();
    const frontMatterBody = frontMatterMatch![1]!;
    const allowedTopLevelKeys = new Set([
      'version',
      'name',
      'description',
      'omitted',
      'colors',
      'typography',
      'rounded',
      'spacing',
      'motion',
      'components',
    ]);
    const topLevelKeys = frontMatterBody
      .split('\n')
      .map((line) => /^([a-zA-Z0-9_-]+):/.exec(line)?.[1])
      .filter((key): key is string => key !== undefined);
    expect(topLevelKeys).toEqual(['version', 'name', 'description', 'omitted']);
    for (const key of topLevelKeys) {
      expect(allowedTopLevelKeys.has(key)).toBe(true);
    }

    expect(frontMatterBody).toContain('version: "alpha"');
    expect(frontMatterBody).toContain('name: "TokenBridge Design System"');
    expect(frontMatterBody).toContain('5/5 AA passed');
    expect(frontMatterBody).not.toContain('- section: spacing');
    expect(frontMatterBody).toContain('- section: motion');
    expect(frontMatterBody).toContain('- section: components');
    expect(frontMatterBody).not.toContain('generator:');
    expect(frontMatterBody).not.toContain('standard:');
    expect(frontMatterBody).not.toContain('wcagAA:');
    expect(frontMatterBody).not.toContain('tokens:');
    expect(markdown).toContain('# TokenBridge Design System');

    const sectionHeadings = [
      '## Overview',
      '## Colors',
      '## Typography',
      '## Shapes',
      '## Spacing',
      '## Elevation',
      '## Accessibility (WCAG 2.1 AA)',
    ];
    let lastIndex = -1;
    for (const heading of sectionHeadings) {
      const idx = markdown.indexOf(heading);
      expect(idx).toBeGreaterThan(lastIndex);
      lastIndex = idx;
    }

    expect(markdown).toContain('5/5 通過 WCAG 2.1 AA');
    expect(markdown).toContain('`--color-primary`');
    expect(markdown).toContain('`--color-secondary`');
    expect(markdown).toContain('`--text-base`');
    expect(markdown).toContain('`--radius-base`');

    expect(markdown).toContain(
      [
        'colors:',
        '  primary: "#1D4ED8"',
        '  on-primary: "#FFFFFF"',
        '  secondary: "#0369A1"',
        '  background: "#F8FAFC"',
        '  on-background: "#0F172A"',
        '  surface: "#FFFFFF"',
        '  on-surface: "#0F172A"',
        '  on-surface-variant: "#475569"',
      ].join('\n'),
    );
    expect(markdown).toContain(
      '  headline-lg:\n    fontFamily: "Inter, Noto Sans TC"\n    fontSize: 24px',
    );
    expect(markdown).toContain(
      '  body-lg:\n    fontFamily: "Inter, Noto Sans TC"\n    fontSize: 16px\n    fontWeight: 400\n    lineHeight: 24px',
    );
    expect(markdown).toContain(
      ['spacing:', '  unit: 4px', '  sm: 8px', '  md: 16px', '  lg: 24px'].join('\n'),
    );
    expect(markdown).toContain('--shadow-card:');
    expect(markdown).toContain('--border-card:');
    expect(markdown).toContain(
      ['rounded:', '  sm: 3px', '  DEFAULT: 6px', '  md: 6px', '  lg: 10px', '  full: 9999px'].join(
        '\n',
      ),
    );

    const sharpConfig = createDefaultTokens();
    sharpConfig.radiusPx = 0;
    expect(formatStitchDesignMdExport(sharpConfig)).toContain(
      ['rounded:', '  sm: 0px', '  DEFAULT: 0px', '  md: 0px', '  lg: 0px', '  full: 9999px'].join(
        '\n',
      ),
    );

    const primaryOnBgRatio = formatContrastRatio(
      getContrastRatio(config.colors.textPrimary, config.colors.background),
    );
    expect(markdown).toContain(primaryOnBgRatio);
    expect(markdown).toContain('PASS (AAA)');
  });

  it('includes failing WCAG warning and dual-background conflict notice in Stitch DESIGN.md when applicable', () => {
    const failingConfig = createDefaultTokens();
    failingConfig.colors.textMuted = '#CBD5E1';
    const failingMd = formatStitchDesignMdExport(failingConfig);

    expect(failingMd).toContain('contrast fixes recommended');
    expect(failingMd).toContain('FAIL (< 4.5:1)');
    expect(failingMd).toContain('[WARNING]');

    const conflictConfig = createDefaultTokens();
    conflictConfig.colors.background = '#0F172A';
    conflictConfig.colors.surface = '#FFFFFF';
    const conflictMd = formatStitchDesignMdExport(conflictConfig);

    expect(conflictMd).toContain('dual-background polarity conflict detected');
    expect(conflictMd).toContain('雙底色明暗基調衝突');

    const flatBoundaryConfig = createDefaultTokens();
    flatBoundaryConfig.colors.background = '#FFFFFF';
    flatBoundaryConfig.colors.surface = '#FFFFFF';
    const boundaryMd = formatStitchDesignMdExport(flatBoundaryConfig);
    expect(boundaryMd).toContain('表面邊界清晰度提示');
  });

  it('derives adaptive high-contrast semantic variables for light and dark surfaces', () => {
    const lightVars = toPreviewSurfaceSemanticVars('#FFFFFF');
    expect(getContrastRatio(lightVars['--preview-danger-text']!, '#FFFFFF')).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(
      getContrastRatio(
        lightVars['--preview-banner-success-text']!,
        lightVars['--preview-banner-success-bg']!,
      ),
    ).toBeGreaterThanOrEqual(4.5);

    const darkSurface = '#1E293B';
    const darkVars = toPreviewSurfaceSemanticVars(darkSurface);
    expect(
      getContrastRatio(darkVars['--preview-danger-text']!, darkSurface),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      getContrastRatio(
        darkVars['--preview-banner-success-text']!,
        darkVars['--preview-banner-success-bg']!,
      ),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      getContrastRatio(
        darkVars['--preview-banner-warning-text']!,
        darkVars['--preview-banner-warning-bg']!,
      ),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      getContrastRatio(
        darkVars['--preview-banner-error-text']!,
        darkVars['--preview-banner-error-bg']!,
      ),
    ).toBeGreaterThanOrEqual(4.5);
  });
});
