// [LOGIC A] Phase 4 ball classes: framework (table, unlocks, prices, save v6, bot) and the Explosive, Bouncy, Burning mechanics.
import { describe, expect, it } from 'vitest';
import {
  BALL_CLASSES,
  BOUNCY_SPEED_CAP_BASE,
  BOUNCY_SPEED_CAP_MAX,
  BOUNCY_SPEED_PER_BOUNCE,
  BURN_FRAC_BASE,
  BURN_FRAC_MAX,
  BURN_TICK_S,
  BURN_TICKS,
  BURNING_HP_MULT_BASE,
  BURNING_UNLOCK_LEVEL,
  DRILL_DEPTH_BASE,
  DRILL_DEPTH_MAX,
  DRILL_HP_MULT_BASE,
  DRILL_UNLOCK_LEVEL,
  MIDAS_COIN_MULT_BASE,
  MIDAS_COIN_MULT_MAX,
  MAX_BALLS,
  MAX_MINIS,
  MIN_AXIS_ANGLE_DEG,
  MIDAS_UNLOCK_LEVEL,
  MINI_HP_BASE,
  MINI_HP_MAX,
  SEEKER_STEER_EVERY_STEPS,
  SEEKER_TURN_BASE_DEG,
  SEEKER_TURN_MAX_DEG,
  SEEKER_UNLOCK_LEVEL,
  SPLIT_EVERY_BASE,
  SPLIT_EVERY_MAX,
  SPLITTER_UNLOCK_LEVEL,
  EXPLOSIVE_SPLASH_BASE,
  EXPLOSIVE_SPLASH_MAX,
  EXPLOSIVE_UNLOCK_LEVEL,
  EXPLOSIVE_WEAR_MULT,
  STEP_HZ,
  TREE_NODES,
  TUTORIAL_BALL_HP,
} from '../config/balance';
import type { Board } from './board';
import { BurnField } from './burn';
import { BOT_CLASS_PREFERENCE, makeBotAction, runBotTurn } from './bot';
import {
  ballPrice,
  BUYABLE_CLASSES,
  CLASS_NAMES,
  classId,
  CLS_BASIC,
  CLS_BOUNCY,
  CLS_BURNING,
  CLS_DRILL,
  CLS_EXPLOSIVE,
  CLS_HEAVY,
  CLS_MIDAS,
  CLS_MINI,
  CLS_SEEKER,
  CLS_SPLITTER,
} from './economy';
import type { BallClass } from './economy';
import { DEG } from './direction';
import { Game } from './game';
import { HIT_BROKE, HIT_DAMAGED, HIT_KIND_BOMB, HIT_KIND_BURN, HIT_KIND_SPLASH, findSeekerTarget, stepBalls, type HitSink } from './physics';
import { applySave, parseSave, saveToJson } from './save';
import { makeGame } from './testing';
import { loadLevelPictures } from './levels';
import { levelNumber } from './tiers';
import {
  NODE_BOUNCY_SPEED,
  NODE_BOUNCY_UNLOCK,
  NODE_BURN_DAMAGE,
  NODE_BURNING_UNLOCK,
  NODE_EXPLOSIVE_POWER,
  NODE_EXPLOSIVE_SIZE,
  NODE_EXPLOSIVE_UNLOCK,
  NODE_POWER,
  nodeIndex,
} from './tree';

/** First tier of level L. */
const tierOfLevel = (l: number): number => (l - 1) * 3 + 1;

/** A game on `tier` with a block of pixels on the right; specials cleared so nothing random interferes. */
function blockGame(tier: number, hp = 1000): Game {
  const px: Array<[number, number]> = [];
  for (let r = 0; r < 19; r++) for (let c = 12; c < 20; c++) px.push([c, r]);
  const g = makeGame(20, 20, 3, 10, px, hp);
  g.setTier(tier);
  g.board.special?.fill(0);
  return g;
}

function unlockAll(g: Game): void {
  g.tree[NODE_POWER] = 1;
  for (const id of ['heavyUnlock', 'explosiveUnlock', 'bouncyUnlock', 'burningUnlock']) g.tree[nodeIndex(id)] = 1;
  g.refreshDerived();
}

/** Records every hit and applies it to the board (no coins, no crits: physics only). */
class RecSink implements HitSink {
  hits: Array<{ i: number; d: number; kind: number }> = [];
  ignites: Array<{ i: number; d: number }> = [];
  splits: Array<{ b: number; x: number; y: number }> = [];
  breakAll = false;
  constructor(private readonly board: Board) {}
  hitCell(i: number, damage: number, kind: number): number {
    this.hits.push({ i, d: damage, kind });
    const hp = this.board.hp;
    const before = hp[i]!;
    hp[i] = this.breakAll ? 0 : Math.max(0, before - damage);
    if (hp[i] === 0) {
      this.board.pixelsLeft--;
      return HIT_DAMAGED | HIT_BROKE;
    }
    return HIT_DAMAGED;
  }
  ignite(i: number, d: number): void {
    this.ignites.push({ i, d });
  }
  onSplit(b: number, x: number, y: number): void {
    this.splits.push({ b, x, y });
  }
  rescues = 0;
  onRescue(): void {
    this.rescues++;
  }
  onBallBroken(): void {}
}

