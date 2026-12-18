import { describe, expect, it } from 'vitest';
import { formatNumber } from './format';

describe('formatNumber', () => {
  it('shows whole numbers below 1,000, rounded down', () => {
    expect(formatNumber(0)).toBe('0');
    expect(formatNumber(9.99)).toBe('9');
    expect(formatNumber(123.9)).toBe('123');
    expect(formatNumber(999.99)).toBe('999');
  });

  it('uses 3 significant digits rounded down with A from 1,000', () => {
    expect(formatNumber(1000)).toBe('1.00A');
    expect(formatNumber(1234.9)).toBe('1.23A');
    expect(formatNumber(9876)).toBe('9.87A');
    expect(formatNumber(12345)).toBe('12.3A');
    expect(formatNumber(123456)).toBe('123A');
    expect(formatNumber(999999)).toBe('999A');
  });

  it('every next letter is 1,000 of the one before', () => {
    expect(formatNumber(1e6)).toBe('1.00B');
    expect(formatNumber(1234567)).toBe('1.23B');
    expect(formatNumber(1150000)).toBe('1.15B');
    expect(formatNumber(7.891e9)).toBe('7.89C');
    expect(formatNumber(45.6e9)).toBe('45.6C');
    expect(formatNumber(1e12)).toBe('1.00D');
    expect(formatNumber(1e14)).toBe('100D');
    expect(formatNumber(1.239e15)).toBe('1.23E');
    expect(formatNumber(4.567e20)).toBe('456F');
    expect(formatNumber(1e75)).toBe('1.00Y');
    expect(formatNumber(1e78)).toBe('1.00Z');
    expect(formatNumber(999.99e78)).toBe('999Z');
  });

  it('every letter A..Z appears once, in order', () => {
    const letters = Array.from({ length: 26 }, (_, i) => formatNumber(10 ** (3 * (i + 1))).slice(-1));
    expect(letters.join('')).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
    for (let i = 1; i <= 26; i++) {
      expect(formatNumber(10 ** (3 * i))).toBe('1.00' + 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[i - 1]);
      expect(formatNumber(10 ** (3 * i) * 0.99999)).toBe('999' + (i === 1 ? '' : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[i - 2]));
    }
  });

  it('falls back to e-notation from 1,000Z (not expected in play)', () => {
    expect(formatNumber(1e81)).toBe('1.00e81');
    expect(formatNumber(1e300)).toBe('1.00e300');
  });

  it('handles odd input without throwing', () => {
    expect(formatNumber(NaN)).toBe('0');
    expect(formatNumber(Infinity)).toBe('∞');
    expect(formatNumber(-12345)).toBe('-12.3A');
  });
});
