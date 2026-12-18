import { describe, expect, it } from 'vitest';
import { BounceTracker, SQUASH_S, squashK, TRAIL_MAX, TRAIL_S, trailLength } from './ballFx';

describe('squash and trail', () => {
  it('squash fades linearly over SQUASH_S', () => {
    expect(squashK(0)).toBe(1);
    expect(squashK(SQUASH_S / 2)).toBeCloseTo(0.5);
    expect(squashK(SQUASH_S)).toBe(0);
    expect(squashK(-1)).toBe(0);
    expect(squashK(-Infinity)).toBe(0);
  });
  it('trail grows with speed and auto speed, is capped, and is short right after a bounce', () => {
    expect(trailLength(10, 1, 1)).toBeCloseTo(10 * TRAIL_S);
    expect(trailLength(11.5, 3, 1)).toBeGreaterThan(trailLength(11.5, 1, 1));
    expect(trailLength(100, 5, 1)).toBe(TRAIL_MAX);
    expect(trailLength(10, 1, 0)).toBe(0);
    expect(trailLength(10, 1, TRAIL_S / 2)).toBeCloseTo((10 * TRAIL_S) / 2);
    expect(trailLength(10, 1, Infinity)).toBeCloseTo(10 * TRAIL_S);
  });
});

describe('BounceTracker', () => {
  it('a sign flip is a bounce on that axis', () => {
    const t = new BounceTracker(4);
    const sx = [1, 1];
    const sy = [1, -1];
    t.update(2, sx, sy, 0, true);
    expect(t.bounces).toBe(0);
    sx[0] = -1;
    sy[1] = 1;
    t.update(2, sx, sy, 1, false);
    expect(t.bounces).toBe(2);
    expect(t.at[0]).toBe(1);
    expect(t.axis[0]).toBe(0);
    expect(t.axis[1]).toBe(1);
  });
  it('a changed ball count or resync never fakes a bounce', () => {
    const t = new BounceTracker(4);
    t.update(2, [1, 1], [1, 1], 0, false);
    t.update(1, [-1], [-1], 1, false); // one removed: slots shifted
    t.update(1, [1], [1], 2, true);
    expect(t.bounces).toBe(0);
  });
  it('more balls than capacity are ignored safely', () => {
    const t = new BounceTracker(2);
    t.update(5, [1, 1, 1, 1, 1], [1, 1, 1, 1, 1], 0, false);
    t.update(5, [-1, -1, -1, -1, -1], [1, 1, 1, 1, 1], 1, false);
    expect(t.bounces).toBe(2);
  });
});
