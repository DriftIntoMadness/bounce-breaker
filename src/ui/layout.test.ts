import { describe, expect, it } from 'vitest';
import { BOTTOM_BAR_H, computeLayout, inPlayArea, inRect, type GameLayout, type Insets, type Rect } from './layout';

const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

function make(cssWidth: number, cssHeight: number, dpr: number, insets = NO_INSETS, bombButton = false): GameLayout {
  return computeLayout({ cssWidth, cssHeight, dpr, insets, bombButton });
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
    it(`fits ${w}x${h}@${dpr}: buttons ≥ 44 px inside their bars, no overlaps`, () => {
      const l = make(w, h, dpr, NO_INSETS, true);
      const b = l.buttons;
      const all = [b.pause, b.summon, b.odds, b.bomb!, b.zoom];
      for (const r of all) {
        expect(r.w).toBeGreaterThanOrEqual(44);
        expect(r.h).toBeGreaterThanOrEqual(44);
      }
      expect(inside(b.pause, l.topBar)).toBe(true);
      for (const r of [b.summon, b.odds, b.bomb!]) expect(inside(r, l.bottomBar)).toBe(true);
      expect(inside(b.zoom, l.playArea)).toBe(true);
      // Zoom and test buttons sit in the tool row, never over the camera view (the picture).
      for (const r of [b.zoom, b.testCoins]) {
        expect(inside(r, l.toolRow)).toBe(true);
        expect(overlaps(r, l.view)).toBe(false);
      }
      expect(overlaps(b.zoom, b.testCoins)).toBe(false);
      expect(l.view.y).toBe(l.toolRow.y + l.toolRow.h);
      expect(l.view.y + l.view.h).toBe(l.playArea.y + l.playArea.h);
      expect(overlaps(b.summon, b.bomb!)).toBe(false);
      expect(overlaps(b.summon, b.odds)).toBe(false);
      expect(overlaps(b.odds, b.bomb!)).toBe(false);
      expect(overlaps(l.coins, l.progress)).toBe(false);
      expect(overlaps(l.progress, b.pause)).toBe(false);
      expect(l.topBar.h).toBe(56);
      expect(l.bottomBar.h).toBe(BOTTOM_BAR_H);
      expect(l.bottomBar.y + l.bottomBar.h).toBe(h);
      // One row (phase 4c): Summon, "%" and Bomb; Summon and Bomb 64 tall, 8 px margins; Bomb takes the right 35 %.
      expect(b.summon.h).toBe(64);
      expect(b.summon.y + b.summon.h).toBe(l.bottomBar.y + l.bottomBar.h - 8);
      expect(b.bomb!.x + b.bomb!.w).toBe(l.bottomBar.x + l.bottomBar.w - 8);
      expect(b.odds.x - (b.summon.x + b.summon.w)).toBe(8);
      expect(b.bomb!.x - (b.odds.x + b.odds.w)).toBe(8);
      expect(l.bottomBar.h).toBe(80);
      if (w >= 360) {
        expect(b.summon.w).toBeGreaterThanOrEqual(96);
        expect(b.bomb!.w).toBeGreaterThanOrEqual(96);
      }
      // Message and hint sit centred over Summon, above the bottom bar: never over a button.
      expect(l.messageRect.y + l.messageRect.h).toBe(l.bottomBar.y - 8);
      expect(l.hint.y + l.hint.h).toBe(l.bottomBar.y - 8);
      expect(l.messageRect.x + l.messageRect.w / 2).toBe(b.summon.x + b.summon.w / 2);
      for (const r of [l.hint, l.messageRect, l.bombMessageRect!]) {
        for (const btn of all) expect(overlaps(r, btn)).toBe(false);
        expect(inside(r, l.playArea)).toBe(true);
      }
    });
  }

  it('Summon spans the row (beside "%") before the Bomb is unlocked (≥ 200 × 56 at 360 px)', () => {
    const l = make(360, 640, 3);
    expect(l.buttons.bomb).toBeNull();
    expect(l.bombMessageRect).toBeNull();
    expect(l.buttons.summon.w).toBe(360 - 16 - 48 - 8);
    expect(l.buttons.odds.x + l.buttons.odds.w).toBe(360 - 8);
    expect(l.buttons.summon.w).toBeGreaterThanOrEqual(200);
    expect(l.buttons.summon.h).toBeGreaterThanOrEqual(56);
  });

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
  });

  it('gives the old class picker row back to the play area (phase 4c)', () => {
    const l = make(412, 839, 2.625);
    expect(l.playArea.h).toBe(839 - 56 - 80);
  });

  it('play area is exactly between the bars', () => {
    const l = make(412, 839, 2.625);
    expect(inPlayArea(l, 200, 400)).toBe(true);
    expect(inPlayArea(l, 200, 20)).toBe(false); // top bar
    expect(inPlayArea(l, 200, 839 - 20)).toBe(false); // bottom bar
    expect(inPlayArea(l, 200, l.playArea.y)).toBe(true);
    expect(inPlayArea(l, 200, l.bottomBar.y)).toBe(false);
    expect(inRect(l.buttons.summon, l.buttons.summon.x + 1, l.buttons.summon.y + 1)).toBe(true);
  });
});

describe('computeLayout with the Auto Summon button (phase 4c §9)', () => {
  for (const [w, bomb] of [
    [360, true],
    [412, true],
    [320, true],
    [360, false],
  ] as const) {
    it(`${w} px, bomb ${bomb}: Summon | % | Auto | Bomb, no overlaps, Summon the biggest, every button ≥ 44 px`, () => {
      const l = computeLayout({ cssWidth: w, cssHeight: 740, dpr: 2, insets: NO_INSETS, bombButton: bomb, autoButton: true });
      const b = l.buttons;
      const row = [b.summon, b.odds, b.auto!, ...(bomb ? [b.bomb!] : [])];
      for (const r of row) {
        expect(r.w).toBeGreaterThanOrEqual(44);
        expect(r.h).toBeGreaterThanOrEqual(44);
        expect(inside(r, l.bottomBar)).toBe(true);
      }
      for (let i = 1; i < row.length; i++) {
        expect(row[i]!.x - (row[i - 1]!.x + row[i - 1]!.w)).toBe(8);
        expect(row[i]!.w).toBeLessThan(b.summon.w);
      }
      expect(row[row.length - 1]!.x + row[row.length - 1]!.w).toBe(l.bottomBar.x + l.bottomBar.w - 8);
      if (w >= 360) expect(b.summon.w).toBeGreaterThanOrEqual(120);
      expect(l.autoMessageRect).not.toBeNull();
      expect(inside(l.autoMessageRect!, { x: 0, y: 0, w, h: 740 })).toBe(true);
    });
  }

  it('no Auto button while it is not bought', () => {
    const l = computeLayout({ cssWidth: 360, cssHeight: 740, dpr: 2, insets: NO_INSETS, bombButton: true });
    expect(l.buttons.auto).toBeNull();
    expect(l.autoMessageRect).toBeNull();
  });
});