describe('class table and unlocks', () => {
  it('ids are fixed (0 basic, 1 heavy for old saves; 9 mini) and the mini is never sold', () => {
    expect(CLASS_NAMES.slice(0, 5)).toEqual(['basic', 'heavy', 'explosive', 'bouncy', 'burning']);
    expect(BALL_CLASSES.map((c) => c.id)).toEqual(BALL_CLASSES.map((_, i) => i));
    expect(classId('mini')).toBe(CLS_MINI);
    expect(classId('nope')).toBe(-1);
    expect(BUYABLE_CLASSES).toContain(CLS_EXPLOSIVE);
    expect(BUYABLE_CLASSES).not.toContain(CLS_MINI);
  });

  it('a class unlock node is locked ("Reach Level N") until its level is reached, then buyable; nextPrice null until bought', () => {
    const g = blockGame(tierOfLevel(EXPLOSIVE_UNLOCK_LEVEL - 1));
    g.tree[NODE_POWER] = 1;
    g.refreshDerived();
    g.endRunNow();
    g.skillPoints = 1e9;
    expect(g.nodeState('explosiveUnlock')).toBe('locked');
    expect(g.buyNode('explosiveUnlock')).toBe(false);
    g.tier = tierOfLevel(EXPLOSIVE_UNLOCK_LEVEL);
    expect(levelNumber(g.tier)).toBe(EXPLOSIVE_UNLOCK_LEVEL);
    expect(g.nodeState('explosiveUnlock')).toBe('affordable');
    expect(g.nextPrice('explosive')).toBeNull();
    expect(g.buyNode('explosiveUnlock')).toBe(true);
    expect(g.isClassUnlocked('explosive')).toBe(true);
    g.startRun();
    expect(g.nextPrice('explosive')).toBe(ballPrice(CLS_EXPLOSIVE, 0, g.ballPriceMult));
    // Each class has its own branch: Unlock + 2 upgrades under it.
    for (const id of ['explosiveUnlock', 'bouncyUnlock', 'burningUnlock']) {
      expect(TREE_NODES.filter((n) => n.parent === id).length).toBe(2);
    }
    expect(TREE_NODES[NODE_BURNING_UNLOCK]!.minLevel).toBe(BURNING_UNLOCK_LEVEL);
  });

  it('one shared price ladder: every paid ball of any class raises every class\'s next price; select accepts any unlocked class', () => {
    const g = blockGame(tierOfLevel(5));
    unlockAll(g);
    g.startRun();
    g.run.freeLeft = 0;
    g.coins = 1e12;
    const p0 = g.nextPrice('bouncy')!;
    expect(g.select('bouncy')).toBe(true);
    expect(g.summon()).toBe('bought');
    expect(g.ballsAlive.bouncy).toBe(1);
    expect(g.run.bought[CLS_BOUNCY]).toBe(1);
    expect(g.paidBalls).toBe(1);
    expect(g.nextPrice('bouncy')).toBe(ballPrice(CLS_BOUNCY, 1, g.ballPriceMult));
    expect(g.nextPrice('bouncy')!).toBeGreaterThan(p0);
    expect(g.nextPrice('burning')).toBe(ballPrice(CLS_BURNING, 1, g.ballPriceMult));
    expect(g.nextPrice('basic')).toBe(ballPrice(CLS_BASIC, 1, g.ballPriceMult));
    g.select('basic');
    g.summon();
    expect(g.nextPrice('bouncy')).toBe(ballPrice(CLS_BOUNCY, 2, g.ballPriceMult));
    expect(g.select('mini')).toBe(false);
    // Locking a class again (tree reset) falls back to Basic.
    g.tree[NODE_BOUNCY_UNLOCK] = 0;
    g.refreshDerived();
    expect(g.selected).toBe('basic');
  });

  it('ball HP per class: Burning × BURNING_HP_MULT_BASE (tier ≥ 1 and the tutorial)', () => {
    const g = blockGame(tierOfLevel(5));
    unlockAll(g);
    expect(g.newBallHpFor(CLS_BURNING)).toBe(Math.max(1, Math.round(g.derived.ballHp * BURNING_HP_MULT_BASE)));
    expect(g.newBallHpFor(CLS_BASIC)).toBe(g.derived.ballHp);
    g.tier = 0;
    expect(g.newBallHpFor(CLS_BURNING)).toBe(Math.max(1, Math.round(TUTORIAL_BALL_HP * BURNING_HP_MULT_BASE)));
  });

  it('upgrade values go base → max linearly over the node levels', () => {
    const g = blockGame(1);
    expect(g.derived.explosiveSplash).toBe(EXPLOSIVE_SPLASH_BASE);
    g.tree[NODE_EXPLOSIVE_POWER] = TREE_NODES[NODE_EXPLOSIVE_POWER]!.max;
    g.tree[NODE_BOUNCY_SPEED] = TREE_NODES[NODE_BOUNCY_SPEED]!.max;
    g.tree[NODE_BURN_DAMAGE] = TREE_NODES[NODE_BURN_DAMAGE]!.max;
    g.refreshDerived();
    expect(g.derived.explosiveSplash).toBe(EXPLOSIVE_SPLASH_MAX);
    expect(g.derived.bouncyCap).toBe(BOUNCY_SPEED_CAP_MAX);
    expect(g.derived.burnFrac).toBe(BURN_FRAC_MAX);
    g.tree[NODE_BURN_DAMAGE] = 0;
    g.refreshDerived();
    expect(g.derived.burnFrac).toBe(BURN_FRAC_BASE);
  });

  it('no balls, selected class unaffordable: the cheapest affordable class is selected; prices restart each run', () => {
    const g = blockGame(tierOfLevel(5));
    unlockAll(g);
    g.startRun();
    g.run.freeLeft = 0;
    g.run.bought[CLS_BOUNCY] = 3;
    expect(g.paidBalls).toBe(3);
    g.select('explosive');
    // The cheapest unlocked class by price factor (tuning decides which one).
    let cheapest: BallClass = 'basic';
    for (const c of BUYABLE_CLASSES) {
      const p = g.nextPrice(CLASS_NAMES[c]!);
      if (p !== null && p < g.nextPrice(cheapest)!) cheapest = CLASS_NAMES[c]!;
    }
    g.coins = g.nextPrice(cheapest)!;
    g.step();
    expect(g.runPhase).toBe('playing');
    expect(g.selected).toBe(cheapest);
    expect(g.summon()).toBe('bought');
    g.startRun();
    expect(g.paidBalls).toBe(0);
  });
});

