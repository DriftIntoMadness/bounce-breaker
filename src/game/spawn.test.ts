// Phase 4c random spawns (docs/specs/phase4c-random-spawns.md §1–§4, §6).
import { describe, expect, it } from 'vitest';
import {
  BALL_CLASSES,
  BOUNCY_UNLOCK_LEVEL,
  BURNING_UNLOCK_LEVEL,
  DRILL_UNLOCK_LEVEL,
  EXPLOSIVE_UNLOCK_LEVEL,
  HEAVY_UNLOCK_LEVEL,
  MAX_BALLS,
  MIDAS_UNLOCK_LEVEL,
  RARITIES,
  SEEKER_UNLOCK_LEVEL,
  SPAWN_BASIC_FLOOR,
  SPAWN_CHANCE_BASE,
  SPAWN_CHANCE_LEVELS,
  SPAWN_CHANCE_MAX,
  SPLITTER_UNLOCK_LEVEL,
  TREE_NODES,
} from '../config/balance';
import { cheapestNode, makeBotAction, runBotTurn, treeBot } from './bot';
import { ballPrice, CLASS_COUNT, CLASS_NAMES, classId, CLS_BASIC, CLS_HEAVY, CLS_MINI } from './economy';
import { Game } from './game';
import { applyBasicFloor, CLASS_CHANCE_NODE, classChanceAt, computeSpawnChance, rollClass, SPAWN_FX_CAPACITY } from './spawn';
import { makeGame } from './testing';
import { CLASS_UNLOCK_NODE, freshTreeLevels, nodeIndex } from './tree';

const SPECIALS = ['bouncy', 'burning', 'drill', 'splitter', 'seeker', 'midas', 'explosive', 'heavy'] as const;

/** A game on tier 4 with a block of pixels (specials cleared so nothing else spawns balls). */
function game(): Game {
  const px: Array<[number, number]> = [];
  for (let r = 0; r < 19; r++) for (let c = 12; c < 20; c++) px.push([c, r]);
  const g = makeGame(20, 20, 3, 10, px, 1e6);
  g.setTier(4);
  g.board.special.fill(0);
  return g;
}

/** Tree levels with every special unlocked and each Chance node at `chance` (a number or 'max'). */
function treeWith(chance: number | 'max'): Int32Array {
  const t = freshTreeLevels();
  t[nodeIndex('power')] = 3;
  for (const k of SPECIALS) {
    const c = classId(k);
    t[CLASS_UNLOCK_NODE[c]!] = 1;
    const n = CLASS_CHANCE_NODE[c]!;
    t[n] = chance === 'max' ? TREE_NODES[n]!.max : chance;
  }
  return t;
}

function sum(a: Float64Array): number {
  let s = 0;
  for (const v of a) s += v;
  return s;
}

