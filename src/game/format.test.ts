import { describe, expect, it } from 'vitest';
import { formatNumber } from './format';

describe('formatNumber', () => {
  it('shows whole numbers below 10,000, rounded down, no separators', () => {
    expect(formatNumber(0)).toBe('0');
    expect(formatNumber(9.99)).toBe('9');
    expect(formatNumber(1234.9)).toBe('1234');
    expect(formatNumber(9876)).toBe('9876');
    expect(formatNumber(9999.99)).toBe('9999');
  });

  it('uses 3 significant digits rounded down with K/M/B/T from 10,000', () => {
    expect(formatNumber(10000)).toBe('10.0K');
    expect(formatNumber(12345)).toBe('12.3K');
    expect(formatNumber(12399)).toBe('12.3K');
    expect(formatNumber(123456)).toBe('123K');
    expect(formatNumber(999999)).toBe('999K');
    expect(formatNumber(1000000)).toBe('1.00M');
    expect(formatNumber(1234567)).toBe('1.23M');
    expect(formatNumber(1150000)).toBe('1.15M');
    expect(formatNumber(7.891e9)).toBe('7.89B');
    expect(formatNumber(45.6e9)).toBe('45.6B');
    expect(formatNumber(1.239e12)).toBe('1.23T');
    expect(formatNumber(999.99e12)).toBe('999T');
  });

  it('switches to e-notation from 1e15', () => {
    expect(formatNumber(1e15)).toBe('1.00e15');
    expect(formatNumber(1.239e15)).toBe('1.23e15');
    expect(formatNumber(4.567e20)).toBe('4.56e20');
    expect(formatNumber(1e300)).toBe('1.00e300');
  });

  it('handles odd input without throwing', () => {
    expect(formatNumber(NaN)).toBe('0');
    expect(formatNumber(Infinity)).toBe('∞');
    expect(formatNumber(-12345)).toBe('-12.3K');
  });
});
