import { describe, expect, it } from 'vitest';
import { BALL_PRICE_BASE, BALL_PRICE_GROWTH, COLLAPSE_THRESHOLD } from '../config/balance';
import { ballPrice, collapseThreshold, makeHitResult, resolveHit } from './economy';

describe('per-run summon price (phase 4c: one price, no class factor)', () => {
  const want = (k: number, m: number) => Math.max(1, Math.round(BALL_PRICE_BASE * BALL_PRICE_GROWTH ** k * m));

  it('next paid summon after k paid summons = max(1, round(BASE × GROWTH^k × priceMult))', () => {
    for (const mult of [1, 0.9, 0.9 ** 7]) {
      for (let k = 0; k < 20; k++) expect(ballPrice(k, mult)).toBe(want(k, mult));
    }
  });

  it('prices are at least 1 and stay finite for 300 balls', () => {
    expect(ballPrice(1, 1e-9)).toBe(1);
    expect(Number.isFinite(ballPrice(299, 1))).toBe(true);
  });
});

describe('hits and coins (criterion 15)', () => {
  it('damage 3 on 2 HP left (max 6, ×1.2) pays 9.6 and breaks it', () => {
    const r = resolveHit(2, 6, 3, 1.2, makeHitResult());
    expect(r.removed).toBe(2);
    expect(r.broke).toBe(true);
    expect(r.hpAfter).toBe(0);
    expect(r.coins).toBeCloseTo(9.6, 12);
  });

  it('damage 3 on 5 HP left pays 3.6 and leaves 2', () => {
    const r = resolveHit(5, 6, 3, 1.2, makeHitResult());
    expect(r.removed).toBe(3);
    expect(r.broke).toBe(false);
    expect(r.hpAfter).toBe(2);
    expect(r.coins).toBeCloseTo(3.6, 12);
  });

  it('a hit leaving ≤ 0.000001 HP breaks the pixel', () => {
    const r = resolveHit(1.0000005, 1, 1, 1, makeHitResult());
    expect(r.broke).toBe(true);
    expect(r.hpAfter).toBe(0);
  });
});

describe('collapse', () => {
  it('collapse threshold is ceil(COLLAPSE_THRESHOLD × pixels)', () => {
    for (const n of [1, 7, 100, 791, 5366]) {
      const th = collapseThreshold(n);
      expect(th).toBe(Math.ceil(COLLAPSE_THRESHOLD * n));
      expect(Number.isInteger(th)).toBe(true);
    }
  });
});
