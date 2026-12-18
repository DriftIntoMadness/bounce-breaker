import { describe, expect, it } from 'vitest';
import { MAX_PARTICLES, particleAlpha, Particles } from './particles';

describe('Particles pool', () => {
  it('caps at capacity and counts skips', () => {
    const p = new Particles();
    expect(p.capacity).toBe(MAX_PARTICLES);
    for (let i = 0; i < MAX_PARTICLES + 5; i++) p.spawn(0, 0, 0, 0, 1, 0.2, 0, 0);
    expect(p.count).toBe(MAX_PARTICLES);
    expect(p.skipped).toBe(5);
    expect(p.spawned).toBe(MAX_PARTICLES);
  });
  it('moves with gravity and expires, keeping live ones packed', () => {
    const p = new Particles(4);
    p.spawn(0, 0, 1, 0, 0.1, 0.2, 10, 1);
    p.spawn(5, 5, 0, 0, 1, 0.2, 0, 2);
    p.update(0.05);
    expect(p.count).toBe(2);
    expect(p.x[0]).toBeCloseTo(0.05);
    expect(p.vy[0]).toBeCloseTo(0.5);
    p.update(0.06); // first one dies: the second moves into slot 0
    expect(p.count).toBe(1);
    expect(p.x[0]).toBe(5);
    expect(p.color[0]).toBe(2);
    p.clear();
    expect(p.count).toBe(0);
  });
  it('alpha: full for half the life, then fades to 0', () => {
    expect(particleAlpha(0, 1)).toBe(1);
    expect(particleAlpha(0.5, 1)).toBe(1);
    expect(particleAlpha(0.75, 1)).toBeCloseTo(0.5);
    expect(particleAlpha(1, 1)).toBe(0);
  });
});
