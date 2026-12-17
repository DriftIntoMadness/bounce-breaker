import { describe, expect, it } from 'vitest';
import { CLEAR_BANNER_S, LEVELS, STEP_HZ } from '../config/balance';
import { makeDirection, regroupDirection, sectorOf } from './direction';
import { Game } from './game';
import { loadLevelPictures } from './levels';
import { loadPicture } from './picture';
import { makePictureDef } from './testing';

const pictures = loadLevelPictures();
const fresh = (): Game => new Game(pictures);
const LAST = LEVELS.length - 1;

/** Breaks every live pixel with direct hits (as a ball would), returning coins earned. */
function clearAll(g: Game): number {
  const c0 = g.coins;
  const hp = g.board.hp;
  for (let i = 0; i < hp.length; i++) if (hp[i]! > 0) g.hitCell(i, 1e12);
  return g.coins - c0;
}

function finishBanner(g: Game): number {
  let steps = 0;
  while (g.bannerVisible && steps < 10000) {
    g.step();
    steps++;
  }
  return steps;
}

describe('level progression (criteria 17–19)', () => {
  it('fresh game: level 0 (p0), tier 1, in LEVELS order', () => {
    const g = fresh();
    expect(g.levelCount).toBe(LEVELS.length);
    expect(g.levels.map((l) => l.picture.id)).toEqual(LEVELS.map((l) => l.id));
    expect(g.level).toBe(0);
    expect(g.levelId).toBe('p0');
    expect(g.tier).toBe(1);
    expect(g.pixelsLeft).toBe(g.pixelsTotal);
  });

  it('clearing level 0 pays 0.5 × total max HP × mult once, then level 1 (the gift, p1) at tier 1 with a fountain at the new S', () => {
    const g = fresh();
    g.tree[1] = 0;
    g.setBallCounts(40, 0);
    const coinsBefore = g.coins;
    const total = g.board.totalMaxHp;
    const hitCoins = clearAll(g);
    expect(g.bannerVisible).toBe(true);
    expect(g.bannerLevel).toBe(0);
    expect(g.bannerBonus).toBeCloseTo(0.5 * total * g.derived.coinMult, 9);
    expect(g.coins - coinsBefore).toBeCloseTo(hitCoins, 9);
    const rebuilds = g.events.rebuilds;
    const steps = finishBanner(g);
    expect(Math.abs(steps + 1 - CLEAR_BANNER_S * STEP_HZ)).toBeLessThanOrEqual(1);
    expect(g.level).toBe(1);
    expect(g.levelId).toBe(LEVELS[1]!.id);
    expect(g.tier).toBe(1);
    expect(g.events.rebuilds).toBe(rebuilds + 1);
    expect(g.totalBalls).toBe(40);
    // Fountain: every ball regrouped at the new start cell, ball i at i × 137.508° (clamped), then one step.
    const d = makeDirection();
    for (let i = 0; i < g.balls.count; i++) {
      expect(g.balls.prevX[i]).toBe(g.board.startX);
      expect(g.balls.prevY[i]).toBe(g.board.startY);
      regroupDirection(i, d);
      expect(g.balls.angle[i]).toBeCloseTo(d.angleDeg, 9);
    }
  });

  it('every level leads to the next at tier 1; the last level repeats at tier 2, 3', () => {
    const g = fresh();
    for (let l = 0; l < LAST; l++) {
      expect(g.level).toBe(l);
      clearAll(g);
      expect(g.bannerLevel).toBe(l);
      finishBanner(g);
      expect(g.level).toBe(l + 1);
      expect(g.levelId).toBe(LEVELS[l + 1]!.id);
      expect(g.tier).toBe(1);
      expect(g.pixelsLeft).toBe(g.pixelsTotal);
    }
    clearAll(g);
    expect(g.bannerLevel).toBe(LAST);
    expect(g.bannerTier).toBe(1);
    finishBanner(g);
    expect(g.level).toBe(LAST);
    expect(g.tier).toBe(2);
    clearAll(g);
    finishBanner(g);
    expect(g.tier).toBe(3);
    expect(g.stats.picturesCleared).toBe(LAST + 2);
  });

  it('coins, balls, tree, selection, bomb cooldown carry over; setLevel clamps; reset goes back to level 0', () => {
    const g = fresh();
    g.tree[1] = 1;
    g.coins = 1e6;
    g.buyNode('bombUnlock');
    g.bomb.startCooldown(12);
    g.setBallCounts(5, 0);
    clearAll(g);
    finishBanner(g);
    expect(g.level).toBe(1);
    expect(g.nodeLevel('bombUnlock')).toBe(1);
    expect(g.totalBalls).toBe(5);
    expect(g.bomb.cooldown).toBeGreaterThan(9);
    g.setLevel(99);
    expect(g.level).toBe(LAST);
    g.setLevel(-4);
    expect(g.level).toBe(0);
    g.setLevel(LAST);
    g.setTier(3);
    expect(g.tier).toBe(3);
    g.reset();
    expect(g.level).toBe(0);
    expect(g.tier).toBe(1);
    expect(g.levelId).toBe('p0');
  });

  it('summons during the banner launch from the old S and regroup at the new S', () => {
    const g = fresh();
    g.summon();
    clearAll(g);
    g.coins = 1e6;
    expect(g.summon()).toBe('bought');
    finishBanner(g);
    expect(g.balls.prevX[1]).toBe(g.board.startX);
    expect(g.level).toBe(1);
  });
});

