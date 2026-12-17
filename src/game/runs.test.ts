import { describe, expect, it } from 'vitest';
import {
  LAST_BOMB_GRACE_S,
  MAP_FINAL_TIER_HP_MULT,
  MAPS,
  MAX_TIER,
  OUT_OF_BALLS_BANNER_S,
  STEP_HZ,
  TIER_HP_BASE,
  TIER_HP_GROWTH,
  TIER_HP_LATE_FROM,
  TIER_HP_LATE_GROWTH,
} from '../config/balance';
import { botTurn, cheapestNode, makeBotAction, runBotTurn, treeBot } from './bot';
import { CLS_BASIC, CLS_HEAVY } from './economy';
import { BREAK_FX_CAPACITY, Game } from './game';
import { loadLevelPictures } from './levels';
import { loadPicture } from './picture';
import { makeGame, makePictureDef } from './testing';
import { budget, mapIdForTier, mapIndexForTier } from './tiers';
import { NODE_BOMB_UNLOCK, NODE_COUNT, NODE_POWER, NODE_ROOT, nextNodeCost, nodeIndex, nodeState } from './tree';

const all = loadLevelPictures();

/** A game on tier `tier` with a solid block of pixels on the right (far from collapse). */
function blockGame(tier = 1, hp = 1000): Game {
  const px: Array<[number, number]> = [];
  for (let r = 0; r < 19; r++) for (let c = 12; c < 20; c++) px.push([c, r]);
  const g = makeGame(20, 20, 3, 10, px, hp);
  g.setTier(tier);
  return g;
}

/** An empty 8 × 8 frame with one far pixel in a corner pocket (so pixels are left but unreachable for a ball bouncing elsewhere). */
function emptyGame(tier = 1): Game {
  const g = new Game(loadPicture(makePictureDef(8, 8, 4, 4, [[0, 0], [7, 7], [0, 7], [7, 0]], 1)));
  g.setTier(tier);
  return g;
}

function stepN(g: Game, n: number): void {
  for (let i = 0; i < n; i++) g.step();
}

describe('ball wear (criteria 4, 5)', () => {
  it('a ball with HP 3 bouncing only between frame walls is removed after exactly 3 bounces', () => {
    const g = makeGame(30, 30, 1, 1); // empty frame: only wall bounces
    g.setTier(1);
    g.board.hp.fill(0);
    g.board.recount();
    g.board.pixelsLeft = 0;
    // Horizontal-ish ball (10°) in the middle row: bounces between the left and right walls only for a while.
    g.balls.add(CLS_BASIC, 15, 15, { sx: 1, sy: -1, angleDeg: 10 }, 3);
    g.owned[CLS_BASIC] = 1;
    let bounces = 0;
    let lastSx = 1;
    let lastSy = -1;
    while (g.balls.count > 0 && g.steps < 100000) {
      g.step();
      if (g.balls.count > 0) {
        if (g.balls.sx[0] !== lastSx) bounces++;
        if (g.balls.sy[0] !== lastSy) bounces++;
        lastSx = g.balls.sx[0]!;
        lastSy = g.balls.sy[0]!;
      }
    }
    expect(g.balls.count).toBe(0);
    expect(bounces).toBe(2); // the 3rd bounce broke it
    expect(g.stats.ballsBroken).toBe(1);
    expect(g.events.ballsBroken).toBe(1);
    expect(g.ballsAlive.basic).toBe(0);
    const fx = g.ballBreakFx;
    expect(fx.head).toBe(1);
    expect(fx.cls[0]).toBe(CLS_BASIC);
    expect(fx.time[0]).toBeCloseTo(g.gameTime, 5);
  });

  it('one sub-step hitting 2 pixels costs exactly 1', () => {
    // Pixels at (8,4) and (8,5): a ball at y = 5.0 spans both rows.
    const g = makeGame(12, 12, 2, 2, [[8, 4], [8, 5]], 100);
    g.setTier(1);
    g.balls.add(CLS_BASIC, 8 - 0.26, 5.0, { sx: 1, sy: 1, angleDeg: 10 }, 60);
    g.step();
    expect(g.pixelHp(8, 4)).toBeLessThan(g.board.maxHp[4 * 12 + 8]!);
    expect(g.pixelHp(8, 5)).toBeLessThan(g.board.maxHp[5 * 12 + 8]!);
    expect(g.balls.hp[0]).toBe(59);
  });

  it('a heavy ball plowing through 3 pixels it breaks loses 3', () => {
    const g = makeGame(20, 12, 1, 1, [[8, 5], [9, 5], [10, 5]], 1);
    g.setTier(1);
    g.tree[NODE_POWER] = 20;
    g.refreshDerived();
    // HP 1 base scaled to the tier budget: make sure heavy damage breaks each in one hit.
    for (const c of [8, 9, 10]) g.board.hp[5 * 20 + c] = 0.5;
    g.balls.add(CLS_HEAVY, 7.5, 5.5, { sx: 1, sy: 1, angleDeg: 10 }, 60);
    // Exactly horizontal-ish: run until it passed column 10.
    let n = 0;
    while (g.balls.x[0]! < 11.6 && n < 200) {
      g.step();
      n++;
    }
    expect(g.pixelHp(8, 5) + g.pixelHp(9, 5) + g.pixelHp(10, 5)).toBe(0);
    expect(g.balls.hp[0]).toBe(57);
  });

  it('on tier 0 a ball bouncing 1,000 times keeps its full HP', () => {
    const g = blockGame(0, 1e6);
    expect(g.tier).toBe(0);
    g.summon();
    const hp = g.balls.hp[0]!;
    let flips = 0;
    let sx = g.balls.sx[0]!;
    let sy = g.balls.sy[0]!;
    while (flips < 1000 && g.steps < 120 * 3000) {
      g.step();
      if (g.balls.sx[0] !== sx) flips++;
      if (g.balls.sy[0] !== sy) flips++;
      sx = g.balls.sx[0]!;
      sy = g.balls.sy[0]!;
    }
    expect(flips).toBeGreaterThanOrEqual(1000);
    expect(g.balls.count).toBe(1);
    expect(g.balls.hp[0]).toBe(hp);
  });

  it('?wear=0 stops wear on any tier', () => {
    const g = blockGame(5);
    g.setWear(false);
    g.setBallCounts(3, 0);
    stepN(g, 120 * 60);
    expect(g.ballHpLeft().every((h) => h === g.derived.ballHp)).toBe(true);
  });

  it('the break-effect ring buffer wraps at 64 and the 300-ball count frees up', () => {
    const g = emptyGame(1);
    g.wallet = 0;
    g.run.freeLeft = 0;
    g.setBallCounts(100, 0);
    for (let i = 0; i < 100; i++) g.balls.hp[i] = 1;
    stepN(g, 120 * 20);
    expect(g.balls.count).toBe(0);
    expect(g.ballBreakFx.head).toBe(100);
    expect(g.ballBreakFx.head % BREAK_FX_CAPACITY).toBe(36);
    expect(g.stats.ballsBroken).toBe(100);
  });
});