describe('rarities and unlocks (§1)', () => {
  it('RARITIES in order; each class has the rarity, unlock level and Chance node of the table', () => {
    expect(RARITIES).toEqual(['common', 'uncommon', 'rare', 'epic', 'legendary']);
    const want: Record<string, [string, number]> = {
      bouncy: ['uncommon', BOUNCY_UNLOCK_LEVEL],
      burning: ['uncommon', BURNING_UNLOCK_LEVEL],
      drill: ['uncommon', DRILL_UNLOCK_LEVEL],
      splitter: ['rare', SPLITTER_UNLOCK_LEVEL],
      seeker: ['rare', SEEKER_UNLOCK_LEVEL],
      midas: ['rare', MIDAS_UNLOCK_LEVEL],
      explosive: ['epic', EXPLOSIVE_UNLOCK_LEVEL],
      heavy: ['legendary', HEAVY_UNLOCK_LEVEL],
    };
    expect([BOUNCY_UNLOCK_LEVEL, BURNING_UNLOCK_LEVEL, DRILL_UNLOCK_LEVEL, SPLITTER_UNLOCK_LEVEL, SEEKER_UNLOCK_LEVEL, MIDAS_UNLOCK_LEVEL, EXPLOSIVE_UNLOCK_LEVEL, HEAVY_UNLOCK_LEVEL]).toEqual([2, 3, 4, 5, 6, 7, 8, 9]);
    for (const [key, [rarity, level]] of Object.entries(want)) {
      const d = BALL_CLASSES[classId(key)]!;
      expect(d.rarity, key).toBe(rarity);
      const unlock = TREE_NODES.find((n) => n.id === d.unlockNode)!;
      expect(unlock.minLevel, key).toBe(level);
      const chance = TREE_NODES.find((n) => n.id === d.chanceNode)!;
      expect(chance.id).toBe(`${key}Chance`);
      expect(chance.parent).toBe(d.unlockNode);
      expect(chance.parentLevel).toBe(1);
      expect(chance.max).toBe(SPAWN_CHANCE_LEVELS[d.rarity]);
    }
    // Heavy still also needs Power 3.
    const heavy = TREE_NODES.find((n) => n.id === 'heavyUnlock')!;
    expect([heavy.parent, heavy.parentLevel]).toEqual(['power', 3]);
    expect(BALL_CLASSES[CLS_BASIC]!.rarity).toBe('common');
    expect(BALL_CLASSES[CLS_BASIC]!.chanceNode).toBeNull();
    expect(BALL_CLASSES[CLS_MINI]!.chanceNode).toBeNull();
  });

  it('base / max chances and steps: uncommon 8% → 15% (+1% × 7), rare 4% → 8% (+1% × 4), epic 2% → 5% (+0.5% × 6), legendary 1% → 3% (+0.5% × 4)', () => {
    expect(SPAWN_CHANCE_BASE).toMatchObject({ uncommon: 0.08, rare: 0.04, epic: 0.02, legendary: 0.01 });
    expect(SPAWN_CHANCE_MAX).toMatchObject({ uncommon: 0.15, rare: 0.08, epic: 0.05, legendary: 0.03 });
    expect(SPAWN_CHANCE_LEVELS).toMatchObject({ uncommon: 7, rare: 4, epic: 6, legendary: 4 });
    expect(SPAWN_BASIC_FLOOR).toBe(0.2);
    const bouncy = classId('bouncy');
    expect([0, 1, 2, 7].map((l) => classChanceAt(bouncy, l))).toEqual([0.08, 0.09, 0.1, 0.15]);
    expect([0, 1, 4].map((l) => classChanceAt(classId('seeker'), l))).toEqual([0.04, 0.05, 0.08]);
    expect([0, 1, 6].map((l) => classChanceAt(classId('explosive'), l))).toEqual([0.02, 0.025, 0.05]);
    expect([0, 1, 4].map((l) => classChanceAt(CLS_HEAVY, l))).toEqual([0.01, 0.015, 0.03]);
    expect(classChanceAt(CLS_BASIC, 3)).toBe(0);
    expect(classChanceAt(CLS_MINI, 3)).toBe(0);
  });
});