describe('Explosive', () => {
  function shoot(radiusLevel: number): { g: Game; sink: RecSink; target: number } {
    const g = makeGame(20, 12, 1, 1, [], 1);
    g.setTier(1);
    const b = g.board;
    b.hp.fill(0);
    for (let r = 1; r < 10; r++) for (let c = 8; c < 16; c++) b.hp[r * 20 + c] = 1e6;
    b.recount();
    g.tree[NODE_EXPLOSIVE_SIZE] = radiusLevel;
    g.refreshDerived();
    g.balls.add(CLS_EXPLOSIVE, 7.5, 5.5, { sx: 1, sy: 1, angleDeg: 10 }, 100);
    const sink = new RecSink(b);
    for (let s = 0; s < 20 && sink.hits.length === 0; s++) stepBalls(g.balls, b, g.classStats, sink);
    return { g, sink, target: 5 * 20 + 8 };
  }

  it('each pixel hit also deals splash × damage to its 8 neighbours (radius 1)', () => {
    const { g, sink, target } = shoot(0);
    const direct = sink.hits.filter((h) => h.kind === CLS_EXPLOSIVE);
    expect(direct.map((h) => h.i)).toEqual([target]);
    const dmg = g.classStats.damage[CLS_EXPLOSIVE]!;
    const splash = sink.hits.filter((h) => h.kind === HIT_KIND_SPLASH);
    // Neighbours of (8, 5) inside the block: columns 8..9 (7 is empty), rows 4..6 → 5 cells.
    expect(splash.map((h) => h.i).sort((a, b) => a - b)).toEqual([4 * 20 + 8, 4 * 20 + 9, 5 * 20 + 9, 6 * 20 + 8, 6 * 20 + 9]);
    for (const h of splash) expect(h.d).toBeCloseTo(EXPLOSIVE_SPLASH_BASE * dmg, 12);
  });

  it('radius 2 at Explosive Size max: dx² + dy² ≤ 6 (no corners)', () => {
    const { sink } = shoot(TREE_NODES[NODE_EXPLOSIVE_SIZE]!.max);
    const cells = sink.hits.filter((h) => h.kind === HIT_KIND_SPLASH).map((h) => [(h.i % 20) - 8, ((h.i / 20) | 0) - 5]);
    expect(cells.length).toBe(12); // dx 0..2 (column 7 empty) × dy −2..2, minus (2, ±2) and (0, 0)
    for (const [dx, dy] of cells) expect(dx! * dx! + dy! * dy!).toBeLessThanOrEqual(6);
  });

  it('wears EXPLOSIVE_WEAR_MULT per bounce and is slower', () => {
    const g = makeGame(30, 30, 1, 1);
    g.setTier(1);
    expect(g.classStats.speed[CLS_EXPLOSIVE]).toBeCloseTo(g.classStats.speed[CLS_BASIC]! * BALL_CLASSES[CLS_EXPLOSIVE]!.speedMult, 12);
    g.balls.add(CLS_EXPLOSIVE, 15, 15, { sx: 1, sy: -1, angleDeg: 10 }, 10);
    let n = 0;
    while (g.balls.sx[0] === 1 && n++ < 10000) g.step();
    expect(g.balls.hp[0]).toBe(10 - EXPLOSIVE_WEAR_MULT);
  });
});

