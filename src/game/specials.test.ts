// [LOGIC B] Special pixels (phase 4 §2).
import { describe, expect, it } from 'vitest';
import {
  GOLD_COIN_MULT,
  MAX_BALLS,
  SPECIAL_CHANCE_LEVELS,
  SPECIAL_MIN_COUNT,
  SPECIAL_SHARE,
  SPECIAL_START_CLEAR,
  TREE_NODES,
} from '../config/balance';
import { Board } from './board';
import { botTurn, makeBotAction } from './bot';
import { CLS_BASIC, pixelCoins } from './economy';
import { Game } from './game';
import { loadLevelPictures } from './levels';
import { applySave, parseSave, saveToJson } from './save';
import {
  BlastQueue,
  placeSpecials,
  specialCount,
  specialCounts,
  type SpecialShares,
  SPECIAL_BALL,
  SPECIAL_BOMB,
  SPECIAL_FX_CAPACITY,
  SPECIAL_GOLD,
  SPECIAL_NONE,
  specialCandidate,
} from './specials';
import { makeGame } from './testing';
import { computeDerived, freshTreeLevels, makeDerived, nodeIndex } from './tree';

const all = loadLevelPictures();

function countKinds(b: Board): [number, number, number] {
  let ball = 0;
  let gold = 0;
  let bomb = 0;
  for (let i = 0; i < b.special.length; i++) {
    const k = b.special[i];
    if (k === SPECIAL_BALL) ball++;
    else if (k === SPECIAL_GOLD) gold++;
    else if (k === SPECIAL_BOMB) bomb++;
  }
  return [ball, gold, bomb];
}

/** Tier-1 game on a 20 × 20 frame with a solid block (no specials placed by hand yet). */
function blockGame(hp = 10): Game {
  const px: Array<[number, number]> = [];
  for (let r = 1; r < 18; r++) for (let c = 10; c < 19; c++) px.push([c, r]);
  const g = makeGame(20, 20, 3, 10, px, hp);
  g.setTier(1);
  g.setWear(false);
  g.board.special.fill(SPECIAL_NONE);
  return g;
}

/** Derived stats (shares) for the given tree levels by node id. */
function sharesFor(levels: Record<string, number>): SpecialShares {
  const t = freshTreeLevels();
  for (const [id, lv] of Object.entries(levels)) t[nodeIndex(id)] = lv;
  return computeDerived(t, makeDerived());
}
const LOCKED = sharesFor({});
const BASE = sharesFor({ goldPixelUnlock: 1, ballPixelUnlock: 1, bombPixelUnlock: 1 });
const MAX = sharesFor({
  goldPixelUnlock: 1,
  ballPixelUnlock: 1,
  bombPixelUnlock: 1,
  goldPixelChance: SPECIAL_CHANCE_LEVELS,
  ballPixelChance: SPECIAL_CHANCE_LEVELS,
  bombPixelChance: SPECIAL_CHANCE_LEVELS,
});

/** Sets tree levels on a game (by id) and refreshes its derived stats. */
function setLevels(g: Game, levels: Record<string, number>): void {
  for (const [id, lv] of Object.entries(levels)) g.tree[nodeIndex(id)] = lv;
  g.refreshDerived();
}
const ALL_UNLOCKED = { goldPixelUnlock: 1, ballPixelUnlock: 1, bombPixelUnlock: 1 };

