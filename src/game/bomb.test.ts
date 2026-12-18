import { describe, expect, it } from 'vitest';
import {
  BOMB_COOLDOWN_MIN_S,
  BOMB_COOLDOWN_S,
  BREAK_BONUS_MULT,
  COINS_PER_DAMAGE,
  MAX_BALLS,
  STEP_HZ,
  TREE_NODES,
} from '../config/balance';
import { Bomb, explode, type BombSink } from './bomb';
import { makeDirection, summonDirection, type Direction } from './direction';
import { Game } from './game';
import { loadPicture } from './picture';
import { makeGame, makePictureDef } from './testing';
import { bombCooldown, NODE_BLAST_POWER, NODE_BLAST_RADIUS, NODE_BOMB_UNLOCK, NODE_POWER, NODE_RECHARGE } from './tree';

const dir = (sx: number, sy: number, angleDeg: number): Direction => ({ sx, sy, angleDeg });

/** Unlocks the Bomb with Power level `power` (bomb damage = 1.18^power × 5 × (1 + 0.25 × Blast Power)). */
function unlock(g: Game, power = 1): void {
  g.tree[NODE_POWER] = power;
  g.tree[NODE_BOMB_UNLOCK] = 1;
  g.refreshDerived();
  g.setWeakOpening(false); // phase 4b opening cap is tested in opening.test.ts
}

/** Steps until the bomb is gone (max 2000 steps); returns steps taken. */
function flyOut(g: Game): number {
  let n = 0;
  while (g.bomb.active && n < 2000) {
    g.step();
    n++;
  }
  return n;
}

/** A solid block of pixels (HP `hp`) covering columns c0..c1 of every row except the bottom filler. */
function blockGame(hp: number): Game {
  const px: Array<[number, number]> = [];
  for (let r = 0; r < 19; r++) for (let c = 12; c < 20; c++) px.push([c, r]);
  return makeGame(20, 20, 3, 10, px, hp);
}

describe('bomb derived stats (criterion 27)', () => {
  it('damage, radius and cooldown follow the formulas', () => {
    const g = makeGame(10, 10, 5, 5);
    g.tree[NODE_POWER] = 1;
    g.refreshDerived();
    expect(g.derived.bombDamage).toBeCloseTo(1.18 * 5, 12);
    expect(g.derived.bombRadius).toBe(1.6);
    expect(g.derived.bombCooldown).toBe(BOMB_COOLDOWN_S);
    g.tree[NODE_BLAST_POWER] = 2;
    g.tree[NODE_BLAST_RADIUS] = 3;
    g.tree[NODE_RECHARGE] = 2;
    g.refreshDerived();
    expect(g.derived.bombDamage).toBeCloseTo(1.18 * 5 * 1.5, 12);
    expect(g.derived.bombRadius).toBe(2.8);
    expect(g.derived.bombCooldown).toBeCloseTo(BOMB_COOLDOWN_S - ((BOMB_COOLDOWN_S - BOMB_COOLDOWN_MIN_S) * 2) / TREE_NODES[NODE_RECHARGE]!.max, 9);
  });

  it('Recharge: linear from BOMB_COOLDOWN_S at level 0 to exactly BOMB_COOLDOWN_MIN_S at max (phase 2d)', () => {
    const max = TREE_NODES[NODE_RECHARGE]!.max;
    expect(bombCooldown(0)).toBe(BOMB_COOLDOWN_S);
    expect(bombCooldown(max)).toBe(BOMB_COOLDOWN_MIN_S);
    expect(bombCooldown(max + 5)).toBe(BOMB_COOLDOWN_MIN_S);
    for (let l = 1; l <= max; l++) {
      expect(bombCooldown(l)).toBeLessThan(bombCooldown(l - 1));
      expect(bombCooldown(l - 1) - bombCooldown(l)).toBeCloseTo((BOMB_COOLDOWN_S - BOMB_COOLDOWN_MIN_S) / max, 9);
    }
  });
});

