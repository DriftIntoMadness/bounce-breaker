import { describe, expect, it } from 'vitest';
import { FxRand } from './rand';
import { BREAK_KICK_GAP_S, Shake, SHAKE_BOMB, SHAKE_BREAK, SHAKE_CLEAR } from './shake';

describe('Shake', () => {
  it('bomb and clear are bigger than breaks; clear is the biggest', () => {
    expect(SHAKE_BOMB.amp).toBeGreaterThan(SHAKE_BREAK.amp * 3);
    expect(SHAKE_CLEAR.amp).toBeGreaterThan(SHAKE_BOMB.amp);
  });
  it('break kicks are rate-limited', () => {
    const s = new Shake();
    const r = new FxRand(1);
    let kicks = 0;
    // 300 balls breaking every frame for 1 s at 60 FPS.
    for (let f = 0; f < 60; f++) {
      if (s.kickBreak()) kicks++;
      s.update(1 / 60, 2, r, true);
    }
    expect(kicks).toBeLessThanOrEqual(Math.ceil(1 / BREAK_KICK_GAP_S) + 1);
    expect(kicks).toBeGreaterThan(1);
  });
  it('offsets are whole device pixels within the amplitude and decay to 0', () => {
    const s = new Shake();
    const r = new FxRand(2);
    s.kick(SHAKE_BOMB.amp, SHAKE_BOMB.decay);
    let moved = false;
    for (let f = 0; f < 120; f++) {
      s.update(1 / 60, 3, r, true);
      expect(Number.isInteger(s.x) && Number.isInteger(s.y)).toBe(true);
      expect(Math.abs(s.x)).toBeLessThanOrEqual(Math.ceil(SHAKE_BOMB.amp * 3));
      if (s.x !== 0 || s.y !== 0) moved = true;
    }
    expect(moved).toBe(true);
    expect(s.amp).toBe(0);
    expect(s.x).toBe(0);
  });
  it('a smaller kick does not cut a bigger shake short', () => {
    const s = new Shake();
    s.kick(SHAKE_CLEAR.amp, SHAKE_CLEAR.decay);
    expect(s.kickBreak()).toBe(false);
    expect(s.amp).toBe(SHAKE_CLEAR.amp);
  });
  it('off in settings: no offset at all', () => {
    const s = new Shake();
    s.kick(SHAKE_CLEAR.amp, SHAKE_CLEAR.decay);
    s.update(1 / 60, 2, new FxRand(3), false);
    expect(s.x).toBe(0);
    expect(s.y).toBe(0);
    expect(s.amp).toBe(0);
  });
});