describe('counts per tree level (phase 4c §8)', () => {
  it('shares: 0 while locked; base at Unlock; + perLevel per Chance level; max = gold 0.8%, ball 0.4%, bomb 1.5%', () => {
    expect([LOCKED.goldPixelShare, LOCKED.ballPixelShare, LOCKED.bombPixelShare]).toEqual([0, 0, 0]);
    // A Chance level without the Unlock gives nothing (cannot happen in play; a bad save must not leak specials).
    const chanceOnly = sharesFor({ goldPixelChance: 3, ballPixelChance: 3, bombPixelChance: 3 });
    expect([chanceOnly.goldPixelShare, chanceOnly.ballPixelShare, chanceOnly.bombPixelShare]).toEqual([0, 0, 0]);
    expect([BASE.goldPixelShare, BASE.ballPixelShare, BASE.bombPixelShare]).toEqual([0.003, 0.0015, 0.005]);
    expect(sharesFor({ goldPixelUnlock: 1, goldPixelChance: 1 }).goldPixelShare).toBe(0.004);
    expect(sharesFor({ ballPixelUnlock: 1, ballPixelChance: 1 }).ballPixelShare).toBe(0.002);
    expect(sharesFor({ bombPixelUnlock: 1, bombPixelChance: 1 }).bombPixelShare).toBe(0.007);
    expect([MAX.goldPixelShare, MAX.ballPixelShare, MAX.bombPixelShare]).toEqual([0.008, 0.004, 0.015]);
    expect(SPECIAL_SHARE.gold.base + SPECIAL_SHARE.gold.perLevel * SPECIAL_CHANCE_LEVELS).toBeCloseTo(0.008, 12);
  });

  it('the six nodes: Unlocks under Coin Value / Extra Ball / Bomb at Levels 1 / 2 / 3, Chance nodes 5 levels', () => {
    const def = (id: string) => TREE_NODES.find((n) => n.id === id)!;
    expect([def('goldPixelUnlock').parent, def('goldPixelUnlock').minLevel, def('goldPixelUnlock').max]).toEqual(['coinValue', 1, 1]);
    expect([def('ballPixelUnlock').parent, def('ballPixelUnlock').minLevel, def('ballPixelUnlock').max]).toEqual(['extraBall', 2, 1]);
    expect([def('bombPixelUnlock').parent, def('bombPixelUnlock').minLevel, def('bombPixelUnlock').max]).toEqual(['bombUnlock', 3, 1]);
    for (const k of ['gold', 'ball', 'bomb']) {
      expect(def(`${k}PixelChance`).parent).toBe(`${k}PixelUnlock`);
      expect(def(`${k}PixelChance`).max).toBe(5);
    }
  });

  it('specialCount: 0 when locked, at least 1 when unlocked, else round(share × pixels)', () => {
    expect(specialCount(0, 5000)).toBe(0);
    expect(specialCount(0.0015, 100)).toBe(SPECIAL_MIN_COUNT);
    expect(specialCount(0.003, 2000)).toBe(6);
    expect(specialCount(0.015, 2000)).toBe(30);
    expect(specialCount(0.003, 0)).toBe(0);
  });

  it('every picture, tutorial included: none while locked; ≥ 1 of each at base; counts grow with the Chance levels', () => {
    for (const pic of all) {
      const b = new Board(pic);
      for (const tier of pic.id === 'p0' ? [0] : [1, 4, 7, 30]) {
        expect(placeSpecials(b, tier, LOCKED)).toBe(0);
        expect(countKinds(b)).toEqual([0, 0, 0]);
        placeSpecials(b, tier, BASE);
        const base = countKinds(b);
        const want = specialCounts(pic.pixelCount, BASE, { ball: 0, gold: 0, bomb: 0 });
        expect(base).toEqual([want.ball, want.gold, want.bomb]);
        for (const n of base) expect(n).toBeGreaterThanOrEqual(1);
        placeSpecials(b, tier, MAX);
        const max = countKinds(b);
        const wantMax = specialCounts(pic.pixelCount, MAX, { ball: 0, gold: 0, bomb: 0 });
        expect(max).toEqual([wantMax.ball, wantMax.gold, wantMax.bomb]);
        for (let k = 0; k < 3; k++) expect(max[k]).toBeGreaterThanOrEqual(base[k]!);
        // all three at max stay a small share of the picture (≈ 2.7%, + the 1-pixel minimums on tiny pictures)
        expect(max[0]! + max[1]! + max[2]!).toBeLessThanOrEqual(Math.max(3, Math.ceil(0.028 * pic.pixelCount)));
      }
    }
  });

  it('only the unlocked kinds appear', () => {
    const pic = all.find((p) => p.id !== 'p0')!;
    const b = new Board(pic);
    placeSpecials(b, 1, sharesFor({ goldPixelUnlock: 1 }));
    const [ball, gold, bomb] = countKinds(b);
    expect([ball, bomb]).toEqual([0, 0]);
    expect(gold).toBeGreaterThanOrEqual(1);
  });
});