describe('bomb launch and states (criteria 24, 25, 28)', () => {
  it('locked → ready → flying → cooling → ready; not a ball; costs no coins', () => {
    const g = blockGame(1000);
    expect(g.bombState).toBe('locked');
    expect(g.launchBomb()).toBe('locked');
    unlock(g);
    expect(g.bombState).toBe('ready');
    g.coins = 50;
    const d = makeDirection();
    summonDirection(0, g.board.sectorCount, d);
    expect(g.launchBomb()).toBe('launched');
    expect(g.bombState).toBe('flying');
    expect(g.launchBomb()).toBe('flying');
    expect(g.totalBalls).toBe(0);
    expect(g.coins).toBe(50);
    expect(g.stats.bombsLaunched).toBe(1);
    expect(g.bomb.x).toBe(g.board.startX);
    expect(g.bomb.y).toBe(g.board.startY);
    expect(g.bomb.sx).toBe(d.sx);
    expect(g.bomb.sy).toBe(d.sy);
    expect(g.bomb.angle).toBeCloseTo(d.angleDeg, 12);
    flyOut(g);
    expect(g.bomb.exploded).toBe(1);
    expect(g.events.explosions).toBe(1);
    expect(g.bombState).toBe('cooling');
    expect(g.launchBomb()).toBe('cooling');
    g.run.launched = true; // phase 4b: the recharge runs only after the run's first ball
    // BOMB_COOLDOWN_S game time (± 1 step) until ready.
    let steps = 0;
    while (g.bombState === 'cooling' && steps < 10000) {
      g.step();
      steps++;
    }
    expect(Math.abs(steps - BOMB_COOLDOWN_S * STEP_HZ)).toBeLessThanOrEqual(1);
    expect(g.bombState).toBe('ready');
  });

  it('is blocked when no pixels are left, and never counts toward the ball max', () => {
    const g = makeGame(10, 10, 5, 5);
    unlock(g);
    expect(g.bombState).toBe('blocked');
    expect(g.launchBomb()).toBe('blocked');
    const h = blockGame(1000);
    unlock(h);
    h.setBallCounts(MAX_BALLS, 0);
    expect(h.launchBomb()).toBe('launched');
    expect(h.totalBalls).toBe(MAX_BALLS);
  });
});

