import { describe, expect, it } from 'vitest';
import { BULK_DISCOUNT_PER_LEVEL } from '../config/balance';
import { Rng } from '../core/rng';
import { picture1 } from '../levels/picture1';
import { AutosaveScheduler } from './autosave';
import { botTap, chooseBotAction, makeBotAction } from './bot';
import { ballPrice, CLS_BASIC, CLS_HEAVY } from './economy';
import { Game } from './game';
import { loadPicture } from './picture';
import { NODE_BULK, NODE_COIN_VALUE, NODE_HEAVY_IMPACT, NODE_HEAVY_UNLOCK, NODE_POWER, NODE_SPEED, nodeCostAt, nodeDef } from './tree';

const pic1 = loadPicture(picture1);

describe('bot policy', () => {
  it('buys the free ball first, then the cheapest affordable thing', () => {
    const ball1 = ballPrice(CLS_BASIC, 1, 1);
    const power0 = nodeCostAt(NODE_POWER, 0);
    const speed0 = nodeCostAt(NODE_SPEED, 0);
    const coin0 = nodeCostAt(NODE_COIN_VALUE, 0);
    // Preconditions of this scenario (if a retune breaks one, pick new ball counts/levels below).
    expect(ball1).toBeLessThan(power0);
    expect(power0).toBeLessThan(Math.min(speed0, coin0));

    const g = new Game(pic1);
    const a = makeBotAction();
    expect(chooseBotAction(g, a)).toMatchObject({ kind: 'ball', cls: CLS_BASIC, cost: 0 });
    g.tapBuy(0, 0);
    g.coins = ball1 - 1;
    expect(chooseBotAction(g, a).kind).toBe('none');
    g.coins = power0; // ball < power < speed, coin value: both affordable, the ball is cheaper
    expect(chooseBotAction(g, a)).toMatchObject({ kind: 'ball', cls: CLS_BASIC, cost: ball1 });
    g.setBallCounts(12, 0);
    expect(ballPrice(CLS_BASIC, 12, 1)).toBeGreaterThan(power0); // next ball now costs more than Power
    expect(chooseBotAction(g, a)).toMatchObject({ kind: 'node', node: NODE_POWER, cost: power0 });
    g.coins = 1e9;
    g.tree[NODE_POWER] = 5;
    g.tree[NODE_SPEED] = nodeDef(NODE_SPEED).max;
    g.refreshDerived();
    // Cheapest remaining: Coin Value level 0 (Speed maxed, Power level 5 and Heavy Balls cost more, so does ball 13).
    expect(coin0).toBeLessThan(
      Math.min(nodeCostAt(NODE_POWER, 5), nodeCostAt(NODE_HEAVY_UNLOCK, 0), ballPrice(CLS_BASIC, 12, 1)),
    );
    expect(chooseBotAction(g, a)).toMatchObject({ kind: 'node', node: NODE_COIN_VALUE, cost: coin0 });
  });

  it('considers heavy balls once unlocked and nothing at the ball max', () => {
    const g = new Game(pic1);
    g.tree[NODE_POWER] = 1;
    g.coins = nodeCostAt(NODE_HEAVY_UNLOCK, 0);
    expect(g.buyNode('heavyUnlock')).toBe('bought');
    g.setBallCounts(30, 0);
    g.tree[NODE_POWER] = nodeDef(NODE_POWER).max;
    g.tree[NODE_SPEED] = nodeDef(NODE_SPEED).max;
    g.tree[NODE_COIN_VALUE] = nodeDef(NODE_COIN_VALUE).max;
    const bulkMax = nodeDef(NODE_BULK).max;
    g.tree[NODE_BULK] = bulkMax;
    g.refreshDerived();
    const heavy0 = ballPrice(CLS_HEAVY, 0, BULK_DISCOUNT_PER_LEVEL ** bulkMax);
    // Preconditions: the first heavy ball is cheaper than the next basic ball and Heavy Impact level 0.
    expect(heavy0).toBeLessThan(ballPrice(CLS_BASIC, 30, BULK_DISCOUNT_PER_LEVEL ** bulkMax));
    expect(heavy0).toBeLessThan(nodeCostAt(NODE_HEAVY_IMPACT, 0));
    g.coins = heavy0;
    expect(chooseBotAction(g, makeBotAction())).toMatchObject({ kind: 'ball', cls: CLS_HEAVY, cost: heavy0 });
    g.setBallCounts(300, 0);
    expect(chooseBotAction(g, makeBotAction()).kind).not.toBe('ball');
  });

  it('botTap counts the tap, aims inside the grid and is deterministic per seed', () => {
    const run = (seed: number): number[] => {
      const g = new Game(pic1);
      const rng = new Rng(seed);
      const a = makeBotAction();
      for (let s = 0; s < 120 * 60; s++) {
        if (s % 60 === 0) botTap(g, rng, a);
        g.step();
      }
      return [g.coins, g.totalBalls, g.stats.taps, g.pixelsLeft];
    };
    const r1 = run(1);
    expect(r1[2]).toBe(120);
    expect(r1[1]).toBeGreaterThan(1);
    expect(run(1)).toEqual(r1);
    expect(run(2)).not.toEqual(r1);
  });
});

describe('AutosaveScheduler (criterion 28 logic)', () => {
  it('saves within 1 s after a purchase, every 10 s, at most once per second', () => {
    const s = new AutosaveScheduler(0);
    expect(s.due(500)).toBe(false);
    s.request();
    expect(s.due(900)).toBe(false); // < 1 s since the last write
    expect(s.due(1000)).toBe(true);
    s.noteSaved(1000);
    expect(s.due(1500)).toBe(false);
    expect(s.due(10999)).toBe(false);
    expect(s.due(11000)).toBe(true);
    s.noteSaved(11000);
    s.request();
    expect(s.due(11999)).toBe(false);
    expect(s.due(12000)).toBe(true);
    expect(s.lastWriteMs).toBe(11000);
  });
});
