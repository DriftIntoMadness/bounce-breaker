import { describe, expect, it } from 'vitest';
import { FixedStepClock, MAX_STEPS_PER_FRAME, STEP } from './loop';

describe('FixedStepClock', () => {
  it('runs 120 steps per real second at speed 1', () => {
    expect(STEP).toBe(1 / 120);
    const c = new FixedStepClock();
    let total = 0;
    for (let i = 0; i < 60; i++) total += c.advance(1 / 60, 1);
    expect(total).toBe(120);
  });

  it('runs 2 steps per 60 Hz frame and 1 per 120 Hz frame', () => {
    const c = new FixedStepClock();
    expect(c.advance(1 / 60, 1)).toBe(2);
    expect(c.advance(1 / 120, 1)).toBe(1);
  });

  it('carries leftover time between frames (e.g. 144 Hz display)', () => {
    const c = new FixedStepClock();
    let total = 0;
    for (let i = 0; i < 144; i++) total += c.advance(1 / 144, 1);
    expect(total).toBe(120);
  });

  it('speed means more steps per frame, not a bigger step', () => {
    const c = new FixedStepClock();
    expect(c.advance(1 / 60, 4)).toBe(8);
    expect(c.advance(1 / 60, 16)).toBe(32);
    let total = 0;
    for (let i = 0; i < 60; i++) total += c.advance(1 / 60, 4);
    expect(total).toBe(480);
  });

  it('caps steps per frame at MAX_STEPS_PER_FRAME x speed', () => {
    const c = new FixedStepClock();
    expect(c.advance(1, 1)).toBe(MAX_STEPS_PER_FRAME);
    expect(c.advance(10, 4)).toBe(MAX_STEPS_PER_FRAME * 4);
    expect(c.advance(Infinity, 1)).toBe(MAX_STEPS_PER_FRAME);
  });

  it('drops time beyond the cap so a long pause causes no burst', () => {
    const c = new FixedStepClock();
    expect(c.advance(5, 1)).toBe(MAX_STEPS_PER_FRAME);
    expect(c.alpha).toBe(0);
    expect(c.advance(0, 1)).toBe(0);
    expect(c.advance(1 / 60, 1)).toBe(2);
  });

  it('keeps alpha in [0, 1)', () => {
    const c = new FixedStepClock();
    const frames = [0.004, 0.0167, 0.0071, 0.033, 0.0001, 0.25, 0.0123, 1 / 120, 1 / 60];
    for (let round = 0; round < 50; round++) {
      for (const f of frames) {
        c.advance(f, 1 + (round % 3));
        expect(c.alpha).toBeGreaterThanOrEqual(0);
        expect(c.alpha).toBeLessThan(1);
      }
    }
    c.advance(STEP / 2, 1);
    expect(c.alpha).toBeGreaterThan(0);
  });

  it('ignores negative or NaN elapsed time and pauses at speed 0', () => {
    const c = new FixedStepClock();
    expect(c.advance(-1, 1)).toBe(0);
    expect(c.advance(Number.NaN, 1)).toBe(0);
    expect(c.advance(1 / 60, 0)).toBe(0);
    expect(c.advance(1 / 60, 1)).toBe(2);
  });

  it('reset forgets pending time', () => {
    const c = new FixedStepClock();
    c.advance(STEP * 0.9, 1);
    expect(c.alpha).toBeGreaterThan(0.5);
    c.reset();
    expect(c.alpha).toBe(0);
    expect(c.advance(STEP * 0.5, 1)).toBe(0);
  });
});