describe('placement', () => {
  it('is deterministic per (mapId, tier, tree levels) and independent of the game state', () => {
    for (const pic of all) {
      const a = new Board(pic);
      const b = new Board(pic);
      for (const tier of [0, 1, 4, 7, 30]) {
        for (const sh of [BASE, MAX]) {
          placeSpecials(a, tier, sh);
          placeSpecials(b, tier, sh);
          expect(Array.from(a.special)).toEqual(Array.from(b.special));
        }
      }
    }
    const b = new Board(all[1]!);
    placeSpecials(b, 1, BASE);
    const t1 = Array.from(b.special);
    placeSpecials(b, 2, BASE);
    expect(Array.from(b.special)).not.toEqual(t1);
    placeSpecials(b, 1, MAX);
    expect(Array.from(b.special)).not.toEqual(t1);
    placeSpecials(b, 1, BASE);
    expect(Array.from(b.special)).toEqual(t1);
  });

  it('only on pixels, never on the outer ring, never near the start cell', () => {
    for (const pic of all) {
      const b = new Board(pic);
      for (const tier of [0, 4, 31]) {
        placeSpecials(b, tier, MAX);
        for (let i = 0; i < b.special.length; i++) {
          if (b.special[i] === SPECIAL_NONE) continue;
          const c = i % b.width;
          const r = (i / b.width) | 0;
          expect(specialCandidate(b, c, r)).toBe(true);
          expect(b.maxHp[i]).toBeGreaterThan(0);
          expect(Math.max(Math.abs(c - pic.startCol), Math.abs(r - pic.startRow))).toBeGreaterThan(SPECIAL_START_CLEAR);
        }
      }
    }
  });

  it('a fresh game (no unlocks) has no special pixels, tutorial and tier 4 alike', () => {
    const g = new Game(all);
    expect(g.tier).toBe(0);
    expect(g.board.special.every((k) => k === SPECIAL_NONE)).toBe(true);
    g.setTier(4);
    expect(g.board.special.every((k) => k === SPECIAL_NONE)).toBe(true);
  });

  it('every run start places them from the tree; a reload of a run in progress recomputes them (broken ones stay gone)', () => {
    const g = new Game(all);
    g.setWeakOpening(false);
    setLevels(g, { ...ALL_UNLOCKED, goldPixelChance: 2 });
    g.setTier(4);
    const placed = Array.from(g.board.special);
    expect(placed.some((k) => k !== SPECIAL_NONE)).toBe(true);
    const i = placed.findIndex((k) => k === SPECIAL_GOLD);
    g.summon();
    g.hitCell(i, 1e15, 0);
    expect(g.board.special[i]).toBe(SPECIAL_NONE);
    const h = new Game(all);
    applySave(h, parseSave(saveToJson(g, 0)).data!);
    expect(h.runPhase).toBe('playing');
    expect(h.board.hp[i]).toBe(0);
    for (let k = 0; k < placed.length; k++) if (k !== i && h.board.hp[k]! > 0) expect(h.board.special[k]).toBe(placed[k]);
  });

  it('old saves (no special nodes in the tree) load with all three kinds locked; nothing granted', () => {
    const g = new Game(all);
    setLevels(g, ALL_UNLOCKED);
    g.setTier(10);
    const json = JSON.parse(saveToJson(g, 0)) as { tree: Record<string, number> };
    for (const id of Object.keys(json.tree)) if (/Pixel/.test(id)) delete json.tree[id];
    const h = new Game(all);
    applySave(h, parseSave(JSON.stringify(json)).data!);
    expect(h.tier).toBe(10);
    for (const id of ['goldPixelUnlock', 'goldPixelChance', 'ballPixelUnlock', 'ballPixelChance', 'bombPixelUnlock', 'bombPixelChance']) {
      expect(h.tree[nodeIndex(id)]).toBe(0);
    }
    expect([h.derived.goldPixelShare, h.derived.ballPixelShare, h.derived.bombPixelShare]).toEqual([0, 0, 0]);
    expect(h.board.special.every((k) => k === SPECIAL_NONE)).toBe(true);
    // and a save with the nodes keeps them
    const k = new Game(all);
    applySave(k, parseSave(saveToJson(g, 0)).data!);
    expect(k.tree[nodeIndex('bombPixelUnlock')]).toBe(1);
    expect(k.board.special.some((x) => x !== SPECIAL_NONE)).toBe(true);
  });

  it('debugUnlockSpecials (?specials=1) owns the three Unlocks and places them on the live pixels now', () => {
    const g = new Game(all);
    g.setTier(4);
    expect(g.board.special.every((k) => k === SPECIAL_NONE)).toBe(true);
    const n = g.debugUnlockSpecials();
    expect(n).toBeGreaterThan(0);
    expect(countKinds(g.board).every((k) => k >= 1)).toBe(true);
    for (const id of ['goldPixelUnlock', 'ballPixelUnlock', 'bombPixelUnlock']) expect(g.tree[nodeIndex(id)]).toBe(1);
    g.setTier(4); // and every later run start places them too
    expect(countKinds(g.board).every((k) => k >= 1)).toBe(true);
  });

  it('the bots and sim stay deterministic with specials (same seed, same result)', () => {
    const run = (): number[] => {
      const g = new Game(all);
      setLevels(g, ALL_UNLOCKED);
      g.setTier(4);
      const a = makeBotAction();
      let t = 0;
      while (g.tier < 6 && t < 120 * 60 * 15) {
        if (t % 60 === 0 || g.runPhase === 'summary') botTurn(g, a);
        g.step();
        t++;
      }
      return [g.tier, g.skillPoints, g.stats.runs, g.steps, g.specialFx.head, g.stats.coinsEarned];
    };
    const r = run();
    expect(r[4]).toBeGreaterThan(0);
    expect(run()).toEqual(r);
  });
});

