import { describe, expect, it } from 'vitest';
import { createDefaultTokens } from '@/constants/tokens';
import {
  formatRootCssExport,
  formatTailwindThemeExport,
  formatTokenExport,
  resolveOnPrimaryHex,
  toPreviewCssVars,
  toPreviewSurfaceSemanticVars,
} from '@/utils/tokenExport';
import { getContrastRatio } from '@/utils/wcagMath';

describe('tokenExport utils', () => {
  it('resolves on-primary hex for light and dark modes', () => {
    expect(resolveOnPrimaryHex('light')).toBe('#FFFFFF');
    expect(resolveOnPrimaryHex('dark')).toBe('#0F172A');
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
