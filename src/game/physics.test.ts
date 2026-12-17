import { describe, expect, it } from 'vitest';
import { MAX_BALLS } from '../config/balance';
import { picture1 } from '../levels/picture1';
import type { Direction } from './direction';
import { CLS_BASIC, CLS_HEAVY, HALF_SIZE } from './economy';
import { Game } from './game';
import { loadPicture } from './picture';
import { makeGame } from './testing';
import { NODE_HEAVY_UNLOCK, NODE_POWER, NODE_SPEED } from './tree';

function dir(sx: number, sy: number, angleDeg: number): Direction {
  return { sx, sy, angleDeg };
}

function unlockHeavy(game: Game): void {
  game.tree[NODE_POWER] = Math.max(1, game.tree[NODE_POWER]!);
  game.tree[NODE_HEAVY_UNLOCK] = 1;
  game.refreshDerived();
}

describe('mirror bounces (criterion 13)', () => {
  it('a vertical wall flips only vx', () => {
    const g = makeGame(28, 36, 14, 18);
    g.balls.add(CLS_BASIC, 28 - 0.25 - 0.01, 18, dir(1, -1, 45));
    g.step();
    expect(g.balls.sx[0]).toBe(-1);
    expect(g.balls.sy[0]).toBe(-1);
    expect(g.balls.x[0]).toBe(28 - 0.25 - 0.01); // no move along the flipped axis
    expect(g.balls.y[0]).toBeLessThan(18);
  });

  it('a horizontal wall flips only vy', () => {
    const g = makeGame(28, 36, 14, 18);
    g.balls.add(CLS_BASIC, 10, 0.26, dir(1, -1, 45));
    g.step();
    expect(g.balls.sx[0]).toBe(1);
    expect(g.balls.sy[0]).toBe(1);
    expect(g.balls.y[0]).toBe(0.26);
    expect(g.balls.x[0]).toBeGreaterThan(10);
  });

  it('a vertical pixel face flips only vx and damages the pixel', () => {
    const g = makeGame(12, 12, 2, 2, [[8, 5]], 100);
    g.balls.add(CLS_BASIC, 8 - 0.25 - 0.01, 5.5, dir(1, 1, 30));
    g.step();
    expect(g.balls.sx[0]).toBe(-1);
    expect(g.balls.sy[0]).toBe(1);
    expect(g.pixelHp(8, 5)).toBe(99);
    expect(g.coins).toBe(1);
  });

  it('an exact corner hit flips both and the ball returns along its incoming line', () => {
    const g = makeGame(12, 12, 2, 2, [[5, 5]], 100);
    g.balls.add(CLS_BASIC, 4.73, 4.73, dir(1, 1, 45));
    g.step();
    expect(g.balls.sx[0]).toBe(-1);
    expect(g.balls.sy[0]).toBe(-1);
    expect(g.balls.x[0]).toBe(4.73);
    expect(g.balls.y[0]).toBe(4.73);
    expect(g.pixelHp(5, 5)).toBe(99);
    for (let i = 0; i < 20; i++) g.step();
    expect(g.balls.x[0]).toBeLessThan(4.5);
    expect(g.balls.x[0]! - g.balls.y[0]!).toBeCloseTo(0, 12); // still on the line x = y
  });

  it('a heavy ball that breaks the pixel keeps going straight', () => {
    const g = makeGame(12, 12, 2, 2, [[8, 5]], 1);
    unlockHeavy(g);
    g.balls.add(CLS_HEAVY, 8 - 0.35 - 0.01, 5.5, dir(1, -1, 10));
    g.step();
    expect(g.pixelHp(8, 5)).toBe(0);
    expect(g.balls.sx[0]).toBe(1);
    expect(g.balls.sy[0]).toBe(-1);
    expect(g.balls.x[0]).toBeGreaterThan(8 - 0.35 - 0.01);
  });

  it('a heavy ball whose pixel survives bounces normally', () => {
    const g = makeGame(12, 12, 2, 2, [[8, 5]], 100);
    unlockHeavy(g);
    g.balls.add(CLS_HEAVY, 8 - 0.35 - 0.01, 5.5, dir(1, -1, 10));
    g.step();
    expect(g.pixelHp(8, 5)).toBe(100 - g.derived.damageHeavy);
    expect(g.balls.sx[0]).toBe(-1);
    expect(g.balls.sy[0]).toBe(-1);
  });

  it('a heavy ball always bounces off the frame', () => {
    const g = makeGame(12, 12, 2, 2);
    unlockHeavy(g);
    g.balls.add(CLS_HEAVY, 12 - 0.35 - 0.01, 6, dir(1, 1, 20));
    g.step();
    expect(g.balls.sx[0]).toBe(-1);
    g.balls.add(CLS_HEAVY, 6, 12 - 0.36, dir(1, 1, 70));
    g.step();
    expect(g.balls.sy[1]).toBe(-1);
  });
});

