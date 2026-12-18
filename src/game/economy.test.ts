import { describe, expect, it } from 'vitest';
import { BALL_CLASSES, BALL_PRICE_BASE, BALL_PRICE_GROWTH, COLLAPSE_THRESHOLD } from '../config/balance';
import { ballPrice, CLS_BASIC, CLS_HEAVY, collapseThreshold, makeHitResult, resolveHit } from './economy';

describe('per-run ball prices (phase 4: one shared ladder)', () => {
  const want = (cls: number, k: number, m: number) =>
    Math.max(1, Math.round(BALL_PRICE_BASE * BALL_PRICE_GROWTH ** k * BALL_CLASSES[cls]!.priceFactor * m));

  it('next ball of class c after k paid balls (any class) = max(1, round(BASE × GROWTH^k × priceFactor(c) × priceMult))', () => {
    for (const mult of [1, 0.9, 0.9 ** 7]) {
      for (let k = 0; k < 20; k++) {
        for (const c of [CLS_BASIC, CLS_HEAVY]) expect(ballPrice(c, k, mult)).toBe(want(c, k, mult));
      }
    }
  });

  it('Basic is factor 1 (BASE × GROWTH^k); every buyable class has a positive factor', () => {
    expect([0, 1, 2, 3, 4].map((k) => ballPrice(CLS_BASIC, k, 1))).toEqual([0, 1, 2, 3, 4].map((k) => Math.max(1, Math.round(BALL_PRICE_BASE * BALL_PRICE_GROWTH ** k))));
    for (const d of BALL_CLASSES) if (d.buyable) expect(d.priceFactor).toBeGreaterThan(0);
  });

  it('prices are at least 1 and stay finite for 300 balls', () => {
    expect(ballPrice(CLS_BASIC, 1, 1e-9)).toBe(1);
    expect(Number.isFinite(ballPrice(CLS_BASIC, 299, 1))).toBe(true);
    expect(Number.isFinite(ballPrice(CLS_HEAVY, 299, 1))).toBe(true);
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
