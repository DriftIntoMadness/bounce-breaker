// Phase 2d rules (docs/specs/phase2d-feedback.md): one coin balance, coin pop-ups, auto speed-up.
import { describe, expect, it } from 'vitest';
import { AUTO_SPEEDS, BALL_PRICE_TIER_EXP, BREAK_BONUS_MULT, COINS_PER_DAMAGE, STEP_HZ } from '../config/balance';
import { ballPrice, CLS_BASIC, CLS_HEAVY, pixelCoins } from './economy';
import { budget, tierPriceScale } from './tiers';
import { COIN_FX_CAPACITY, Game } from './game';
import { makeGame } from './testing';
import { NODE_BOMB_UNLOCK, NODE_BULK, NODE_COIN_VALUE, NODE_HEAVY_UNLOCK, NODE_POWER, nodeCostAt, nodeIndex } from './tree';

/** A game on `tier` with a solid block of pixels on the right (far from collapse). */
function blockGame(tier = 1, hp = 1000): Game {
  const px: Array<[number, number]> = [];
  for (let r = 0; r < 19; r++) for (let c = 12; c < 20; c++) px.push([c, r]);
  const g = makeGame(20, 20, 3, 10, px, hp);
  g.setTier(tier);
  return g;
}

function firstLive(g: Game): number {
  return g.board.hp.findIndex((v) => v > 0);
}

describe('one persistent coin balance (section 1)', () => {
  it('bank and wallet are aliases of coins; addBank / setBank change coins', () => {
    const g = blockGame(1);
    g.coins = 10;
    expect(g.bank).toBe(10);
    expect(g.wallet).toBe(10);
    g.bank = 20;
    expect(g.coins).toBe(20);
    g.wallet = 30;
    expect(g.coins).toBe(30);
    g.addBank(5);
    expect(g.coins).toBe(35);
    g.addCoins(-5);
    expect(g.coins).toBe(35);
    g.setBank(7);
    expect(g.coins).toBe(7);
    g.setCoins(-1);
    expect(g.coins).toBe(0);
  });

  it('earned coins go straight into coins; run start, win and fail keep them; only reset zeroes them', () => {
    const g = blockGame(1);
    g.coins = 100;
    g.hitCell(firstLive(g), 1);
    const afterHit = g.coins;
    expect(afterHit).toBeCloseTo(100 + g.run.earned, 9);
    g.endRunNow();
    expect(g.coins).toBe(afterHit);
    g.startRun();
    expect(g.coins).toBe(afterHit);
    expect(g.run.earned).toBe(0);
    g.reset();
    expect(g.coins).toBe(0);
  });

  it('the clear bonus is added to coins at the win', () => {
    const g = blockGame(1);
    const hp = g.board.hp;
    let last = -1;
    for (let i = 0; i < hp.length; i++) if (hp[i]! > 0) last = i;
    for (let i = 0; i < hp.length; i++) if (i !== last) hp[i] = 0;
    g.board.pixelsLeft = 1;
    g.board.recount();
    const before = g.coins;
    g.hitCell(last, 1e12);
    expect(g.runPhase).toBe('won-banner');
    expect(g.run.clearBonus).toBeGreaterThan(0);
    const pixel = pixelCoins(g.board.maxHp[last]!, g.derived.coinMult);
    expect(g.coins).toBeCloseTo(before + pixel + g.run.clearBonus, 6);
  });

  it('Summon and the tree are both paid from coins; unspent coins carry into the next run; ball prices reset per run', () => {
    const g = blockGame(1);
    g.run.freeLeft = 0;
    const p0 = g.nextPrice('basic')!;
    g.coins = 1e6;
    g.summon();
    const p1 = g.nextPrice('basic')!;
    g.summon();
    expect(g.coins).toBe(1e6 - p0 - p1);
    expect(p1).toBeGreaterThan(p0);
    g.endRunNow();
    const cost = nodeCostAt(nodeIndex('toughness'), 0);
    const c0 = g.coins;
    expect(g.buyNode('toughness')).toBe(true);
    expect(g.coins).toBe(c0 - cost);
    g.startRun();
    expect(g.coins).toBe(c0 - cost);
    g.run.freeLeft = 0;
    expect(g.nextPrice('basic')).toBe(p0);
  });

  it('fail condition uses coins: no balls, no free ball, coins below the cheapest price', () => {
    const g = blockGame(1);
    g.run.freeLeft = 0;
    g.coins = g.nextPrice('basic')!;
    g.step();
    expect(g.runPhase).toBe('playing');
    expect(g.run.summonPulse).toBe(true);
    g.coins -= 0.5;
    g.step();
    expect(g.runPhase).toBe('fail-banner');
  });
});