describe('Bouncy', () => {
  it('frame bounces cost no ball HP; each bounce adds BOUNCY_SPEED_PER_BOUNCE speed up to the cap', () => {
    const g = makeGame(30, 30, 1, 1);
    g.setTier(1);
    g.board.hp.fill(0);
    g.board.recount();
    g.board.pixelsLeft = 0;
    g.balls.add(CLS_BOUNCY, 15, 15, { sx: 1, sy: -1, angleDeg: 10 }, 5);
    let bounces = 0;
    let lastSx = 1;
    let lastSy = -1;
    while (bounces < 30 && g.steps < 200000) {
      g.step();
      if (g.balls.sx[0] !== lastSx || g.balls.sy[0] !== lastSy) {
        bounces++;
        lastSx = g.balls.sx[0]!;
        lastSy = g.balls.sy[0]!;
        if (bounces === 1) expect(g.balls.speedMult[0]).toBeCloseTo(1 + BOUNCY_SPEED_PER_BOUNCE, 6);
      }
    }
    expect(bounces).toBe(30);
    expect(g.balls.count).toBe(1);
    expect(g.balls.hp[0]).toBe(5); // never wore
    expect(g.balls.speedMult[0]).toBeCloseTo(BOUNCY_SPEED_CAP_BASE, 6);
  });

  it('pixel bounces still wear it; damage is BOUNCY_DAMAGE_MULT × basic', () => {
    const g = blockGame(1, 1e9);
    expect(g.classStats.damage[CLS_BOUNCY]).toBeCloseTo(g.classStats.damage[CLS_BASIC]! * BALL_CLASSES[CLS_BOUNCY]!.damageMult, 12);
    g.balls.add(CLS_BOUNCY, 11.5, 10.5, { sx: 1, sy: 1, angleDeg: 10 }, 5);
    for (let s = 0; s < 10; s++) g.step();
    expect(g.balls.hp[0]).toBe(4);
  });
});

describe('Burning', () => {
  it('a hit ignites the pixel: BURN_TICKS ticks, one per BURN_TICK_S, burnFrac × damage each; then it goes out', () => {
    const g = blockGame(1, 1e9);
    g.balls.add(CLS_BURNING, 11.5, 10.5, { sx: 1, sy: 1, angleDeg: 10 }, 1); // breaks on its first bounce
    while (g.balls.count > 0 && g.steps < 100) g.step();
    const i = 10 * 20 + 12;
    expect(g.balls.count).toBe(0);
    expect(g.burn.left[i]).toBe(BURN_TICKS);
    const dmg = g.classStats.damage[CLS_BURNING]! * g.derived.burnFrac;
    const hp0 = g.board.hp[i]!;
    const tickSteps = Math.round(BURN_TICK_S * STEP_HZ);
    for (let s = 0; s < tickSteps - 1; s++) g.step();
    expect(g.board.hp[i]).toBe(hp0);
    g.step();
    expect(g.board.hp[i]).toBeCloseTo(hp0 - dmg, 6);
    for (let s = 0; s < tickSteps * (BURN_TICKS - 1); s++) g.step();
    expect(g.board.hp[i]).toBeCloseTo(hp0 - BURN_TICKS * dmg, 6);
    expect(g.burn.left[i]).toBe(0);
    expect(g.burn.count).toBe(0);
    for (let s = 0; s < tickSteps * 3; s++) g.step();
    expect(g.board.hp[i]).toBeCloseTo(hp0 - BURN_TICKS * dmg, 6);
  });

  it('BurnField: a re-hit refreshes the ticks (no stacking) and keeps the timer; broken pixels go out', () => {
    const board = blockGame(1, 1e9).board;
    const f = new BurnField(board.hp.length);
    const hits: number[] = [];
    const sink = { hitCell: (i: number, d: number, k: number): number => (hits.push(i, d, k), HIT_DAMAGED) };
    const i = 10 * 20 + 12;
    f.ignite(i, 2);
    f.step(board, sink, BURN_TICK_S * 0.75);
    f.ignite(i, 3); // refresh: ticks back to BURN_TICKS, new damage, same timer
    expect(f.count).toBe(1);
    expect(f.left[i]).toBe(BURN_TICKS);
    f.step(board, sink, BURN_TICK_S * 0.25);
    expect(hits).toEqual([i, 3, HIT_KIND_BURN]);
    expect(f.left[i]).toBe(BURN_TICKS - 1);
    board.hp[i] = 0;
    f.step(board, sink, BURN_TICK_S);
    expect(f.count).toBe(0);
    expect(f.left[i]).toBe(0);
    expect(hits.length).toBe(3);
  });

  it('burns are cleared at every run start', () => {
    const g = blockGame(1, 1e9);
    g.burn.ignite(10 * 20 + 12, 1);
    g.startRun();
    expect(g.burn.count).toBe(0);
    expect(g.burn.left[10 * 20 + 12]).toBe(0);
  });

  it('the bomb kind is not a ball hit', () => {
    const g = blockGame(1, 1e9);
    const before = g.events.hits;
    g.hitCell(10 * 20 + 12, 1, HIT_KIND_BOMB);
    g.hitCell(10 * 20 + 12, 1, HIT_KIND_BURN);
    g.hitCell(10 * 20 + 12, 1, HIT_KIND_SPLASH);
    expect(g.events.hits).toBe(before);
    g.hitCell(10 * 20 + 12, 1, CLS_EXPLOSIVE);
    expect(g.events.hits).toBe(before + 1);
  });
});

