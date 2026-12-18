// Phase 4b (docs/specs/phase4b-feel.md §2 + owner's bomb request): opening (timer since 2026-12-18), First Break node,
// Bomb starts on a full recharge.
import { describe, expect, it } from 'vitest';
import { FIRST_BREAK_MAX, OPENING_HP_FLOOR_FRAC, OPENING_S, TREE_NODES, TUTORIAL_BALL_HP } from '../config/balance';
import { Game } from './game';
import { loadLevelPictures } from './levels';
import { HIT_KIND_BOMB, HIT_KIND_BURN, HIT_KIND_SPLASH, STEP_S } from './physics';
import { applySave, parseSave, saveToJson } from './save';
import { makeGame } from './testing';
import { NODE_FIRST_BREAK, nodeIndex, openingSecondsAt } from './tree';

const MAX = TREE_NODES[NODE_FIRST_BREAK]!.max;
const all = loadLevelPictures();
const FLOOR = 10 * OPENING_HP_FLOOR_FRAC;

/** 12 × 12 game, pixels of HP 10 in column 8, opening on, fresh run. */
function openingGame(firstBreak = 0): Game {
  const px: Array<[number, number]> = [];
  for (let r = 0; r < 10; r++) px.push([8, r]);
  const g = makeGame(12, 12, 2, 5, px, 10);
  g.tree[NODE_FIRST_BREAK] = firstBreak;
  g.refreshDerived();
  g.setWeakOpening(true);
  g.startRun();
  return g;
}

const cell = (g: Game, c: number, r: number): number => r * g.board.width + c;

/** Steps until the opening is over (or `limit` steps); returns the steps taken. */
function stepUntilOpened(g: Game, limit: number): number {
  let n = 0;
  while (!g.run.opened && n < limit) {
    g.step();
    n++;
  }
  return n;
}

describe('First Break node', () => {
  it('is in the Ball branch under Power 1, OPENING_S at 0, exactly 0 at max, falling linearly', () => {
    const def = TREE_NODES[nodeIndex('firstBreak')]!;
    expect(def.parent).toBe('power');
    expect(def.parentLevel).toBe(1);
    expect(MAX).toBe(FIRST_BREAK_MAX);
    expect(OPENING_S).toBe(2.5);
    expect(openingSecondsAt(0)).toBe(OPENING_S);
    expect(openingSecondsAt(MAX)).toBe(0);
    for (let l = 1; l <= MAX; l++) {
      expect(openingSecondsAt(l)).toBeLessThan(openingSecondsAt(l - 1));
      expect(openingSecondsAt(l)).toBeCloseTo(OPENING_S * (1 - l / MAX), 9);
    }
  });

  it('game.openingSeconds follows the tree; at max a run starts opened', () => {
    expect(openingGame(0).openingSeconds).toBe(OPENING_S);
    expect(openingGame(0).run.openingLeft).toBe(OPENING_S);
    const m = openingGame(MAX);
    expect(m.openingSeconds).toBe(0);
    expect(m.run.opened).toBe(true);
    m.hitCell(cell(m, 8, 0), 1e12, 0);
    expect(m.board.hp[cell(m, 8, 0)]).toBe(0);
  });
});