describe('fail ("Out of balls") (criteria 10–14)', () => {
  /** Game on tier 1 where the last ball has just broken: no balls, no free balls, no coins. */
  function outOfBalls(bomb: 'locked' | 'ready' | 'cooling'): Game {
    const g = blockGame(1);
    if (bomb !== 'locked') {
      g.tree[NODE_POWER] = 1;
      g.tree[NODE_BOMB_UNLOCK] = 1;
      g.refreshDerived();
      if (bomb === 'cooling') g.bomb.startCooldown(20);
    }
    g.run.freeLeft = 0;
    g.run.earned = 123;
    g.wallet = 1;
    return g;
  }

  it('Bomb locked: fails in that step, banner 1.5 s, then summary with bank + earned, tier unchanged', () => {
    const g = outOfBalls('locked');
    g.step();
    expect(g.runPhase).toBe('fail-banner');
    expect(g.run.won).toBe(false);
    let n = 0;
    while (g.runPhase === 'fail-banner') {
      g.step();
      n++;
    }
    expect(Math.abs(n - OUT_OF_BALLS_BANNER_S * STEP_HZ)).toBeLessThanOrEqual(1);
    expect(g.runPhase).toBe('summary');
    expect(g.bank).toBe(123);
    expect(g.tier).toBe(1);
    expect(g.stats.runsFailed).toBe(1);
    expect(g.events.runEnds).toBe(1);
  });

  it('Bomb recharging: immediate fail', () => {
    const g = outOfBalls('cooling');
    g.step();
    expect(g.runPhase).toBe('fail-banner');
  });

  it('Bomb ready: 5.0 s of "last bomb" grace (± 1 step), then fail', () => {
    const g = outOfBalls('ready');
    let n = 0;
    while (g.runPhase === 'playing' && n < 2000) {
      g.step();
      n++;
      if (g.runPhase === 'playing') expect(g.run.lastBombGrace).not.toBeNull();
    }
    expect(Math.abs(n - LAST_BOMB_GRACE_S * STEP_HZ)).toBeLessThanOrEqual(1);
    expect(g.runPhase).toBe('fail-banner');
  });

  it('launching the bomb in the grace: no fail while it flies; if its coins afford a ball, no fail at all', () => {
    const g = outOfBalls('ready');
    stepN(g, 120);
    expect(g.run.lastBombGrace).not.toBeNull();
    expect(g.launchBomb()).toBe('launched');
    expect(g.run.lastBombGrace).toBeNull();
    while (g.bomb.active) {
      g.step();
      expect(g.runPhase).toBe('playing');
    }
    // The blast on HP-1000 pixels paid coins (10 cells × ~1.18 damage... ≥ 3): a ball is affordable now.
    g.step();
    if (g.wallet >= g.nextPrice('basic')!) {
      expect(g.runPhase).toBe('playing');
      expect(g.run.summonPulse).toBe(true);
    } else {
      expect(g.runPhase).toBe('fail-banner');
    }
  });

  it('wallet ≥ next price with no living balls: no fail for 60 s; Summon pulses; a summon continues', () => {
    const g = outOfBalls('locked');
    g.wallet = 3;
    stepN(g, 60 * STEP_HZ);
    expect(g.runPhase).toBe('playing');
    expect(g.run.summonPulse).toBe(true);
    expect(g.summon()).toBe('bought');
    g.step();
    expect(g.run.summonPulse).toBe(false);
  });

  it('free balls left and no balls alive: no fail', () => {
    const g = outOfBalls('locked');
    g.run.freeLeft = 1;
    stepN(g, 600);
    expect(g.runPhase).toBe('playing');
  });

  it('never fails during collapse or the clear banner; the last ball breaking on the clearing step: the win wins', () => {
    const g = blockGame(1);
    g.run.freeLeft = 0;
    // Collapse: leave few pixels, no balls, no coins.
    const hp = g.board.hp;
    let kept = 0;
    for (let i = 0; i < hp.length; i++) {
      if (!(hp[i]! > 0)) continue;
      if (kept < g.board.collapseAt) kept++;
      else hp[i] = 0;
    }
    g.board.pixelsLeft = kept;
    g.board.recount();
    expect(g.collapsing).toBe(true);
    while (g.pixelsLeft > 0) {
      g.step();
      expect(g.runPhase === 'playing' || g.runPhase === 'won-banner').toBe(true);
    }
    expect(g.runPhase).toBe('won-banner');
    while (g.runPhase === 'won-banner') g.step();
    expect(g.runPhase).toBe('summary');
    expect(g.run.won).toBe(true);
    expect(g.tier).toBe(2);
  });

  it('End run: fail at once (no banner), bank + earned, best progress updated; no-op on tier 0 and in the summary', () => {
    const g = blockGame(3);
    g.run.earned = 50;
    for (let i = 0; i < 20; i++) g.hitCell(g.board.hp.findIndex((v) => v > 0), 1e12);
    const p = g.progress;
    const earned = g.run.earned;
    g.endRunNow();
    expect(g.runPhase).toBe('summary');
    expect(g.bank).toBeCloseTo(earned, 6);
    expect(g.bestProgress).toBeCloseTo(p, 9);
    expect(g.tier).toBe(3);
    g.endRunNow();
    expect(g.stats.runs).toBe(1);
    const t = new Game(all);
    t.endRunNow();
    expect(t.runPhase).toBe('playing');
  });

  it('End run before the first summon: earned 0, counts as a failed run, best unchanged', () => {
    const g = blockGame(2);
    g.endRunNow();
    expect(g.run.earned).toBe(0);
    expect(g.stats.runsFailed).toBe(1);
    expect(g.bestProgress).toBe(0);
  });

  it('a lost run end to end: balls wear out on tier 1 with nothing affordable → fail → summary', () => {
    const g = emptyGame(1);
    g.summon();
    let n = 0;
    while (g.balls.count > 0 && n < 120 * 600) {
      g.step();
      n++;
    }
    expect(g.stats.ballsBroken).toBe(1);
    // Its hits paid some coins: with a ball affordable the run waits (Summon pulses); without, it fails.
    g.step();
    if (g.wallet >= g.nextPrice('basic')!) expect(g.run.summonPulse).toBe(true);
    g.wallet = 0;
    g.step();
    expect(g.runPhase).toBe('fail-banner');
    stepN(g, 200);
    expect(g.runPhase).toBe('summary');
  });
});