describe('save v6 (classes)', () => {
  it('round trip keeps any-class balls, per-class bought counts and the selected class', () => {
    const g = blockGame(tierOfLevel(5));
    unlockAll(g);
    g.startRun();
    g.coins = 1e12;
    for (const cls of ['explosive', 'bouncy', 'burning', 'heavy', 'basic'] as const) {
      g.select(cls);
      g.summon();
    }
    g.select('burning');
    const raw = saveToJson(g, 0);
    const data = parseSave(raw).data!;
    expect(data.v).toBe(6);
    const h = makeGame(20, 20, 3, 10, [], 1000);
    // Same picture id ('test') so the run is restored.
    applySave(h, JSON.parse(JSON.stringify(data)) as Record<string, unknown>);
    expect(h.selected).toBe('burning');
    expect(Array.from(h.run.bought)).toEqual(Array.from(g.run.bought));
    expect(h.ballsAlive).toEqual(g.ballsAlive);
    expect(Array.from(h.balls.cls.subarray(0, h.balls.count))).toEqual(Array.from(g.balls.cls.subarray(0, g.balls.count)));
    expect(h.balls.hp[2]).toBe(g.newBallHpFor(CLS_BURNING));
  });

  it('a v5 save migrates: heavy kept, boughtHeavy → bought[1]; unknown / locked / mini balls load as Basic', () => {
    const g = blockGame(tierOfLevel(5));
    unlockAll(g);
    g.startRun();
    const v6 = JSON.parse(saveToJson(g, 0)) as Record<string, unknown>;
    const run = v6.run as Record<string, unknown>;
    delete run.bought;
    run.boughtBasic = 4;
    run.boughtHeavy = 2;
    run.balls = [
      [1, 10],
      [9, 10],
      [77, 10],
      [CLS_EXPLOSIVE, 10],
    ];
    const tree = v6.tree as Record<string, number>;
    tree.explosiveUnlock = 0; // explosive locked
    const v5 = { ...v6, v: 5, selected: 'heavy' };
    const p = parseSave(JSON.stringify(v5));
    expect(p.status).toBe('ok');
    const h = makeGame(20, 20, 3, 10, [], 1000);
    applySave(h, p.data!);
    expect(h.selected).toBe('heavy');
    expect(h.run.bought[CLS_BASIC]).toBe(4);
    expect(h.run.bought[CLS_HEAVY]).toBe(2);
    expect(h.run.boughtHeavy).toBe(2);
    expect(h.ballsAlive.heavy).toBe(1);
    expect(h.ballsAlive.basic).toBe(3);
  });
});

describe('bot (classes)', () => {
  it('takes a free Basic first, then the first affordable class of BOT_CLASS_PREFERENCE', () => {
    const g = blockGame(tierOfLevel(5));
    unlockAll(g);
    g.startRun();
    expect(g.run.freeLeft).toBeGreaterThan(0);
    g.coins = 0;
    runBotTurn(g, makeBotAction());
    expect(g.ballsAlive.basic).toBe(g.derived.freeBalls);
    // Coins for exactly one Explosive (the best unlocked class in the list here): it buys that, not Basics.
    g.coins = g.nextPrice('explosive')!;
    const a = runBotTurn(g, makeBotAction());
    expect(BOT_CLASS_PREFERENCE.indexOf('explosive')).toBeLessThan(BOT_CLASS_PREFERENCE.indexOf('basic'));
    expect(g.ballsAlive.explosive).toBe(1);
    expect(a.summons).toBeGreaterThanOrEqual(1);
    expect(NODE_EXPLOSIVE_UNLOCK).toBeGreaterThan(0);
  });
});

// ------------------------------------------------------------------ piece B

/** An empty W × H board (no pixels) on tier 1 with the given live cells at HP `hp`. */
function openGame(w: number, h: number, cells: Array<[number, number]>, hp = 1e6): Game {
  const g = makeGame(w, h, 1, 1, [], 1);
  g.setTier(1);
  g.board.special?.fill(0);
  const b = g.board;
  b.hp.fill(0);
  for (const [c, r] of cells) b.hp[r * w + c] = hp;
  b.recount();
  return g;
}

describe('piece B unlocks', () => {
  it('Splitter and Midas hang off Coin Value, Drill and Seeker off Power, each with its level and 2 upgrades', () => {
    const def = (id: string) => TREE_NODES[nodeIndex(id)]!;
    expect(def('splitterUnlock').parent).toBe('coinValue');
    expect(def('midasUnlock').parent).toBe('coinValue');
    expect(def('drillUnlock').parent).toBe('power');
    expect(def('seekerUnlock').parent).toBe('power');
    expect(def('splitterUnlock').minLevel).toBe(SPLITTER_UNLOCK_LEVEL);
    expect(def('drillUnlock').minLevel).toBe(DRILL_UNLOCK_LEVEL);
    expect(def('seekerUnlock').minLevel).toBe(SEEKER_UNLOCK_LEVEL);
    expect(def('midasUnlock').minLevel).toBe(MIDAS_UNLOCK_LEVEL);
    for (const id of ['splitterUnlock', 'drillUnlock', 'seekerUnlock', 'midasUnlock']) {
      expect(TREE_NODES.filter((n) => n.parent === id).length).toBe(2);
    }
    const g = blockGame(1);
    expect(g.nextPrice('mini')).toBeNull();
    g.tree[nodeIndex('splitterUnlock')] = 1;
    g.refreshDerived();
    expect(g.nextPrice('splitter')).toBe(ballPrice(CLS_SPLITTER, 0, g.ballPriceMult));
  });

  it('upgrade values base → max: split every, mini HP, drill depth, seeker turn, Midas coin mult', () => {
    const g = blockGame(1);
    const d = g.derived;
    expect([d.splitEvery, d.miniHp, d.drillDepth, d.seekerTurnDeg, d.midasCoinMult]).toEqual([
      SPLIT_EVERY_BASE,
      MINI_HP_BASE,
      DRILL_DEPTH_BASE,
      SEEKER_TURN_BASE_DEG,
      MIDAS_COIN_MULT_BASE,
    ]);
    for (const id of ['splitRate', 'miniLifespan', 'drillDepth', 'seekerTurn', 'midasTouch']) g.tree[nodeIndex(id)] = TREE_NODES[nodeIndex(id)]!.max;
    g.refreshDerived();
    expect([d.splitEvery, d.miniHp, d.drillDepth, d.seekerTurnDeg, d.midasCoinMult]).toEqual([
      SPLIT_EVERY_MAX,
      MINI_HP_MAX,
      DRILL_DEPTH_MAX,
      SEEKER_TURN_MAX_DEG,
      MIDAS_COIN_MULT_MAX,
    ]);
    expect(g.newBallHpFor(CLS_MINI)).toBe(MINI_HP_MAX);
    expect(g.newBallHpFor(CLS_DRILL)).toBe(Math.round(g.derived.ballHp * DRILL_HP_MULT_BASE));
  });
});