describe('stall nudge (criterion 14)', () => {
  /** Steps a single-ball game until `nudges` reaches n; returns bounces counted on the way. */
  function bouncesUntilNudge(g: Game, n: number): number {
    let bounces = 0;
    for (let s = 0; s < 200000 && g.balls.nudges[0]! < n; s++) {
      const sx = g.balls.sx[0];
      const sy = g.balls.sy[0];
      g.step();
      if (g.balls.sx[0] !== sx || g.balls.sy[0] !== sy) bounces++;
    }
    return bounces;
  }

  it('45° → 52° after the 12th bounce → 59° after 12 more, in an empty 28 × 36 frame', () => {
    const g = makeGame(28, 36, 14, 18);
    g.balls.add(CLS_BASIC, g.board.startX, g.board.startY, dir(1, -1, 45));
    expect(bouncesUntilNudge(g, 1)).toBe(12);
    expect(g.balls.angle[0]).toBeCloseTo(52, 9);
    expect(bouncesUntilNudge(g, 2)).toBe(12);
    expect(g.balls.angle[0]).toBeCloseTo(59, 9);
  });

  it('78° wraps to 15°', () => {
    const g = makeGame(28, 36, 14, 18);
    g.balls.add(CLS_BASIC, g.board.startX, g.board.startY, dir(-1, 1, 78));
    expect(bouncesUntilNudge(g, 1)).toBe(12);
    expect(g.balls.angle[0]).toBeCloseTo(15, 9);
  });

  it('damage resets the counter', () => {
    const g = makeGame(12, 12, 2, 2, [[8, 5]], 1e9);
    g.balls.add(CLS_BASIC, 8 - 0.25 - 0.01, 5.5, dir(1, 1, 30));
    g.balls.stall[0] = 11;
    g.step(); // hits the pixel (damage) and bounces
    expect(g.balls.stall[0]).toBe(0);
    expect(g.balls.nudges[0]).toBe(0);
  });
});

describe('speed invariant (criterion 11)', () => {
  it('every ball keeps its class speed and |vx|, |vy| only change on a nudge, over 20 game seconds', () => {
    const g = new Game(loadPicture(picture1));
    unlockHeavy(g);
    g.setBallCounts(40, 10);
    let snap = g.ballsSnapshot();
    for (let s = 0; s < 20 * 120; s++) {
      g.step();
      const next = g.ballsSnapshot();
      for (let i = 0; i < next.length; i++) {
        const b = next[i]!;
        const want = b.cls === 'heavy' ? g.derived.speedHeavy : g.derived.speedBasic;
        expect(Math.abs(Math.hypot(b.vx, b.vy) - want)).toBeLessThan(1e-6);
        if (b.nudges === snap[i]!.nudges) {
          expect(Math.abs(b.vx)).toBe(Math.abs(snap[i]!.vx));
          expect(Math.abs(b.vy)).toBe(Math.abs(snap[i]!.vy));
        }
      }
      snap = next;
    }
    expect(g.events.rescues).toBe(0);
  });
});

describe('no tunnelling (criterion 12)', () => {
  it('300 balls at Speed 15 for 100,000 steps on picture 1 never overlap a solid cell or leave the frame', () => {
    const g = new Game(loadPicture(picture1));
    unlockHeavy(g);
    g.tree[NODE_SPEED] = 15;
    g.refreshDerived();
    g.setBallCounts(200, MAX_BALLS - 200);
    const b = g.balls;
    const W = g.board.width;
    const H = g.board.height;
    let bad = 0;
    for (let s = 0; s < 100000; s++) {
      g.step();
      for (let i = 0; i < b.count; i++) {
        const h = HALF_SIZE[b.cls[i]!]!;
        const x = b.x[i]!;
        const y = b.y[i]!;
        if (g.board.overlapsSolid(x, y, h) || x - h < 0 || y - h < 0 || x + h > W || y + h > H) bad++;
      }
    }
    expect(bad).toBe(0);
    expect(g.events.rescues).toBe(0);
    expect(g.stats.picturesCleared).toBeGreaterThan(0);
  }, 60000);
});
