import { describe, expect, it } from 'vitest';
import { Rng } from '../core/rng';
import { picture1 } from '../levels/picture1';
import { AutosaveScheduler } from './autosave';
import { botTap, chooseBotAction, makeBotAction } from './bot';
import { CLS_BASIC, CLS_HEAVY } from './economy';
import { Game } from './game';
import { loadPicture } from './picture';
import { NODE_BULK, NODE_COIN_VALUE, NODE_POWER, NODE_SPEED } from './tree';

const pic1 = loadPicture(picture1);

describe('bot policy', () => {
  it('buys the free ball first, then the cheapest affordable thing', () => {
    const g = new Game(pic1);
    const a = makeBotAction();
    expect(chooseBotAction(g, a)).toMatchObject({ kind: 'ball', cls: CLS_BASIC, cost: 0 });
    g.tapBuy(0, 0);
    g.coins = 49;
    expect(chooseBotAction(g, a).kind).toBe('none');
    g.coins = 160; // ball 50 < power 150 < speed 200
    expect(chooseBotAction(g, a)).toMatchObject({ kind: 'ball', cls: CLS_BASIC, cost: 50 });
    g.setBallCounts(12, 0); // next ball ≈ 50 × 1.24^11 > 150
    expect(chooseBotAction(g, a)).toMatchObject({ kind: 'node', node: NODE_POWER, cost: 150 });
    g.coins = 1e9;
    g.tree[NODE_POWER] = 5;
    g.tree[NODE_SPEED] = 15;
    g.refreshDerived();
    expect(chooseBotAction(g, a)).toMatchObject({ kind: 'node', node: NODE_COIN_VALUE, cost: 300 });
  });

  it('considers heavy balls once unlocked and nothing at the ball max', () => {
    const g = new Game(pic1);
    g.tree[NODE_POWER] = 1;
    g.coins = 1000;
    expect(g.buyNode('heavyUnlock')).toBe('bought');
    g.setBallCounts(30, 0); // basic price ≫ 1600
    g.tree[NODE_POWER] = 100;
    g.tree[NODE_SPEED] = 15;
    g.tree[NODE_COIN_VALUE] = 100;
    g.tree[NODE_BULK] = 10;
    g.refreshDerived();
    g.coins = Math.round(1600 * 0.95 ** 10);
    expect(chooseBotAction(g, makeBotAction())).toMatchObject({ kind: 'ball', cls: CLS_HEAVY, cost: Math.round(1600 * 0.95 ** 10) });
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
