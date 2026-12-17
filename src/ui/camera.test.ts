import { describe, expect, it } from 'vitest';
import { CAMERA_INTRO_HOLD_S } from '../config/balance';
import { autoCellPx, boxCellPx, Camera, clampCentre, fitCellPx } from './camera';

// A Pixel 7 portrait play area: 412 × (915 − 56 − 136) CSS px at dpr 2.625.
const DPR = 2.625;
const PW = Math.round(412 * DPR);
const PH = Math.round((915 - 56 - 136) * DPR);

function cam(gridW = 9, gridH = 10, sc = 4, sr = 5): Camera {
  const c = new Camera();
  c.setGrid(gridW, gridH, sc, sr);
  c.setView(0, 56 * DPR, PW, PH, DPR);
  c.setOpen(sc, sc, sr, sr);
  return c;
}

describe('camera sizes (criterion 5)', () => {
  it('fitCellPx is the largest whole size that fits grid + frame with the 8 px margin', () => {
    const f = fitCellPx(PW, PH, DPR, 28, 36);
    expect(30 * f).toBeLessThanOrEqual(PW - 16 * DPR);
    expect(38 * f).toBeLessThanOrEqual(PH - 16 * DPR);
    expect(30 * (f + 1) > PW - 16 * DPR || 38 * (f + 1) > PH - 16 * DPR).toBe(true);
    expect(fitCellPx(10, 10, 1, 28, 36)).toBe(1);
  });

  it('autoCellPx = max(fit, floor(min(playW / bw, playH / bh))) for the opened box + 3 cells', () => {
    // Untouched picture: 7 × 7 box.
    expect(autoCellPx(4, 4, 5, 5, 1000, 2000, 10)).toBe(Math.floor(1000 / 7));
    // 5 × 2 broken cells → 11 × 8 box.
    expect(autoCellPx(2, 6, 3, 4, 1100, 400, 10)).toBe(Math.min(100, 50));
    // Clamped to fit when the box is huge.
    expect(autoCellPx(0, 27, 0, 35, 1000, 1500, 31)).toBe(31);
    // Tall box limited by height.
    expect(autoCellPx(4, 4, 0, 19, 1000, 520, 5)).toBe(20);
    expect(boxCellPx(1000, 1000, 10, 10)).toBe(1);
  });

  it('the centre clamp keeps the view inside the frame and centres when everything fits', () => {
    // 20 cells wide grid, span 7: [−1 + 3.5, 21 − 3.5] = [2.5, 17.5].
    expect(clampCentre(0.5, 7, 20)).toBe(2.5);
    expect(clampCentre(19.5, 7, 20)).toBe(17.5);
    expect(clampCentre(10, 7, 20)).toBe(10);
    expect(clampCentre(3, 22, 20)).toBe(10);
    expect(clampCentre(3, 40, 20)).toBe(10);
  });

  it('a fully broken picture targets fitCellPx and the grid centre', () => {
    const c = cam(9, 10, 4, 5);
    c.setOpen(0, 8, 0, 9);
    expect(c.autoCellPx).toBe(c.fitCellPx);
    c.snap();
    expect(c.cellPx).toBe(c.fitCellPx);
    expect(c.viewCx).toBe(4.5);
    expect(c.viewCy).toBe(5);
  });
});

