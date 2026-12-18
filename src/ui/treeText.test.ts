import { describe, expect, it } from 'vitest';
import {
  BALL_HP,
  BULK_DISCOUNT_PER_LEVEL,
  COIN_VALUE_MULT_PER_LEVEL,
  HEAVY_DAMAGE_MULT,
  HEAVY_IMPACT_PER_LEVEL,
  POWER_MULT_PER_LEVEL,
  SPEED_PER_LEVEL,
  TOUGHNESS_PER_LEVEL,
  TREE_NODES,
  type TreeNodeId,
} from '../config/balance';
import { formatDamage, formatMult, formatPct, maxBuyCount, nodeEffect, type TreeTextView } from './treeText';
import { nodeCostAt, nodeIndex, openingSecondsAt } from '../game/tree';

function view(levels: Partial<Record<TreeNodeId, number>>): TreeTextView {
  return {
    nodeLevel: (id: string) => levels[id as TreeNodeId] ?? 0,
    heavyUnlocked: (levels.heavyUnlock ?? 0) > 0,
  };
}

const maxOf = (id: TreeNodeId): number => TREE_NODES.find((n) => n.id === id)!.max;

describe('formatMult / formatDamage', () => {
  it('formatMult keeps one or two decimals', () => {
    expect(formatMult(1.3)).toBe('1.3');
    expect(formatMult(1)).toBe('1.0');
    expect(formatMult(1.15)).toBe('1.15');
  });
  it('formatDamage: 2 decimals below 10, then formatNumber', () => {
    expect(formatDamage(1)).toBe('1.00');
    expect(formatDamage(1.3924)).toBe('1.39');
    expect(formatDamage(9.994)).toBe('9.99');
    expect(formatDamage(12.7)).toBe('12');
    expect(formatDamage(12345)).toBe('12.3A');
  });
});

describe('nodeEffect (spec phase 2c panel lines)', () => {
  // Golden: the literal examples in docs/specs/phase2c-runs-economy.md, valid with the spec numbers.
  const specNumbers =
    // Widened to number: these constants are literal-typed and get retuned.
    (POWER_MULT_PER_LEVEL as number) === 1.18 &&
    (COIN_VALUE_MULT_PER_LEVEL as number) === 1.08 &&
    (BALL_HP as number) === 60 &&
    (TOUGHNESS_PER_LEVEL as number) === 0.1 &&
    (HEAVY_DAMAGE_MULT as number) === 3 &&
    (HEAVY_IMPACT_PER_LEVEL as number) === 0.1;
  it.skipIf(!specNumbers)('golden: matches the spec examples', () => {
    expect(nodeEffect(view({ power: 1 }), 'power')).toBe('Damage 1.18 → 1.39');
    expect(nodeEffect(view({ coinValue: 1 }), 'coinValue')).toBe('Coins ×1.08 → ×1.17');
    expect(nodeEffect(view({}), 'toughness')).toBe('Ball HP 60 → 66');
    expect(nodeEffect(view({ toughness: 3 }), 'toughness')).toBe('Ball HP 78 → 84');
    expect(nodeEffect(view({}), 'extraBall')).toBe('Free balls 1 → 2');
    // Heavy damage = damage × 3 × (1 + 0.1 × impact): Power 1, Impact 2 → 1.18 × 3 × 1.2 = 4.248.
    expect(nodeEffect(view({ power: 1, heavyUnlock: 1, heavyImpact: 2 }), 'heavyImpact')).toBe('Heavy damage 4.25 → 4.60');
    expect(nodeEffect(view({ power: 1, heavyUnlock: 1, heavyImpact: 2 }), 'power')).toBe(
      'Damage 1.18 → 1.39 · Heavy 4.25 → 5.01',
    );
    // Bomb damage = damage × 5 × (1 + 0.25 × Blast Power): Power 0, Blast 2 → 7.5.
    expect(nodeEffect(view({ bombUnlock: 1, blastPower: 2 }), 'blastPower')).toBe('Bomb damage 7.50 → 8.75');
  });

  it('Speed and Cheaper Balls', () => {
    const pct = (l: number): number => Math.round(SPEED_PER_LEVEL * l * 100);
    expect(nodeEffect(view({ speed: 2 }), 'speed')).toBe(`Speed +${pct(2)}% → +${pct(3)}%`);
    expect(nodeEffect(view({ coinValue: 1, bulk: 2 }), 'bulk')).toBe(
      `Ball prices ×${(BULK_DISCOUNT_PER_LEVEL ** 2).toFixed(2)} → ×${(BULK_DISCOUNT_PER_LEVEL ** 3).toFixed(2)}`,
    );
  });

  it('no value is floored (damage grows from Power 1)', () => {
    const line = nodeEffect(view({ power: 2 }), 'power');
    expect(line).not.toBe('Damage 1.00 → 1.00');
    expect(line).toBe(`Damage ${formatDamage(POWER_MULT_PER_LEVEL ** 2)} → ${formatDamage(POWER_MULT_PER_LEVEL ** 3)}`);
  });

  it('maxed nodes show only the current value', () => {
    const lv = maxOf('speed');
    expect(nodeEffect(view({ speed: lv }), 'speed')).toBe(`Speed +${Math.round(SPEED_PER_LEVEL * lv * 100)}%`);
    expect(nodeEffect(view({ extraBall: maxOf('extraBall') }), 'extraBall')).toMatch(/^Free balls \d+$/);
    expect(nodeEffect(view({ toughness: maxOf('toughness') }), 'toughness')).toMatch(/^Ball HP \d+$/);
    expect(nodeEffect(view({ power: 5, heavyUnlock: 1 }), 'heavyUnlock')).toBe('Heavy in Summon (Legendary)');
    expect(nodeEffect(view({}), 'root').length).toBeGreaterThan(0);
  });

  it('every node has a line', () => {
    for (const n of TREE_NODES) expect(nodeEffect(view({}), n.id).length).toBeGreaterThan(0);
  });
});

