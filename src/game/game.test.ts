import { describe, expect, it } from 'vitest';
import { MAX_BALLS } from '../config/balance';
import { picture1 } from '../levels/picture1';
import { DEG, makeDirection, regroupDirection } from './direction';
import { CLS_BASIC } from './economy';
import { Game } from './game';
import { loadPicture } from './picture';
import { makeGame } from './testing';

const pic1 = loadPicture(picture1);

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
  return kept;
}

describe('first launch and buying', () => {
  it('starts fresh (criterion 3)', () => {
    const g = fresh();
    expect(g.coins).toBe(0);
    expect(g.totalBalls).toBe(0);
    expect(g.tier).toBe(1);
    expect(g.progress).toBe(0);
    expect(g.nextPrice('basic')).toBe(0);
    expect(g.nextPrice('heavy')).toBeNull();
    expect(g.hintDone).toBe(false);
    expect(g.selected).toBe('basic');
    expect(g.pixelsLeft).toBe(g.pixelsTotal);
  });

  it('first tap buys the free ball at the start-cell centre aimed at the tap (criterion 4)', () => {
    const g = fresh();
    expect(g.tapBuy(g.board.startX + 3, g.board.startY - 3)).toBe('bought');
    expect(g.totalBalls).toBe(1);
    expect(g.coins).toBe(0);
    expect(g.hintDone).toBe(true);
    expect(g.stats.taps).toBe(1);
    const [b] = g.ballsSnapshot();
    expect(b!.x).toBe(g.board.startX);
    expect(b!.y).toBe(g.board.startY);
    expect(Math.atan2(-b!.vy, b!.vx) / DEG).toBeCloseTo(45, 9);
    expect(g.nextPrice('basic')).toBe(50);
  });

  it('too poor: nothing changes (criterion 7)', () => {
    const g = fresh();
    g.tapBuy(0, 0);
    g.coins = 49.9;
    expect(g.tapBuy(0, 0)).toBe('too-poor');
    expect(g.coins).toBe(49.9);
    expect(g.totalBalls).toBe(1);
    expect(g.events.purchases).toBe(1);
  });

  it('coins exactly equal to the price: succeeds and coins become 0; buying deducts the price (criterion 6)', () => {
    const g = fresh();
    g.tapBuy(0, 0);
    g.coins = 50;
    expect(g.tapBuy(0, 0)).toBe('bought');
    expect(g.coins).toBe(0);
    g.coins = 100;
    g.tapBuy(0, 0);
    expect(g.coins).toBe(100 - 62);
  });

  it('at 300 balls taps report max and the price is −1 (criterion 8)', () => {
    const g = fresh();
    g.setBallCounts(1000, 0);
    expect(g.totalBalls).toBe(MAX_BALLS);
    g.coins = 1e300;
    expect(g.tapBuy(1, 1)).toBe('max');
    expect(g.totalBalls).toBe(MAX_BALLS);
    expect(g.nextPrice('basic')).toBe(-1);
  });

  it('10 quick taps with coins for exactly 4 balls buy 4, coins never negative (criterion 10)', () => {
    const g = fresh();
    g.tapBuy(0, 0);
    g.coins = 50 + 62 + 77 + 95;
    let bought = 0;
    for (let i = 0; i < 10; i++) {
      if (g.tapBuy(i, 0) === 'bought') bought++;
      expect(g.coins).toBeGreaterThanOrEqual(0);
    }
    expect(bought).toBe(4);
    expect(g.coins).toBe(0);
    expect(g.totalBalls).toBe(5);
  });
});

