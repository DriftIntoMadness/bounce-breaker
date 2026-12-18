import { TIERS_PER_MAP } from '../src/config/balance';
import { expect, frames, game, open, sampleFrames, SHOTS, test, until, type GameApi } from './helpers';

/** `run` counts finished runs: a new run = a new picture for the camera. */
type Cam = GameApi['camera'] & { t: number; play: { x: number; y: number; w: number; h: number }; run: number; tier: number; banner: boolean };
const PICK_CAM =
  '({ ...g.camera, t: g.gameTime, play: g.layout.playArea, run: g.events.runEnds, tier: g.tier, banner: g.bannerVisible, dpr: g.layout.dpr })';

for (const [w, h] of [
  [412, 915],
  [360, 640],
] as const) {
  test.describe(`${w}x${h}`, () => {
    test.use({ viewport: { width: w, height: h } });
    test('fresh start: whole picture for ~1 s, then dives in to 7 cells across S (criteria 3, 4)', async ({ page }) => {
      await page.goto(`./?seed=1&nosave=1&menu=0`);
      // Sample from the very first frames, in the page.
      await page.waitForFunction(() => !!(window as unknown as { __game?: { layout: unknown } }).__game?.layout);
      const samples = await page.evaluate(async () => {
        const g = (window as unknown as { __game: GameApi }).__game;
        const out: Array<{ ms: number; c: GameApi['camera'] }> = [];
        const start = performance.now();
        while (performance.now() - start < 3300) {
          await new Promise((r) => requestAnimationFrame(r));
          out.push({ ms: performance.now(), c: JSON.parse(JSON.stringify(g.camera)) });
        }
        return { out };
      });
      // Times relative to page load (navigation start).
      const rel = samples.out.map((s) => ({ t: s.ms / 1000, c: s.c }));
      const first = rel.find((s) => s.t >= 0)!;
      expect(first.t).toBeLessThan(1.2);
      for (const s of rel) {
        // Criterion 4 on every frame.
        expect(Number.isInteger(s.c.cellPx) && Number.isInteger(s.c.originX) && Number.isInteger(s.c.originY)).toBe(true);
        expect(s.c.cellPx).toBeGreaterThanOrEqual(s.c.fitCellPx);
      }
      const early = rel.filter((s) => s.t <= 0.2);
      for (const s of early) {
        expect(s.c.cellPx).toBe(s.c.fitCellPx);
        expect(s.c.mode).toBe('intro');
      }
      const at09 = rel.filter((s) => s.t <= 0.9);
      for (const s of at09) expect(s.c.cellPx).toBe(s.c.fitCellPx);
      const g = await game(page);
      const c = g.camera;
      // The camera view: the play area below the tool row (zoom / test buttons).
      const pw = Math.round(g.layout.view.w * g.layout.dpr);
      const ph = Math.round(g.layout.view.h * g.layout.dpr);
      expect(c.mode).toBe('auto');
      expect(c.cellPx).toBe(c.startCellPx);
      expect(c.startCellPx).toBe(Math.max(c.fitCellPx, Math.floor(Math.min(pw, ph) / 7)));
      expect(Math.floor(c.visibleCols)).toBe(7);
      // The start cell centre is drawn within one cell of the play-area centre.
      expect(g.balls).toBe(0);
      expect(g.open.minCol).toBe(g.open.maxCol); // untouched: the opened box is S alone, so the view centre is S
      const sx = c.originX + c.cx * c.cellPx;
      const pcx = (g.layout.view.x + g.layout.view.w / 2) * g.layout.dpr;
      expect(Math.abs(sx - pcx)).toBeLessThanOrEqual(c.cellPx);
      if (w === 412) await page.screenshot({ path: `${SHOTS}/camera-start-${w}x${h}.png` });
    });
  });
}