describe('nodeEffect phase 4 (classes and crit, values from the game formulas)', () => {
  it('Crit Chance / Crit Damage now → next; class unlocks describe the class', () => {
    expect(nodeEffect(view({}), 'critChance')).toMatch(/^Crit chance 0% → [\d.]+%$/);
    expect(nodeEffect(view({ critChance: 1 }), 'critDamage')).toMatch(/^Crit damage ×[\d.]+ → ×[\d.]+$/);
    expect(nodeEffect(view({}), 'explosiveUnlock')).toBe('Adds Explosive to Summon (Epic, 2%): every hit splashes the pixels around it');
    expect(nodeEffect(view({}), 'burningUnlock')).toMatch(/^Adds Burning to Summon \(Uncommon, 8%\): .*burns \d+ times$/);
    expect(nodeEffect(view({}), 'heavyUnlock')).toMatch(/^Adds Heavy to Summon \(Legendary, 1%\): [\d.]+× damage, plows through$/);
    expect(nodeEffect(view({}), 'splitterUnlock')).toMatch(/^Adds Splitter to Summon \(Rare, 4%\): /);
    expect(nodeEffect(view({ midasUnlock: 1 }), 'midasUnlock')).toBe('Midas in Summon (Rare)');
  });
  it('upgrade lines grow from now to next and show one value at max', () => {
    for (const id of ['explosivePower', 'bouncySpeed', 'burnDamage', 'miniLifespan', 'drillDepth', 'seekerTurn', 'midasTouch', 'midasDamage'] as const) {
      expect(nodeEffect(view({}), id), id).toContain('→');
      expect(nodeEffect(view({ [id]: maxOf(id) }), id), id).not.toContain('→');
    }
    expect(nodeEffect(view({}), 'splitRate')).toMatch(/^Mini ball every \d+ breaks → \d+ breaks$/);
  });
});

describe('Chance nodes (phase 4c)', () => {
  it('show the class chance now → next, one value at max', () => {
    expect(nodeEffect(view({ bouncyUnlock: 1 }), 'bouncyChance')).toBe('Bouncy chance 8% → 9%');
    expect(nodeEffect(view({ heavyUnlock: 1 }), 'heavyChance')).toBe('Heavy chance 1% → 1.5%');
    expect(nodeEffect(view({ bouncyUnlock: 1, bouncyChance: maxOf('bouncyChance') }), 'bouncyChance')).toBe('Bouncy chance 15%');
  });
});