describe('spawnChance from tree levels (§1, §4)', () => {
  it('fresh tree: Basic 100%, every other class (locked) 0', () => {
    const out = computeSpawnChance(freshTreeLevels(), new Float64Array(CLASS_COUNT));
    expect(out[CLS_BASIC]).toBe(1);
    for (let c = 1; c < CLASS_COUNT; c++) expect(out[c], CLASS_NAMES[c]).toBe(0);
  });

  it('all unlocked at Chance 0: each special at its base chance, Basic the rest (100% − 47%), sums to 1', () => {
    const out = computeSpawnChance(treeWith(0), new Float64Array(CLASS_COUNT));
    for (const k of SPECIALS) expect(out[classId(k)], k).toBeCloseTo(SPAWN_CHANCE_BASE[BALL_CLASSES[classId(k)]!.rarity], 12);
    expect(out[CLS_BASIC]).toBeCloseTo(1 - (3 * 0.08 + 3 * 0.04 + 0.02 + 0.01), 12);
    expect(out[CLS_MINI]).toBe(0);
    expect(sum(out)).toBeCloseTo(1, 12);
  });

  it('every Chance node at max: specials at their max chance, Basic 23% (above the 20% floor), sums to 1', () => {
    const out = computeSpawnChance(treeWith('max'), new Float64Array(CLASS_COUNT));
    for (const k of SPECIALS) expect(out[classId(k)], k).toBeCloseTo(SPAWN_CHANCE_MAX[BALL_CLASSES[classId(k)]!.rarity], 12);
    expect(out[CLS_BASIC]).toBeCloseTo(0.23, 12);
    expect(out[CLS_BASIC]).toBeGreaterThanOrEqual(SPAWN_BASIC_FLOOR);
    expect(sum(out)).toBeCloseTo(1, 12);
  });

  it('the Basic floor: specials adding up past 80% are all scaled by one factor so Basic keeps exactly 20%', () => {
    const out = new Float64Array(CLASS_COUNT);
    out[CLS_HEAVY] = 0.3;
    out[classId('bouncy')] = 0.3;
    out[classId('seeker')] = 0.3; // 90% specials
    applyBasicFloor(out);
    expect(out[CLS_BASIC]).toBeCloseTo(SPAWN_BASIC_FLOOR, 12);
    for (const k of ['heavy', 'bouncy', 'seeker']) expect(out[classId(k)], k).toBeCloseTo(0.3 * (0.8 / 0.9), 12);
    expect(sum(out)).toBeCloseTo(1, 12);
    // Exactly 80% is not scaled.
    out.fill(0);
    out[CLS_HEAVY] = 0.8;
    applyBasicFloor(out);
    expect(out[CLS_HEAVY]).toBe(0.8);
    expect(out[CLS_BASIC]).toBeCloseTo(0.2, 12);
  });

  it('locked classes stay 0 even with Chance levels owned (e.g. a corrupt save)', () => {
    const t = treeWith(3);
    t[CLASS_UNLOCK_NODE[CLS_HEAVY]!] = 0;
    const out = computeSpawnChance(t, new Float64Array(CLASS_COUNT));
    expect(out[CLS_HEAVY]).toBe(0);
    expect(sum(out)).toBeCloseTo(1, 12);
  });

  it('game.spawnChance follows the tree (refreshDerived): a Chance level adds exactly its step and takes it from Basic', () => {
    const g = game();
    expect(g.spawnChance[CLS_BASIC]).toBe(1);
    g.tree[nodeIndex('bouncyUnlock')] = 1;
    g.refreshDerived();
    expect(g.spawnChance[classId('bouncy')]).toBeCloseTo(0.08, 12);
    expect(g.spawnChance[CLS_BASIC]).toBeCloseTo(0.92, 12);
    g.tree[nodeIndex('bouncyChance')] = 1;
    g.refreshDerived();
    expect(g.spawnChance[classId('bouncy')]).toBeCloseTo(0.09, 12);
    expect(g.spawnChance[CLS_BASIC]).toBeCloseTo(0.91, 12);
    expect(sum(g.spawnChance)).toBeCloseTo(1, 12);
  });
});

describe('rollClass', () => {
  it('maps a uniform roll onto the cumulative chances in table order; skips 0-chance classes', () => {
    const ch = new Float64Array(CLASS_COUNT);
    ch[CLS_BASIC] = 0.5;
    ch[CLS_HEAVY] = 0.25;
    ch[classId('bouncy')] = 0.25;
    expect(rollClass(ch, 0)).toBe(CLS_BASIC);
    expect(rollClass(ch, 0.4999)).toBe(CLS_BASIC);
    expect(rollClass(ch, 0.5)).toBe(CLS_HEAVY);
    expect(rollClass(ch, 0.7499)).toBe(CLS_HEAVY);
    expect(rollClass(ch, 0.75)).toBe(classId('bouncy'));
    expect(rollClass(ch, 0.99999999)).toBe(classId('bouncy'));
    expect(rollClass(ch, 1)).toBe(CLS_BASIC); // float rounding past the end: Basic
  });
});