describe('Splitter', () => {
  it('physics: one onSplit per splitEvery pixel breaks, at the ball\'s free position', () => {
    const cells: Array<[number, number]> = [];
    for (let r = 1; r < 19; r++) for (let c = 1; c < 19; c++) if ((r + c) % 3 === 0) cells.push([c, r]);
    const g = openGame(20, 20, cells, 1);
    g.board.hp.fill(0);
    for (const [c, r] of cells) g.board.hp[r * 20 + c] = 1;
    g.setWear(false);
    g.balls.add(CLS_SPLITTER, 10.5, 10.5, { sx: 1, sy: -1, angleDeg: 37 }, 100);
    const sink = new RecSink(g.board);
    sink.breakAll = true;
    for (let s = 0; s < 3000; s++) stepBalls(g.balls, g.board, g.classStats, sink);
    const breaks = sink.hits.filter((h) => h.kind === CLS_SPLITTER).length;
    expect(breaks).toBeGreaterThan(2 * SPLIT_EVERY_BASE);
    expect(sink.splits.length).toBe(Math.floor(breaks / SPLIT_EVERY_BASE));
    expect(g.balls.splitCount[0]).toBe(breaks % SPLIT_EVERY_BASE);
    for (const sp of sink.splits) expect(g.board.overlapsSolid(sp.x, sp.y, g.classStats.half[CLS_MINI]!)).toBe(false);
  });

  it('game: minis spawn free with Mini Lifespan HP, count toward the cap, and are not saved', () => {
    const g = blockGame(tierOfLevel(5));
    g.tree[nodeIndex('splitterUnlock')] = 1;
    g.refreshDerived();
    g.startRun();
    g.board.special?.fill(0);
    for (let i = 0; i < g.board.hp.length; i++) if (g.board.hp[i]! > 0) g.board.hp[i] = 1e-3; // every hit breaks
    g.coins = 1e12;
    g.select('splitter');
    expect(g.summon()).toBe('bought');
    const coins = g.coins;
    while (g.events.splits === 0 && g.steps < 5000) g.step();
    expect(g.events.splits).toBeGreaterThan(0);
    expect(g.ballsAlive.mini).toBeGreaterThan(0);
    expect(g.coins).toBeGreaterThanOrEqual(coins); // free
    const k = Array.from(g.balls.cls.subarray(0, g.balls.count)).indexOf(CLS_MINI);
    expect(g.balls.hp[k]).toBeLessThanOrEqual(MINI_HP_BASE);
    const saved = JSON.parse(saveToJson(g, 0)) as { run: { balls: Array<[number, number]> } };
    expect(saved.run.balls.some(([c]) => c === CLS_MINI)).toBe(false);
  });
});

