import { describe, expect, it } from 'vitest';
import {
  BALL_SPEED,
  BREAK_BONUS_MULT,
  CLEAR_BANNER_S,
  COINS_PER_DAMAGE,
  COLLAPSE_RATE,
  MAX_BALLS,
  POWER_MULT_PER_LEVEL,
  RUN_START_COINS,
  SPEED_PER_LEVEL,
  STEP_HZ,
} from '../config/balance';
import { picture1 } from '../levels/picture1';
import { makeDirection, regroupDirection, screenAngleDeg } from './direction';
import { ballPrice, CLS_BASIC, CLS_HEAVY, runPoints } from './economy';
import { Game } from './game';
import { loadLevelPictures } from './levels';
import { loadPicture } from './picture';
import { makeGame } from './testing';
import { ballHpAt, freeBallsAt } from './tree';
import { budget } from './tiers';
import { NODE_BULK, NODE_EXTRA_BALL, NODE_HEAVY_UNLOCK, NODE_POWER, NODE_SPEED, NODE_TOUGHNESS, nodeCostAt, nodeDef } from './tree';

const pic1 = loadPicture(picture1);
const all = loadLevelPictures();

function fresh(): Game {
  return new Game(pic1);
}

/** Breaks every pixel except the first `keep` ones (in cell order), without coins. */
function leavePixels(g: Game, keep: number): number[] {
  const kept: number[] = [];
  const hp = g.board.hp;
  for (let i = 0; i < hp.length; i++) {
    if (hp[i]! > 0) {
      if (kept.length < keep) kept.push(i);
      else hp[i] = 0;
    }
  }
  g.board.pixelsLeft = kept.length;
  g.board.recount();
  return kept;
}

/** Steps until the summary (max 20000 steps); returns steps. */
function toSummary(g: Game): number {
  let n = 0;
  while (g.runPhase !== 'summary' && n < 20000) {
    g.step();
    n++;
  }
  return n;
}

describe('fresh state (phase 2c criterion 3)', () => {
  it('starts a tutorial run: tier 0 on p0, coins 0, skill points 0, no balls, Summon FREE', () => {
    const g = new Game(all);
    expect(g.tier).toBe(0);
    expect(g.mapId).toBe('p0');
    expect(g.mapIndex).toBe(-1);
    expect(g.runPhase).toBe('playing');
    expect(g.coins).toBe(0);
    expect(g.skillPoints).toBe(0);
    expect(g.totalBalls).toBe(0);
    expect(g.ballsAlive).toMatchObject({ basic: 0, heavy: 0, explosive: 0, bouncy: 0, burning: 0 });
    expect(g.nextPrice('basic')).toBe(0);
    expect(g.nextPrice('heavy')).toBeNull();
    expect(g.run.freeLeft).toBe(1);
    expect(g.hintDone).toBe(false);
    expect(g.pixelsLeft).toBe(g.pixelsTotal);
    // Tier 0: base HP, no scaling.
    for (let i = 0; i < g.board.hp.length; i++) expect(g.board.maxHp[i]).toBe(g.picture.baseHp[i]);
  });
});

