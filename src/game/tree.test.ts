import { describe, expect, it } from 'vitest';
import {
  BALL_SPEED,
  BULK_DISCOUNT_PER_LEVEL,
  COIN_VALUE_PER_LEVEL,
  HEAVY_DAMAGE_MULT,
  HEAVY_IMPACT_PER_LEVEL,
  HEAVY_SPEED_MULT,
  POWER_PER_LEVEL,
  SPEED_PER_LEVEL,
} from '../config/balance';
import {
  computeDerived,
  heavyDamage,
  freshTreeLevels,
  isNodeUnlocked,
  makeDerived,
  nextNodeCost,
  NODE_BULK,
  NODE_COIN_VALUE,
  NODE_HEAVY_IMPACT,
  NODE_HEAVY_UNLOCK,
  NODE_POWER,
  NODE_ROOT,
  NODE_SPEED,
  NODE_COUNT,
  nodeCostAt,
  nodeDef,
  nodeState,
} from './tree';

/** Expected cost of node i at a level, straight from TREE_NODES: round(base × growth^level), at least 1. */
function expectedCost(i: number, level: number): number {
  const d = nodeDef(i);
  return Math.max(1, Math.round(d.base * d.growth ** level));
}

describe('skill tree', () => {
  it('starts with the root owned and Power, Speed, Coin Value available', () => {
    const lv = freshTreeLevels();
    expect(lv[NODE_ROOT]).toBe(1);
    expect(nodeState(lv, NODE_ROOT, 0)).toBe('owned-root');
    expect(nodeState(lv, NODE_POWER, 0)).toBe('unaffordable');
    expect(nodeState(lv, NODE_SPEED, 1e9)).toBe('affordable');
    expect(nodeState(lv, NODE_COIN_VALUE, 0)).toBe('unaffordable');
    expect(nodeState(lv, NODE_HEAVY_UNLOCK, 1e9)).toBe('locked');
    expect(nodeState(lv, NODE_HEAVY_IMPACT, 1e9)).toBe('locked');
    expect(nodeState(lv, NODE_BULK, 1e9)).toBe('locked');
  });

  it('unlocks children once the parent has level 1', () => {
    const lv = freshTreeLevels();
    lv[NODE_POWER] = 1;
    expect(isNodeUnlocked(lv, NODE_HEAVY_UNLOCK)).toBe(true);
    expect(isNodeUnlocked(lv, NODE_HEAVY_IMPACT)).toBe(false);
    lv[NODE_HEAVY_UNLOCK] = 1;
    expect(isNodeUnlocked(lv, NODE_HEAVY_IMPACT)).toBe(true);
    lv[NODE_COIN_VALUE] = 1;
    expect(isNodeUnlocked(lv, NODE_BULK)).toBe(true);
  });

  it('costs round(base × growth^level), at least 1, for every level of every node (criterion 23)', () => {
    for (let i = 0; i < NODE_COUNT; i++) {
      if (i === NODE_ROOT) continue;
      const max = nodeDef(i).max;
      for (let level = 0; level < max; level++) {
        const cost = nodeCostAt(i, level);
        expect(cost).toBe(expectedCost(i, level));
        expect(Number.isFinite(cost)).toBe(true);
        expect(cost).toBeGreaterThanOrEqual(1);
      }
    }
  });

  // Golden values for the current tuning: guards the rounding (306.25 → 306, 937.89 → 938).
  // Update these literals together with the Power row of TREE_NODES in balance.ts.
  it('golden: Power costs 175, 306, 938', () => {
    expect(nodeCostAt(NODE_POWER, 0)).toBe(175);
    expect(nodeCostAt(NODE_POWER, 1)).toBe(306);
    expect(nodeCostAt(NODE_POWER, 3)).toBe(938);
  });

  it('stops at max levels (Speed, Bulk, Heavy Balls)', () => {
    const speedMax = nodeDef(NODE_SPEED).max;
    const lv = freshTreeLevels();
    lv[NODE_SPEED] = speedMax;
    lv[NODE_COIN_VALUE] = 1;
    lv[NODE_BULK] = nodeDef(NODE_BULK).max;
    lv[NODE_POWER] = 1;
    lv[NODE_HEAVY_UNLOCK] = nodeDef(NODE_HEAVY_UNLOCK).max;
    expect(nextNodeCost(lv, NODE_SPEED)).toBe(-1);
    expect(nextNodeCost(lv, NODE_BULK)).toBe(-1);
    expect(nextNodeCost(lv, NODE_HEAVY_UNLOCK)).toBe(-1);
    expect(nodeState(lv, NODE_SPEED, 1e30)).toBe('maxed');
    lv[NODE_SPEED] = speedMax - 1;
    expect(nextNodeCost(lv, NODE_SPEED)).toBe(expectedCost(NODE_SPEED, speedMax - 1));
    expect(nodeState(lv, NODE_SPEED, 1e30)).toBe('affordable');
  });

  it('derives damage, speed, coin and price multipliers (criterion 16)', () => {
    const lv = freshTreeLevels();
    const d = computeDerived(lv, makeDerived());
    expect(d.damageBasic).toBe(1);
    expect(d.damageHeavy).toBe(Math.floor(HEAVY_DAMAGE_MULT));
    expect(d.speedBasic).toBe(BALL_SPEED);
    expect(d.speedHeavy).toBe(BALL_SPEED * HEAVY_SPEED_MULT);
    expect(d.coinMult).toBe(1);
    expect(d.priceMult).toBe(1);
    expect(d.heavyUnlocked).toBe(false);

    lv[NODE_POWER] = 4;
    lv[NODE_HEAVY_UNLOCK] = 1;
    lv[NODE_HEAVY_IMPACT] = 2;
    lv[NODE_SPEED] = 1;
    lv[NODE_COIN_VALUE] = 3;
    lv[NODE_BULK] = 2;
    computeDerived(lv, d);
    const power = 1 + POWER_PER_LEVEL * 4;
    expect(d.damageBasic).toBe(power);
    expect(d.damageHeavy).toBe(Math.floor(power * HEAVY_DAMAGE_MULT * (1 + HEAVY_IMPACT_PER_LEVEL * 2)));
    expect(Number.isInteger(d.damageHeavy)).toBe(true);
    expect(d.damageHeavy).toBeGreaterThan(d.damageBasic);
    expect(d.speedBasic).toBeCloseTo(BALL_SPEED * (1 + SPEED_PER_LEVEL), 12);
    expect(d.speedHeavy).toBeCloseTo(BALL_SPEED * (1 + SPEED_PER_LEVEL) * HEAVY_SPEED_MULT, 12);
    expect(d.coinMult).toBeCloseTo(1 + COIN_VALUE_PER_LEVEL * 3, 12);
    expect(d.priceMult).toBeCloseTo(BULK_DISCOUNT_PER_LEVEL ** 2, 12);
    expect(d.heavyUnlocked).toBe(true);
  });
});