describe('Drill', () => {
  it('a frame bounce arms it with drillDepth', () => {
    const g = openGame(20, 20, []);
    g.balls.add(CLS_DRILL, 1, 10.5, { sx: -1, sy: 1, angleDeg: 20 }, 100);
    for (let s = 0; s < 30 && g.balls.sx[0] === -1; s++) stepBalls(g.balls, g.board, g.classStats, new RecSink(g.board));
    expect(g.balls.sx[0]).toBe(1);
    expect(g.balls.drillLeft[0]).toBe(DRILL_DEPTH_BASE);
  });

  it('passes through P pixels (each hit once, no bounce, no wear), turns back inside and backs out untouched', () => {
    const cells: Array<[number, number]> = [];
    for (let r = 0; r < 20; r++) for (let c = 8; c < 18; c++) cells.push([c, r]);
    const g = openGame(20, 20, cells);
    g.balls.add(CLS_DRILL, 7.5, 10.5, { sx: 1, sy: 1, angleDeg: 10 }, 100);
    g.balls.drillLeft[0] = DRILL_DEPTH_BASE;
    const sink = new RecSink(g.board);
    let maxX = 0;
    let wentBack = false;
    for (let s = 0; s < 400; s++) {
      stepBalls(g.balls, g.board, g.classStats, sink);
      maxX = Math.max(maxX, g.balls.x[0]!);
      if (g.balls.drillMode[0] === 2) wentBack = true;
      if (wentBack && g.balls.drillMode[0] === 0) break;
    }
    expect(sink.rescues).toBe(0);
    expect(wentBack).toBe(true);
    expect(g.balls.drillMode[0]).toBe(0);
    expect(maxX).toBeGreaterThan(8.5); // it went inside
    const drilled = sink.hits.filter((h) => h.kind === CLS_DRILL).map((h) => h.i);
    expect(drilled.length).toBeGreaterThan(0);
    expect(drilled.length).toBeLessThanOrEqual(DRILL_DEPTH_BASE);
    expect(new Set(drilled).size).toBe(drilled.length);
    expect(g.balls.x[0]).toBeLessThan(8); // backed out to the free side
    expect(g.board.overlapsSolid(g.balls.x[0]!, g.balls.y[0]!, g.classStats.half[CLS_DRILL]!)).toBe(false);
    // Turn-back counted as one bounce: wear 1 (the entry and passing cost nothing).
    expect(g.balls.hp[0]).toBe(99);
  });

  it('at high speed through a corner pocket it never leaves the board or gets rescued (many steps)', () => {
    const cells: Array<[number, number]> = [];
    for (let r = 0; r < 20; r++) for (let c = 0; c < 20; c++) if (c > 12 || r > 12) cells.push([c, r]);
    const g = openGame(20, 20, cells, 1e9);
    g.tree[nodeIndex('speed')] = TREE_NODES[nodeIndex('speed')]!.max;
    g.tree[nodeIndex('drillDepth')] = TREE_NODES[nodeIndex('drillDepth')]!.max;
    g.refreshDerived();
    g.setWear(false);
    const sink = new RecSink(g.board);
    for (let k = 0; k < 20; k++) g.balls.add(CLS_DRILL, 3 + k * 0.4, 3 + (k % 5), { sx: k % 2 ? 1 : -1, sy: 1, angleDeg: 15 + k * 3 }, 100);
    for (let s = 0; s < 6000; s++) {
      stepBalls(g.balls, g.board, g.classStats, sink);
      for (let b = 0; b < g.balls.count; b++) {
        const x = g.balls.x[b]!;
        const y = g.balls.y[b]!;
        expect(x > 0 && x < 20 && y > 0 && y < 20).toBe(true);
      }
    }
    expect(sink.rescues).toBe(0);
    expect(g.balls.count).toBe(20);
  });
});

describe('Seeker', () => {
  it('finds the nearest live pixel and turns toward it at most turnRate × dt per step until it hits it', () => {
    const g = openGame(40, 40, [[30, 30]]);
    const pool = g.balls;
    findSeekerTarget(pool, 0, g.board, 0, 0); // no ball needed for the search
    pool.add(CLS_SEEKER, 5.5, 20.5, { sx: 1, sy: -1, angleDeg: 45 }, 100);
    findSeekerTarget(pool, 0, g.board, 5.5, 20.5);
    expect(Number.isNaN(pool.tx[0])).toBe(true); // out of SEEKER_SEARCH_RADIUS
    pool.x[0] = 22.5;
    pool.y[0] = 25.5;
    findSeekerTarget(pool, 0, g.board, 22.5, 25.5);
    expect([pool.tx[0], pool.ty[0]]).toEqual([30.5, 30.5]);
    const sink = new RecSink(g.board);
    const maxTurn = (SEEKER_TURN_BASE_DEG * DEG * SEEKER_STEER_EVERY_STEPS) / STEP_HZ; // steers every SEEKER_STEER_EVERY_STEPS steps
    let heading = Math.atan2(pool.sy[0]! * pool.sin[0]!, pool.sx[0]! * pool.cos[0]!);
    for (let s = 0; s < 2000 && sink.hits.length === 0; s++) {
      g.classStats.tick = s;
      stepBalls(pool, g.board, g.classStats, sink);
      const h2 = Math.atan2(pool.sy[0]! * pool.sin[0]!, pool.sx[0]! * pool.cos[0]!);
      let d = Math.abs(h2 - heading);
      if (d > Math.PI) d = 2 * Math.PI - d;
      // At most maxTurn, or one jump across an axis band (2 × MIN_AXIS_ANGLE_DEG + maxTurn); frame bounces excluded.
      if (sink.hits.length === 0 && d < Math.PI / 2) expect(d).toBeLessThanOrEqual(2 * MIN_AXIS_ANGLE_DEG * DEG + maxTurn + 1e-9);
      heading = h2;
    }
    expect(sink.hits.map((h) => h.i)).toContain(30 * 40 + 30);
  });
});

describe('Midas', () => {
  it('direct Midas hits pay × midasCoinMult; damage 0.5 × basic', () => {
    const g = blockGame(1, 1e9);
    expect(g.classStats.damage[CLS_MIDAS]).toBeCloseTo(g.classStats.damage[CLS_BASIC]! * 0.5, 12);
    const i = 10 * 20 + 12;
    g.board.special?.fill(0);
    const c0 = g.coins;
    g.hitCell(i, 1, CLS_BASIC);
    const basic = g.coins - c0;
    const c1 = g.coins;
    g.hitCell(i, 1, CLS_MIDAS);
    expect(g.coins - c1).toBeCloseTo(basic * MIDAS_COIN_MULT_BASE, 9);
  });
});

// ------------------------------------------------------------------ gate fixes

