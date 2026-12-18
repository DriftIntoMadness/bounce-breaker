import { describe, expect, it } from 'vitest';
import { Rng } from '../../core/rng';
import { DEFAULT_SKINS } from '../../skins/defaults';
import { EXAMPLE_SKINS } from '../../skins/examples';
import { fakeFactory } from './fakeCanvas.test-util';
import { BOUNCE_FX_PER_FRAME, BREAK_FX_PER_FRAME, SkinRenderer, SPAWN_FX_PER_FRAME } from './engine';

const ctx = (fakeFactory().make().getContext('2d'))!;
const leg = EXAMPLE_SKINS.find((s) => s.rarity === 'legendary')!;
const common = EXAMPLE_SKINS.find((s) => s.rarity === 'common')!;

function renderer(particles = 50): SkinRenderer {
  const r = new SkinRenderer({ canvas: fakeFactory().make, rand: new Rng(1), particles, emitBudget: 1000 });
  r.setSkins([leg, common, DEFAULT_SKINS[0]!]);
  r.setCell(20);
  return r;
}

function frame(r: SkinRenderer, now: number, balls: number, slot = 0): void {
  r.begin(now);
  for (let i = 0; i < balls; i++) r.add(slot, i % 10, (i / 10) | 0, 1, 0, 0.5, i % 4, 0, 0, 1, i);
  r.update(1 / 60);
  r.drawTrails(ctx, 0, 0);
  r.drawBodies(ctx, 0, 0);
  r.drawEffects(ctx, 0, 0);
}

describe('SkinRenderer', () => {
  it('keeps the particle pool capped with many legendary balls', () => {
    const r = renderer(50);
    for (let f = 0; f < 120; f++) frame(r, f / 60, 300);
    for (let k = 0; k < 40; k++) r.pixelBreak(0, 1, 1);
    expect(r.particles.count).toBeLessThanOrEqual(50);
    expect(r.particles.dropped).toBeGreaterThan(0);
  });

  it('limits the batch to its capacity', () => {
    const r = new SkinRenderer({ canvas: fakeFactory().make, batch: 4 });
    r.setSkins([common]);
    r.setCell(10);
    r.begin(0);
    let ok = 0;
    for (let i = 0; i < 10; i++) if (r.add(0, 1, 1, 1, 0, 0.5, 0, 0, 0, 1, i)) ok++;
    expect(ok).toBe(4);
    expect(r.add(5, 1, 1, 1, 0, 0.5, 0, 0, 0, 1, 0)).toBe(false);
  });

  it('runs effects only for skins that have them (the ladder holds at draw time too)', () => {
    const r = renderer();
    r.begin(0);
    r.bounce(1, 1, 1, 1, 0);
    r.pixelBreak(1, 1, 1);
    expect(r.spawn(1, 1, 1)).toBe(false);
    expect(r.particles.count).toBe(0);
    r.bounce(0, 1, 1, 1, 0);
    expect(r.particles.count).toBe(leg.effects!.bounce!.count);
    expect(r.spawn(0, 1, 1)).toBe(true);
  });

  it('draws nothing extra for tiny balls (level of detail)', () => {
    const r = renderer();
    r.setCell(4); // 2 px balls
    for (let f = 0; f < 60; f++) frame(r, f / 60, 20);
    r.bounce(0, 1, 1, 1, 0);
    expect(r.particles.count).toBe(0);
    expect(r.stats.emitted).toBe(0);
  });

  it('starts at most SPAWN / BREAK / BOUNCE_FX_PER_FRAME event effects per frame (300 legendaries at once stay smooth)', () => {
    const r = renderer(600);
    r.begin(0);
    let started = 0;
    for (let k = 0; k < 300; k++) if (r.spawn(0, 1, 1)) started++;
    for (let k = 0; k < 300; k++) r.pixelBreak(0, 1, 1);
    for (let k = 0; k < 300; k++) r.bounce(0, 1, 1, 1, 0);
    expect(started).toBe(SPAWN_FX_PER_FRAME);
    expect(r.stats.breaks).toBe(BREAK_FX_PER_FRAME);
    expect(r.stats.bounces).toBe(BOUNCE_FX_PER_FRAME);
    // The next frame gets a fresh budget.
    r.begin(1 / 60);
    expect(r.spawn(0, 1, 1)).toBe(true);
  });

  it('is deterministic for the same seed', () => {
    const run = (): number[] => {
      const r = renderer(200);
      for (let f = 0; f < 90; f++) {
        frame(r, f / 60, 30);
        if (f % 10 === 0) r.pixelBreak(0, 2, 2);
      }
      return Array.from(r.particles.x.slice(0, r.particles.count));
    };
    expect(run()).toEqual(run());
  });
});
