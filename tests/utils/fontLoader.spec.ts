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

  it('injects Google Fonts stylesheet link once on demand for Noto Serif TC and Chiron GoRound TC', () => {
    expect(ensureTokenFontLoaded('noto-serif-tc')).toBe(true);
    expect(ensureTokenFontLoaded('noto-serif-tc')).toBe(false);

    expect(ensureTokenFontLoaded('chiron-goround')).toBe(true);
    expect(ensureTokenFontLoaded('chiron-goround')).toBe(false);

    const serifLink = document.head.querySelector('link[data-token-font="noto-serif-tc"]');
    const chironLink = document.head.querySelector('link[data-token-font="chiron-goround"]');
    expect(serifLink?.getAttribute('rel')).toBe('stylesheet');
    expect(serifLink?.getAttribute('href')).toContain('Noto+Serif+TC');
    expect(chironLink?.getAttribute('rel')).toBe('stylesheet');
    expect(chironLink?.getAttribute('href')).toContain('Chiron+GoRound+TC');
    expect(chironLink?.getAttribute('href')).toContain('wght@400;600;700');
  });
});