describe('camera behaviour', () => {
  it('start view shows 7 whole cells across, centred on S; origin and cell size are whole numbers', () => {
    const c = cam(9, 10, 4, 5);
    c.snap();
    expect(c.cellPx).toBe(c.startCellPx);
    expect(c.startCellPx).toBe(Math.max(c.fitCellPx, Math.floor(Math.min(PW, PH) / 7)));
    expect(Math.floor(c.visibleCols)).toBe(7);
    expect(Number.isInteger(c.originX)).toBe(true);
    expect(Number.isInteger(c.originY)).toBe(true);
    expect(Math.abs(c.startCentreX() - (c.playX + PW / 2))).toBeLessThanOrEqual(c.cellPx);
  });

  it('intro: fit for the hold time, then eases to the start size within 2 s; never below fit', () => {
    const c = cam(20, 26, 9, 14);
    c.startIntro();
    expect(c.mode).toBe('intro');
    expect(c.cellPx).toBe(c.fitCellPx);
    let t = 0;
    while (t < CAMERA_INTRO_HOLD_S - 0.05) {
      c.update(1 / 60);
      t += 1 / 60;
      expect(c.cellPx).toBe(c.fitCellPx);
    }
    while (c.cellPx !== c.startCellPx && t < 10) {
      c.update(1 / 60);
      t += 1 / 60;
      expect(c.cellPx).toBeGreaterThanOrEqual(c.fitCellPx);
      expect(Number.isInteger(c.originX) && Number.isInteger(c.originY)).toBe(true);
    }
    expect(c.mode).toBe('auto');
    expect(t).toBeLessThan(CAMERA_INTRO_HOLD_S + 2);
  });

  it('auto zoom only zooms out while the opened box grows (monotonic), quantised to whole sizes', () => {
    const c = cam(28, 36, 14, 18);
    c.snap();
    let last = c.autoCellPx;
    for (let k = 1; k <= 18; k++) {
      c.setOpen(14 - k, Math.min(27, 14 + k), Math.max(0, 18 - k), Math.min(35, 18 + k));
      expect(c.autoCellPx).toBeLessThanOrEqual(last);
      expect(Number.isInteger(c.autoCellPx)).toBe(true);
      last = c.autoCellPx;
      for (let f = 0; f < 120; f++) c.update(1 / 60);
      expect(c.cellPx).toBe(c.autoCellPx); // reached within 2 s
    }
    expect(c.autoCellPx).toBe(c.fitCellPx);
  });

  it('pinch out → manual, clamped to [fit, auto]; pinch in past auto → auto', () => {
    const c = cam(28, 36, 14, 18);
    c.snap();
    const z = c.z;
    c.pinchStart();
    c.pinch(0.5);
    expect(c.mode).toBe('manual');
    expect(c.cellPx).toBe(Math.max(c.fitCellPx, Math.min(c.autoCellPx, Math.round(z * 0.5))));
    c.pinchEnd();
    c.pinchStart();
    c.pinch(4);
    c.pinchEnd();
    expect(c.mode).toBe('auto');
    expect(c.cellPx).toBe(c.autoCellPx);
    c.pinchStart();
    c.pinch(0.001);
    expect(c.cellPx).toBe(c.fitCellPx);
  });

  it('wheel changes manualCellPx by 1.15 with the same clamps', () => {
    const c = cam(28, 36, 14, 18);
    c.snap();
    const z = c.z;
    c.wheel(100);
    expect(c.manualCellPx).toBe(Math.min(Math.round(z) - 1, Math.round(z / 1.15)));
    expect(c.mode).toBe('manual');
    c.wheel(-100);
    c.wheel(-100);
    expect(c.manualCellPx).toBeLessThanOrEqual(c.autoCellPx);
  });

  it('wheel moves at least 1 cell px per notch even at small sizes', () => {
    const c = cam(28, 36, 14, 18);
    c.snap();
    // Find a small manual size between fit and auto, then step: each notch changes it (until a clamp).
    c.pinchStart();
    c.pinch(0.001);
    c.pinchEnd();
    const fit = c.manualCellPx;
    c.wheel(-100);
    expect(c.manualCellPx).toBeGreaterThanOrEqual(Math.min(fit + 1, c.autoCellPx));
    const z = c.manualCellPx;
    if (z > c.fitCellPx) {
      c.wheel(100);
      expect(c.manualCellPx).toBeLessThanOrEqual(z - 1);
    }
  });

  it('zoom button: Show all → manual at fit; Follow → auto; hidden when auto = fit; auto reaching manual returns to auto', () => {
    const c = cam(28, 36, 14, 18);
    c.snap();
    expect(c.zoomButton).toBe('show-all');
    c.pressZoomButton();
    expect(c.mode).toBe('manual');
    expect(c.zoomButton).toBe('follow');
    for (let f = 0; f < 120; f++) c.update(1 / 60);
    expect(c.cellPx).toBe(c.fitCellPx);
    c.pressZoomButton();
    expect(c.mode).toBe('auto');
    for (let f = 0; f < 120; f++) c.update(1 / 60);
    expect(c.cellPx).toBe(c.autoCellPx);
    // Manual at some level; the auto target zooms out to it → auto by itself.
    c.pinchStart();
    c.pinch(0.6);
    c.pinchEnd();
    expect(c.mode).toBe('manual');
    c.setOpen(0, 27, 0, 35);
    expect(c.mode).toBe('auto');
    expect(c.zoomButton).toBeNull();
  });

  it('a manual zoom ends the intro; resize returns to auto and snaps', () => {
    const c = cam(28, 36, 14, 18);
    c.startIntro();
    c.wheel(100);
    expect(c.mode).not.toBe('intro');
    c.pinchStart();
    c.pinch(0.5);
    c.setView(0, 0, PW, PH - 200, DPR);
    expect(c.mode).toBe('auto');
    expect(c.isPinching).toBe(false);
    expect(c.cellPx).toBe(c.autoCellPx);
  });
});