/** A short decimal constant as an exact fraction [num, den] (den a power of 10). */
function toFraction(v: number): [bigint, bigint] {
  let den = 1;
  while (Math.abs(v * den - Math.round(v * den)) > 1e-9 * den && den < 1e12) den *= 10;
  return [BigInt(Math.round(v * den)), BigInt(den)];
}

/** floor(power × HEAVY_DAMAGE_MULT × (1 + HEAVY_IMPACT_PER_LEVEL × impact)) in exact integer arithmetic. */
function exactHeavyDamage(power: number, impact: number): number {
  const [mn, md] = toFraction(HEAVY_DAMAGE_MULT);
  const [in_, id] = toFraction(HEAVY_IMPACT_PER_LEVEL);
  const num = BigInt(power) * mn * (id + in_ * BigInt(impact));
  const den = md * id;
  return Number(num / den); // all non-negative, so BigInt division = floor
}

describe('heavyDamage is exact (no float floor error)', () => {
  it('Power 15, Heavy Impact 4 matches the exact value from the balance constants', () => {
    expect(heavyDamage(15, 4)).toBe(exactHeavyDamage(15, 4));
  });

  it('matches exact rational arithmetic for Power 1–101 × Heavy Impact 0–100', () => {
    let wrong = 0;
    for (let p = 1; p <= 101; p++) {
      for (let lv = 0; lv <= 100; lv++) if (heavyDamage(p, lv) !== exactHeavyDamage(p, lv)) wrong++;
    }
    expect(wrong).toBe(0);
  });
});