describe('coin pop-ups (section 3)', () => {
  it('a ball break writes cell centre, the coins the pixel generated in total, game time', () => {
    const g = blockGame(1, 1000);
    const i = firstLive(g);
    const w = g.board.width;
    const max = g.board.maxHp[i]!;
    const c0 = g.coins;
    g.hitCell(i, max / 3);
    g.hitCell(i, max / 3);
    expect(g.coinFx.head).toBe(0);
    g.hitCell(i, max);
    expect(g.coinFx.head).toBe(1);
    expect(g.coinFx.x[0]).toBe((i % w) + 0.5);
    expect(g.coinFx.y[0]).toBe(Math.floor(i / w) + 0.5);
    expect(g.coinFx.amount[0]).toBeCloseTo(g.coins - c0, 6);
    expect(g.coinFx.amount[0]).toBeCloseTo(max * (COINS_PER_DAMAGE + BREAK_BONUS_MULT) * g.derived.coinMult, 6);
    expect(g.coinFx.time[0]).toBe(g.gameTime);
  });

  it('includes the coin multiplier', () => {
    const g = blockGame(1, 1000);
    g.tree[NODE_COIN_VALUE] = 5;
    g.refreshDerived();
    const i = firstLive(g);
    const c0 = g.coins;
    g.hitCell(i, 1e12);
    expect(g.derived.coinMult).toBeGreaterThan(1);
    expect(g.coinFx.amount[0]).toBeCloseTo(g.coins - c0, 6);
  });

  it('bomb breaks are written; collapse breaks are not; the buffer wraps at COIN_FX_CAPACITY', () => {
    const g = blockGame(1, 1);
    g.tree[NODE_POWER] = 30;
    g.tree[NODE_BOMB_UNLOCK] = 1;
    g.refreshDerived();
    g.startRun();
    const broke0 = g.events.breaks;
    expect(g.launchBomb()).toBe('launched');
    let n = 0;
    while (g.bomb.active && n < 5000) {
      g.step();
      n++;
    }
    const byBomb = g.events.breaks - broke0;
    expect(byBomb).toBeGreaterThan(0);
    expect(g.coinFx.head).toBe(byBomb);

    const h = blockGame(1, 1);
    for (let k = 0; k < COIN_FX_CAPACITY + 10; k++) h.hitCell(firstLive(h), 1e12);
    expect(h.coinFx.head).toBe(COIN_FX_CAPACITY + 10);
    const head = h.coinFx.head;
    // Collapse: leave few pixels, no balls.
    const hp = h.board.hp;
    let kept = 0;
    for (let i = 0; i < hp.length; i++) {
      if (!(hp[i]! > 0)) continue;
      if (kept < h.board.collapseAt) kept++;
      else hp[i] = 0;
    }
    h.board.pixelsLeft = kept;
    h.board.recount();
    while (h.pixelsLeft > 0) h.step();
    expect(h.coinFx.head).toBe(head);
  });
});