describe('budget(T) and tier HP (criteria 22, 23)', () => {
  const L = TIER_HP_LATE_FROM;
  const base = TIER_HP_BASE * TIER_HP_GROWTH ** (L - 1);
  const fin = MAP_FINAL_TIER_HP_MULT;
  it.each([
    [1, TIER_HP_BASE],
    [2, TIER_HP_BASE * TIER_HP_GROWTH * fin],
    [3, TIER_HP_BASE * TIER_HP_GROWTH ** 2],
    [L, base * (L % 2 === 0 ? fin : 1)],
    [L + 1, base * TIER_HP_LATE_GROWTH * ((L + 1) % 2 === 0 ? fin : 1)],
    [L + 2, base * TIER_HP_LATE_GROWTH ** 2 * ((L + 2) % 2 === 0 ? fin : 1)],
  ])('budget(%i) = %f', (t, want) => {
    expect(Math.abs(budget(t) / want - 1)).toBeLessThan(1e-4);
  });

  it('tier 0 has no budget (base HP)', () => {
    expect(budget(0)).toBe(0);
  });

  it('every map at tiers 1, 2, 17, 33 sums to budget(T), each pixel proportional to its palette HP', () => {
    const g = new Game(all);
    for (const id of MAPS) {
      const pic = g.pictures.get(id);
      if (!pic) continue;
      for (const t of [1, 2, 17, 33]) {
        g.setTier(t);
        if (g.mapId !== id) continue;
        const b = g.board;
        let sum = 0;
        for (let i = 0; i < b.maxHp.length; i++) sum += b.maxHp[i]!;
        expect(Math.abs(sum / budget(t) - 1), `${id} T${t}`).toBeLessThan(1e-4);
        const k = budget(t) / pic.totalBaseHp;
        for (let i = 0; i < b.maxHp.length; i++) expect(b.maxHp[i]).toBeCloseTo(pic.baseHp[i]! * k, 6);
      }
    }
  });
});

