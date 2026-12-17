import { describe, expect, it } from 'vitest';
import {
  BASIC_BALL_BASE,
  BASIC_BALL_GROWTH,
  BASIC_FREE_BALLS,
  CLEAR_BONUS_FRACTION,
  COLLAPSE_THRESHOLD,
  HEAVY_BALL_BASE,
  HEAVY_BALL_GROWTH,
  TIER_HP_EXPONENT,
} from '../config/balance';
import { ballPrice, clearBonus, CLS_BASIC, CLS_HEAVY, collapseThreshold, makeHitResult, resolveHit, tierHpMult } from './economy';

describe('ball prices (criterion 6, 25)', () => {
  it('free basic balls cost 0, then round(BASIC_BALL_BASE × BASIC_BALL_GROWTH^(owned − free) × discount)', () => {
    for (let n = 0; n < BASIC_FREE_BALLS; n++) expect(ballPrice(CLS_BASIC, n, 1)).toBe(0);
    for (const mult of [1, 0.95, 0.95 ** 7]) {
      for (let n = BASIC_FREE_BALLS; n < BASIC_FREE_BALLS + 20; n++) {
        const expected = Math.max(1, Math.round(BASIC_BALL_BASE * BASIC_BALL_GROWTH ** (n - BASIC_FREE_BALLS) * mult));
        expect(ballPrice(CLS_BASIC, n, mult)).toBe(expected);
      }
    }
  });

  // Golden values for the current tuning: guards the rounding (76.88 → 77, 95.33 → 95,
  // 118.2 → 118). Update these literals together with BASIC_BALL_* in balance.ts.
  it('golden: first basic ball is free, then 50, 62, 77, 95, 118', () => {
    expect(ballPrice(CLS_BASIC, 0, 1)).toBe(0);
    expect([1, 2, 3, 4, 5].map((n) => ballPrice(CLS_BASIC, n, 1))).toEqual([50, 62, 77, 95, 118]);
  });

  it('applies Bulk Discount: level 2 with 1 basic ball owned → 45', () => {
    expect(ballPrice(CLS_BASIC, 1, 0.95 ** 2)).toBe(45);
    expect(ballPrice(CLS_BASIC, 0, 0.95 ** 2)).toBe(0);
  });

  it('heavy price = round(HEAVY_BALL_BASE × HEAVY_BALL_GROWTH^owned × discount), no free heavy balls', () => {
    expect(ballPrice(CLS_HEAVY, 0, 1)).toBe(Math.round(HEAVY_BALL_BASE));
    expect(ballPrice(CLS_HEAVY, 0, 1)).toBeGreaterThan(0);
    for (const mult of [1, 0.95, 0.95 ** 10]) {
      for (let n = 0; n < 20; n++) {
        const expected = Math.max(1, Math.round(HEAVY_BALL_BASE * HEAVY_BALL_GROWTH ** n * mult));
        expect(ballPrice(CLS_HEAVY, n, mult)).toBe(expected);
      }
    }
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

describe('tiers, collapse, clear bonus', () => {
  it('max HP multiplier is tier^TIER_HP_EXPONENT (tier 1 = ×1, rising with the tier)', () => {
    const tiers = [1, 2, 3, 4, 10];
    expect(tiers.map(tierHpMult)).toEqual(tiers.map((t) => t ** TIER_HP_EXPONENT));
    expect(tierHpMult(1)).toBe(1);
    for (let t = 2; t <= 10; t++) expect(tierHpMult(t)).toBeGreaterThan(tierHpMult(t - 1));
  });
  it('collapse threshold is ceil(COLLAPSE_THRESHOLD × pixels)', () => {
    for (const n of [1, 7, 100, 791, 5366]) {
      const th = collapseThreshold(n);
      expect(th).toBe(Math.ceil(COLLAPSE_THRESHOLD * n));
      expect(Number.isInteger(th)).toBe(true);
      expect(th).toBeGreaterThanOrEqual(COLLAPSE_THRESHOLD * n);
      expect(th).toBeLessThan(COLLAPSE_THRESHOLD * n + 1);
    }
  });
  it('clear bonus = CLEAR_BONUS_FRACTION × total max HP × coin mult', () => {
    expect(clearBonus(5366 * 8, 1.3)).toBeCloseTo(CLEAR_BONUS_FRACTION * 5366 * 8 * 1.3, 9);
  });
});