describe('board: sectors and opened bounds', () => {
  it('counts live pixels per sector and grows the opened box on every break', () => {
    const g = new Game(loadPicture(makePictureDef(9, 9, 4, 4, [[6, 4], [6, 3], [2, 6], [8, 8]], 1)));
    const b = g.board;
    const sum = Array.from(b.sectorCount).reduce((a, c) => a + c, 0);
    expect(sum).toBe(4);
    expect(b.sectorCount[sectorOf(6.5, 3.5, 4.5, 4.5)]).toBeGreaterThanOrEqual(1);
    expect([b.openMinCol, b.openMaxCol, b.openMinRow, b.openMaxRow]).toEqual([4, 4, 4, 4]);
    const s = b.sector[6 * 9 + 2]!;
    const before = b.sectorCount[s]!;
    g.hitCell(6 * 9 + 2, 5);
    expect(b.sectorCount[s]).toBe(before - 1);
    expect([b.openMinCol, b.openMaxCol, b.openMinRow, b.openMaxRow]).toEqual([2, 4, 4, 6]);
    g.hitCell(8 * 9 + 8, 5);
    expect([b.openMinCol, b.openMaxCol, b.openMinRow, b.openMaxRow]).toEqual([2, 8, 4, 8]);
    // Recomputed from HP (load / rebuild).
    b.recount();
    expect([b.openMinCol, b.openMaxCol, b.openMinRow, b.openMaxRow]).toEqual([2, 8, 4, 8]);
    b.rebuild(1);
    expect([b.openMinCol, b.openMaxCol, b.openMinRow, b.openMaxRow]).toEqual([4, 4, 4, 4]);
    expect(Array.from(b.sectorCount).reduce((a, c) => a + c, 0)).toBe(4);
  });

  it('the summon aims at the fullest part of the picture', () => {
    // Pixels only above-left of S: every summon goes up-left.
    const px: Array<[number, number]> = [];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) px.push([c, r]);
    const g = new Game(loadPicture(makePictureDef(10, 10, 6, 6, px, 1)));
    g.coins = 1e9;
    for (let n = 0; n < 6; n++) {
      expect(g.summon()).toBe('bought');
      const a = g.lastSummonAngleDeg;
      expect(a).toBeGreaterThan(90);
      expect(a).toBeLessThan(180);
    }
  });
});
