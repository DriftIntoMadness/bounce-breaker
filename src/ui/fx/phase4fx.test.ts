import { describe, expect, it } from 'vitest';
import { CRIT_POP_S, critAlpha, critScale, CritPops, MAX_CRIT_POPS } from './critPops';
import { FL_BOMB, FL_RING, FLASH_LIFE, Flashes, MAX_FLASHES } from './flashes';
import { fxStats } from './fxStats';
import { Particles } from './particles';
import { rasterMask } from './pixelArt';
import { FxRand } from './rand';
import { RingCursor } from './ring';
import { Shake } from './shake';
import { SpecialFxReader } from './specialFx';
import { GOLD_FRAMES, SP_BALL, SP_BOMB, SP_GOLD, SPECIAL_SPRITES, SpecialList, specialMask, specialSprite } from './specials';

describe('RingCursor', () => {
  it('first take only syncs; then returns each new entry once', () => {
    const c = new RingCursor();
    expect(c.take(5, 8)).toBe(5);
    expect(c.take(7, 8)).toBe(5);
    expect(c.take(7, 8)).toBe(7);
  });
  it('skips overwritten entries and restarts after a reset (head went back)', () => {
    const c = new RingCursor();
    c.take(0, 8);
    expect(c.take(20, 8)).toBe(12);
    expect(c.take(3, 8)).toBe(3);
    expect(c.take(4, 8)).toBe(3);
  });
});

describe('pixel art masks', () => {
  it('rasters nearest-neighbour at any whole size', () => {
    const px = rasterMask(['w.', '.k'], 4, 'wk');
    expect(Array.from(px)).toEqual([1, 1, 0, 0, 1, 1, 0, 0, 0, 0, 2, 2, 0, 0, 2, 2]);
    expect(rasterMask(['w'], 0, 'w').length).toBe(0);
  });
  it('every special sprite has a mask at both sizes, with only known keys', () => {
    for (let s = 0; s < SPECIAL_SPRITES; s++) {
      for (const [px, side] of [[2, 2], [4, 3], [9, 7]] as const) {
        const m = specialMask(s, px);
        expect(m.length).toBe(side);
        for (const row of m) {
          expect(row.length).toBe(m.length);
          for (const ch of row) expect('.wkgyoh').toContain(ch);
        }
        // Visible pixels at every size it is used for.
        expect(rasterMask(m, px, 'wkgyoh').some((v) => v > 0)).toBe(true);
      }
    }
  });
  it('ball ring is hollow in the middle (the pixel colour shows through)', () => {
    const px = rasterMask(specialMask(0, 14), 14, 'wkgyoh');
    expect(px[7 * 14 + 7]).toBe(0);
    expect(px[1 * 14 + 6]).toBeGreaterThan(0);
  });
});

describe('specialSprite', () => {
  it('ball is static, gold cycles all frames out of step per cell, bomb blinks', () => {
    expect(specialSprite(SP_BALL, 3, 0)).toBe(0);
    expect(specialSprite(SP_BALL, 3, 99)).toBe(0);
    const seen = new Set<number>();
    for (let t = 0; t < 2; t += 0.05) seen.add(specialSprite(SP_GOLD, 5, t));
    expect(seen.size).toBe(GOLD_FRAMES);
    for (const s of seen) expect(s).toBeGreaterThanOrEqual(1);
    expect(specialSprite(SP_GOLD, 1, 0)).not.toBe(specialSprite(SP_GOLD, 2, 0));
    const b = new Set<number>();
    for (let t = 0; t < 2; t += 0.05) b.add(specialSprite(SP_BOMB, 4, t));
    expect(b.size).toBe(2);
    for (const s of b) expect(s).toBeLessThan(SPECIAL_SPRITES);
    expect(specialSprite(0, 1, 0)).toBe(-1);
    expect(specialSprite(9, 1, 0)).toBe(-1);
  });
});

describe('SpecialList', () => {
  it('packs special cells and rebuilds only when the array or version changes', () => {
    const l = new SpecialList();
    const sp = new Uint8Array([0, 1, 0, 2, 3, 0]);
    expect(l.stale(sp, 1)).toBe(true);
    l.rebuild(sp, 1);
    expect(l.count).toBe(3);
    expect(Array.from(l.cells.subarray(0, 3))).toEqual([1, 3, 4]);
    expect(l.stale(sp, 1)).toBe(false);
    expect(l.stale(sp, 2)).toBe(true);
    expect(l.stale(undefined, 1)).toBe(true);
    l.rebuild(undefined, 1);
    expect(l.count).toBe(0);
  });
});

describe('Flashes', () => {
  it('expire after their life; when full the oldest is replaced', () => {
    const f = new Flashes();
    f.spawn(1, 1, FL_RING, 2, 0);
    f.spawn(2, 2, FL_BOMB, 1, 0.2);
    f.update(FLASH_LIFE[FL_RING]! + 0.01);
    expect(f.count).toBe(1);
    expect(f.kind[0]).toBe(FL_BOMB);
    f.clear();
    for (let i = 0; i < MAX_FLASHES + 5; i++) f.spawn(i, 0, FL_RING, 1, i * 0.001);
    expect(f.count).toBe(MAX_FLASHES);
    expect(f.replaced).toBe(5);
    let minX = Infinity;
    for (let i = 0; i < f.count; i++) minX = Math.min(minX, f.x[i]!);
    expect(minX).toBe(5);
    f.update(-1); // time went back: all gone
    expect(f.count).toBe(0);
  });
});

