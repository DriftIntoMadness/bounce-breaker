import { describe, expect, it } from 'vitest';
import { SkinParticles } from './pool';

describe('SkinParticles', () => {
  it('never holds more than its capacity and counts the dropped spawns', () => {
    const p = new SkinParticles(8);
    for (let i = 0; i < 20; i++) p.spawn(i, 0, 0, 0, 0, 1, 0);
    expect(p.count).toBe(8);
    expect(p.spawned).toBe(8);
    expect(p.dropped).toBe(12);
    expect(p.free).toBe(0);
  });

  it('moves particles with gravity and removes them when their life ends', () => {
    const p = new SkinParticles(4);
    p.spawn(0, 0, 2, 0, 10, 0.5, 3);
    p.spawn(5, 5, 0, 0, 0, 0.2, 1);
    p.update(0.1);
    expect(p.count).toBe(2);
    expect(p.x[0]).toBeCloseTo(0.2);
    expect(p.vy[0]).toBeCloseTo(1);
    p.update(0.15);
    // The short one expired; the survivor was swapped into a packed slot.
    expect(p.count).toBe(1);
    expect(p.stamp[0]).toBe(3);
    p.update(1);
    expect(p.count).toBe(0);
  });

  it('refuses particles without a life and frees slots for new ones', () => {
    const p = new SkinParticles(2);
    expect(p.spawn(0, 0, 0, 0, 0, 0, 0)).toBe(false);
    p.spawn(0, 0, 0, 0, 0, 0.1, 0);
    p.spawn(0, 0, 0, 0, 0, 0.1, 0);
    p.update(0.2);
    expect(p.spawn(0, 0, 0, 0, 0, 0.1, 0)).toBe(true);
    expect(p.count).toBe(1);
  });
});