describe('maps for tiers (criterion 24)', () => {
  it('loads the tutorial and all 16 maps in MAPS order', () => {
    expect(all.map((p) => p.id)).toEqual(['p0', ...MAPS]);
  });

  it('tiers 1, 2, 3, 32, 33, 34 → Gift, Gift, Flower, Guitar, Gift, Gift', () => {
    expect([1, 2, 3, 32, 33, 34].map((t) => mapIdForTier(t))).toEqual(['p1', 'p1', 'flower', 'guitar', 'p1', 'p1']);
    expect(mapIndexForTier(0)).toBe(-1);
    expect(mapIndexForTier(33)).toBe(0);
    expect(mapIdForTier(0)).toBe('p0');
  });

  it('a missing map uses the next existing one; none → Gift; no error', () => {
    const has = (id: string): boolean => id !== 'flower';
    expect(mapIdForTier(3, has)).toBe('panda');
    expect(mapIdForTier(31, (id) => id !== 'guitar')).toBe('p1');
    expect(mapIdForTier(5, () => false)).toBe('p1');
  });

  it('the game uses the map of its tier and loops after tier 32', () => {
    const g = new Game(all);
    g.setTier(3);
    expect(g.mapId).toBe('flower');
    expect(g.mapIndex).toBe(1);
    g.setTier(33);
    expect(g.mapId).toBe('p1');
    expect(g.budget).toBeCloseTo(budget(33), 3);
  });
});

describe('bots', () => {
  it('run bot: bomb first, then up to 10 summons per tick, free balls first, cheaper class', () => {
    const g = blockGame(1);
    g.tree[NODE_POWER] = 5;
    g.tree[NODE_BOMB_UNLOCK] = 1;
    g.tree[nodeIndex('heavyUnlock')] = 1;
    g.refreshDerived();
    g.startRun();
    g.wallet = 1e9;
    const a = runBotTurn(g, makeBotAction());
    expect(a.bombLaunched).toBe(true);
    expect(a.summons).toBe(10);
    expect(g.run.freeLeft).toBe(0);
    expect(g.ballsAlive.basic + g.ballsAlive.heavy).toBe(10);
  });

  it('tree bot buys the cheapest affordable node until nothing is affordable (ties by TREE_NODES order)', () => {
    const g = blockGame(1);
    g.endRunNow();
    // Policy check that holds for any tuning: each pick is the cheapest affordable node
    // (first in TREE_NODES order on ties), and nothing is affordable afterwards.
    g.bank = 1e4;
    let want = -1;
    for (let i = 0; i < NODE_COUNT; i++) {
      if (i === NODE_ROOT || nodeState(g.tree, i, g.bank) !== 'affordable') continue;
      if (want < 0 || nextNodeCost(g.tree, i) < nextNodeCost(g.tree, want)) want = i;
    }
    expect(want).toBeGreaterThanOrEqual(0);
    expect(cheapestNode(g)).toBe(want);
    const cost = nextNodeCost(g.tree, want);
    expect(treeBot(g)).toBeGreaterThanOrEqual(1);
    expect(g.bank).toBeLessThanOrEqual(1e4 - cost);
    expect(g.anyNodeAffordable()).toBe(false);
  });

  it('golden (current tuning): bank 100 + 125 + 1 buys Toughness, then Speed', () => {
    const g = blockGame(1);
    g.endRunNow();
    g.bank = 100 + 125 + 1;
    expect(cheapestNode(g)).toBe(nodeIndex('toughness'));
    expect(treeBot(g)).toBe(2);
    expect(g.nodeLevel('toughness')).toBe(1);
    expect(g.nodeLevel('speed')).toBe(1);
    expect(g.bank).toBe(1);
  });

  it('botTurn plays the whole loop deterministically: tutorial → tier 1 → tier 2', () => {
    const run = (): number[] => {
      const g = new Game(all);
      const a = makeBotAction();
      let t = 0;
      while (g.tier < 3 && t < 120 * 60 * 20) {
        if (t % 60 === 0 || g.runPhase === 'summary') botTurn(g, a);
        g.step();
        t++;
      }
      return [g.tier, g.bank, g.stats.runs, g.steps];
    };
    const r = run();
    expect(r[0]).toBe(3);
    expect(run()).toEqual(r);
  });
});