describe('gold pixel', () => {
  it('pays GOLD_COIN_MULT × its coins; the "+X" pop-up shows that; special effect written', () => {
    const g = blockGame();
    const i = 5 * 20 + 14;
    g.board.special[i] = SPECIAL_GOLD;
    const c0 = g.coins;
    g.hitCell(i, 1e9, 0);
    const expected = pixelCoins(g.board.maxHp[i]!, g.derived.coinMult) * GOLD_COIN_MULT;
    expect(g.coins - c0).toBeCloseTo(expected, 6);
    expect(g.coinFx.amount[(g.coinFx.head - 1) % 128]).toBeCloseTo(expected, 6);
    expect(g.specialFx.head).toBe(1);
    expect(g.specialFx.kind[0]).toBe(SPECIAL_GOLD);
    expect(g.specialFx.x[0]).toBe(14.5);
    expect(g.specialFx.y[0]).toBe(5.5);
    expect(g.board.special[i]).toBe(SPECIAL_NONE);
  });

  it('partial hits also pay × GOLD_COIN_MULT', () => {
    const g = blockGame(10);
    const i = 5 * 20 + 14;
    const j = 6 * 20 + 14;
    g.board.special[i] = SPECIAL_GOLD;
    const c0 = g.coins;
    g.hitCell(i, 1, 0);
    const gold = g.coins - c0;
    g.hitCell(j, 1, 0);
    const plain = g.coins - c0 - gold;
    expect(gold).toBeCloseTo(plain * GOLD_COIN_MULT, 9);
  });
});

describe('ball pixel', () => {
  it('spawns one free Basic ball at the cell after the physics; no price, no coins spent', () => {
    const g = blockGame();
    g.summon();
    const i = 5 * 20 + 10;
    g.board.special[i] = SPECIAL_BALL;
    const bought = g.stats.ballsBought;
    const coins = g.coins;
    g.hitCell(i, 1e9, 0);
    expect(g.totalBalls).toBe(1); // queued, not inside the physics loop
    g.step();
    expect(g.totalBalls).toBe(2);
    expect(g.ballsAlive.basic).toBe(2);
    expect(g.balls.cls[1]).toBe(CLS_BASIC);
    expect(g.balls.hp[1]).toBe(g.newBallHp);
    expect(Math.abs(g.balls.x[1]! - 10.5)).toBeLessThan(0.2);
    expect(Math.abs(g.balls.y[1]! - 5.5)).toBeLessThan(0.2);
    expect(g.stats.ballsBought).toBe(bought);
    expect(g.run.boughtBasic).toBe(0);
    expect(g.coins).toBeGreaterThanOrEqual(coins);
    expect(g.specialBallsSpawned).toBe(1);
    expect(g.specialFx.kind[0]).toBe(SPECIAL_BALL);
  });

  it('counts toward MAX_BALLS: no spawn when full', () => {
    const g = blockGame();
    g.setBallCounts(MAX_BALLS, 0);
    const i = 5 * 20 + 10;
    g.board.special[i] = SPECIAL_BALL;
    g.hitCell(i, 1e9, 0);
    g.step();
    expect(g.totalBalls).toBeLessThanOrEqual(MAX_BALLS);
    expect(g.specialBallsSpawned).toBe(0);
  });

  it('a ball pixel broken by the collapse also spawns (while playing)', () => {
    const g = blockGame(1);
    g.summon();
    const hp = g.board.hp;
    let kept = 0;
    let last = -1;
    for (let i = 0; i < hp.length; i++) {
      if (!(hp[i]! > 0)) continue;
      if (kept < g.board.collapseAt && i % 20 >= 10 && i % 20 < 19 && i < 18 * 20) {
        kept++;
        last = i;
      } else hp[i] = 0;
    }
    g.board.loadHp(Float64Array.from(hp));
    g.board.special[last] = SPECIAL_BALL;
    expect(g.collapsing).toBe(true);
    let n = 0;
    while (g.board.hp[last]! > 0 && n < 10000) {
      g.step();
      n++;
    }
    if (g.runPhase === 'playing') expect(g.specialBallsSpawned).toBe(1);
    expect(g.specialFx.head).toBe(1);
  });
});

