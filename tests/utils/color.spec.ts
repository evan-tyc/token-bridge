import { describe, expect, it } from 'vitest';
import { isValidHexColor, normalizeFullHexColor, normalizeHexColor } from '@/utils/color';

describe('color utils', () => {
  describe('normalizeHexColor', () => {
    it('normalizes 6-digit hex with or without hash and whitespace', () => {
      expect(normalizeHexColor('#1d4ed8')).toBe('#1D4ED8');
      expect(normalizeHexColor('  0369a1  ')).toBe('#0369A1');
      expect(normalizeHexColor('#F8FAFC')).toBe('#F8FAFC');
    });

    it('expands 3-digit shorthand hex to uppercase 6-digit hex', () => {
      expect(normalizeHexColor('#fff')).toBe('#FFFFFF');
      expect(normalizeHexColor('abc')).toBe('#AABBCC');
      expect(normalizeHexColor('  #0f9 ')).toBe('#00FF99');
    });

    it('returns null for invalid hex strings', () => {
      expect(normalizeHexColor('')).toBeNull();
      expect(normalizeHexColor('#12')).toBeNull();
      expect(normalizeHexColor('#12345')).toBeNull();
      expect(normalizeHexColor('#GGGGGG')).toBeNull();
      expect(normalizeHexColor('rgb(0,0,0)')).toBeNull();
    });
  });

  describe('normalizeFullHexColor', () => {
    it('accepts full 6-digit hex and rejects 3-digit shorthand during active typing', () => {
      expect(normalizeFullHexColor('#fff')).toBeNull();
      expect(normalizeFullHexColor('abc')).toBeNull();
      expect(normalizeFullHexColor('#fff000')).toBe('#FFF000');
      expect(normalizeFullHexColor(' 1d4ed8 ')).toBe('#1D4ED8');
    });
  });

  describe('isValidHexColor', () => {
    it('validates both 3-digit and 6-digit hex inputs', () => {
      expect(isValidHexColor('#fff')).toBe(true);
      expect(isValidHexColor('1D4ED8')).toBe(true);
      expect(isValidHexColor('#1234')).toBe(false);
    });
  });
});