describe('gate fixes (classes)', () => {
  it('minis never exceed MAX_MINIS alive, so paid Summons stay possible', () => {
    const g = blockGame(tierOfLevel(5));
    g.tree[nodeIndex('splitterUnlock')] = 1;
    g.refreshDerived();
    g.startRun();
    g.owned[CLS_MINI] = MAX_MINIS; // as if MAX_MINIS minis were alive
    g.onSplit(0, 3.5, 10.5);
    g.step();
    expect(g.events.splits).toBe(0);
    g.owned[CLS_MINI] = MAX_MINIS - 1;
    g.onSplit(0, 3.5, 10.5);
    g.onSplit(0, 3.5, 10.5);
    g.step();
    expect(g.events.splits).toBe(1);
    expect(MAX_MINIS).toBeLessThan(MAX_BALLS);
  });

  it('no fail while a pixel still burns (it may earn a ball); fail once the burns are out', () => {
    const g = blockGame(tierOfLevel(5), 1e9);
    g.run.freeLeft = 0;
    g.coins = 0;
    g.burn.ignite(10 * 20 + 12, 1);
    g.step();
    expect(g.runPhase).toBe('playing');
    for (let s = 0; s < BURN_TICKS * BURN_TICK_S * STEP_HZ + 2; s++) g.step();
    expect(g.burn.count).toBe(0);
    expect(g.runPhase).toBe('fail-banner');
  });

  it('a drilling ball that meets the frame inside pixels only flips: it stays put that sub-step, nothing skipped', () => {
    const cells: Array<[number, number]> = [];
    for (let r = 0; r < 20; r++) for (let c = 14; c < 20; c++) cells.push([c, r]);
    const g = openGame(20, 20, cells);
    g.tree[nodeIndex('drillDepth')] = TREE_NODES[nodeIndex('drillDepth')]!.max;
    g.refreshDerived();
    g.balls.add(CLS_DRILL, 13.5, 10.5, { sx: 1, sy: 1, angleDeg: 10 }, 100);
    g.balls.drillLeft[0] = g.derived.drillDepth;
    const sink = new RecSink(g.board);
    let flipped = false;
    for (let s = 0; s < 400 && !flipped; s++) {
      const x0 = g.balls.x[0]!;
      const y0 = g.balls.y[0]!;
      stepBalls(g.balls, g.board, g.classStats, sink);
      if (g.balls.sx[0] === -1 && g.balls.drillMode[0] === 1) {
        flipped = true;
        // The frame flip happened inside pixels: x did not pass the frame, and the ball is still in the board.
        expect(g.balls.x[0]! + g.classStats.half[CLS_DRILL]!).toBeLessThanOrEqual(20);
        expect(Math.abs(g.balls.y[0]! - y0)).toBeLessThan(0.5);
        expect(g.balls.x[0]).toBeGreaterThan(x0 - 0.5);
      }
    }
    expect(flipped).toBe(true);
    expect(sink.rescues).toBe(0);
  });
});

describe('physics soak (every class, minis, max speeds, specials, splash, burns)', () => {
  it('10k steps: every ball stays inside the board, no rescues, never more than MAX_BALLS', () => {
    const g = new Game(loadLevelPictures());
    g.setSeed(7);
    g.setTier(tierOfLevel(10) + 1); // bomb pixels exist from level 2
    for (let i = 0; i < TREE_NODES.length; i++) if (TREE_NODES[i]!.id !== 'root') g.tree[i] = TREE_NODES[i]!.max;
    g.refreshDerived();
    g.startRun();
    g.setWear(false);
    // Breakable pixels: low HP so pixels (incl. bomb pixels) keep breaking and chaining.
    const hp = g.board.hp;
    for (let i = 0; i < hp.length; i++) if (hp[i]! > 0) hp[i] = g.derived.damage * (1 + (i % 7));
    g.coins = 1e300;
    for (let k = 0; k < 280; k++) {
      const c = BUYABLE_CLASSES[k % BUYABLE_CLASSES.length]!;
      g.buyBall(CLASS_NAMES[c]!);
    }
    for (let b = 0; b < g.balls.count; b++) if (g.balls.cls[b] === CLS_BOUNCY) g.balls.speedMult[b] = g.derived.bouncyCap;
    const w = g.board.width;
    const h = g.board.height;
    let minisSeen = 0;
    let burnsSeen = 0;
    for (let s = 0; s < 10000 && g.runPhase === 'playing'; s++) {
      g.step();
      expect(g.balls.count).toBeLessThanOrEqual(MAX_BALLS);
      if (s % 50 === 0) {
        for (let b = 0; b < g.balls.count; b++) {
          const x = g.balls.x[b]!;
          const y = g.balls.y[b]!;
          expect(x > 0 && x < w && y > 0 && y < h, `ball ${b} cls ${g.balls.cls[b]} at ${x},${y}`).toBe(true);
        }
        minisSeen = Math.max(minisSeen, g.ballsAlive.mini);
        burnsSeen = Math.max(burnsSeen, g.burn.count);
      }
    }
    expect(g.events.rescues).toBe(0);
    expect(g.events.splits).toBeGreaterThan(0);
    expect(minisSeen).toBeGreaterThan(0);
    expect(burnsSeen).toBeGreaterThan(0);
  });
});