describe('opening timer (run.openingLeft)', () => {
  it('every hit kind chips down to the HP floor but never breaks, crits included, repeated hits too', () => {
    const g = openingGame(0);
    expect(g.run.opened).toBe(false);
    g.critChance = 1; // every ball hit crits
    g.critMult = 4;
    const kinds = [0, 1, HIT_KIND_SPLASH, HIT_KIND_BURN, HIT_KIND_BOMB];
    kinds.forEach((k, r) => {
      const i = cell(g, 8, r);
      for (let n = 0; n < 5; n++) g.hitCell(i, 1e12, k);
      expect(g.board.hp[i], `kind ${k}`).toBeCloseTo(FLOOR, 9);
    });
    expect(g.run.opened).toBe(false);
    expect(g.pixelsLeft).toBe(g.pixelsTotal);
  });

  it('small hits are not changed above the floor', () => {
    const g = openingGame(0);
    const i = cell(g, 8, 0);
    g.hitCell(i, 0.5, 0);
    expect(g.board.hp[i]).toBeCloseTo(9.5, 9);
  });

  it('does not count down before the first ball; opens after ~OPENING_S real seconds at ×1, then the next hit breaks', () => {
    const g = openingGame(0);
    for (let k = 0; k < 600; k++) g.step();
    expect(g.run.openingLeft).toBe(OPENING_S);
    g.run.launched = true;
    const n = stepUntilOpened(g, 10_000);
    expect(Math.abs(n - OPENING_S / STEP_S)).toBeLessThanOrEqual(1);
    const i = cell(g, 8, 0);
    g.hitCell(i, 1e12, 0);
    expect(g.board.hp[i]).toBe(0);
    // A new run has its opening again.
    g.startRun();
    expect(g.run.openingLeft).toBe(OPENING_S);
  });

  it('counts real time: at ×5 auto speed it lasts 5 × the game steps', () => {
    const g = openingGame(0);
    g.run.launched = true;
    g.run.realSince = 200; // past the last auto speed-up
    expect(g.autoSpeed).toBe(5);
    const n = stepUntilOpened(g, 100_000);
    expect(Math.abs(n - (5 * OPENING_S) / STEP_S)).toBeLessThanOrEqual(1);
  });

  for (const speedUp of [false, true]) {
    it(`real play: no pixel breaks and no ball wears before the timer ends${speedUp ? ' (×5)' : ''}, then play is normal`, () => {
      const g = new Game(all);
      g.setTier(3);
      g.setCoins(1e9);
      for (let k = 0; k < 8; k++) g.summon();
      if (speedUp) g.run.realSince = 200;
      expect(g.run.opened).toBe(false);
      expect(g.classStats.wear).toBe(0);
      const hp0 = g.balls.hp[0]!;
      const limit = Math.ceil(((speedUp ? 5 : 1) * OPENING_S) / STEP_S) + 2;
      for (let k = 0; k < limit - 4; k++) g.step();
      expect(g.run.opened).toBe(false);
      expect(g.pixelsLeft).toBe(g.pixelsTotal);
      expect(g.stats.pixelsBroken).toBe(0);
      expect(g.balls.hp[0]).toBe(hp0);
      stepUntilOpened(g, 10);
      expect(g.run.opened).toBe(true);
      expect(g.classStats.wear).toBe(1);
      for (let k = 0; k < 1200 && g.stats.pixelsBroken === 0; k++) g.step();
      expect(g.stats.pixelsBroken).toBeGreaterThan(0);
    });
  }

  it('chips are visible: real hits during the opening lower pixel HP', () => {
    const g = new Game(all);
    g.setTier(3);
    g.setCoins(1e9);
    for (let k = 0; k < 8; k++) g.summon();
    const before = Float64Array.from(g.board.hp);
    for (let k = 0; k < 250; k++) g.step();
    let chipped = 0;
    for (let i = 0; i < before.length; i++) {
      if (g.board.hp[i]! < before[i]! - 1e-9) {
        chipped++;
        expect(g.board.hp[i]!).toBeGreaterThanOrEqual(g.board.maxHp[i]! * OPENING_HP_FLOOR_FRAC - 1e-9);
      }
    }
    expect(chipped).toBeGreaterThan(0);
  });

  it('tutorial: the first ball does not wear during the opening', () => {
    const g = new Game(all);
    expect(g.tier).toBe(0);
    expect(g.run.opened).toBe(false);
    g.summon();
    stepUntilOpened(g, 10_000);
    expect(g.totalBalls).toBe(1);
    expect(g.balls.hp[0]).toBe(TUTORIAL_BALL_HP);
    g.setTier(3);
    expect(g.run.opened).toBe(false);
  });

  it('save: run.openingLeft round-trips with wear off; a saved run without it loads opened with wear on', () => {
    const g = new Game(all);
    g.setTier(1);
    g.summon();
    for (let k = 0; k < 60; k++) g.step();
    const left = g.run.openingLeft;
    expect(left).toBeGreaterThan(0);
    expect(left).toBeLessThan(OPENING_S);
    const raw = saveToJson(g, 0);
    const a = new Game(all);
    applySave(a, parseSave(raw).data!);
    expect(a.runPhase).toBe('playing');
    expect(a.run.openingLeft).toBeCloseTo(left, 9);
    expect(a.classStats.wear).toBe(0);

    const o = JSON.parse(raw);
    delete o.run.openingLeft;
    o.run.opened = false; // the old phase 4b flag is ignored
    const b = new Game(all);
    applySave(b, parseSave(JSON.stringify(o)).data!);
    expect(b.runPhase).toBe('playing');
    expect(b.run.opened).toBe(true);
    expect(b.classStats.wear).toBe(1);

    stepUntilOpened(g, 10_000);
    const c = new Game(all);
    applySave(c, parseSave(saveToJson(g, 0)).data!);
    expect(c.run.opened).toBe(true);
    expect(c.classStats.wear).toBe(1);
  });
});

describe('Bomb starts each run on a full recharge (phase 4b, owner)', () => {
  function bombGame(): Game {
    const g = new Game(all);
    g.setTier(1);
    g.tree[nodeIndex('power')] = 1;
    g.tree[nodeIndex('bombUnlock')] = 1;
    g.tree[nodeIndex('recharge')] = 3;
    g.refreshDerived();
    g.startRun();
    return g;
  }

  it('starts full (after Recharge) and does not tick before the first ball', () => {
    const g = bombGame();
    expect(g.bombState).toBe('cooling');
    expect(g.bomb.cooldown).toBe(g.derived.bombCooldown);
    expect(g.bomb.cooldownTotal).toBe(g.derived.bombCooldown);
    for (let k = 0; k < 600; k++) g.step();
    expect(g.bomb.cooldown).toBe(g.derived.bombCooldown);
  });

  it('counts down from the first ball and auto-fires when it reaches 0 with a ball alive', () => {
    const g = bombGame();
    g.setWear(false);
    g.summon();
    const full = g.derived.bombCooldown;
    const steps = Math.round(full * 120);
    for (let k = 0; k < steps - 2; k++) g.step();
    expect(g.stats.bombsLaunched).toBe(0);
    expect(g.bomb.cooldown).toBeGreaterThan(0);
    for (let k = 0; k < 4 && g.stats.bombsLaunched === 0; k++) g.step();
    expect(g.stats.bombsLaunched).toBe(1);
  });

  it('a reload of a run whose first ball never launched starts full; a launched run keeps its remaining cooldown', () => {
    const g = bombGame();
    g.bomb.cooldown = 2;
    const a = new Game(all);
    applySave(a, parseSave(saveToJson(g, 0)).data!);
    expect(a.run.launched).toBe(false);
    expect(a.bomb.cooldown).toBe(a.derived.bombCooldown);

    g.summon();
    g.bomb.cooldown = 2;
    const b = new Game(all);
    applySave(b, parseSave(saveToJson(g, 0)).data!);
    expect(b.run.launched).toBe(true);
    expect(b.bomb.cooldown).toBe(2);
  });
});
