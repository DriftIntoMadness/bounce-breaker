import { describe, expect, it } from 'vitest';
import { BALL_SPEED, BULK_DISCOUNT_PER_LEVEL, HEAVY_SPEED_MULT, SPEED_PER_LEVEL } from '../config/balance';
import {
  computeDerived,
  freshTreeLevels,
  isNodeUnlocked,
  makeDerived,
  nextNodeCost,
  NODE_BLAST_POWER,
  NODE_BULK,
  NODE_COIN_VALUE,
  NODE_EXTRA_BALL,
  NODE_TOUGHNESS,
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

  it('unlocks children at the required parent level (Heavy Balls needs Power 5, Extra Ball needs Cheaper Balls 1)', () => {
    const lv = freshTreeLevels();
    lv[NODE_POWER] = 4;
    expect(isNodeUnlocked(lv, NODE_HEAVY_UNLOCK)).toBe(false);
    lv[NODE_POWER] = 5;
    expect(isNodeUnlocked(lv, NODE_HEAVY_UNLOCK)).toBe(true);
    expect(isNodeUnlocked(lv, NODE_EXTRA_BALL)).toBe(false);
    lv[NODE_BULK] = 1;
    expect(isNodeUnlocked(lv, NODE_EXTRA_BALL)).toBe(true);
    expect(isNodeUnlocked(lv, NODE_TOUGHNESS)).toBe(true);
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

  // Golden values (phase 2c criterion 19). Update together with the Power row of TREE_NODES.
  it('golden: Power costs 75, 109, 158', () => {
    expect(nodeCostAt(NODE_POWER, 0)).toBe(75);
    expect(nodeCostAt(NODE_POWER, 1)).toBe(109);
    expect(nodeCostAt(NODE_POWER, 2)).toBe(158);
  });

  it('stops at max levels (Speed, Bulk, Heavy Balls)', () => {
    const speedMax = nodeDef(NODE_SPEED).max;
    const lv = freshTreeLevels();
    lv[NODE_SPEED] = speedMax;
    lv[NODE_COIN_VALUE] = 1;
    lv[NODE_BULK] = nodeDef(NODE_BULK).max;
    lv[NODE_POWER] = 5;
    lv[NODE_HEAVY_UNLOCK] = nodeDef(NODE_HEAVY_UNLOCK).max;
    expect(nextNodeCost(lv, NODE_SPEED)).toBe(-1);
    expect(nextNodeCost(lv, NODE_BULK)).toBe(-1);
    expect(nextNodeCost(lv, NODE_HEAVY_UNLOCK)).toBe(-1);
    expect(nodeState(lv, NODE_SPEED, 1e30)).toBe('maxed');
    lv[NODE_SPEED] = speedMax - 1;
    expect(nextNodeCost(lv, NODE_SPEED)).toBe(expectedCost(NODE_SPEED, speedMax - 1));
    expect(nodeState(lv, NODE_SPEED, 1e30)).toBe('affordable');
  });

  it('derives float damage, speed, coins, prices, ball HP, free balls (phase 2c criteria 6, 21)', () => {
    const lv = freshTreeLevels();
    const d = computeDerived(lv, makeDerived());
    expect(d.damage).toBe(1);
    expect(d.damageHeavy).toBe(3);
    expect(d.bombDamage).toBe(5);
    expect(d.speedBasic).toBe(BALL_SPEED);
    expect(d.speedHeavy).toBe(BALL_SPEED * HEAVY_SPEED_MULT);
    expect(d.coinMult).toBe(1);
    expect(d.priceMult).toBe(1);
    expect(d.ballHp).toBe(60);
    expect(d.freeBalls).toBe(1);

    for (const [p, want] of [
      [1, 1.18],
      [5, 2.2878],
    ] as const) {
      lv[NODE_POWER] = p;
      computeDerived(lv, d);
      expect(Math.abs(d.damage - want)).toBeLessThan(0.0001);
      expect(d.damageBasic).toBe(d.damage);
    }
    lv[NODE_POWER] = 1;
    lv[NODE_HEAVY_IMPACT] = 2;
    lv[NODE_COIN_VALUE] = 3;
    lv[NODE_SPEED] = 1;
    lv[NODE_BULK] = 2;
    computeDerived(lv, d);
    expect(d.damageHeavy).toBeCloseTo(1.18 * 3 * 1.2, 12);
    expect(d.coinMult).toBeCloseTo(1.259712, 6);
    expect(d.speedBasic).toBeCloseTo(BALL_SPEED * (1 + SPEED_PER_LEVEL), 12);
    expect(d.priceMult).toBeCloseTo(BULK_DISCOUNT_PER_LEVEL ** 2, 12);
    lv[NODE_POWER] = 0;
    lv[NODE_BLAST_POWER] = 2;
    computeDerived(lv, d);
    expect(d.bombDamage).toBeCloseTo(7.5, 12);

    for (const [t, hp] of [
      [0, 60],
      [3, 78],
      [10, 120],
    ] as const) {
      lv[NODE_TOUGHNESS] = t;
      expect(computeDerived(lv, d).ballHp).toBe(hp);
    }
    lv[NODE_EXTRA_BALL] = 2;
    expect(computeDerived(lv, d).freeBalls).toBe(3);
  });

  it('no value is floored: Power 2 damage is 1.3924', () => {
    const lv = freshTreeLevels();
    lv[NODE_POWER] = 2;
    const d = computeDerived(lv, makeDerived());
    expect(d.damage).toBeCloseTo(1.3924, 12);
    expect(Number.isInteger(d.damage)).toBe(false);
  });
});
