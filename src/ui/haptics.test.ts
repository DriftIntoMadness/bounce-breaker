import { describe, expect, it } from 'vitest';
import { findVibrate, HAPTIC_GAP_MS, Haptics } from './haptics';

function fake() {
  const calls: Array<number | number[]> = [];
  const vib = (p: number | number[]): boolean => {
    calls.push(p);
    return true;
  };
  return { calls, vib };
}

describe('Haptics', () => {
  it('vibrates when enabled and supported', () => {
    const f = fake();
    const h = new Haptics(f.vib);
    h.armed = true;
    expect(h.supported).toBe(true);
    expect(h.play('bomb', 0)).toBe(true);
    expect(h.play('clear', 0)).toBe(true);
    expect(f.calls.length).toBe(2);
    expect(h.fired.bomb).toBe(1);
  });

  it('does nothing when the setting is off', () => {
    const f = fake();
    const h = new Haptics(f.vib);
    h.armed = true;
    h.enabled = false;
    expect(h.play('bomb', 0)).toBe(false);
    expect(h.play('combo', 0)).toBe(false);
    expect(f.calls.length).toBe(0);
  });

  it('does nothing before the first tap (browsers block it)', () => {
    const f = fake();
    const h = new Haptics(f.vib);
    expect(h.play('bomb', 0)).toBe(false);
    expect(f.calls.length).toBe(0);
  });

  it('does nothing without navigator.vibrate', () => {
    const h = new Haptics(findVibrate({}));
    expect(h.supported).toBe(false);
    expect(h.play('clear', 0)).toBe(false);
    expect(findVibrate(null)).toBeNull();
  });

  it('rate-limits ball breaks', () => {
    const f = fake();
    const h = new Haptics(f.vib);
    h.armed = true;
    let n = 0;
    for (let t = 0; t < 1000; t += 16) if (h.play('ballBreak', t)) n++;
    expect(n).toBe(Math.ceil(1000 / HAPTIC_GAP_MS.ballBreak));
    expect(n).toBeLessThanOrEqual(3);
  });

  it('findVibrate binds to the navigator', () => {
    const nav = {
      count: 0,
      vibrate(this: { count: number }) {
        this.count++;
        return true;
      },
    };
    findVibrate(nav)!(10);
    expect(nav.count).toBe(1);
  });

  it('a throwing vibrate is swallowed', () => {
    const h = new Haptics(() => {
      throw new Error('blocked');
    });
    h.armed = true;
    expect(h.play('bomb', 0)).toBe(false);
  });
});
