import { describe, expect, it } from 'vitest';
import { BASIC_BALL_BASE, BASIC_BALL_GROWTH, COLLAPSE_THRESHOLD, HEAVY_BALL_BASE, HEAVY_BALL_GROWTH } from '../config/balance';
import { ballPrice, CLS_BASIC, CLS_HEAVY, collapseThreshold, makeHitResult, resolveHit } from './economy';

describe('per-run ball prices (phase 2c criterion 7)', () => {
  it('k-th paid basic ball = max(1, round(3 × 1.28^(k−1) × discount))', () => {
    for (const mult of [1, 0.9, 0.9 ** 7]) {
      for (let k = 0; k < 20; k++) {
        expect(ballPrice(CLS_BASIC, k, mult)).toBe(Math.max(1, Math.round(BASIC_BALL_BASE * BASIC_BALL_GROWTH ** k * mult)));
      }
    }
  });

  it('basic price = round(base × growth^bought × discount), min 1', () => {
    const want = (k: number, m: number) => Math.max(1, Math.round(BASIC_BALL_BASE * BASIC_BALL_GROWTH ** k * m));
    expect([0, 1, 2, 3, 4].map((k) => ballPrice(CLS_BASIC, k, 1))).toEqual([0, 1, 2, 3, 4].map((k) => want(k, 1)));
    expect(ballPrice(CLS_BASIC, 0, 0.9 ** 2)).toBe(want(0, 0.9 ** 2));
  });

  it('heavy price = round(30 × 1.35^bought × discount)', () => {
    for (let n = 0; n < 20; n++) expect(ballPrice(CLS_HEAVY, n, 1)).toBe(Math.max(1, Math.round(HEAVY_BALL_BASE * HEAVY_BALL_GROWTH ** n)));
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
