import { endRun, expect, frames, game, open, runWithHeavy, SHOTS, snapshot, test, until, type GameApi, type Rect } from './helpers';

const inside = (a: Rect, b: Rect): boolean =>
  a.x >= b.x - 0.01 && a.y >= b.y - 0.01 && a.x + a.w <= b.x + b.w + 0.01 && a.y + a.h <= b.y + b.h + 0.01;

function buttonRects(g: GameApi): Rect[] {
  return Object.values(g.layout.buttons).filter((r): r is Rect => r !== null);
}

/** The HTML elements sit exactly at the rects `__game.layout` reports. */
async function expectDomMatchesLayout(page: import('@playwright/test').Page, g: GameApi): Promise<void> {
  const ids: Array<[string, Rect | null]> = [
    ['#btn-pause', g.layout.buttons.pause],
    ['#chip-basic', g.layout.buttons.chipBasic],
    ['#chip-heavy', g.layout.buttons.chipHeavy],
    ['#btn-summon', g.layout.buttons.summon],
    ['#btn-bomb', g.layout.buttons.bomb],
    ['#btn-zoom', g.layout.buttons.zoom],
  ];
  for (const [sel, r] of ids) {
    if (!r) continue;
    // Layout box without transforms (Summon / Bomb may be mid-pulse).
    const box = await page.locator(sel).evaluate((e) => {
      const h = e as HTMLElement;
      // Chips sit inside the scrollable class picker (phase 4): add its position, minus its scroll.
      const p = h.offsetParent as HTMLElement | null;
      const inPicker = p !== null && p.id === 'class-picker';
      const ox = inPicker ? p.offsetLeft - p.scrollLeft : 0;
      const oy = inPicker ? p.offsetTop - p.scrollTop : 0;
      return { x: h.offsetLeft + ox, y: h.offsetTop + oy, width: h.offsetWidth, height: h.offsetHeight };
    });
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
      await runWithHeavy(page, '&bomb=1');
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
  await open(page, '?seed=3&tier=1&balls=50&wear=0&nosave=1');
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
    await runWithHeavy(page, '&bomb=1');
    const hint = (await page.locator('#hint').boundingBox())!;
    expect(hint).not.toBeNull();
    const ids = ['#btn-summon', '#btn-bomb', '#chip-basic', '#chip-heavy', '#btn-pause'];
    for (const id of ids) {
      const b = (await page.locator(id).boundingBox())!;
      const hit = hint.x < b.x + b.width && b.x < hint.x + hint.width && hint.y < b.y + b.height && b.y < hint.y + hint.height;
      expect(hit, `hint over ${id}`).toBe(false);
    }
    await page.screenshot({ path: `${SHOTS}/hint-${w}x${h}.png` });
  });
}

for (const [w, h] of [
  [360, 640],
  [412, 915],
] as const) {
  test(`${w}x${h}: the +100T test button and the zoom button sit in the tool row, never over the picture or another button`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await runWithHeavy(page, '&bomb=1');
    const g = await game(page);
    const l = g.layout;
    const tb = (await page.locator('#btn-test-coins').boundingBox())!;
    const t: Rect = { x: tb.x, y: tb.y, w: tb.width, h: tb.height };
    expect(inside(t, l.toolRow)).toBe(true);
    const over = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    expect(over(t, l.view)).toBe(false);
    expect(inside(l.buttons.zoom!, l.toolRow)).toBe(true);
    for (const r of buttonRects(g)) if (r !== l.buttons.testCoins) expect(over(t, r), JSON.stringify(r)).toBe(false);
    // The picture is never drawn in the tool row: at fit zoom ("Show all") the grid starts below it.
    await page.locator('#btn-zoom').tap();
    await until(page, 'g.camera.cellPx === g.camera.fitCellPx', 3000);
    const c = (await game(page)).camera;
    expect(c.originY - c.cellPx).toBeGreaterThanOrEqual(Math.floor(l.view.y * l.dpr));
    // And the canvas there is plain background.
    const px = await page.evaluate(
      ({ x, y, dpr }) => {
        const ctx = (document.getElementById('game') as HTMLCanvasElement).getContext('2d')!;
        return Array.from(ctx.getImageData(Math.round(x * dpr), Math.round(y * dpr), 1, 1).data.slice(0, 3));
      },
      { x: l.toolRow.x + l.toolRow.w / 2, y: l.toolRow.y + l.toolRow.h / 2, dpr: l.dpr },
    );
    expect(px).toEqual([0x14, 0x10, 0x1f]);
    await page.screenshot({ path: `${SHOTS}/test-button-tool-row-${w}x${h}.png` });

    // Reachable on the summary (above the dim) and in the tree footer next to Play (never over Play).
    await endRun(page);
    await page.locator('#btn-test-coins').tap();
    await until(page, 'g.coins >= 1e14', 3000);
    await page.locator('#btn-summary-upgrade').tap();
    const fb = (await page.locator('.tree-foot').boundingBox())!;
    const pb = (await page.locator('#tree-play').boundingBox())!;
    const tb2 = (await page.locator('#btn-test-coins').boundingBox())!;
    expect(tb2.y).toBeGreaterThanOrEqual(fb.y - 0.5);
    expect(tb2.y + tb2.height).toBeLessThanOrEqual(fb.y + fb.height + 0.5);
    expect(tb2.x).toBeGreaterThanOrEqual(pb.x + pb.width);
    expect(tb2.x + tb2.width).toBeLessThanOrEqual(w);
    expect(pb.width).toBeGreaterThanOrEqual(200);
    expect(pb.height).toBeGreaterThanOrEqual(56);
    const b0 = (await game(page)).coins;
    await page.locator('#btn-test-coins').tap();
    await until(page, `g.coins > ${b0}`, 3000);
    await page.screenshot({ path: `${SHOTS}/test-button-tree-${w}x${h}.png` });
  });
}

test('the hint never shares the line with "Need N": it hides while the message shows (gate fix)', async ({ page }) => {
  await open(page, '?seed=5&nosave=1&tier=1&coins=500');
  await expect(page.locator('#hint')).toContainText('Balls wear out with every bounce');
  // Summon until unaffordable while the wear hint is up.
  const r = await page.evaluate(() => {
    const b = document.getElementById('btn-summon')!;
    const g = (window as unknown as { __game: { lastSummonResult: string | null } }).__game;
    for (let i = 0; i < 200; i++) {
      const init = { button: 0, bubbles: true, cancelable: true, pointerType: 'touch', pointerId: 500 + i, isPrimary: true };
      b.dispatchEvent(new PointerEvent('pointerdown', init));
      b.dispatchEvent(new PointerEvent('pointerup', init));
      if (g.lastSummonResult === 'too-poor') return i;
    }
    return -1;
  });
  expect(r).toBeGreaterThan(0);
  await frames(page, 2);
  await expect(page.locator('#message')).toHaveText(/^Need \d+$/);
  await expect(page.locator('#hint')).toBeHidden();
  await page.screenshot({ path: `${SHOTS}/hint-vs-need.png` });
  // After the message (1 s) the hint is back.
  await expect(page.locator('#message')).toBeHidden({ timeout: 2000 });
  await expect(page.locator('#hint')).toBeVisible();
});
