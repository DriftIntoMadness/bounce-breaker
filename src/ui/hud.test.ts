import { describe, expect, it } from 'vitest';
import { COLLAPSE_MARK_PCT, priceLabel, priceState } from './hud';

describe('chip price', () => {
  it('state: FREE and affordable prices are bright, unaffordable and MAX dimmed', () => {
    expect(priceState(0, 0)).toBe('free');
    expect(priceState(50, 50)).toBe('affordable'); // exactly the price buys
    expect(priceState(50, 49.9)).toBe('unaffordable');
    expect(priceState(-1, 1e9)).toBe('max');
    expect(priceState(null, 0)).toBe('');
  });

  it('label', () => {
    expect(priceLabel(0)).toBe('FREE');
    expect(priceLabel(-1)).toBe('MAX');
    expect(priceLabel(1418)).toBe('1418');
    expect(priceLabel(null)).toBe('');
  });
});

describe('progress bar marker', () => {
  it('sits at the collapse point (90%)', () => {
    expect(COLLAPSE_MARK_PCT).toBe(90);
  });
});
