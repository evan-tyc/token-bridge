import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDefaultTokens, TOKEN_PRESETS } from '@/constants/tokens';
import type { DesignTokenConfig } from '@/types/tokens';
import {
  buildShareUrl,
  clearShareParamFromLocation,
  decodeShareParamToTokens,
  encodeTokensToShareParam,
  parseShareTokensFromSearch,
  stripShareParamFromUrl,
} from '@/utils/shareUrl';

describe('shareUrl utils', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.history.replaceState(null, '', '/');
  });

  it('round-trips all 4 starter presets with exact 10-segment uppercase hex encoding', () => {
    for (const preset of TOKEN_PRESETS) {
      const config: DesignTokenConfig = {
        colors: { ...preset.colors },
        primaryTextMode: preset.primaryTextMode,
        radiusPx: preset.radiusPx,
        fontSizeBasePx: preset.id === 'midnight' ? 18 : 16,
      };

      const encoded = encodeTokensToShareParam(config);
      const segments = encoded.split('.');

      expect(segments).toHaveLength(10);
      expect(segments[0]).toBe('v1');
      for (const hexBody of segments.slice(1, 7)) {
        expect(hexBody).toMatch(/^[0-9A-F]{6}$/);
      }
      expect(segments[7]).toBe(preset.primaryTextMode === 'dark' ? 'D' : 'L');

      expect(decodeShareParamToTokens(encoded)).toEqual(config);
    }
  });

  it('preserves boundary values for radiusPx (0 and 24) and fontSizeBasePx (14 and 18)', () => {
    const minTokens: DesignTokenConfig = {
      ...createDefaultTokens(),
      radiusPx: 0,
      fontSizeBasePx: 14,
    };
    const maxTokens: DesignTokenConfig = {
      ...createDefaultTokens(),
      primaryTextMode: 'dark',
      radiusPx: 24,
      fontSizeBasePx: 18,
    };

    expect(decodeShareParamToTokens(encodeTokensToShareParam(minTokens))).toEqual(minTokens);
    expect(decodeShareParamToTokens(encodeTokensToShareParam(maxTokens))).toEqual(maxTokens);
  });

  it('tolerates lowercase hex digits and lowercase l/d mode flag when decoding', () => {
    const encoded = 'v1.1d4ed8.0369a1.f8fafc.ffffff.0f172a.475569.d.10.15';
    const decoded = decodeShareParamToTokens(`  ${encoded}  `);

    expect(decoded).toEqual({
      colors: {
        primary: '#1D4ED8',
        secondary: '#0369A1',
        background: '#F8FAFC',
        surface: '#FFFFFF',
        textPrimary: '#0F172A',
        textMuted: '#475569',
      },
      primaryTextMode: 'dark',
      radiusPx: 10,
      fontSizeBasePx: 15,
    });
  });

  it('strictly rejects malformed, truncated, or out-of-range parameters without clamping', () => {
    const baseParts = [
      'v1',
      '1D4ED8',
      '0369A1',
      'F8FAFC',
      'FFFFFF',
      '0F172A',
      '475569',
      'L',
      '6',
      '16',
    ];
    const withReplaced = (index: number, value: string): string => {
      const next = [...baseParts];
      next[index] = value;
      return next.join('.');
    };

    const invalidInputs = [
      '',
      'v1.1D4ED8.0369A1',
      `${baseParts.join('.')}.extra`,
      withReplaced(0, 'v2'),
      withReplaced(0, 'V1'),
      withReplaced(1, 'FFF'), // 3-char shorthand disallowed
      withReplaced(1, '#1D4ED8'), // '#' prefix disallowed
      withReplaced(2, 'ZZZZZZ'),
      withReplaced(7, 'light'),
      withReplaced(7, 'X'),
      withReplaced(8, '-1'), // out-of-range negative
      withReplaced(8, '25'), // out-of-range > 24 (no silent clamp)
      withReplaced(8, '6.5'), // float
      withReplaced(8, '06'), // leading zero
      withReplaced(8, '6px'), // unit suffix
      withReplaced(9, '13'), // out-of-range < 14
      withReplaced(9, '19'), // out-of-range > 18
      withReplaced(9, '16.5'),
      withReplaced(9, '016'),
    ];

    for (const candidate of invalidInputs) {
      expect(decodeShareParamToTokens(candidate)).toBeNull();
    }
  });

  it('builds clean ?t=v1.... share URLs while preserving room query params and hash', () => {
    const config = createDefaultTokens();
    const url = buildShareUrl(config, 'https://tokenbridge.dev/?room=tb-12345678&t=old#preview');

    expect(url).toBe(
      'https://tokenbridge.dev/?room=tb-12345678&t=v1.1D4ED8.0369A1.F8FAFC.FFFFFF.0F172A.475569.L.6.16#preview',
    );
    expect(url).not.toContain('%23');
    expect(url).not.toContain('%2E');
  });

  it('parses URL search params into absent, valid, or invalid results', () => {
    const tokens = createDefaultTokens();
    const encoded = encodeTokensToShareParam(tokens);

    expect(parseShareTokensFromSearch('')).toEqual({ status: 'absent' });
    expect(parseShareTokensFromSearch('?room=tb-12345678')).toEqual({ status: 'absent' });
    expect(parseShareTokensFromSearch(`?room=tb-12345678&t=${encoded}`)).toEqual({
      status: 'valid',
      tokens,
    });
    expect(parseShareTokensFromSearch('?t=')).toEqual({ status: 'invalid' });
    expect(parseShareTokensFromSearch('?t=v1.bad')).toEqual({ status: 'invalid' });
  });

  it('strips only the t param via stripShareParamFromUrl and clearShareParamFromLocation', () => {
    expect(stripShareParamFromUrl('https://tokenbridge.dev/?room=tb-12345678')).toBeNull();
    expect(
      stripShareParamFromUrl(
        'https://tokenbridge.dev/?t=v1.1D4ED8.0369A1.F8FAFC.FFFFFF.0F172A.475569.L.6.16',
      ),
    ).toBe('https://tokenbridge.dev/');
    expect(
      stripShareParamFromUrl(
        'https://tokenbridge.dev/?room=tb-12345678&t=v1.1D4ED8.0369A1.F8FAFC.FFFFFF.0F172A.475569.L.6.16#top',
      ),
    ).toBe('https://tokenbridge.dev/?room=tb-12345678#top');

    const replaceSpy = vi.spyOn(window.history, 'replaceState');

    window.history.replaceState(null, '', '/?room=tb-12345678#preview');
    replaceSpy.mockClear();
    expect(clearShareParamFromLocation()).toBe(false);
    expect(replaceSpy).not.toHaveBeenCalled();

    window.history.replaceState(
      null,
      '',
      '/?room=tb-12345678&t=v1.1D4ED8.0369A1.F8FAFC.FFFFFF.0F172A.475569.L.6.16#preview',
    );
    replaceSpy.mockClear();
    expect(clearShareParamFromLocation()).toBe(true);
    expect(replaceSpy).toHaveBeenCalledTimes(1);
    expect(window.location.search).toBe('?room=tb-12345678');
    expect(window.location.hash).toBe('#preview');
  });
});
