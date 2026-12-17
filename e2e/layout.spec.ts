import { expect, frames, game, open, SHOTS, snapshot, test, type GameApi, type Rect } from './helpers';

const inside = (a: Rect, b: Rect): boolean =>
  a.x >= b.x - 0.01 && a.y >= b.y - 0.01 && a.x + a.w <= b.x + b.w + 0.01 && a.y + a.h <= b.y + b.h + 0.01;

function buttonRects(g: GameApi): Rect[] {
  return Object.values(g.layout.buttons).filter((r): r is Rect => r !== null);
}

/** The HTML elements sit exactly at the rects `__game.layout` reports. */
async function expectDomMatchesLayout(page: import('@playwright/test').Page, g: GameApi): Promise<void> {
  const ids: Array<[string, Rect | null]> = [
    ['#btn-pause', g.layout.buttons.pause],
    ['#btn-tree', g.layout.buttons.tree],
    ['#chip-basic', g.layout.buttons.chipBasic],
    ['#chip-heavy', g.layout.buttons.chipHeavy],
    ['#btn-summon', g.layout.buttons.summon],
    ['#btn-bomb', g.layout.buttons.bomb],
    ['#btn-zoom', g.layout.buttons.zoom],
  ];
  for (const [sel, r] of ids) {
    if (!r) continue;
    const box = (await page.locator(sel).boundingBox())!;
    expect(Math.abs(box.x - r.x), sel).toBeLessThan(1);
    expect(Math.abs(box.y - r.y), sel).toBeLessThan(1);
    expect(Math.abs(box.width - r.w), sel).toBeLessThan(1);
    expect(Math.abs(box.height - r.h), sel).toBeLessThan(1);
  }
}

for (const [w, h] of [
  [360, 640],
  [412, 915],
] as const) {
  test.describe(`${w}x${h}`, () => {
    test.use({ viewport: { width: w, height: h } });
    test('whole-number cells, Summon and Bomb ≥ 96 × 64, buttons ≥ 44 px (phase 2 criterion 33; 2b criteria 11, 24)', async ({ page }) => {
      // Heavy and Bomb unlocked so every button is laid out.
      await open(page, '?seed=1&nosave=1&coins=10000&bomb=1');
      await page.locator('#btn-tree').tap();
      await page.locator('button[data-node="power"]').tap();
      await page.locator('#tree-buy').tap();
      await page.locator('button[data-node="heavyUnlock"]').tap();
      await page.locator('#tree-buy').tap();
      await page.locator('#tree-close').tap();
      await frames(page, 2);
      const g = await game(page);
      expect(g.layout.cssWidth).toBe(w);
      expect(g.layout.cssHeight).toBe(h);
      expect(Number.isInteger(g.camera.cellPx)).toBe(true);
      expect(g.camera.cellPx).toBeGreaterThanOrEqual(g.camera.fitCellPx);
      expect(g.layout.buttons.chipHeavy).not.toBeNull();
      const { summon, bomb } = g.layout.buttons;
      expect(bomb).not.toBeNull();
      for (const r of [summon, bomb!]) {
        expect(r.w).toBeGreaterThanOrEqual(96);
        expect(r.h).toBeGreaterThanOrEqual(64);
        expect(inside(r, g.layout.bottomBar)).toBe(true);
      }
      expect(bomb!.x).toBeGreaterThan(summon.x + summon.w);
      for (const r of buttonRects(g)) {
        expect(r.w).toBeGreaterThanOrEqual(44);
        expect(r.h).toBeGreaterThanOrEqual(44);
      }
      await expectDomMatchesLayout(page, g);
      await page.screenshot({ path: `${SHOTS}/layout-${w}x${h}.png` });
    });
  });
}

test('safe areas of 40 px on all four sides keep the HUD clear of the edges (criterion 32)', async ({ page }) => {
  await open(page, '?seed=1&nosave=1&balls=5');
  await page.evaluate(() => {
    const s = document.documentElement.style;
    for (const side of ['top', 'right', 'bottom', 'left']) s.setProperty(`--safe-${side}`, '40px');
    window.dispatchEvent(new Event('resize'));
  });
  await frames(page, 2);
  const g = await game(page);
  const { cssWidth: W, cssHeight: H } = g.layout;
  for (const r of [g.layout.topBar, g.layout.bottomBar, ...buttonRects(g)]) {
    expect(r.x).toBeGreaterThanOrEqual(40);
    expect(r.y).toBeGreaterThanOrEqual(40);
    expect(r.x + r.w).toBeLessThanOrEqual(W - 40);
    expect(r.y + r.h).toBeLessThanOrEqual(H - 40);
  }
  expect(Number.isInteger(g.camera.cellPx)).toBe(true);
  await expectDomMatchesLayout(page, g);
  await page.screenshot({ path: `${SHOTS}/layout-safe-areas-40.png` });
});

test('resizing while paused changes no ball state; cells stay whole device pixels (criterion 14)', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await open(page, '?seed=3&balls=50&nosave=1');
  await page.waitForTimeout(500);
  await page.locator('#btn-pause').tap();
  await frames(page, 2);
  const before = await snapshot(page);
  const t0 = (await game(page)).gameTime;
  const cells: number[] = [];
  for (const [w, h] of [
    [360, 740],
    [412, 915],
  ] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForFunction(([w, h]) => {
      const l = (window as unknown as { __game: GameApi }).__game.layout;
      return l.cssWidth === w && l.cssHeight === h;
    }, [w, h] as const);
    await frames(page, 3);
    const g = await game(page);
    expect(Number.isInteger(g.camera.cellPx)).toBe(true);
    expect(Number.isInteger(g.camera.originX) && Number.isInteger(g.camera.originY)).toBe(true);
    expect(g.camera.mode).not.toBe('manual');
    cells.push(g.camera.fitCellPx);
    expect(await snapshot(page)).toEqual(before);
    expect(g.gameTime).toBe(t0);
  }
  expect(cells[0]).not.toBe(cells[1]); // the camera really re-fitted
});

for (const [w, h] of [
  [360, 640],
  [412, 915],
  [915, 412],
] as const) {
  test(`${w}x${h}: the "Tap Summon!" hint and the message never cover a chip or button`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await open(page, '?seed=1&nosave=1&coins=1300&bomb=1');
    await page.locator('#btn-tree').tap();
    for (const id of ['power', 'heavyUnlock']) {
      await page.locator(`button.node[data-node="${id}"]`).tap();
      await page.locator('#tree-buy').tap();
    }
    await page.locator('#tree-close').tap();
    await frames(page, 2);
    const hint = (await page.locator('#hint').boundingBox())!;
    expect(hint).not.toBeNull();
    const ids = ['#btn-summon', '#btn-bomb', '#chip-basic', '#chip-heavy', '#btn-tree', '#btn-pause'];
    for (const id of ids) {
      const b = (await page.locator(id).boundingBox())!;
      const hit = hint.x < b.x + b.width && b.x < hint.x + hint.width && hint.y < b.y + b.height && b.y < hint.y + hint.height;
      expect(hit, `hint over ${id}`).toBe(false);
    }
    await page.screenshot({ path: `${SHOTS}/hint-${w}x${h}.png` });
  });
}