describe('summon (§2)', () => {
  function unlocked(seed: number): Game {
    const g = game();
    g.tree.set(treeWith('max'));
    g.refreshDerived();
    g.setSeed(seed);
    g.startRun();
    g.board.special.fill(0);
    g.setWeakOpening(false);
    return g;
  }

  it('free balls are always Basic, even with every special unlocked', () => {
    const g = unlocked(1);
    g.tree[nodeIndex('extraBall')] = 4;
    g.refreshDerived();
    g.startRun();
    expect(g.run.freeLeft).toBe(5);
    for (let i = 0; i < 5; i++) {
      expect(g.summonPrice).toBe(0);
      expect(g.summon()).toBe('bought');
    }
    expect(g.ballsAlive.basic).toBe(5);
    expect(g.totalBalls).toBe(5);
    expect(g.paidBalls).toBe(0);
  });

  it('one price for every paid summon whatever it rolls: summonPrice = ballPrice(paid, priceMult); −1 at max balls', () => {
    const g = unlocked(2);
    g.run.freeLeft = 0;
    g.coins = 1e9; // small enough that every price is visible in the balance
    for (let k = 0; k < 40; k++) {
      expect(g.summonPrice).toBe(ballPrice(k, g.ballPriceMult));
      const before = g.coins;
      expect(g.summon()).toBe('bought');
      expect(before - g.coins).toBe(ballPrice(k, g.ballPriceMult));
    }
    g.setBallCounts(MAX_BALLS, 0);
    expect(g.summonPrice).toBe(-1);
    expect(g.summon()).toBe('max');
  });

  it('too poor: no roll, no ball, the Rng is untouched', () => {
    const g = unlocked(3);
    g.run.freeLeft = 0;
    g.coins = g.summonPrice - 0.5;
    const r0 = g.rng.next();
    g.setSeed(3);
    expect(g.summon()).toBe('too-poor');
    expect(g.rng.next()).toBe(r0);
  });

  it('rolls are reproducible from the seed (same seed, same classes; another seed differs)', () => {
    const run = (seed: number): number[] => {
      const g = unlocked(seed);
      g.run.freeLeft = 0;
      g.coins = 1e300;
      const out: number[] = [];
      for (let i = 0; i < 60; i++) {
        g.summon();
        out.push(g.spawnFx.cls[(g.spawnFx.head - 1) % SPAWN_FX_CAPACITY]!);
      }
      return out;
    };
    expect(run(7)).toEqual(run(7));
    expect(run(7)).not.toEqual(run(8));
  });

  it('over many rolls each class shows up about as often as its chance', () => {
    const g = unlocked(11);
    g.run.freeLeft = 0;
    const n = 20000;
    const counts = new Array<number>(CLASS_COUNT).fill(0);
    for (let i = 0; i < n; i++) counts[rollClass(g.spawnChance, g.rng.next())]!++;
    for (let c = 0; c < CLASS_COUNT; c++) {
      const p = g.spawnChance[c]!;
      // 4.5 standard deviations: a flaky failure is practically impossible.
      expect(Math.abs(counts[c]! / n - p), CLASS_NAMES[c]).toBeLessThan(4.5 * Math.sqrt((p * (1 - p)) / n) + 1e-9);
    }
    expect(counts[CLS_MINI]).toBe(0);
  });

  it('paid summons count per class in run.bought; spawnFx records every spawned ball (free and paid) with its class and time', () => {
    const g = unlocked(5);
    g.coins = 1e300;
    const head0 = g.spawnFx.head;
    expect(g.summon()).toBe('bought'); // free Basic
    for (let i = 0; i < 49; i++) g.summon();
    expect(g.spawnFx.head - head0).toBe(50);
    let total = 0;
    for (let c = 0; c < CLASS_COUNT; c++) total += g.run.bought[c]!;
    expect(total).toBe(49);
    // The newest 32 entries match the living balls' classes in spawn order (no ball broke yet).
    for (let k = 0; k < SPAWN_FX_CAPACITY; k++) {
      const h = g.spawnFx.head - 1 - k;
      expect(g.spawnFx.cls[h % SPAWN_FX_CAPACITY]).toBe(g.balls.cls[g.balls.count - 1 - k]);
      expect(g.spawnFx.time[h % SPAWN_FX_CAPACITY]).toBe(g.gameTime);
    }
    // Minis and ball-pixel balls are not spawn reveals.
    const before = g.spawnFx.head;
    g.addLoadedBall(CLS_MINI, 10);
    expect(g.spawnFx.head).toBe(before);
  });

  it('forceClass: every paid summon spawns that class while it is unlocked; locked → rolls; −1 → rolls', () => {
    const g = game();
    g.tree[nodeIndex('power')] = 3;
    g.tree[nodeIndex('heavyUnlock')] = 1;
    g.refreshDerived();
    g.startRun();
    g.board.special.fill(0);
    g.run.freeLeft = 0;
    g.coins = 1e300;
    expect(g.setForceClass('heavy')).toBe(CLS_HEAVY);
    for (let i = 0; i < 10; i++) g.summon();
    expect(g.ballsAlive.heavy).toBe(10);
    expect(g.run.bought[CLS_HEAVY]).toBe(10);
    // A locked forced class rolls instead (only Basic and Heavy unlocked here: Heavy at 1%).
    expect(g.setForceClass('explosive')).toBe(classId('explosive'));
    for (let i = 0; i < 10; i++) g.summon();
    expect(g.ballsAlive.explosive).toBe(0);
    expect(g.setForceClass(null)).toBe(-1);
    expect(g.setForceClass('mini')).toBe(-1);
    expect(g.setForceClass('nope')).toBe(-1);
    expect(g.forceClass).toBe(-1);
  });

  it('buyBall(cls) still buys that class without rolling (tests / debug), and is locked for locked classes', () => {
    const g = unlocked(9);
    g.run.freeLeft = 0;
    g.coins = 1e30;
    const r = g.rng.next();
    g.setSeed(9);
    expect(g.buyBall('seeker')).toBe('bought');
    expect(g.ballsAlive.seeker).toBe(1);
    expect(g.rng.next()).toBe(r); // no roll
    const h = game();
    h.run.freeLeft = 0;
    h.coins = 1e30;
    expect(h.buyBall('seeker')).toBe('locked');
  });
});

describe('bot and tree bot (§6)', () => {
  it('the run bot only calls summon(): free first, then rolled paid summons', () => {
    const g = game();
    g.tree.set(treeWith('max'));
    g.refreshDerived();
    g.startRun();
    g.coins = 1e30;
    const taps = g.stats.taps;
    const a = runBotTurn(g, makeBotAction());
    expect(a.summons).toBeGreaterThan(0);
    expect(g.stats.taps - taps).toBe(a.summons);
  });

  it('the tree bot buys Chance nodes too', () => {
    const g = game();
    g.tree[nodeIndex('power')] = 1;
    g.tree[nodeIndex('bouncyUnlock')] = 1;
    g.refreshDerived();
    g.tier = (BOUNCY_UNLOCK_LEVEL - 1) * 3 + 1;
    g.endRunNow();
    g.skillPoints = 1e7;
    expect(cheapestNode(g)).toBeGreaterThanOrEqual(0);
    treeBot(g);
    expect(g.nodeLevel('bouncyChance')).toBe(TREE_NODES[nodeIndex('bouncyChance')]!.max);
  });
});
