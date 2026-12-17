import { describe, expect, it } from 'vitest';
import { computeLayout, GRID_MARGIN, inPlayArea, type GameLayout, type Insets, type Rect } from './layout';

const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

function make(cssWidth: number, cssHeight: number, dpr: number, insets = NO_INSETS, heavyChip = false): GameLayout {
  return computeLayout({ cssWidth, cssHeight, dpr, insets, gridW: 28, gridH: 36, startCol: 14, startRow: 18, heavyChip });
}

const inside = (inner: Rect, outer: Rect): boolean =>
  inner.x >= outer.x - 1e-9 &&
  inner.y >= outer.y - 1e-9 &&
  inner.x + inner.w <= outer.x + outer.w + 1e-9 &&
  inner.y + inner.h <= outer.y + outer.h + 1e-9;

const overlaps = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('computeLayout', () => {
  for (const [w, h, dpr] of [
    [412, 915, 2.625],
    [412, 839, 2.625],
    [360, 640, 3],
    [360, 740, 2],
    [320, 480, 1],
  ] as const) {
    it(`fits ${w}x${h}@${dpr}: whole cells, grid inside the play area, buttons ≥ 44 px, no overlaps`, () => {
      const l = make(w, h, dpr, NO_INSETS, true);
      expect(Number.isInteger(l.cellPx)).toBe(true);
      expect(l.cellPx).toBeGreaterThanOrEqual(1);
      expect(Number.isInteger(l.gridDevX)).toBe(true);
      expect(Number.isInteger(l.gridDevY)).toBe(true);
      // Frame (grid + 1 cell) inside the play area with the 8 px margin.
      const m = GRID_MARGIN - 1 / dpr; // rounding of the centred origin may eat < 1 device px
      expect(l.frame.x).toBeGreaterThanOrEqual(l.playArea.x + m);
      expect(l.frame.y).toBeGreaterThanOrEqual(l.playArea.y + m);
      expect(l.frame.x + l.frame.w).toBeLessThanOrEqual(l.playArea.x + l.playArea.w - m);
      expect(l.frame.y + l.frame.h).toBeLessThanOrEqual(l.playArea.y + l.playArea.h - m);
      // The cell is the largest whole size that fits.
      const bigger = l.cellPx + 1;
      const fitsW = 30 * bigger <= (l.playArea.w - 16) * dpr;
      const fitsH = 38 * bigger <= (l.playArea.h - 16) * dpr;
      expect(fitsW && fitsH).toBe(false);

      const b = l.buttons;
      const all = [b.pause, b.tree, b.chipBasic, b.chipHeavy!];
      for (const r of all) {
        expect(r.w).toBeGreaterThanOrEqual(44);
        expect(r.h).toBeGreaterThanOrEqual(44);
      }
      expect(b.chipBasic.w).toBeGreaterThanOrEqual(120);
      expect(b.chipBasic.h).toBeGreaterThanOrEqual(56);
      expect(inside(b.pause, l.topBar)).toBe(true);
      expect(inside(b.tree, l.bottomBar)).toBe(true);
      expect(inside(b.chipBasic, l.bottomBar)).toBe(true);
      expect(inside(b.chipHeavy!, l.bottomBar)).toBe(true);
      expect(overlaps(b.chipHeavy!, b.tree)).toBe(false);
      expect(overlaps(b.chipBasic, b.chipHeavy!)).toBe(false);
      expect(overlaps(l.coins, l.progress)).toBe(false);
      expect(overlaps(l.progress, b.pause)).toBe(false);
      expect(l.topBar.h).toBe(56);
      expect(l.bottomBar.h).toBe(72);
      expect(l.bottomBar.y + l.bottomBar.h).toBe(h);
    });
  }

  it('respects safe areas on all four sides (criterion 32)', () => {
    const insets = { top: 40, right: 40, bottom: 40, left: 40 };
    const l = make(412, 839, 2.625, insets, true);
    const rects = [l.topBar, l.bottomBar, l.coins, l.progress, ...Object.values(l.buttons).filter((r): r is Rect => r !== null)];
    for (const r of rects) {
      expect(r.x).toBeGreaterThanOrEqual(40);
      expect(r.y).toBeGreaterThanOrEqual(40);
      expect(r.x + r.w).toBeLessThanOrEqual(412 - 40);
      expect(r.y + r.h).toBeLessThanOrEqual(839 - 40);
    }
    expect(inside(l.frame, l.playArea)).toBe(true);
  });

  it('has no heavy chip until unlocked', () => {
    expect(make(412, 839, 2.625).buttons.chipHeavy).toBeNull();
  });

  it('play area is exactly between the bars', () => {
    const l = make(412, 839, 2.625);
    expect(inPlayArea(l, 200, 400)).toBe(true);
    expect(inPlayArea(l, 200, 20)).toBe(false); // top bar
    expect(inPlayArea(l, 200, 839 - 20)).toBe(false); // bottom bar
    expect(inPlayArea(l, 200, l.playArea.y)).toBe(true);
    expect(inPlayArea(l, 200, l.bottomBar.y)).toBe(false);
  });

  it('never returns a cell below 1 on tiny screens', () => {
    const l = make(100, 140, 1);
    expect(l.cellPx).toBe(1);
  });
});