describe('summoning in a run (criteria 7, 8, 12)', () => {
  it('first summon is free at the start-cell centre; then 3, 4, 5, 6, 8; the run earns coins', () => {
    const g = fresh();
    expect(g.summon()).toBe('bought');
    expect(g.totalBalls).toBe(1);
    expect(g.coins).toBe(0);
    expect(g.hintDone).toBe(true);
    expect(g.stats.taps).toBe(1);
    const [b] = g.ballsSnapshot();
    expect(b!.x).toBe(g.board.startX);
    expect(b!.y).toBe(g.board.startY);
    expect(b!.hp).toBe(g.newBallHp); // tier 0: TUTORIAL_BALL_HP
    expect(screenAngleDeg(b!.vx, b!.vy)).toBeCloseTo(g.lastSummonAngleDeg, 9);
    const prices: number[] = [];
    g.coins = 1000;
    for (let k = 0; k < 5; k++) {
      prices.push(g.nextPrice('basic')!);
      expect(g.summon()).toBe('bought');
    }
    const want = [0, 1, 2, 3, 4].map((k) => ballPrice(CLS_BASIC, k, 1));
    expect(prices).toEqual(want);
    expect(g.coins).toBe(1000 - want.reduce((a, b) => a + b, 0));
    expect(g.run.boughtBasic).toBe(5);
  });

  it('too poor: nothing changes; coins exactly equal to the price buy', () => {
    const g = fresh();
    g.summon();
    const price = ballPrice(CLS_BASIC, 0, g.ballPriceMult);
    expect(g.nextPrice('basic')).toBe(price);
    g.coins = price - 0.1;
    expect(g.summon()).toBe('too-poor');
    expect(g.coins).toBe(price - 0.1);
    expect(g.totalBalls).toBe(1);
    g.coins = price;
    expect(g.summon()).toBe('bought');
    expect(g.coins).toBe(0);
  });

  it('Extra Ball 2: the first 3 summons of every run are free, the 4th costs the first ladder price; Cheaper Balls 2 discounts it', () => {
    const g = fresh();
    g.tree[NODE_EXTRA_BALL] = 2;
    g.refreshDerived();
    g.startRun();
    for (let k = 0; k < 3; k++) {
      expect(g.nextPrice('basic')).toBe(0);
      expect(g.summon()).toBe('bought');
    }
    expect(g.nextPrice('basic')).toBe(ballPrice(CLS_BASIC, 0, g.ballPriceMult));
    g.tree[NODE_BULK] = 2;
    g.refreshDerived();
    expect(g.nextPrice('basic')).toBe(ballPrice(CLS_BASIC, 0, g.ballPriceMult));
    expect(g.ballPriceMult).toBeLessThan(1);
    // A new run: free again, then the first paid price.
    g.startRun();
    expect(g.run.freeLeft).toBe(3);
    expect(g.nextPrice('basic')).toBe(0);
  });

  it('300 living balls report max; when some break Summon works again', () => {
    const g = fresh();
    g.setBallCounts(1000, 0);
    expect(g.totalBalls).toBe(MAX_BALLS);
    g.coins = 1e300;
    expect(g.summon()).toBe('max');
    expect(g.nextPrice('basic')).toBe(-1);
  });

  it('heavy: needs unlocking and selecting, uses the per-run heavy price, free balls stay for Basic', () => {
    const g = fresh();
    expect(g.select('heavy')).toBe(false);
    g.tree[NODE_POWER] = 5;
    g.tree[NODE_HEAVY_UNLOCK] = 1;
    g.refreshDerived();
    expect(g.select('heavy')).toBe(true);
    expect(g.seenHeavy).toBe(true);
    const heavy0 = ballPrice(CLS_HEAVY, 0, 1);
    expect(g.nextPrice('heavy')).toBe(heavy0);
    g.coins = heavy0;
    expect(g.summon()).toBe('bought');
    expect(g.coins).toBe(0);
    expect(g.run.freeLeft).toBe(1);
    expect(g.ballsAlive).toMatchObject({ basic: 0, heavy: 1 });
    expect(g.nextPrice('heavy')).toBe(ballPrice(CLS_HEAVY, 1, 1));
  });

  it('nothing can be summoned on the summary', () => {
    const g = fresh();
    g.setTier(3);
    g.endRunNow();
    expect(g.runPhase).toBe('summary');
    g.coins = 1e9;
    expect(g.summon()).toBe('locked');
  });
});

