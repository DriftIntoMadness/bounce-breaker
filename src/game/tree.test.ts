import { describe, expect, it } from 'vitest';
import {
  computeDerived,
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
  nodeCostAt,
  nodeState,
} from './tree';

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

  it('costs round(base × growth^level): Power 150, 285, 1029 (criterion 23)', () => {
    expect(nodeCostAt(NODE_POWER, 0)).toBe(150);
    expect(nodeCostAt(NODE_POWER, 1)).toBe(285);
    expect(nodeCostAt(NODE_POWER, 3)).toBe(1029);
    expect(nodeCostAt(NODE_SPEED, 0)).toBe(200);
    expect(nodeCostAt(NODE_SPEED, 1)).toBe(400);
    expect(nodeCostAt(NODE_COIN_VALUE, 0)).toBe(300);
    expect(nodeCostAt(NODE_BULK, 0)).toBe(1200);
    expect(nodeCostAt(NODE_BULK, 1)).toBe(3000);
    expect(nodeCostAt(NODE_HEAVY_UNLOCK, 0)).toBe(1000);
    expect(nodeCostAt(NODE_HEAVY_IMPACT, 0)).toBe(1600);
    expect(Number.isFinite(nodeCostAt(NODE_POWER, 99))).toBe(true);
  });

  it('stops at max levels: Speed 15, Bulk 10, Heavy Balls 1', () => {
    const lv = freshTreeLevels();
    lv[NODE_SPEED] = 15;
    lv[NODE_COIN_VALUE] = 1;
    lv[NODE_BULK] = 10;
    lv[NODE_POWER] = 1;
    lv[NODE_HEAVY_UNLOCK] = 1;
    expect(nextNodeCost(lv, NODE_SPEED)).toBe(-1);
    expect(nextNodeCost(lv, NODE_BULK)).toBe(-1);
    expect(nextNodeCost(lv, NODE_HEAVY_UNLOCK)).toBe(-1);
    expect(nodeState(lv, NODE_SPEED, 1e30)).toBe('maxed');
    lv[NODE_SPEED] = 14;
    expect(nextNodeCost(lv, NODE_SPEED)).toBe(200 * 2 ** 14);
  });

  it('derives damage, speed, coin and price multipliers (criterion 16)', () => {
    const lv = freshTreeLevels();
    const d = computeDerived(lv, makeDerived());
    expect(d.damageBasic).toBe(1);
    expect(d.damageHeavy).toBe(4);
    expect(d.speedBasic).toBe(6);
    expect(d.speedHeavy).toBe(4.5);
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
    expect(d.damageBasic).toBe(5);
    expect(d.damageHeavy).toBe(40);
    expect(d.speedBasic).toBeCloseTo(6 * 1.06, 12);
    expect(d.speedHeavy).toBeCloseTo(6 * 1.06 * 0.75, 12);
    expect(d.coinMult).toBeCloseTo(1.3, 12);
    expect(d.priceMult).toBeCloseTo(0.9025, 12);
    expect(d.heavyUnlocked).toBe(true);
  });
});