describe('gate fixes', () => {
  it('after the grace expires: Bomb blocked, Summon locked, nothing earned during the fail banner', () => {
    const g = blockGame(1);
    g.tree[NODE_POWER] = 1;
    g.tree[NODE_BOMB_UNLOCK] = 1;
    g.refreshDerived();
    g.run.freeLeft = 0;
    g.wallet = 0;
    let n = 0;
    while (g.runPhase === 'playing' && n < 2000) {
      g.step();
      n++;
    }
    expect(g.runPhase).toBe('fail-banner');
    expect(g.bombState).toBe('blocked');
    expect(g.launchBomb()).toBe('blocked');
    g.wallet = 1e9;
    expect(g.summon()).toBe('locked');
    g.wallet = 0;
    const earned = g.run.earned;
    const coins = g.stats.coinsEarned;
    while (g.runPhase === 'fail-banner') g.step();
    expect(g.runPhase).toBe('summary');
    expect(g.run.earned).toBe(earned);
    expect(g.stats.coinsEarned).toBe(coins);
    expect(g.bank).toBe(earned);
  });

  it('no living balls, selected class unaffordable, the other affordable: it is selected and Summon works', () => {
    const g = blockGame(1);
    g.tree[NODE_POWER] = 5;
    g.tree[nodeIndex('heavyUnlock')] = 1;
    g.refreshDerived();
    g.startRun();
    g.run.freeLeft = 0;
    g.select('heavy');
    g.seenHeavy = false;
    g.wallet = g.nextPrice('basic')!;
    expect(g.wallet).toBeLessThan(g.nextPrice('heavy')!);
    g.step();
    expect(g.runPhase).toBe('playing');
    expect(g.selected).toBe('basic');
    expect(g.seenHeavy).toBe(false);
    expect(g.summon()).toBe('bought');
    // And the other way round: Basic unaffordable, Heavy affordable.
    const h = blockGame(1);
    h.tree[NODE_POWER] = 5;
    h.tree[nodeIndex('heavyUnlock')] = 1;
    h.refreshDerived();
    h.startRun();
    h.run.freeLeft = 0;
    h.run.boughtBasic = 60; // basic now dearer than the first heavy
    h.wallet = h.nextPrice('heavy')!;
    expect(h.wallet).toBeLessThan(h.nextPrice('basic')!);
    h.step();
    expect(h.selected).toBe('heavy');
    expect(h.summon()).toBe('bought');
  });

  it('tier is clamped to MAX_TIER and max HP stays finite with empty cells exactly 0', () => {
    const g = blockGame(1);
    g.setTier(1e9);
    expect(g.tier).toBe(MAX_TIER);
    const b = g.board;
    for (let i = 0; i < b.maxHp.length; i++) {
      expect(Number.isFinite(b.maxHp[i])).toBe(true);
      if (g.picture.baseHp[i] === 0) expect(b.maxHp[i]).toBe(0);
    }
  });

  it('lastRun is set when the summary starts and cleared by startRun()', () => {
    const g = blockGame(3);
    expect(g.lastRun).toBeNull();
    g.run.earned = 7;
    g.endRunNow();
    expect(g.lastRun).toMatchObject({ tier: 3, won: false, earned: 7, bankAfter: 7 });
    g.startRun();
    expect(g.lastRun).toBeNull();
  });
});
