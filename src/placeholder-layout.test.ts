import { describe, expect, it } from 'vitest';
import { computePlaceholderLayout } from './placeholder-layout';

const COLS = 11;
const ROWS = 10;

// [css width, css height, devicePixelRatio, bottom safe area in css px]
const screens: [number, number, number, number][] = [
  [412, 839, 2.625, 0], // Pixel 7 portrait
  [839, 412, 2.625, 0], // Pixel 7 landscape (QA bug)
  [839, 412, 2.625, 24], // landscape with gesture bar
  [360, 640, 3, 34],
  [640, 360, 3, 21],
  [1280, 720, 1, 0],
  [320, 240, 1, 0], // tiny
  [280, 500, 1.75, 0], // very narrow
];

describe('computePlaceholderLayout', () => {
  for (const [cw, ch, dpr, safe] of screens) {
    it(`fits everything on a ${cw}x${ch} @${dpr} screen (safe bottom ${safe})`, () => {
      const w = Math.round(cw * dpr);
      const h = Math.round(ch * dpr);
      const l = computePlaceholderLayout(w, h, w / cw, safe, COLS, ROWS);

      expect(Number.isInteger(l.cell)).toBe(true);
      expect(l.cell).toBeGreaterThanOrEqual(1);
      // Frame (one cell around the picture) inside the screen horizontally.
      expect(l.pictureX - l.cell).toBeGreaterThanOrEqual(0);
      expect(l.pictureX + (COLS + 1) * l.cell).toBeLessThanOrEqual(w);
      // Top to bottom: frame, text, footer, safe area. No overlaps.
      expect(l.frameTop).toBeGreaterThanOrEqual(0);
      expect(l.frameBottom).toBe(l.frameTop + (ROWS + 2) * l.cell);
      expect(l.frameBottom).toBeLessThanOrEqual(l.textTop);
      expect(l.textBottom).toBeLessThanOrEqual(l.footerTop);
      expect(l.footerBottom).toBeLessThanOrEqual(h - l.safeBottom);
      expect(l.safeBottom).toBe(Math.round(safe * (w / cw)));
    });
  }

  it('keeps the portrait picture big and full-size text', () => {
    const l = computePlaceholderLayout(1082, 2202, 1082 / 412, 0, COLS, ROWS);
    expect(l.cell).toBe(55);
    expect(l.titleFont).toBe('bold 68px monospace');
  });

  it('sizes the landscape picture from the height', () => {
    const portrait = computePlaceholderLayout(1082, 2202, 1082 / 412, 0, COLS, ROWS);
    const landscape = computePlaceholderLayout(2202, 1082, 2202 / 839, 0, COLS, ROWS);
    expect(landscape.cell).toBeLessThan(portrait.cell);
    expect(landscape.textBottom).toBeLessThan(landscape.footerTop);
  });
});
