import { describe, expect, it } from 'vitest';
import { parseGameParams } from './params';

const NONE = { coins: null, bank: null, balls: null, tier: null, wear: true, nosave: false, bomb: false, menu: true, slot: null, auto: null };

describe('parseGameParams', () => {
  it('returns nothing set for an empty query', () => {
    expect(parseGameParams('')).toEqual(NONE);
  });

  it('reads coins, bank, balls, tier, wear and nosave', () => {
    expect(parseGameParams('?coins=1234.5&bank=99&balls=300&tier=3&wear=0&nosave=1')).toEqual({
      coins: 1234.5,
      bank: 99,
      balls: 300,
      tier: 3,
      wear: false,
      nosave: true,
      bomb: false,
      menu: true,
      slot: null,
      auto: null,
    });
  });

  it('reads menu=0 and slot=N (phase 4f)', () => {
    expect(parseGameParams('?menu=0&slot=2')).toMatchObject({ menu: false, slot: 2 });
    expect(parseGameParams('?slot=4').slot).toBeNull();
    expect(parseGameParams('?slot=0').slot).toBeNull();
    expect(parseGameParams('?menu=1').menu).toBe(true);
  });

  it('floors balls and tier, accepts big numbers and tier 0', () => {
    const p = parseGameParams('?coins=1e9&bank=1e14&balls=12.7&tier=2.9');
    expect(p.coins).toBe(1e9);
    expect(p.bank).toBe(1e14);
    expect(p.balls).toBe(12);
    expect(p.tier).toBe(2);
    expect(parseGameParams('?tier=0').tier).toBe(0);
  });

  it('ignores garbage, negatives and out-of-range values', () => {
    expect(parseGameParams('?coins=abc&bank=-1&balls=-3&tier=-1&nosave=yes&wear=no')).toEqual(NONE);
    expect(parseGameParams('?coins=&balls=Infinity').coins).toBeNull();
    expect(parseGameParams('?balls=Infinity').balls).toBeNull();
  });

  it('reads auto=N (phase 4c §9): floored, capped at 10, negatives ignored', () => {
    expect(parseGameParams('?auto=1').auto).toBe(1);
    expect(parseGameParams('?auto=10').auto).toBe(10);
    expect(parseGameParams('?auto=99').auto).toBe(10);
    expect(parseGameParams('?auto=2.7').auto).toBe(2);
    expect(parseGameParams('?auto=-1').auto).toBeNull();
  });

  it('reads bomb=1; level is no longer a parameter', () => {
    const p = parseGameParams('?level=2&bomb=1');
    expect(p.bomb).toBe(true);
    expect('level' in p).toBe(false);
  });
});
