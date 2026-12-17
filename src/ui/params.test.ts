import { describe, expect, it } from 'vitest';
import { parseGameParams } from './params';

describe('parseGameParams', () => {
  it('returns nothing set for an empty query', () => {
    expect(parseGameParams('')).toEqual({ coins: null, balls: null, tier: null, nosave: false });
  });

  it('reads coins, balls, tier and nosave', () => {
    expect(parseGameParams('?coins=1234.5&balls=300&tier=3&nosave=1')).toEqual({
      coins: 1234.5,
      balls: 300,
      tier: 3,
      nosave: true,
    });
  });

  it('floors balls and tier, accepts big coins', () => {
    const p = parseGameParams('?coins=1e9&balls=12.7&tier=2.9');
    expect(p.coins).toBe(1e9);
    expect(p.balls).toBe(12);
    expect(p.tier).toBe(2);
  });

  it('ignores garbage, negatives and out-of-range values', () => {
    expect(parseGameParams('?coins=abc&balls=-3&tier=0&nosave=yes')).toEqual({
      coins: null,
      balls: null,
      tier: null,
      nosave: false,
    });
    expect(parseGameParams('?coins=&balls=Infinity').coins).toBeNull();
    expect(parseGameParams('?balls=Infinity').balls).toBeNull();
  });
});