describe('tree paid from skill points, only between runs (criteria 18, 19)', () => {
  it('buyNode is refused during a run and banners; on the summary it pays exactly from skill points', () => {
    const g = fresh();
    g.setTier(1);
    g.skillPoints = 1e6;
    expect(g.buyNode('power')).toBe(false);
    expect(g.skillPoints).toBe(1e6);
    g.endRunNow();
    expect(g.runPhase).toBe('summary');
    const [p0, p1, p2] = [0, 1, 2].map((l) => nodeCostAt(NODE_POWER, l)) as [number, number, number];
    g.skillPoints = p0 + p1 + p2;
    g.coins = 1e30; // coins never pay the tree
    expect(g.anyNodeAffordable()).toBe(true);
    expect(g.buyNode('power')).toBe(true);
    expect(g.skillPoints).toBe(p1 + p2);
    expect(g.buyNode('power')).toBe(true);
    expect(g.buyNode('power')).toBe(true);
    expect(g.skillPoints).toBe(0);
    expect(g.coins).toBe(1e30);
    expect(g.buyNode('power')).toBe(false);
    expect(g.nodeState('power')).toBe('unaffordable');
    expect(g.anyNodeAffordable()).toBe(false);
    g.startRun();
    expect(Math.abs(g.derived.damage - POWER_MULT_PER_LEVEL ** 3)).toBeLessThan(1e-9);
  });

  it('max levels, locks, unknown ids; Toughness and Speed apply to the next run', () => {
    const g = fresh();
    g.setTier(1);
    g.endRunNow();
    g.skillPoints = 1e30;
    while (g.buyNode('speed'));
    expect(g.nodeLevel('speed')).toBe(nodeDef(NODE_SPEED).max);
    expect(g.nodeCost('speed')).toBe(-1);
    expect(g.nodeState('speed')).toBe('maxed');
    expect(g.buyNode('bulk')).toBe(false); // needs Coin Value 1
    expect(g.buyNode('coinValue')).toBe(true);
    expect(g.buyNode('bulk')).toBe(true);
    expect(g.buyNode('root')).toBe(false);
    expect(g.buyNode('nope')).toBe(false);
    expect(g.buyNode('toughness')).toBe(true);
    expect(g.nodeLevel('toughness')).toBe(1);
    g.startRun();
    g.summon();
    expect(g.ballsSnapshot()[0]!.hp).toBe(ballHpAt(1));
    for (const b of g.ballsSnapshot()) expect(Math.hypot(b.vx, b.vy)).toBeCloseTo(BALL_SPEED * (1 + SPEED_PER_LEVEL * 10), 9);
  });

  it('test button helpers: addCoins / addSkillPoints add in any phase; setters clamp at 0', () => {
    const g = fresh();
    g.addCoins(1e14);
    g.addSkillPoints(1e6);
    expect(g.coins).toBe(1e14);
    expect(g.skillPoints).toBe(1e6);
    g.addSkillPoints(-5);
    g.addSkillPoints(NaN);
    expect(g.skillPoints).toBe(1e6);
    g.setCoins(5);
    g.setSkillPoints(-1);
    expect(g.coins).toBe(5);
    expect(g.skillPoints).toBe(0);
  });

  it('every summoned ball starts with derived.ballHp at Toughness 0, 3, 10', () => {
    const g = fresh();
    for (const t of [0, 3, 10]) {
      const hp = ballHpAt(t);
      g.tree[NODE_TOUGHNESS] = t;
      g.refreshDerived();
      g.setTier(1);
      g.coins = 1e6;
      for (let k = 0; k < 4; k++) g.summon();
      expect(g.derived.ballHp).toBe(hp);
      expect(g.ballHpLeft()).toEqual([hp, hp, hp, hp]);
    }
  });
});