describe('bomb pixel', () => {
  it("deals the breaking hit's damage to its 8 neighbours", () => {
    const g = blockGame(100);
    const c = 14;
    const r = 8;
    const i = r * 20 + c;
    g.board.special[i] = SPECIAL_BOMB;
    const max = g.board.maxHp[i]!;
    const d = 0.3 * max;
    g.board.hp[i] = d / 2;
    g.hitCell(i, d, 0);
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const j = (r + dr) * 20 + c + dc;
        if (j === i) expect(g.board.hp[j]).toBe(0);
        else expect(g.board.hp[j]).toBeCloseTo(max - d, 9);
      }
    }
    expect(g.board.hp[(r + 2) * 20 + c]).toBe(max);
    expect(g.specialFx.kind[0]).toBe(SPECIAL_BOMB);
  });

  it('chains into other bomb pixels it breaks', () => {
    const g = blockGame(5);
    const a = 8 * 20 + 12;
    const b = 8 * 20 + 13;
    g.board.special[a] = SPECIAL_BOMB;
    g.board.special[b] = SPECIAL_BOMB;
    const max = g.board.maxHp[a]!;
    g.hitCell(a, max, 0); // breaks a; a's blast breaks b; b's blast breaks b's neighbours
    expect(g.board.hp[b]).toBe(0);
    expect(g.board.hp[8 * 20 + 14]).toBe(0); // only a neighbour of b
    expect(g.board.hp[8 * 20 + 15]).toBe(max);
    expect(g.specialFx.head).toBe(2);
  });

  it('a whole board of bomb pixels chains to the end without recursion or overflow', () => {
    const g = blockGame(1);
    g.summon();
    for (let i = 0; i < g.board.special.length; i++) if (g.board.hp[i]! > 0) g.board.special[i] = SPECIAL_BOMB;
    const start = 8 * 20 + 14;
    g.hitCell(start, g.board.maxHp[start]!, 0);
    expect(g.pixelsLeft).toBe(20); // only the separate filler row (row 19) is left
    expect(g.specialFx.head).toBe(17 * 9);
    expect(g.specialFx.head).toBeGreaterThan(SPECIAL_FX_CAPACITY);
  });

  it('BlastQueue is a bounded FIFO', () => {
    const q = new BlastQueue(2);
    expect(q.push(1, 1)).toBe(true);
    expect(q.push(2, 1)).toBe(true);
    expect(q.push(3, 1)).toBe(false);
    expect(q.peekCell()).toBe(1);
    q.pop();
    expect(q.peekCell()).toBe(2);
    q.pop();
    expect(q.size).toBe(0);
  });
});

describe('ball pixel on the clearing step (edge case)', () => {
  it('spawns nothing, does not crash, and no queued spawn leaks into the next run', () => {
    const g = blockGame();
    g.summon();
    const live: number[] = [];
    for (let i = 0; i < g.board.hp.length; i++) if (g.board.hp[i]! > 0) live.push(i);
    const last = live.pop()!;
    for (const i of live) g.hitCell(i, 1e15, 0);
    g.board.special[last] = SPECIAL_BALL;
    const balls = g.totalBalls;
    g.hitCell(last, 1e15, 0); // clears the picture: won-banner, spawn queued
    expect(g.runPhase).toBe('won-banner');
    let n = 0;
    while (g.runPhase !== 'summary' && n < 10000) {
      g.step();
      n++;
    }
    expect(g.specialBallsSpawned).toBe(0);
    expect(g.totalBalls).toBe(0);
    expect(balls).toBe(1);
    g.startRun();
    for (let k = 0; k < 10; k++) g.step();
    expect(g.totalBalls).toBe(0);
    expect(g.specialBallsSpawned).toBe(0);
  });

  it('queued then a fresh run starts before the next step: nothing leaks', () => {
    const g = blockGame();
    g.summon();
    const i = 5 * 20 + 10;
    g.board.special[i] = SPECIAL_BALL;
    g.hitCell(i, 1e15, 0);
    g.endRunNow();
    g.startRun();
    g.step();
    expect(g.totalBalls).toBe(0);
    expect(g.specialBallsSpawned).toBe(0);
  });
});