describe('CritPops', () => {
  it('pooled: merges a crit close to a young pop, reuses the oldest when full, expires', () => {
    const c = new CritPops();
    c.spawn(5, 5, 0);
    c.spawn(5.5, 5, 0.1);
    expect(c.count).toBe(1);
    expect(c.merged).toBe(1);
    for (let i = 0; i < MAX_CRIT_POPS + 3; i++) c.spawn(i * 10 + 20, 0, 1 + i * 0.01);
    expect(c.count).toBe(MAX_CRIT_POPS);
    c.update(1 + CRIT_POP_S + 1);
    expect(c.count).toBe(0);
  });
  it('punches in big, settles to 1, fades at the end', () => {
    expect(critScale(0)).toBeGreaterThan(1.5);
    expect(critScale(0.2)).toBe(1);
    expect(critAlpha(0)).toBe(1);
    expect(critAlpha(CRIT_POP_S * 0.9)).toBeLessThan(0.5);
    expect(critAlpha(CRIT_POP_S)).toBe(0);
  });
});

describe('SpecialFxReader', () => {
  const view = { minX: 0, minY: 0, maxX: 50, maxY: 50 };
  const pal = { white: 1, gold: 2, goldLight: 3, orange: 4, dark: 5 };
  function setup() {
    const p = new Particles();
    const f = new Flashes();
    const c = new CritPops();
    const r = new SpecialFxReader(p, f, c, new FxRand(3));
    const sfx = { head: 0, x: new Float32Array(8), y: new Float32Array(8), kind: new Uint8Array(8) };
    const crit = { head: 0, x: new Float32Array(8), y: new Float32Array(8) };
    return { p, f, c, r, sfx, crit, shake: new Shake() };
  }
  function push(s: { head: number; x: Float32Array; y: Float32Array; kind: Uint8Array }, x: number, y: number, kind: number): void {
    const k = s.head % 8;
    s.x[k] = x;
    s.y[k] = y;
    s.kind[k] = kind;
    s.head++;
  }
  it('ball → ring flash + sparks, gold → gold burst, bomb → flash + shake; each read once', () => {
    const { p, f, r, sfx, crit, shake } = setup();
    r.read(sfx, crit, 8, 8, view, 0, shake, pal); // sync
    const before = { ...fxStats };
    push(sfx, 3.5, 3.5, SP_BALL);
    push(sfx, 6.5, 6.5, SP_GOLD);
    push(sfx, 9.5, 9.5, SP_BOMB);
    r.read(sfx, crit, 8, 8, view, 1, shake, pal);
    expect(fxStats.specialBall - before.specialBall).toBe(1);
    expect(fxStats.specialGold - before.specialGold).toBe(1);
    expect(fxStats.specialBomb - before.specialBomb).toBe(1);
    expect(fxStats.kicksPixelBomb - before.kicksPixelBomb).toBe(1);
    expect(f.count).toBe(2);
    expect(shake.amp).toBeGreaterThan(0);
    let gold = 0;
    for (let i = 0; i < p.count; i++) if (p.color[i] === pal.gold || p.color[i] === pal.goldLight) gold++;
    expect(gold).toBeGreaterThan(10);
    const n = p.count;
    r.read(sfx, crit, 8, 8, view, 1.1, shake, pal);
    expect(p.count).toBe(n);
  });
  it('crits become CRIT! pops; off-view entries are counted, not shown; missing buffers are fine', () => {
    const { c, r, sfx, crit, shake } = setup();
    r.read(undefined, undefined, 1, 1, view, 0, shake, pal);
    r.read(sfx, crit, 8, 8, view, 0, shake, pal);
    const c0 = fxStats.crits;
    crit.x[0] = 2;
    crit.y[0] = 2;
    crit.x[1] = 500;
    crit.y[1] = 500;
    crit.head = 2;
    r.read(sfx, crit, 8, 8, view, 1, shake, pal);
    expect(fxStats.crits - c0).toBe(2);
    expect(c.count).toBe(1);
  });
  it('a long bomb-pixel chain stays bounded (per-frame burst budget)', () => {
    const { p, r, sfx, crit, shake } = setup();
    const big = { head: 0, x: new Float32Array(64), y: new Float32Array(64), kind: new Uint8Array(64).fill(SP_BOMB) };
    r.read(big, crit, 64, 8, view, 0, shake, pal);
    big.head = 64;
    r.read(big, crit, 64, 8, view, 1, shake, pal);
    expect(p.count).toBeLessThanOrEqual(12 * 16);
    void sfx;
  });
});

describe('ball looks (phase 4 piece 2)', () => {
  it('one distinct look per class id, mini smallest, unknown ids fall back to Basic', async () => {
    const { BALL_LOOKS, ballLook } = await import('./ballLooks');
    const { CLASS_COUNT, CLS_MINI, CLS_SEEKER, CLS_BURNING } = await import('../../game/economy');
    expect(BALL_LOOKS.length).toBe(CLASS_COUNT);
    const fills = new Set(BALL_LOOKS.map((l) => l.fill));
    expect(fills.size).toBe(CLASS_COUNT);
    for (const l of BALL_LOOKS) {
      expect(l.fill).toMatch(/^#[0-9a-f]{6}$/);
      expect(l.diameter).toBeGreaterThan(BALL_LOOKS[CLS_MINI]!.diameter - 1e-9);
      expect(l.trail).toMatch(/^rgba\(/);
    }
    expect(ballLook(CLS_SEEKER).detail).toBe('eye');
    expect(ballLook(CLS_BURNING).detail).toBe('flame');
    expect(ballLook(250)).toBe(BALL_LOOKS[0]);
  });
});
