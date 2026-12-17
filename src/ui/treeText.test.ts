import { describe, expect, it } from 'vitest';
import {
  BULK_DISCOUNT_PER_LEVEL,
  COIN_VALUE_PER_LEVEL,
  HEAVY_DAMAGE_MULT,
  HEAVY_IMPACT_PER_LEVEL,
  POWER_PER_LEVEL,
  SPEED_PER_LEVEL,
  TREE_NODES,
  type TreeNodeId,
} from '../config/balance';
import { Game } from '../game/game';
import { loadPicture } from '../game/picture';
import { heavyDamage, nodeIndex } from '../game/tree';
import { picture1 } from '../levels/picture1';
import { formatMult, nodeEffect } from './treeText';

function gameWith(levels: Partial<Record<TreeNodeId, number>>): Game {
  const g = new Game(loadPicture(picture1));
  for (const [id, lv] of Object.entries(levels)) g.tree[nodeIndex(id)] = lv;
  g.refreshDerived();
  return g;
}

const maxOf = (id: TreeNodeId): number => TREE_NODES.find((n) => n.id === id)!.max;

describe('formatMult', () => {
  it('keeps one or two decimals', () => {
    expect(formatMult(1.3)).toBe('1.3');
    expect(formatMult(1)).toBe('1.0');
    expect(formatMult(1.15)).toBe('1.15');
    expect(formatMult(1.4000000000000001)).toBe('1.4');
  });
});

describe('nodeEffect (spec effect lines)', () => {
  it('Power: "Damage 3 → 4", plus heavy damage once Heavy is unlocked', () => {
    const p = 1 + 2 * POWER_PER_LEVEL;
    const n = p + POWER_PER_LEVEL;
    expect(nodeEffect(gameWith({ power: 2 }), 'power')).toBe(`Damage ${p} → ${n}`);
    expect(nodeEffect(gameWith({ power: 2, heavyUnlock: 1, heavyImpact: 2 }), 'power')).toBe(
      `Damage ${p} → ${n} · Heavy ${heavyDamage(p, 2)} → ${heavyDamage(n, 2)}`,
    );
  });

  // Golden: the literal examples in docs/specs/phase2-core.md (they also guard the rounding/formatting).
  // Skipped (visibly) if balance.ts no longer matches the numbers the spec examples were written for.
  const specNumbers =
    POWER_PER_LEVEL === 1 &&
    HEAVY_DAMAGE_MULT === 3 &&
    HEAVY_IMPACT_PER_LEVEL === 0.1 &&
    SPEED_PER_LEVEL === 0.06 &&
    COIN_VALUE_PER_LEVEL === 0.1 &&
    BULK_DISCOUNT_PER_LEVEL === 0.95;
  it.skipIf(!specNumbers)('golden: matches the spec examples with the spec numbers', () => {
    expect(nodeEffect(gameWith({ power: 2 }), 'power')).toBe('Damage 3 → 4');
    expect(nodeEffect(gameWith({ power: 2, heavyUnlock: 1, heavyImpact: 2 }), 'power')).toBe('Damage 3 → 4 · Heavy 10 → 14');
    expect(nodeEffect(gameWith({ speed: 2 }), 'speed')).toBe('Speed +12% → +18%');
    expect(nodeEffect(gameWith({ coinValue: 3 }), 'coinValue')).toBe('Coins ×1.3 → ×1.4');
    expect(nodeEffect(gameWith({ coinValue: 1, bulk: 2 }), 'bulk')).toBe('Ball prices ×0.90 → ×0.86');
    expect(nodeEffect(gameWith({ power: 1 }), 'heavyUnlock')).toBe('Unlocks Heavy balls: 3× damage, plows through');
    expect(nodeEffect(gameWith({ power: 2, heavyUnlock: 1, heavyImpact: 2 }), 'heavyImpact')).toBe('Heavy damage 10 → 11');
  });

  it('Speed, Coin Value, Bulk Discount', () => {
    const pct = (l: number): number => Math.round(SPEED_PER_LEVEL * l * 100);
    expect(nodeEffect(gameWith({ speed: 2 }), 'speed')).toBe(`Speed +${pct(2)}% → +${pct(3)}%`);
    expect(nodeEffect(gameWith({ coinValue: 3, bulk: 2 }), 'coinValue')).toBe(
      `Coins ×${formatMult(1 + 3 * COIN_VALUE_PER_LEVEL)} → ×${formatMult(1 + 4 * COIN_VALUE_PER_LEVEL)}`,
    );
    expect(nodeEffect(gameWith({ coinValue: 1, bulk: 2 }), 'bulk')).toBe(
      `Ball prices ×${(BULK_DISCOUNT_PER_LEVEL ** 2).toFixed(2)} → ×${(BULK_DISCOUNT_PER_LEVEL ** 3).toFixed(2)}`,
    );
  });

  it('Heavy Balls and Heavy Impact', () => {
    expect(nodeEffect(gameWith({ power: 1 }), 'heavyUnlock')).toBe(
      `Unlocks Heavy balls: ${HEAVY_DAMAGE_MULT}× damage, plows through`,
    );
    const p = 1 + 2 * POWER_PER_LEVEL;
    expect(nodeEffect(gameWith({ power: 2, heavyUnlock: 1, heavyImpact: 2 }), 'heavyImpact')).toBe(
      `Heavy damage ${heavyDamage(p, 2)} → ${heavyDamage(p, 3)}`,
    );
  });

  it('maxed nodes show only the current value', () => {
    const lv = maxOf('speed');
    expect(nodeEffect(gameWith({ speed: lv }), 'speed')).toBe(`Speed +${Math.round(SPEED_PER_LEVEL * lv * 100)}%`);
    expect(nodeEffect(gameWith({ power: 1, heavyUnlock: 1 }), 'heavyUnlock')).toBe('Heavy balls unlocked');
    expect(nodeEffect(gameWith({}), 'root').length).toBeGreaterThan(0);
  });
});
