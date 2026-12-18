// [LOGIC B] Critical hits (phase 4 §3).
import { describe, expect, it } from 'vitest';
import {
  CRIT_CHANCE_MAX,
  CRIT_CHANCE_MAX_LEVEL,
  CRIT_CHANCE_MIN,
  CRIT_DAMAGE_BASE,
  CRIT_DAMAGE_MAX,
  CRIT_DAMAGE_MAX_LEVEL,
  TREE_NODES,
} from '../config/balance';
import { Rng } from '../core/rng';
import { CRIT_FX_CAPACITY, critChance, critMult } from './crit';
import { Game } from './game';
import { HIT_KIND_BOMB, HIT_KIND_BURN, HIT_KIND_SPLASH } from './physics';
import { makeGame } from './testing';
import { nodeIndex } from './tree';

function blockGame(hp = 1e6): Game {
  const px: Array<[number, number]> = [];
  for (let r = 1; r < 18; r++) for (let c = 10; c < 19; c++) px.push([c, r]);
  const g = makeGame(20, 20, 3, 10, px, hp);
  g.setTier(1);
  g.board.special.fill(0);
  return g;
}
const CELL = 5 * 20 + 14;

describe('crit numbers', () => {
  it('Crit Chance: 0 at level 0, exactly 0.1% at level 1, exactly 1.0% at max, rising', () => {
    expect(critChance(0)).toBe(0);
    expect(critChance(1)).toBe(CRIT_CHANCE_MIN);
    expect(CRIT_CHANCE_MIN).toBe(0.001);
    expect(critChance(CRIT_CHANCE_MAX_LEVEL)).toBe(CRIT_CHANCE_MAX);
    expect(CRIT_CHANCE_MAX).toBe(0.01);
    for (let l = 1; l <= CRIT_CHANCE_MAX_LEVEL; l++) expect(critChance(l)).toBeGreaterThan(critChance(l - 1));
    expect(TREE_NODES[nodeIndex('critChance')]!.max).toBe(CRIT_CHANCE_MAX_LEVEL);
  });

  it('Crit Damage: 1.5× before any level, exactly 4.0× at max, rising', () => {
    expect(critMult(0)).toBe(CRIT_DAMAGE_BASE);
    expect(CRIT_DAMAGE_BASE).toBe(1.5);
    expect(critMult(CRIT_DAMAGE_MAX_LEVEL)).toBe(CRIT_DAMAGE_MAX);
    expect(CRIT_DAMAGE_MAX).toBe(4);
    for (let l = 1; l <= CRIT_DAMAGE_MAX_LEVEL; l++) expect(critMult(l)).toBeGreaterThan(critMult(l - 1));
    expect(TREE_NODES[nodeIndex('critDamage')]!.max).toBe(CRIT_DAMAGE_MAX_LEVEL);
  });
});

describe('crit nodes in the tree', () => {
  it('Crit Chance unlocks from Power 1; Crit Damage needs Crit Chance 1; buying updates the game', () => {
    const g = blockGame();
    g.endRunNow();
    g.skillPoints = 1e9;
    expect(g.nodeState('critChance')).toBe('locked');
    expect(g.buyNode('power')).toBe(true);
    expect(g.nodeState('critChance')).toBe('affordable');
    expect(g.nodeState('critDamage')).toBe('locked');
    expect(g.critChance).toBe(0);
    expect(g.buyNode('critChance')).toBe(true);
    expect(g.critChance).toBe(CRIT_CHANCE_MIN);
    expect(g.critMult).toBe(CRIT_DAMAGE_BASE);
    expect(g.nodeState('critDamage')).toBe('affordable');
    for (let l = 1; l < CRIT_CHANCE_MAX_LEVEL; l++) expect(g.buyNode('critChance')).toBe(true);
    expect(g.buyNode('critChance')).toBe(false);
    expect(g.critChance).toBe(CRIT_CHANCE_MAX);
    for (let l = 0; l < CRIT_DAMAGE_MAX_LEVEL; l++) expect(g.buyNode('critDamage')).toBe(true);
    expect(g.critMult).toBe(CRIT_DAMAGE_MAX);
  });
});

describe('crit roll', () => {
  it('a crit multiplies a direct ball hit and writes a "CRIT!" pop at the cell', () => {
    const g = blockGame();
    g.critChance = 1;
    g.critMult = 4;
    const before = g.board.hp[CELL]!;
    const d = before / 100;
    g.hitCell(CELL, d, 0);
    expect(before - g.board.hp[CELL]!).toBeCloseTo(4 * d, 9);
    expect(g.critFx.head).toBe(1);
    expect(g.critFx.x[0]).toBe(14.5);
    expect(g.critFx.y[0]).toBe(5.5);
    expect(g.critFx.time[0]).toBe(g.gameTime);
  });

  it('bomb, bomb pixels, splash and burn ticks never crit (and do not roll)', () => {
    const g = blockGame();
    g.critChance = 1;
    g.setSeed(7);
    for (const kind of [HIT_KIND_BOMB, HIT_KIND_BURN, HIT_KIND_SPLASH]) {
      const before = g.board.hp[CELL]!;
      const d = g.board.maxHp[CELL]! / 100;
      g.hitCell(CELL, d, kind);
      expect(before - g.board.hp[CELL]!).toBeCloseTo(d, 9);
    }
    expect(g.critFx.head).toBe(0);
    expect(g.rng.next()).toBe(new Rng(7).next());
  });

  it('no Crit Chance: no rolls, the Rng stream is untouched', () => {
    const g = blockGame();
    g.setSeed(3);
    for (let k = 0; k < 100; k++) g.hitCell(CELL, 1, 0);
    expect(g.rng.next()).toBe(new Rng(3).next());
    expect(g.critFx.head).toBe(0);
  });

  it('seeded: the same seed gives the same crits; the rate matches the chance', () => {
    const play = (seed: number): number[] => {
      const g = blockGame();
      g.setSeed(seed);
      g.critChance = CRIT_CHANCE_MAX;
      for (let k = 0; k < 100000; k++) g.hitCell(CELL + (k % 5), 1e-7, 0);
      return [g.critFx.head, g.board.hp[CELL]!, g.critFx.x[g.critFx.head % CRIT_FX_CAPACITY]!];
    };
    const a = play(42);
    expect(play(42)).toEqual(a);
    expect(play(43)).not.toEqual(a);
    expect(a[0]).toBeGreaterThan(800); // 1% of 100000 = 1000
    expect(a[0]).toBeLessThan(1200);
  });

  it('in play: balls crit during step() deterministically per seed', () => {
    const play = (): number[] => {
      const g = blockGame(1e3);
      g.setSeed(9);
      g.setWear(false);
      g.critChance = 0.2;
      g.coins = 1e9;
      for (let k = 0; k < 5; k++) g.summon();
      for (let k = 0; k < 1200; k++) g.step();
      return [g.critFx.head, g.stats.coinsEarned, g.pixelsLeft];
    };
    const r = play();
    expect(r[0]).toBeGreaterThan(0);
    expect(play()).toEqual(r);
  });
});
