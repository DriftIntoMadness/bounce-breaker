import { describe, expect, it } from 'vitest';
import {
  BALL_HP,
  BALL_SPEED,
  BASIC_FREE_BALLS,
  BLAST_POWER_PER_LEVEL,
  BOMB_DAMAGE_MULT,
  BULK_DISCOUNT_PER_LEVEL,
  COIN_VALUE_MULT_PER_LEVEL,
  EXTRA_BALL_PER_LEVEL,
  HEAVY_DAMAGE_MULT,
  HEAVY_IMPACT_PER_LEVEL,
  HEAVY_SPEED_MULT,
  POWER_MULT_PER_LEVEL,
  SPEED_PER_LEVEL,
  TOUGHNESS_PER_LEVEL,
} from '../config/balance';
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
    expect(nodeState(lv, NODE_ROOT, 0, Infinity)).toBe('owned-root');
    expect(nodeState(lv, NODE_POWER, 0, Infinity)).toBe('unaffordable');
    expect(nodeState(lv, NODE_SPEED, 1e9, Infinity)).toBe('affordable');
    expect(nodeState(lv, NODE_COIN_VALUE, 0, Infinity)).toBe('unaffordable');
    expect(nodeState(lv, NODE_HEAVY_UNLOCK, 1e9, Infinity)).toBe('locked');
    expect(nodeState(lv, NODE_HEAVY_IMPACT, 1e9, Infinity)).toBe('locked');
    expect(nodeState(lv, NODE_BULK, 1e9, Infinity)).toBe('locked');
  });

  it('unlocks children at the required parent level (Heavy Balls needs its Power level, Extra Ball needs Cheaper Balls 1)', () => {
    const lv = freshTreeLevels();
    const need = nodeDef(NODE_HEAVY_UNLOCK).parentLevel;
    lv[NODE_POWER] = need - 1;
    expect(isNodeUnlocked(lv, NODE_HEAVY_UNLOCK, Infinity)).toBe(false);
    lv[NODE_POWER] = need;
    expect(isNodeUnlocked(lv, NODE_HEAVY_UNLOCK, Infinity)).toBe(true);
    expect(isNodeUnlocked(lv, NODE_EXTRA_BALL, Infinity)).toBe(false);
    lv[NODE_BULK] = 1;
    expect(isNodeUnlocked(lv, NODE_EXTRA_BALL, Infinity)).toBe(true);
    expect(isNodeUnlocked(lv, NODE_TOUGHNESS, Infinity)).toBe(true);
    expect(isNodeUnlocked(lv, NODE_HEAVY_IMPACT, Infinity)).toBe(false);
    lv[NODE_HEAVY_UNLOCK] = 1;
    expect(isNodeUnlocked(lv, NODE_HEAVY_IMPACT, Infinity)).toBe(true);
    lv[NODE_COIN_VALUE] = 1;
    expect(isNodeUnlocked(lv, NODE_BULK, Infinity)).toBe(true);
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

  // Golden rounding guards (independent of the tuning): .5 rounds up, costs are at least 1.
  it('golden: cost rounding', () => {
    for (let i = 0; i < NODE_COUNT; i++) {
      if (i === NODE_ROOT) continue;
      const d = nodeDef(i);
      for (let l = 0; l < Math.min(d.max, 5); l++) expect(nodeCostAt(i, l)).toBe(Math.max(1, Math.round(d.base * d.growth ** l)));
    }
    expect(Math.round(108.5)).toBe(109); // the rule nodeCostAt relies on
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
    expect(nodeState(lv, NODE_SPEED, 1e30, Infinity)).toBe('maxed');
    lv[NODE_SPEED] = speedMax - 1;
    expect(nextNodeCost(lv, NODE_SPEED)).toBe(expectedCost(NODE_SPEED, speedMax - 1));
    expect(nodeState(lv, NODE_SPEED, 1e30, Infinity)).toBe('affordable');
  });

  it('derives float damage, speed, coins, prices, ball HP, free balls (phase 2c criteria 6, 21)', () => {
    const lv = freshTreeLevels();
    const d = computeDerived(lv, makeDerived());
    expect(d.damage).toBe(1);
    expect(d.damageHeavy).toBe(HEAVY_DAMAGE_MULT);
    expect(d.bombDamage).toBe(BOMB_DAMAGE_MULT);
    expect(d.speedBasic).toBe(BALL_SPEED);
    expect(d.speedHeavy).toBe(BALL_SPEED * HEAVY_SPEED_MULT);
    expect(d.coinMult).toBe(1);
    expect(d.priceMult).toBe(1);
    expect(d.ballHp).toBe(BALL_HP);
    expect(d.freeBalls).toBe(BASIC_FREE_BALLS);

    for (const p of [1, 5]) {
      lv[NODE_POWER] = p;
      computeDerived(lv, d);
      expect(Math.abs(d.damage - POWER_MULT_PER_LEVEL ** p)).toBeLessThan(1e-12);
      expect(d.damageBasic).toBe(d.damage);
    }
    lv[NODE_POWER] = 1;
    lv[NODE_HEAVY_IMPACT] = 2;
    lv[NODE_COIN_VALUE] = 3;
    lv[NODE_SPEED] = 1;
    lv[NODE_BULK] = 2;
    computeDerived(lv, d);
    expect(d.damageHeavy).toBeCloseTo(POWER_MULT_PER_LEVEL * HEAVY_DAMAGE_MULT * (1 + 2 * HEAVY_IMPACT_PER_LEVEL), 12);
    expect(d.coinMult).toBeCloseTo(COIN_VALUE_MULT_PER_LEVEL ** 3, 12);
    expect(d.speedBasic).toBeCloseTo(BALL_SPEED * (1 + SPEED_PER_LEVEL), 12);
    expect(d.priceMult).toBeCloseTo(BULK_DISCOUNT_PER_LEVEL ** 2, 12);
    lv[NODE_POWER] = 0;
    lv[NODE_BLAST_POWER] = 2;
    computeDerived(lv, d);
    expect(d.bombDamage).toBeCloseTo(BOMB_DAMAGE_MULT * (1 + 2 * BLAST_POWER_PER_LEVEL), 12);

    for (const t of [0, 3, 10]) {
      lv[NODE_TOUGHNESS] = t;
      expect(computeDerived(lv, d).ballHp).toBe(Math.round(BALL_HP * (1 + TOUGHNESS_PER_LEVEL * t)));
    }
    lv[NODE_EXTRA_BALL] = 2;
    expect(computeDerived(lv, d).freeBalls).toBe(BASIC_FREE_BALLS + 2 * EXTRA_BALL_PER_LEVEL);
  });

  it('no value is floored: Power 2 damage is 1.3924', () => {
    const lv = freshTreeLevels();
    lv[NODE_POWER] = 2;
    const d = computeDerived(lv, makeDerived());
    expect(d.damage).toBeCloseTo(1.3924, 12);
    expect(Number.isInteger(d.damage)).toBe(false);
  });
});