test('autoplay x4 for 60 s: auto zoom never zooms in within a picture, follows its target within 2 s, reaches fit at each clear (criteria 4, 6)', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, '?autoplay=1&speed=4&seed=1&nosave=1');
  const s = await sampleFrames<Cam>(page, 60_000, PICK_CAM);
  let changedAt = 0;
  let lastTarget = -1;
  let lastAuto = Infinity;
  let pic = `${s[0]!.run}/${s[0]!.tier}`;
  let bannerStart = -1;
  const frameMs = 60_000 / s.length;
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    expect(Number.isInteger(c.cellPx) && Number.isInteger(c.originX) && Number.isInteger(c.originY)).toBe(true);
    expect(c.cellPx).toBeGreaterThanOrEqual(c.fitCellPx);
    const key = `${c.run}/${c.tier}`;
    if (key !== pic) {
      pic = key;
      lastAuto = Infinity;
    }
    expect(c.autoCellPx, `frame ${i}`).toBeLessThanOrEqual(lastAuto);
    lastAuto = c.autoCellPx;
    const target = c.mode === 'intro' ? c.fitCellPx : c.mode === 'manual' ? c.manualCellPx : c.autoCellPx;
    if (target !== lastTarget) {
      lastTarget = target;
      changedAt = i;
    }
    // Within 2.0 s real time of the last target change, cellPx equals it.
    if (c.mode !== 'intro' && (i - changedAt) * frameMs > 2000) expect(c.cellPx, `frame ${i}`).toBe(target);
    if (c.banner && bannerStart < 0) bannerStart = i;
    if (!c.banner) bannerStart = -1;
    if (bannerStart >= 0 && (i - bannerStart) * frameMs > 2000) expect(c.cellPx).toBe(c.fitCellPx);
  }
  const g = await game(page);
  console.log(`Camera run: ${s.length} frames, ended at tier ${g.tier} after ${g.events.runEnds} runs`);
  expect(g.tier).toBeGreaterThanOrEqual(1);
});

test('pinch (debug helper and a real two-finger touch gesture) and the mouse wheel (criterion 7)', async ({ page }) => {
  await open(page, '?seed=1&nosave=1&tier=1');
  await until(page, 'g.camera.mode === "auto" && g.camera.cellPx === g.camera.autoCellPx', 5000);
  let g = await game(page);
  const z = g.camera.z;
  await page.evaluate(() => (window as unknown as { __game: { debugPinch(f: number): void } }).__game.debugPinch(0.5));
  await frames(page, 2); // __game is copied once per frame
  g = await game(page);
  const want = Math.max(g.camera.fitCellPx, Math.min(g.camera.autoCellPx, Math.round(z * 0.5)));
  expect(Math.abs(g.camera.cellPx - want)).toBeLessThanOrEqual(1);
  expect(g.camera.mode).toBe('manual');
  await page.evaluate(() => (window as unknown as { __game: { debugPinch(f: number): void } }).__game.debugPinch(4));
  await frames(page, 2);
  g = await game(page);
  expect(g.camera.cellPx).toBe(g.camera.autoCellPx);
  expect(g.camera.mode).toBe('auto');

  // Real two-pointer touch pinch on the canvas (fingers move together: factor 0.5).
  const p = g.layout.playArea;
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  await page.evaluate(
    async ({ cx, cy }) => {
      const c = document.getElementById('game')!;
      const ev = (type: string, id: number, x: number, y: number) =>
        c.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true, isPrimary: id === 1 }));
      ev('pointerdown', 1, cx - 100, cy);
      ev('pointerdown', 2, cx + 100, cy);
      for (let k = 1; k <= 10; k++) {
        const d = 100 - 5 * k;
        ev('pointermove', 1, cx - d, cy);
        ev('pointermove', 2, cx + d, cy);
        await new Promise((r) => requestAnimationFrame(r));
      }
      ev('pointerup', 1, cx - 50, cy);
      ev('pointerup', 2, cx + 50, cy);
    },
    { cx, cy },
  );
  await frames(page, 2);
  const g2 = await game(page);
  const want2 = Math.max(g2.camera.fitCellPx, Math.min(g2.camera.autoCellPx, Math.round(g.camera.z * 0.5)));
  expect(Math.abs(g2.camera.cellPx - want2)).toBeLessThanOrEqual(1);
  expect(g2.camera.mode).toBe('manual');
  expect(g2.balls).toBe(0);
  expect(g2.taps).toBe(0);

  // Back to auto with "Follow", then the wheel: one notch out = / 1.15.
  await page.locator('#btn-zoom').tap();
  await until(page, 'g.camera.mode === "auto" && g.camera.cellPx === g.camera.autoCellPx', 3000);
  const before = (await game(page)).camera;
  await page.mouse.move(cx, cy);
  await page.mouse.wheel(0, 100);
  await page.waitForTimeout(100);
  const after = (await game(page)).camera;
  expect(after.manualCellPx).toBe(Math.max(after.fitCellPx, Math.min(after.autoCellPx, Math.min(Math.round(before.z) - 1, Math.round(before.z / 1.15)))));
  expect(after.mode).toBe('manual');
});