describe('heavy class (criterion 25)', () => {
  it('unlocks via the tree, needs selecting, uses its own price and counts toward the max', () => {
    const g = fresh();
    expect(g.select('heavy')).toBe(false);
    g.coins = 150 + 1000;
    expect(g.buyNode('heavyUnlock')).toBe('locked');
    expect(g.buyNode('power')).toBe('bought');
    expect(g.buyNode('heavyUnlock')).toBe('bought');
    expect(g.coins).toBe(0);
    expect(g.heavyUnlocked).toBe(true);
    expect(g.selected).toBe('basic'); // selection does not change by itself
    expect(g.seenHeavy).toBe(false); // "NEW"
    expect(g.nextPrice('heavy')).toBe(1600);
    expect(g.select('heavy')).toBe(true);
    expect(g.seenHeavy).toBe(true);
    g.coins = 1600 + 2400;
    expect(g.tapBuy(5, 5)).toBe('bought');
    expect(g.tapBuy(5, 5)).toBe('bought');
    expect(g.coins).toBe(0);
    expect(g.owned[1]).toBe(2);
    expect(g.ballsSnapshot().every((b) => b.cls === 'heavy')).toBe(true);
    expect(g.nextPrice('heavy')).toBe(3600);
    g.setBallCounts(MAX_BALLS - 2, 2);
    g.coins = 1e300;
    expect(g.tapBuy(5, 5)).toBe('max');
    expect(g.nextPrice('heavy')).toBe(-1);
  });
});

describe('skill tree purchases (criteria 22–23)', () => {
  it('deducts exact costs, raises levels, applies to existing balls immediately', () => {
    const g = fresh();
    g.setBallCounts(5, 0);
    g.coins = 150 + 285;
    expect(g.anyNodeAffordable()).toBe(true);
    expect(g.buyNode('power')).toBe('bought');
    expect(g.coins).toBe(285);
    expect(g.derived.damageBasic).toBe(2);
    expect(g.buyNode('power')).toBe('bought');
    expect(g.coins).toBe(0);
    expect(g.nodeLevel('power')).toBe(2);
    expect(g.buyNode('power')).toBe('too-poor');
    expect(g.anyNodeAffordable()).toBe(false);

    g.coins = 200;
    expect(g.buyNode('speed')).toBe('bought');
    for (const b of g.ballsSnapshot()) expect(Math.hypot(b.vx, b.vy)).toBeCloseTo(6 * 1.06, 12);

    g.coins = 1e30;
    while (g.buyNode('speed') === 'bought');
    expect(g.nodeLevel('speed')).toBe(15);
    expect(g.buyNode('speed')).toBe('max');
    expect(g.nodeCost('speed')).toBe(-1);
    expect(g.nodeState('speed')).toBe('maxed');
    expect(g.buyNode('bulk')).toBe('locked');
    expect(g.buyNode('coinValue')).toBe('bought');
    while (g.buyNode('bulk') === 'bought');
    expect(g.nodeLevel('bulk')).toBe(10);
    expect(g.buyNode('root')).toBe('locked');
    expect(g.buyNode('nope')).toBe('locked');
  });

  it('Bulk Discount updates prices immediately', () => {
    const g = fresh();
    g.tapBuy(0, 0);
    g.coins = 300 + 1200 + 3000;
    g.buyNode('coinValue');
    g.buyNode('bulk');
    g.buyNode('bulk');
    expect(g.nextPrice('basic')).toBe(45);
  });
});