describe('explosion (criterion 26)', () => {
  it('explodes on first contact: exactly the live cells within the radius lose min(damage, HP) once; coins match', () => {
    const g = blockGame(1000);
    unlock(g, 2); // damage 1.18² × 5 = 6.962
    const dmg = g.derived.bombDamage;
    const R = g.derived.bombRadius;
    expect(dmg).toBeCloseTo(6.962, 9);
    const before = Float64Array.from(g.board.hp);
    g.bomb.launch(5.5, 10.5, dir(1, -1, 20));
    g.bomb.launched--; // launched outside launchBomb
    flyOut(g);
    expect(g.bomb.active).toBe(false);
    expect(g.bomb.exploded).toBe(1);
    const cx = g.bomb.ringX;
    const cy = g.bomb.ringY;
    // Centre is never inside a cell, and the bomb was next to column 12.
    expect(cx + 0.3).toBeLessThanOrEqual(12 + 1e-9);
    let n = 0;
    for (let i = 0; i < before.length; i++) {
      const c = i % 20;
      const r = Math.floor(i / 20);
      const inR = (c + 0.5 - cx) ** 2 + (r + 0.5 - cy) ** 2 <= R * R;
      const want = before[i]! > 0 && inR ? before[i]! - dmg : before[i]!;
      expect(g.board.hp[i], `cell ${c},${r}`).toBe(want);
      if (want !== before[i]) n++;
    }
    expect(n).toBeGreaterThan(0);
    expect(g.bomb.lastExplosionCells).toBe(n);
    expect(g.coins).toBeCloseTo(n * dmg * COINS_PER_DAMAGE * g.derived.coinMult, 9);
    expect(g.bomb.cooldown).toBeGreaterThan(BOMB_COOLDOWN_S - 0.1);
  });

  it('breaking cells pays removed HP + break bonus; an explosion that breaks the last pixel clears the picture', () => {
    // 9 × 9, S in the middle, two HP-1 pixels to the right of S.
    const g = new Game(loadPicture(makePictureDef(9, 9, 4, 4, [[6, 4], [6, 5]], 1)));
    unlock(g);
    g.bomb.launch(4.5, 4.5, dir(1, 1, 10));
    flyOut(g);
    expect(g.bomb.exploded).toBe(1);
    expect(g.pixelsLeft).toBe(0);
    expect(g.bannerVisible).toBe(true);
    expect(g.stats.picturesCleared).toBe(1);
    expect(g.coins).toBeCloseTo(2 * (1 * COINS_PER_DAMAGE + 1 * BREAK_BONUS_MULT), 9); // no coin clear bonus (phase 3b)
    expect(g.bombState).toBe('cooling');
  });

  it('the exact-corner rule explodes too (only the diagonal cell blocks)', () => {
    const g = new Game(loadPicture(makePictureDef(12, 12, 1, 10, [[6, 3], [0, 0]], 1000)));
    unlock(g);
    g.bomb.launch(5.69, 4.31, dir(1, -1, 45));
    g.step();
    expect(g.bomb.exploded).toBe(1);
    expect(g.pixelHp(6, 3)).toBe(1000 - g.derived.bombDamage);
  });

  it('includes the blocking cells even outside the radius, damages each cell once, ignores the frame and empty cells', () => {
    const g = new Game(loadPicture(makePictureDef(6, 6, 0, 0, [[1, 0], [5, 5], [0, 1], [1, 1]], 50)));
    const hits: number[] = [];
    const sink: BombSink = { hitCell: (i) => (hits.push(i), 0) };
    const blocking = Int32Array.from([5 * 6 + 5, 5 * 6 + 5]); // twice: still once
    // Centre at the corner of the grid next to the frame, radius 1.5: cells (1,0), (0,1), (1,1) are within.
    const n = explode(g.board, sink, 0.5, 0.5, 1.5, 10, blocking, 2);
    expect(hits).toEqual([1, 6, 7, 35]); // row-major
    expect(n).toBe(4);
    // Radius bigger than the grid next to the frame: no out-of-range cells.
    hits.length = 0;
    explode(g.board, sink, 0.2, 0.2, 3.6, 10, blocking, 0);
    expect(hits.every((i) => i >= 0 && i < 36)).toBe(true);
    expect(hits).not.toContain(0); // the empty start cell
  });

  it('bounces off the frame with mirror rules in an empty frame and fizzles after 8 s (± 1 step)', () => {
    const g = makeGame(8, 8, 4, 3);
    unlock(g);
    g.board.hp.fill(0);
    g.board.pixelsLeft = 0;
    g.bomb.launch(4.5, 3.5, dir(-1, -1, 37));
    let steps = 0;
    let flipsX = 0;
    let flipsY = 0;
    let lastSx = -1;
    let lastSy = -1;
    while (g.bomb.active && steps < 2000) {
      g.step();
      steps++;
      if (!g.bomb.active) break;
      // Never inside the frame (half-size 0.3), mirror flips only.
      expect(g.bomb.x).toBeGreaterThanOrEqual(0.3 - 1e-9);
      expect(g.bomb.x).toBeLessThanOrEqual(8 - 0.3 + 1e-9);
      expect(g.bomb.y).toBeGreaterThanOrEqual(0.3 - 1e-9);
      expect(g.bomb.y).toBeLessThanOrEqual(8 - 0.3 + 1e-9);
      if (g.bomb.sx !== lastSx) flipsX++;
      if (g.bomb.sy !== lastSy) flipsY++;
      lastSx = g.bomb.sx;
      lastSy = g.bomb.sy;
    }
    expect(flipsX).toBeGreaterThan(3);
    expect(flipsY).toBeGreaterThan(3);
    expect(g.bomb.fizzled).toBe(1);
    expect(Math.abs(steps - 8 * STEP_HZ)).toBeLessThanOrEqual(1);
    expect(g.bomb.cooldown).toBeGreaterThan(BOMB_COOLDOWN_S - 0.1);
  });

  it('a bomb in flight when a new run starts is removed; every run start begins a full recharge (phase 4b)', () => {
    const g = blockGame(1000);
    unlock(g);
    g.bomb.launch(5.5, 10.5, dir(-1, 1, 33));
    g.startRun();
    expect(g.bomb.active).toBe(false);
    expect(g.bombState).toBe('cooling');
    expect(g.bomb.cooldown).toBe(g.derived.bombCooldown);
    expect(g.bomb.cooldownTotal).toBe(g.derived.bombCooldown);
    g.bomb.startCooldown(3);
    g.startRun();
    expect(g.bomb.cooldown).toBe(g.derived.bombCooldown);
  });

  it('bomb and collapse on the same step both apply and never pay more than the HP removed', () => {
    const g = new Game(loadPicture(makePictureDef(9, 9, 4, 4, [[6, 4]], 1)));
    unlock(g);
    expect(g.collapsing).toBe(true); // 1 pixel ≤ ceil(0.1 × 1)
    g.bomb.launch(4.5, 4.5, dir(1, 1, 10));
    flyOut(g);
    expect(g.pixelsLeft).toBe(0);
    expect(g.coins).toBeCloseTo(1 + 1, 9); // HP 1 + break bonus 1 (no coin clear bonus, phase 3b)
  });

  it('many balls plus a bomb: no rescues, stays allocation-light and finite', () => {
    const g = blockGame(2000);
    unlock(g);
    g.setBallCounts(MAX_BALLS, 0);
    let launched = 0;
    for (let k = 0; k < 5; k++) {
      g.bomb.cooldown = 0;
      if (g.launchBomb() === 'launched') launched++;
      for (let i = 0; i < 1200; i++) g.step();
    }
    expect(g.events.rescues).toBe(0);
    expect(launched).toBeGreaterThanOrEqual(3);
    expect(g.bomb.launched).toBe(launched);
    expect(Number.isFinite(g.coins)).toBe(true);
  });
});

