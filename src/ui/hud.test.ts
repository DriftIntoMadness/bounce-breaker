import { describe, expect, it } from 'vitest';
import { autoFill, autoSubText, COLLAPSE_MARK_PCT, priceLabel, priceState, wrapFriendly } from './hud';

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

describe('Auto button (phase 4c §9)', () => {
  const v = { autoTimeLeft: 2.5, autoCooldownLeft: 9, autoDuration: 5, autoCooldown: 45 };
  it('bar drains while active, refills while cooling, empty otherwise', () => {
    expect(autoFill({ ...v, autoSummon: 'active' })).toBe(0.5);
    expect(autoFill({ ...v, autoSummon: 'cooling' })).toBeCloseTo(0.8, 9);
    for (const s of ['ready', 'on', 'off', 'locked'] as const) expect(autoFill({ ...v, autoSummon: s })).toBe(0);
  });
  it('state line', () => {
    expect(autoSubText('ready', 0)).toBe('Tap');
    expect(autoSubText('active', 3)).toBe('3s');
    expect(autoSubText('cooling', 41)).toBe('41s');
    expect(autoSubText('on', 0)).toBe('ON');
    expect(autoSubText('off', 0)).toBe('OFF');
    expect(autoSubText('locked', 0)).toBe('');
  });
});