describe('progress, collapse, clear', () => {
  it('progress = 100 × broken ÷ total (criterion 17)', () => {
    const g = fresh();
    leavePixels(g, g.pixelsTotal - 100);
    expect(g.progress).toBeCloseTo((100 * 100) / g.pixelsTotal, 12);
  });

  it('at the threshold with no balls, all remaining pixels collapse within 4.05 s (criterion 19)', () => {
    const g = fresh();
    const th = g.board.collapseAt;
    leavePixels(g, th + 1);
    g.step();
    expect(g.collapsing).toBe(false);
    leavePixels(g, th);
    expect(g.collapsing).toBe(true);
    let steps = 0;
    while (g.pixelsLeft > 0 && steps < 1000) {
      expect(g.collapsing).toBe(true);
      g.step();
      steps++;
    }
    expect(g.pixelsLeft).toBe(0);
    expect(steps / 120).toBeLessThanOrEqual(4.05);
    expect(g.collapsing).toBe(false);
    expect(g.coins).toBeGreaterThan(0);
    expect(g.stats.picturesCleared).toBe(1); // collapse finishing the picture is a normal clear
  });

  it('clear pays the bonus once, shows the banner 2.5 s, then rebuilds one tier higher with a fountain (criterion 20)', () => {
    const g = fresh();
    g.setBallCounts(7, 0);
    const [last] = leavePixels(g, 1);
    // The physics would also find it eventually; hit it directly to control timing.
    g.board.hp[last!] = 0.5;
    const coins0 = g.coins;
    const bonus = 0.5 * g.board.totalMaxHp * g.derived.coinMult;
    const flags = g.hitCell(last!, 1);
    expect(flags & 2).toBe(2);
    const hitCoins = 0.5 + g.board.maxHp[last!]!;
    expect(g.coins - coins0).toBeCloseTo(hitCoins + bonus, 6);
    expect(g.bannerBonus).toBe(bonus);
    expect(g.stats.picturesCleared).toBe(1);
    expect(g.events.clears).toBe(1);

    let visibleSteps = 0;
    while (g.bannerVisible) {
      g.step();
      if (g.bannerVisible) visibleSteps++;
      expect(visibleSteps).toBeLessThan(1000);
    }
    // Visible right after the clear and for the next 299 steps: 300 steps = 2.5 s.
    expect(visibleSteps + 1).toBe(300);
    expect(g.coins - coins0).toBeCloseTo(hitCoins + bonus, 6); // paid once
    expect(g.tier).toBe(2);
    expect(g.events.rebuilds).toBe(1);
    expect(g.pixelsLeft).toBe(g.pixelsTotal);
    for (let i = 0; i < g.board.hp.length; i++) expect(g.board.hp[i]).toBe(pic1.baseHp[i]! * 8);

    // Balls were regrouped at the rebuild, then moved one step.
    const d = makeDirection();
    const b = g.balls;
    for (let i = 0; i < b.count; i++) {
      expect(b.prevX[i]).toBe(g.board.startX);
      expect(b.prevY[i]).toBe(g.board.startY);
      regroupDirection(i, d);
      expect(b.sx[i]).toBe(d.sx);
      expect(b.sy[i]).toBe(d.sy);
      expect(b.angle[i]).toBeCloseTo(d.angleDeg, 12);
    }
  });

  it('taps during the banner buy balls that regroup at the rebuild', () => {
    const g = makeGame(10, 10, 5, 5, [[1, 1]], 1);
    g.tapBuy(0, 0);
    const pixels = Array.from(g.board.hp.keys()).filter((i) => g.board.hp[i]! > 0);
    for (const i of pixels) g.hitCell(i, 100);
    expect(g.bannerVisible).toBe(true);
    g.coins = 50;
    expect(g.tapBuy(9, 9)).toBe('bought');
    for (let i = 0; i < 300; i++) g.step();
    expect(g.tier).toBe(2);
    expect(g.balls.prevX[1]).toBe(g.board.startX);
  });

  it('records hit flash time and dirty cells for the renderer', () => {
    const g = makeGame(12, 12, 2, 2, [[8, 5]], 100);
    g.board.clearDirty();
    const v = g.board.version;
    g.balls.add(CLS_BASIC, 8 - 0.26, 5.5, { sx: 1, sy: 1, angleDeg: 30 });
    g.step();
    const i = 5 * 12 + 8;
    expect(g.board.lastHit[i]).toBe(g.gameTime);
    expect(g.board.dirtyCount).toBe(1);
    expect(g.board.dirtyList[0]).toBe(i);
    g.board.clearDirty();
    expect(g.board.dirtyCount).toBe(0);
    expect(g.board.version).toBe(v);
  });

  it('reset returns to the fresh state', () => {
    const g = fresh();
    g.tapBuy(0, 0);
    g.coins = 1e6;
    g.buyNode('power');
    g.setTier(4);
    g.reset();
    expect(g.coins).toBe(0);
    expect(g.totalBalls).toBe(0);
    expect(g.tier).toBe(1);
    expect(g.nodeLevel('power')).toBe(0);
    expect(g.nextPrice('basic')).toBe(0);
    expect(g.hintDone).toBe(false);
    expect(g.pixelsLeft).toBe(g.pixelsTotal);
  });
});