describe('Bomb object', () => {
  it('clear() resets flight and cooldown but keeps the counters', () => {
    const b = new Bomb();
    b.launch(1, 1, dir(1, 1, 30));
    b.remove(10);
    expect(b.cooldown).toBe(10);
    b.clear();
    expect(b.cooldown).toBe(0);
    expect(b.launched).toBe(1);
  });
});

describe('bomb auto-fire needs a ball in play (phase 4, LOGIC B)', () => {
  it('ready but no living ball: waits; fires the step a ball is out again', () => {
    const g = blockGame(1000);
    unlock(g);
    g.setWear(false);
    g.run.launched = true; // the run's first ball already came and went
    g.coins = 1e9; // a ball is affordable: no fail
    for (let k = 0; k < 120; k++) g.step();
    expect(g.runPhase).toBe('playing');
    expect(g.bombState).toBe('ready');
    expect(g.stats.bombsLaunched).toBe(0);
    expect(g.summon()).toBe('bought');
    g.step();
    expect(g.stats.bombsLaunched).toBe(1);
  });

  it('does not fire again after the last ball broke, even when ready', () => {
    const g = blockGame(1000);
    unlock(g);
    g.setWear(false);
    g.coins = 1e9;
    expect(g.summon()).toBe('bought');
    g.step();
    expect(g.stats.bombsLaunched).toBe(1);
    flyOut(g);
    g.balls.clear();
    g.owned.fill(0);
    g.bomb.cooldown = 0;
    for (let k = 0; k < 600; k++) g.step();
    expect(g.stats.bombsLaunched).toBe(1);
    expect(g.bombState).toBe('ready');
  });
});

describe('bomb auto-fire (phase 3)', () => {
  it('fires by itself when ready once the first ball is out; the cooldown restarts after each blast', () => {
    const g = blockGame(1000);
    unlock(g);
    g.setWear(false);
    // Before the first ball of the run: ready, but it waits.
    for (let k = 0; k < 10; k++) g.step();
    expect(g.run.launched).toBe(false);
    expect(g.bombState).toBe('ready');
    expect(g.stats.bombsLaunched).toBe(0);
    expect(g.summon()).toBe('bought');
    g.step();
    expect(g.stats.bombsLaunched).toBe(1);
    expect(g.bombState).toBe('flying');
    flyOut(g);
    expect(g.bombState).toBe('cooling');
    let steps = 0;
    while (g.stats.bombsLaunched === 1 && steps < 10000) {
      g.step();
      steps++;
    }
    // Fired again the step it became ready: BOMB_COOLDOWN_S game time (± 1 step) after the blast.
    expect(Math.abs(steps - BOMB_COOLDOWN_S * STEP_HZ)).toBeLessThanOrEqual(1);
    expect(g.stats.bombsLaunched).toBe(2);
    expect(g.bomb.active).toBe(true);
  });

  it('does not fire outside play (won banner / summary) nor while locked', () => {
    const g = blockGame(1000);
    g.setWear(false);
    expect(g.summon()).toBe('bought');
    for (let k = 0; k < 10; k++) g.step();
    expect(g.bombState).toBe('locked');
    expect(g.stats.bombsLaunched).toBe(0);
    unlock(g);
    g.board.hp.fill(0);
    g.board.pixelsLeft = 0;
    for (let k = 0; k < 10; k++) g.step();
    expect(g.stats.bombsLaunched).toBe(0);
  });
});