test('zoom button: Show all → fit within 2 s (manual, Follow) → back to auto; hidden at fit (criterion 8)', async ({ page }) => {
  await open(page, '?seed=1&nosave=1&tier=1');
  await until(page, 'g.camera.mode === "auto" && g.camera.cellPx === g.camera.autoCellPx', 5000);
  await expect(page.locator('#btn-zoom')).toHaveText('Show all');
  expect((await game(page)).layout.buttons.zoom).not.toBeNull();
  await page.locator('#btn-zoom').tap();
  const t0 = Date.now();
  await until(page, 'g.camera.cellPx === g.camera.fitCellPx', 2000);
  expect(Date.now() - t0).toBeLessThan(2100);
  let g = await game(page);
  expect(g.camera.mode).toBe('manual');
  await expect(page.locator('#btn-zoom')).toHaveText('Follow');
  await page.screenshot({ path: `${SHOTS}/camera-show-all.png` });
  await page.locator('#btn-zoom').tap();
  await until(page, 'g.camera.mode === "auto" && g.camera.cellPx === g.camera.autoCellPx', 2000);

  // Everything visible (tiny picture fully broken = fit): the button disappears.
  await open(page, '?seed=1&nosave=1&balls=40&speed=16');
  await until(page, 'g.bannerVisible', 30_000);
  // (Tutorial win banner: the picture is fully broken.)
  await until(page, 'g.camera.autoCellPx === g.camera.fitCellPx', 2000);
  g = await game(page);
  expect(g.layout.buttons.zoom).toBeNull();
  await expect(page.locator('#btn-zoom')).toBeHidden();
});

test('mid zoom screenshot while the picture opens up', async ({ page }) => {
  await open(page, '?seed=1&nosave=1&tier=1&balls=25&wear=0&speed=4');
  await until(page, 'g.progress > 25 && g.camera.mode === "auto"', 30_000);
  const g = await game(page);
  expect(g.camera.cellPx).toBeLessThan(g.camera.startCellPx);
  expect(g.camera.cellPx).toBeGreaterThanOrEqual(g.camera.fitCellPx);
  await page.screenshot({ path: `${SHOTS}/camera-mid-zoom-level1.png` });
});

test.describe('360x640, the biggest maps', () => {
  test.use({ viewport: { width: 360, height: 640 } });
  test('every map fits with whole-number cells and its HUD name fits; the guitar (Level 16) zoomed start and Show all', async ({ page }) => {
    // Tier 0 = heart tutorial, then map m (1-based) on tiers (m − 1) × N + 1 … m × N.
    const ids = new Set<string>();
    for (let k = -1; k < 16; k++) {
      const t = k < 0 ? 0 : k * TIERS_PER_MAP + 1;
      await open(page, `?seed=1&nosave=1&tier=${t}`);
      const g = await game(page);
      expect(g.tier).toBe(t);
      ids.add(g.mapId);
      await expect(page.locator('#progress-text')).toHaveText(t === 0 ? '0% · Tutorial' : new RegExp(`^0% · Level ${k + 1} - .+ - Tier 1$`.replace(/ /g, '\\s')));
      // The name fits the progress area at 360 px (one line or two smaller ones), never cut off.
      const fit = await page.locator('#progress-text').evaluate((e) => {
        const r = e.getBoundingClientRect();
        const p = e.closest('.progress')!.getBoundingClientRect();
        return { overflowX: e.scrollWidth > e.clientWidth + 1, overflowY: e.scrollHeight > e.clientHeight + 1, inside: r.left >= p.left - 0.5 && r.right <= p.right + 0.5 && r.top >= p.top - 0.5 };
      });
      expect(fit, `tier ${t} (${g.mapId})`).toEqual({ overflowX: false, overflowY: false, inside: true });
      const c = g.camera;
      expect(Number.isInteger(c.fitCellPx) && c.fitCellPx >= 1, `tier ${t} (${g.mapId}) fit ${c.fitCellPx}`).toBe(true);
    }
    expect(ids.size).toBe(17);
    expect((await game(page)).mapId).toBe('guitar');
    // The guitar: zoomed start, then the whole picture.
    await until(page, 'g.camera.mode === "auto" && g.camera.cellPx === g.camera.startCellPx', 5000);
    await page.screenshot({ path: `${SHOTS}/guitar-start-360x640.png` });
    await page.locator('#btn-zoom').tap();
    await until(page, 'g.camera.cellPx === g.camera.fitCellPx', 3000);
    const g = await game(page);
    expect(Number.isInteger(g.camera.originX) && Number.isInteger(g.camera.originY)).toBe(true);
    // Grid + frame inside the play area (device px).
    const p = g.layout.view;
    const d = g.layout.dpr;
    expect(g.camera.originX - g.camera.cellPx).toBeGreaterThanOrEqual(Math.floor(p.x * d));
    expect(g.camera.originY - g.camera.cellPx).toBeGreaterThanOrEqual(Math.floor(p.y * d));
    console.log(`Guitar at 360x640: fit ${g.camera.fitCellPx} px/cell, start ${g.camera.startCellPx} px/cell`);
    await page.screenshot({ path: `${SHOTS}/guitar-show-all-360x640.png` });
  });
});
