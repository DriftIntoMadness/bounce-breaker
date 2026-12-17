import { describe, expect, it } from 'vitest';
import { ballPrice, clearBonus, CLS_BASIC, CLS_HEAVY, collapseThreshold, makeHitResult, resolveHit, tierHpMult } from './economy';

describe('ball prices (criterion 6, 25)', () => {
  it('first basic ball is free, then 50, 62, 77, 95, 118', () => {
    expect(ballPrice(CLS_BASIC, 0, 1)).toBe(0);
    expect([1, 2, 3, 4, 5].map((n) => ballPrice(CLS_BASIC, n, 1))).toEqual([50, 62, 77, 95, 118]);
  });

  it('applies Bulk Discount: level 2 with 1 basic ball owned → 45', () => {
    expect(ballPrice(CLS_BASIC, 1, 0.95 ** 2)).toBe(45);
    expect(ballPrice(CLS_BASIC, 0, 0.95 ** 2)).toBe(0);
  });

  it('heavy price = round(1600 × 1.5^owned × discount)', () => {
    expect(ballPrice(CLS_HEAVY, 0, 1)).toBe(1600);
    expect(ballPrice(CLS_HEAVY, 1, 1)).toBe(2400);
    expect(ballPrice(CLS_HEAVY, 2, 1)).toBe(3600);
    expect(ballPrice(CLS_HEAVY, 1, 0.95)).toBe(2280);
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
  it('max HP multiplier is tier³', () => {
    expect([1, 2, 3, 4].map(tierHpMult)).toEqual([1, 8, 27, 64]);
  });
  it('collapse threshold is ceil(3% of pixels)', () => {
    expect(collapseThreshold(791)).toBe(24);
    expect(collapseThreshold(100)).toBe(3);
  });
  it('clear bonus = 0.5 × total max HP × coin mult', () => {
    expect(clearBonus(5366 * 8, 1.3)).toBeCloseTo(0.5 * 5366 * 8 * 1.3, 9);
  });
});