describe('phase 4 number formatting (polish)', () => {
  it('percentages: at most 1 decimal, no trailing zeros; tiny ones keep 2', () => {
    expect(formatPct(0.3333333)).toBe('33.3');
    expect(formatPct(0.642857)).toBe('64.3');
    expect(formatPct(0.33)).toBe('33');
    expect(formatPct(1)).toBe('100');
    expect(formatPct(0.001)).toBe('0.1');
    expect(formatPct(0.0015)).toBe('0.15');
  });
  it('no node line has long decimals or "1 cells" / "1 pixels"', () => {
    for (const n of TREE_NODES) {
      for (const lv of [0, 1, Math.floor(n.max / 2), n.max]) {
        const line = nodeEffect(view({ [n.id]: lv }), n.id);
        expect(line, `${n.id} ${lv}`).not.toMatch(/\d\.\d{3,}/);
        expect(line, `${n.id} ${lv}`).not.toMatch(/(^|\D)1 (cells|pixels|breaks)/);
        expect(line, `${n.id} ${lv}`).not.toMatch(/\d+\.\d{2,}% of hit/);
      }
    }
  });
});

describe('First Break text (phase 4b)', () => {
  const max = maxOf('firstBreak');
  it('shows the opening seconds now → next, "breaks at once" for the last level, and at max', () => {
    expect(nodeEffect(view({}), 'firstBreak')).toBe('Opening 2.5s → 2.0s');
    expect(nodeEffect(view({ firstBreak: max - 1 }), 'firstBreak')).toBe('Opening 0.5s → breaks at once');
    expect(nodeEffect(view({ firstBreak: max }), 'firstBreak')).toBe('Breaks at once');
    expect(openingSecondsAt(max)).toBe(0);
  });
});

describe('maxBuyCount (hold / right click buys max, phase 4b)', () => {
  const i = nodeIndex('power');
  const c0 = nodeCostAt(i, 0);
  const c1 = nodeCostAt(i, 1);
  const c2 = nodeCostAt(i, 2);
  it('counts the levels the points pay in a row', () => {
    expect(maxBuyCount('power', 0, 0)).toBe(0);
    expect(maxBuyCount('power', 0, c0 - 0.5)).toBe(0);
    expect(maxBuyCount('power', 0, c0)).toBe(1);
    expect(maxBuyCount('power', 0, c0 + c1 + c2 - 1)).toBe(2);
    expect(maxBuyCount('power', 0, c0 + c1 + c2)).toBe(3);
    expect(maxBuyCount('power', 1, c1)).toBe(1);
  });
  it('stops at the max level; 0 for the root and unknown ids', () => {
    expect(maxBuyCount('speed', 0, 1e300)).toBe(maxOf('speed'));
    expect(maxBuyCount('speed', maxOf('speed'), 1e300)).toBe(0);
    expect(maxBuyCount('root', 0, 1e300)).toBe(0);
    expect(maxBuyCount('nope', 0, 1e300)).toBe(0);
  });
});

describe('Auto Summon tree text (phase 4c §9)', () => {
  it('level 0 explains the skill, then "5s → 7.5s, recharge 45s → 42.5s", the last step says always on', () => {
    expect(nodeEffect(view({}), 'autoSummon')).toBe('Tap Auto: it summons by itself for 5s, recharge 45s');
    expect(nodeEffect(view({ autoSummon: 1 }), 'autoSummon')).toBe('Auto Summon 5s → 7.5s, recharge 45s → 42.5s');
    expect(nodeEffect(view({ autoSummon: 8 }), 'autoSummon')).toBe('Auto Summon 22.5s → 25s, recharge 27.5s → 25s');
    expect(nodeEffect(view({ autoSummon: 9 }), 'autoSummon')).toBe('Auto Summon 25s → always on (On/Off toggle)');
    expect(nodeEffect(view({ autoSummon: 10 }), 'autoSummon')).toBe('Always on (On/Off toggle)');
  });
});