describe('progress, collapse, win (criterion 15)', () => {
  it('at the threshold with no balls, all remaining pixels collapse within 4.05 s and win the run', () => {
    const g = fresh();
    g.setTier(1);
    g.summon();
    const th = g.board.collapseAt;
    leavePixels(g, th);
    g.balls.clear();
    g.owned.fill(0);
    expect(g.collapsing).toBe(true);
    let steps = 0;
    while (g.pixelsLeft > 0 && steps < 1000) {
      expect(g.runPhase).toBe('playing'); // never fails during collapse
      g.step();
      steps++;
    }
    expect(g.pixelsLeft).toBe(0);
    expect(steps / STEP_HZ).toBeLessThanOrEqual(1 / COLLAPSE_RATE + 0.05);
    expect(g.runPhase).toBe('won-banner');
  });

  it('win: no coin bonus, banner 2.5 s, coins + earned at once, points once, tier + 1, best 0, summary; Next tier starts T + 1 with fresh coins', () => {
    const g = fresh();
    g.setTier(4);
    g.setWeakOpening(false); // phase 4b opening: tested in opening.test.ts
    expect(g.board.totalMaxHp).toBeCloseTo(budget(4), 6);
    g.setBallCounts(7, 0);
    g.bestProgress = 40;
    const [last] = leavePixels(g, 1);
    g.board.hp[last!] = 0.5;
    const flags = g.hitCell(last!, 1, 0);
    expect(flags & 2).toBe(2);
    const hitCoins = (0.5 * COINS_PER_DAMAGE + g.board.maxHp[last!]! * BREAK_BONUS_MULT) * g.derived.coinMult;
    expect(g.run.earned).toBeCloseTo(hitCoins, 6);
    expect(g.runPhase).toBe('won-banner');
    expect(g.bannerVisible).toBe(true);
    const earned = g.run.earned;
    const steps = toSummary(g);
    expect(Math.abs(steps - CLEAR_BANNER_S * STEP_HZ)).toBeLessThanOrEqual(1);
    expect(g.coins).toBeCloseTo(earned, 6);
    expect(g.run.pointsEarned).toBe(runPoints(4, 100, true));
    expect(g.skillPoints).toBe(runPoints(4, 100, true));
    expect(g.lastRun!.pointsEarned).toBe(g.run.pointsEarned);
    expect(g.lastRun!.pointsAfter).toBe(g.skillPoints);
    expect(g.tier).toBe(5);
    expect(g.bestProgress).toBe(0);
    expect(g.run.won).toBe(true);
    expect(g.stats.runs).toBe(1);
    expect(g.stats.picturesCleared).toBe(1);
    expect(g.events.runEnds).toBe(1);
    g.startRun();
    expect(g.tier).toBe(5);
    expect(g.coins).toBe(RUN_START_COINS); // phase 3b: coins are per run
    expect(g.skillPoints).toBe(runPoints(4, 100, true)); // points persist
    expect(g.run.pointsEarned).toBe(0);
    expect(g.pixelsLeft).toBe(g.pixelsTotal);
    expect(g.runPhase).toBe('playing');
  });

  it('tutorial win pays no coin bonus, only the pixel coins (its reward is TUTORIAL_POINTS at the run end)', () => {
    const g = new Game(all);
    g.setWeakOpening(false);
    leavePixels(g, 1);
    const [i] = Array.from(g.board.hp.keys()).filter((k) => g.board.hp[k]! > 0);
    const before = g.run.earned;
    const left = g.board.hp[i!]!;
    const max = g.board.maxHp[i!]!;
    g.hitCell(i!, 1e9, 0);
    expect(g.runPhase).toBe('won-banner');
    expect(g.run.earned - before).toBeCloseTo((left * COINS_PER_DAMAGE + max * BREAK_BONUS_MULT) * g.derived.coinMult, 6);
  });

  it('summons during the win banner are locked', () => {
    const g = makeGame(10, 10, 5, 5, [[1, 1]], 1);
    g.setTier(1);
    g.summon();
    for (let i = 0; i < g.board.hp.length; i++) if (g.board.hp[i]! > 0) g.hitCell(i, 1e12, 0);
    expect(g.runPhase).toBe('won-banner');
    g.coins = 1e6;
    expect(g.summon()).toBe('locked');
    expect(g.coins).toBe(1e6);
  });

  it('records hit flash time and dirty cells for the renderer', () => {
    const g = makeGame(12, 12, 2, 2, [[8, 5]], 100);
    g.board.clearDirty();
    const v = g.board.version;
    g.balls.add(CLS_BASIC, 8 - 0.26, 5.5, { sx: 1, sy: 1, angleDeg: 30 }, 60);
    g.step();
    const i = 5 * 12 + 8;
    expect(g.board.lastHit[i]).toBe(g.gameTime);
    expect(g.board.dirtyCount).toBe(1);
    expect(g.board.dirtyList[0]).toBe(i);
    expect(g.board.version).toBe(v);
  });

  it('reset returns to the fresh state, keeping settings', () => {
    const g = new Game(all);
    g.summon();
    g.setTier(9);
    g.coins = 1e6;
    g.skillPoints = 1e6;
    g.tree[NODE_POWER] = 3;
    g.settings.sound = false;
    g.reset();
    expect(g.tier).toBe(0);
    expect(g.mapId).toBe('p0');
    expect(g.coins).toBe(0);
    expect(g.skillPoints).toBe(0);
    expect(g.nodeLevel('power')).toBe(0);
    expect(g.totalBalls).toBe(0);
    expect(g.runPhase).toBe('playing');
    expect(g.settings.sound).toBe(false);
  });

  it('regroup: ball i at i × 137.508° (clamped) from S, keeping its HP', () => {
    const g = fresh();
    g.setTier(1);
    g.setBallCounts(5, 0);
    g.balls.hp[2] = 7;
    g.regroup();
    const d = makeDirection();
    for (let i = 0; i < 5; i++) {
      regroupDirection(i, d);
      expect(g.balls.angle[i]).toBeCloseTo(d.angleDeg, 12);
      expect(g.balls.x[i]).toBe(g.board.startX);
    }
    expect(g.balls.hp[2]).toBe(7);
  });

  it('Power cost row follows round(base × growth^level); tree shape', () => {
    const d = nodeDef(NODE_POWER);
    expect([0, 1, 2].map((l) => nodeCostAt(NODE_POWER, l))).toEqual([0, 1, 2].map((l) => Math.max(1, Math.round(d.base * d.growth ** l))));
    expect(freeBallsAt(0)).toBe(1);
    expect(nodeDef(NODE_BULK).max).toBe(15);
    expect(nodeDef(NODE_HEAVY_UNLOCK).parent).toBe('power');
  });
});
