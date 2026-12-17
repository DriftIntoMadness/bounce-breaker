import { describe, expect, it } from 'vitest';
import { SummonHold } from './summonHold';

describe('SummonHold (criterion 15)', () => {
  it('press + repeats at 0.4 s then every 0.15 s: 12 attempts in a 2.0 s hold at 60 fps', () => {
    const h = new SummonHold();
    let attempts = h.press(1, 0) ? 1 : 0;
    for (let t = 0; t <= 2000; t += 1000 / 60) if (h.due(t)) attempts++;
    expect(attempts).toBeGreaterThanOrEqual(11);
    expect(attempts).toBeLessThanOrEqual(13);
    h.release(1);
    expect(h.due(5000)).toBe(false);
  });

  it('a second pointer is not a new hold; releasing another pointer does nothing', () => {
    const h = new SummonHold();
    expect(h.press(1, 0)).toBe(true);
    expect(h.press(2, 10)).toBe(false);
    h.release(2);
    expect(h.holding).toBe(true);
    expect(h.due(399)).toBe(false);
    expect(h.due(400)).toBe(true);
    h.cancel();
    expect(h.holding).toBe(false);
  });

  it('never bursts after a long frame', () => {
    const h = new SummonHold();
    h.press(1, 0);
    expect(h.due(10000)).toBe(true);
    expect(h.due(10001)).toBe(false);
  });
});
