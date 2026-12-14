import { afterEach, describe, expect, it } from 'vitest';
import { ensureTokenFontLoaded } from '@/utils/fontLoader';

describe('fontLoader', () => {
  afterEach(() => {
    document.head.querySelectorAll('link[data-token-font]').forEach((el) => el.remove());
  });

  it('skips injection for system and default preloaded fonts', () => {
    expect(ensureTokenFontLoaded('system')).toBe(false);
    expect(ensureTokenFontLoaded('inter-noto-sans')).toBe(false);
    expect(document.head.querySelectorAll('link[data-token-font]')).toHaveLength(0);
  });

  it('injects Google Fonts stylesheet link once on demand for Noto Serif TC and Huninn', () => {
    expect(ensureTokenFontLoaded('noto-serif-tc')).toBe(true);
    expect(ensureTokenFontLoaded('noto-serif-tc')).toBe(false);

    expect(ensureTokenFontLoaded('huninn')).toBe(true);
    expect(ensureTokenFontLoaded('huninn')).toBe(false);

    const serifLink = document.head.querySelector('link[data-token-font="noto-serif-tc"]');
    const huninnLink = document.head.querySelector('link[data-token-font="huninn"]');
    expect(serifLink?.getAttribute('rel')).toBe('stylesheet');
    expect(serifLink?.getAttribute('href')).toContain('Noto+Serif+TC');
    expect(huninnLink?.getAttribute('rel')).toBe('stylesheet');
    expect(huninnLink?.getAttribute('href')).toContain('Huninn');
  });
});
