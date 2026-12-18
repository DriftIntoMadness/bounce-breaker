import { describe, expect, it } from 'vitest';
import { COLLAPSE_MARK_PCT, priceLabel, priceState, wrapFriendly } from './hud';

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
    expect(priceLabel(1418)).toBe('1.41A');
    expect(priceLabel(null)).toBe('');
  });
});

describe('progress bar marker', () => {
  it('sits at the collapse point (90%)', () => {
    expect(COLLAPSE_MARK_PCT).toBe(90);
  });
});

describe('progress text wrapping', () => {
  it('only breaks after the " - " separators', () => {
    const t = wrapFriendly('37% · Level 12 - Burger Combo - Tier 3');
    expect(t).toBe('37%\u00a0·\u00a0Level\u00a012\u00a0- Burger\u00a0Combo\u00a0- Tier\u00a03');
    expect(wrapFriendly('5% · Tutorial')).toBe('5%\u00a0·\u00a0Tutorial');
  });
});
