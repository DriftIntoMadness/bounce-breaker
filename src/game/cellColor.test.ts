import { describe, expect, it } from 'vitest';
import { cellColor } from './cellColor';
import { NEVER } from './board';

describe('cellColor (criterion 18)', () => {
  it('draws a hit pixel pure white for 0.06 s of game time', () => {
    expect(cellColor(0x804020, 6, 6, 10, 10.05, false)).toBe(0xffffff);
    expect(cellColor(0x804020, 6, 6, 10, 10.07, false)).toBe(0x804020);
  });

  it('darkens damaged pixels: 50% HP → brightness 0.775', () => {
    const c = cellColor(0xc86432, 3, 6, NEVER, 5, false);
    expect((c >> 16) & 255).toBe(Math.round(0xc8 * 0.775));
    expect((c >> 8) & 255).toBe(Math.round(0x64 * 0.775));
    expect(c & 255).toBe(Math.round(0x32 * 0.775));
    expect(cellColor(0xffffff, 1e-9, 6, NEVER, 5, false)).toBe(0x8c8c8c); // 255 × 0.55 ≈ 140
  });

  it('returns −1 for empty cells', () => {
    expect(cellColor(0xffffff, 0, 6, NEVER, 5, false)).toBe(-1);
  });

  it('collapsing pixels blink white-tinted at 50% on odd eighths of a second', () => {
    expect(cellColor(0x000000, 6, 6, NEVER, 1.0, true)).toBe(0x000000); // floor(8) even
    expect(cellColor(0x000000, 6, 6, NEVER, 1.13, true)).toBe(0x808080); // floor(9.04) odd
  });
});
