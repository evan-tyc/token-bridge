import { describe, expect, it } from 'vitest';
import { createDefaultTokens, TOKEN_PRESETS } from '@/constants/tokens';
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

  it('maps tokens to 9 scoped --preview-* CSS variables', () => {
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
    });
  });

  it('formats :root CSS variables block with all 9 standard variables', () => {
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
        `}`,
    );
  });

  it('formats Tailwind v4 @theme block with all 9 standard variables', () => {
    const config = createDefaultTokens();
    config.primaryTextMode = 'dark';
    config.radiusPx = 12;
    config.fontSizeBasePx = 18;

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
        `}`,
    );
    expect(formatTokenExport(config, 'root')).toBe(formatRootCssExport(config));
    expect(formatTokenExport(config, 'tailwind')).toBe(output);
  });

  it('formats W3C DTCG JSON with 9 1:1 token nodes, $type, string $value, and $description', () => {
    const midnight = TOKEN_PRESETS.find((preset) => preset.id === 'midnight')!;
    const config = {
      colors: { ...midnight.colors },
      primaryTextMode: midnight.primaryTextMode,
      radiusPx: midnight.radiusPx,
      fontSizeBasePx: 17,
    };

    const rawJson = formatDtcgJsonExport(config);
    expect(formatTokenExport(config, 'dtcg')).toBe(rawJson);

    interface DtcgNode {
      $type: string;
      $value: string;
      $description: string;
    }
    const parsed = JSON.parse(rawJson) as {
      color: {
        primary: DtcgNode;
        secondary: DtcgNode;
        background: DtcgNode;
        surface: DtcgNode;
        'text-primary': DtcgNode;
        'text-muted': DtcgNode;
        'on-primary': DtcgNode;
      };
      radius: { base: DtcgNode };
      text: { base: DtcgNode };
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
    expect(parsed.color.primary.$value).toBe('#38BDF8');
    expect(parsed.color['on-primary'].$value).toBe('#0F172A');
    expect(parsed.radius.base).toMatchObject({ $type: 'dimension', $value: '10px' });
    expect(parsed.text.base).toMatchObject({ $type: 'dimension', $value: '17px' });

    const allLeaves = [...Object.values(parsed.color), parsed.radius.base, parsed.text.base];
    expect(allLeaves).toHaveLength(9);
    for (const leaf of allLeaves) {
      expect(typeof leaf.$type).toBe('string');
      expect(typeof leaf.$value).toBe('string');
      expect(leaf.$description.trim().length).toBeGreaterThan(0);
    }
  });

  it('formats Stitch DESIGN.md with YAML front matter, 9 tokens, dynamic 5-pair WCAG audit, and Do/Dont rules', () => {
    const config = createDefaultTokens();
    const markdown = formatStitchDesignMdExport(config);
    expect(formatTokenExport(config, 'stitch')).toBe(markdown);

    expect(markdown.startsWith('---\n')).toBe(true);
    expect(markdown).toContain(
      '  passed: 5\n  total: 5\n  allPass: true\n  dualBackgroundConflict: false',
    );
    expect(markdown).toContain('  color-primary: "#1D4ED8"');
    expect(markdown).toContain('  color-on-primary: "#FFFFFF"');
    expect(markdown).toContain('  radius-base: "6px"');
    expect(markdown).toContain('  text-base: "16px"');
    expect(markdown).toContain('## 1. Design Tokens');
    expect(markdown).toContain('`--color-primary`');
    expect(markdown).toContain('`--text-base`');
    expect(markdown).toContain('## 2. WCAG 2.1 AA Accessibility Audit');
    expect(markdown).toContain('5/5 通過 WCAG 2.1 AA');
    const primaryOnBgRatio = formatContrastRatio(
      getContrastRatio(config.colors.textPrimary, config.colors.background),
    );
    expect(markdown).toContain(primaryOnBgRatio);
    expect(markdown).toContain('PASS (AAA)');
    expect(markdown).toContain("## 3. Do's & Don'ts");
  });

  it('includes failing WCAG warning and dual-background conflict notice in Stitch DESIGN.md when applicable', () => {
    const failingConfig = createDefaultTokens();
    failingConfig.colors.textMuted = '#CBD5E1';
    const failingMd = formatStitchDesignMdExport(failingConfig);

    expect(failingMd).toContain('  allPass: false');
    expect(failingMd).toContain('FAIL (< 4.5:1)');
    expect(failingMd).toContain('[WARNING]');

    const conflictConfig = createDefaultTokens();
    conflictConfig.colors.background = '#0F172A';
    conflictConfig.colors.surface = '#FFFFFF';
    const conflictMd = formatStitchDesignMdExport(conflictConfig);

    expect(conflictMd).toContain('  dualBackgroundConflict: true');
    expect(conflictMd).toContain('雙底色明暗基調衝突');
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