describe('auto speed-up (section 4)', () => {
  const [s1, s2] = AUTO_SPEEDS as [{ at: number; speed: number }, { at: number; speed: number }];

  it('1 until the first ball, then 1 → s1.speed at s1.at real s → s2.speed at s2.at real s; resets per run', () => {
    const g = blockGame(1, 1e9);
    g.setWear(false);
    for (let k = 0; k < 10 * STEP_HZ; k++) g.step();
    expect(g.run.launched).toBe(false);
    expect(g.run.realSince).toBe(0);
    expect(g.autoSpeed).toBe(1);
    g.summon();
    expect(g.run.launched).toBe(true);
    let steps = 0;
    while (g.autoSpeed === 1 && steps < 1e6) {
      g.step();
      steps++;
    }
    expect(Math.abs(steps - s1.at * STEP_HZ)).toBeLessThanOrEqual(1);
    expect(g.autoSpeed).toBe(s1.speed);
    steps = 0;
    while (g.autoSpeed === s1.speed && steps < 1e7) {
      g.step();
      steps++;
    }
    // Game steps between the thresholds = real seconds × speed × STEP_HZ.
    expect(Math.abs(steps - (s2.at - s1.at) * s1.speed * STEP_HZ)).toBeLessThanOrEqual(s1.speed + 1);
    expect(g.autoSpeed).toBe(s2.speed);
    expect(g.run.realSince).toBeGreaterThanOrEqual(s2.at);
    g.endRunNow();
    expect(g.autoSpeed).toBe(1);
    g.startRun();
    expect(g.run.realSince).toBe(0);
    expect(g.run.launched).toBe(false);
    expect(g.autoSpeed).toBe(1);
  });

  it('is 1 during banners, and realSince does not count there', () => {
    const g = blockGame(1, 1e9);
    g.setWear(false);
    g.summon();
    g.run.realSince = s2.at + 1;
    expect(g.autoSpeed).toBe(s2.speed);
    g.balls.clear();
    g.owned.fill(0);
    g.run.freeLeft = 0;
    g.coins = 0;
    g.step();
    expect(g.runPhase).toBe('fail-banner');
    expect(g.autoSpeed).toBe(1);
    const t = g.run.realSince;
    g.step();
    expect(g.run.realSince).toBe(t);
  });

  it('out of balls at the top auto speed with a ready bomb: it auto-fires at once (no grace), the run fails only after it is gone', () => {
    const g = blockGame(1, 1e9);
    g.tree[NODE_POWER] = 1;
    g.tree[NODE_BOMB_UNLOCK] = 1;
    g.refreshDerived();
    g.startRun();
    g.summon();
    g.balls.clear();
    g.owned.fill(0);
    g.run.freeLeft = 0;
    g.coins = 0;
    g.run.realSince = s2.at + 1;
    expect(g.autoSpeed).toBe(s2.speed);
    // The summon already launched the run, so the ready bomb flew on the first step after it.
    g.step();
    expect(g.runPhase).toBe('playing');
    expect(g.bomb.active || g.bombState === 'cooling').toBe(true);
    expect(g.run.lastBombGrace).toBeNull();
    let n = 0;
    while (g.bomb.active && n < 100000) {
      expect(g.runPhase).toBe('playing');
      g.step();
      n++;
    }
    g.coins = 0;
    g.step();
    expect(g.runPhase).toBe('fail-banner');
  });

  it('applies on the tutorial too (counts from the free ball)', () => {
    const g = blockGame(0, 1e9);
    g.setWear(false);
    g.summon();
    for (let k = 0; k < s1.at * STEP_HZ + 2; k++) g.step();
    expect(g.autoSpeed).toBe(s1.speed);
  });
});

describe('ball price scales with the tier', () => {
  it('tierPriceScale(T) = (budget(T) / budget(1))^BALL_PRICE_TIER_EXP; 1 on tiers 0 and 1', () => {
    expect(tierPriceScale(0)).toBe(1);
    expect(tierPriceScale(1)).toBe(1);
    for (const t of [2, 3, 7, 13, 30, 31, 60]) {
      expect(tierPriceScale(t)).toBeCloseTo((budget(t) / budget(1)) ** BALL_PRICE_TIER_EXP, 9);
    }
  });

  it('nextPrice = ballPrice(cls, bought, discount × tierPriceScale(T)) on every tier, with Cheaper Balls', () => {
    const g = blockGame(1);
    g.tree[NODE_HEAVY_UNLOCK] = 1;
    g.tree[NODE_BULK] = 3;
    g.refreshDerived();
    for (const t of [0, 1, 5, 13, 31]) {
      g.setTier(t);
      g.run.freeLeft = 0;
      g.coins = 1e30;
      const pm = g.derived.priceMult * tierPriceScale(t);
      expect(g.ballPriceMult).toBeCloseTo(pm, 12);
      for (let k = 0; k < 4; k++) {
        expect(g.nextPrice('basic'), `T${t} k${k}`).toBe(ballPrice(CLS_BASIC, k, pm));
        g.buyBall('basic');
      }
      expect(g.nextPrice('heavy')).toBe(ballPrice(CLS_HEAVY, 0, pm));
    }
  });

  it('the fail check uses the scaled price', () => {
    const g = blockGame(13);
    g.run.freeLeft = 0;
    const p = g.nextPrice('basic')!;
    expect(p).toBe(ballPrice(CLS_BASIC, 0, g.derived.priceMult * tierPriceScale(13)));
    g.coins = p;
    g.step();
    expect(g.runPhase).toBe('playing');
    g.coins = p - 0.5;
    g.step();
    expect(g.runPhase).toBe('fail-banner');
  });
});
