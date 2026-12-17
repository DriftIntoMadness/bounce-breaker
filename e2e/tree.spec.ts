import type { Page } from '@playwright/test';
import { expect, frames, game, open, SHOTS, snapshot, syncSummon, test } from './helpers';

const node = (page: Page, id: string) => page.locator(`button.node[data-node="${id}"]`);

/** Taps a node, then Buy; returns the coins paid. Coins don't change otherwise (no balls). */
async function buy(page: Page, id: string): Promise<number> {
  await node(page, id).tap();
  const before = (await game(page)).coins;
  await page.locator('#tree-buy').tap();
  return before - (await game(page)).coins;
}

test('tree screen layout with the Bomb nodes and initial node states (phase 2 criterion 22, 2b criterion 24)', async ({ page }) => {
  await open(page, '?seed=1&nosave=1');
  await page.locator('#btn-tree').tap();
  await expect(page.locator('#tree-screen')).toBeVisible();
  expect((await game(page)).screen).toBe('tree');
  await expect(page.locator('button.node')).toHaveCount(11);
  await expect(page.locator('#tree-screen svg line')).toHaveCount(10);

  // 4 columns: row 1 Power (1), Speed (3), Coin Value (4); row 2 Heavy (1), Bomb (2), Bulk (4);
  // row 3 Heavy Impact (1), Blast Power (2), Recharge (3); row 4 Blast Radius (2). Root at the bottom centre.
  const box = async (id: string) => (await node(page, id).boundingBox())!;
  const ids = ['root', 'power', 'speed', 'coinValue', 'heavyUnlock', 'bombUnlock', 'bulk', 'heavyImpact', 'blastPower', 'recharge', 'blastRadius'];
  const b = Object.fromEntries(await Promise.all(ids.map(async (id) => [id, await box(id)] as const)));
  for (const id of ids) {
    expect(b[id]!.width, id).toBeGreaterThanOrEqual(64);
    expect(b[id]!.height, id).toBeGreaterThanOrEqual(64);
  }
  const same = (a: string, c: string, k: 'x' | 'y') => expect(Math.abs(b[a]![k] - b[c]![k]), `${a} ${k} ${c}`).toBeLessThan(1);
  same('power', 'speed', 'y');
  same('speed', 'coinValue', 'y');
  same('heavyUnlock', 'bombUnlock', 'y');
  same('bombUnlock', 'bulk', 'y');
  same('heavyImpact', 'blastPower', 'y');
  same('blastPower', 'recharge', 'y');
  same('power', 'heavyUnlock', 'x');
  same('heavyUnlock', 'heavyImpact', 'x');
  same('bombUnlock', 'blastPower', 'x');
  same('blastPower', 'blastRadius', 'x');
  same('coinValue', 'bulk', 'x');
  same('speed', 'recharge', 'x');
  expect(b.power!.y).toBeLessThan(b.root!.y);
  expect(b.heavyUnlock!.y).toBeLessThan(b.power!.y);
  expect(b.heavyImpact!.y).toBeLessThan(b.heavyUnlock!.y);
  expect(b.blastRadius!.y).toBeLessThan(b.blastPower!.y);
  expect(b.power!.x).toBeLessThan(b.bombUnlock!.x);
  expect(b.bombUnlock!.x).toBeLessThan(b.speed!.x);
  expect(b.speed!.x).toBeLessThan(b.coinValue!.x);
  // Inside the screen width (no horizontal scrolling).
  for (const id of ids) expect(b[id]!.x + b[id]!.width).toBeLessThanOrEqual(page.viewportSize()!.width);

  for (const id of ['power', 'speed', 'coinValue']) {
    await expect(node(page, id)).toHaveAttribute('data-state', 'unaffordable');
    await expect(node(page, id).locator('.node-level')).toHaveText('Lv 0');
    await expect(node(page, id).locator('.node-cost')).toHaveText(/^\d+$/);
  }
  for (const [id, parent] of [
    ['heavyUnlock', 'Power'],
    ['heavyImpact', 'Heavy Balls'],
    ['bulk', 'Coin Value'],
    ['bombUnlock', 'Power'],
    ['blastPower', 'Bomb'],
    ['blastRadius', 'Blast Power'],
    ['recharge', 'Bomb'],
  ]) {
    await expect(node(page, id!)).toHaveAttribute('data-state', 'locked');
    await expect(node(page, id!).locator('.node-needs')).toHaveText(`Needs ${parent}`);
    await expect(node(page, id!).locator('.node-level')).toHaveText('Lv 0');
  }
  await expect(page.locator('#tree-dot')).toBeHidden();
  await page.screenshot({ path: `${SHOTS}/tree-with-bomb-nodes.png` });
});

test('buying nodes deducts the cost, updates derived stats and stops at max (criteria 23, 24)', async ({ page }) => {
  await open(page, '?seed=1&nosave=1&coins=1000000000000');
  await expect(page.locator('#tree-dot')).toBeVisible();
  await page.locator('#btn-tree').tap();

  // Power: each purchase deducts exactly the cost shown on the node; damage +1 in the same frame.
  for (let level = 0; level < 4; level++) {
    const shown = Number(await node(page, 'power').locator('.node-cost').textContent());
    const d0 = (await game(page)).derived.damageBasic;
    expect(await buy(page, 'power')).toBe(shown);
    const g = await game(page);
    expect(g.tree.power).toBe(level + 1);
    expect(g.derived.damageBasic).toBe(d0 + 1);
  }
  await expect(page.locator('#panel-effect')).toHaveText(/^Damage \d+ → \d+$/);

  // Locked → Buy disabled.
  await node(page, 'bulk').tap();
  await expect(page.locator('#tree-buy')).toBeDisabled();
  await expect(page.locator('#panel-effect')).toHaveText(/^Ball prices ×1\.00 → ×0\.\d\d$/);

  // Speed stops at its max; Buy stays open and becomes disabled; the node shows MAX.
  await node(page, 'speed').tap();
  for (let i = 0; i < 40 && (await page.locator('#tree-buy').isEnabled()); i++) await page.locator('#tree-buy').tap();
  const g = await game(page);
  expect(g.tree.speed).toBe(15);
  await expect(page.locator('#tree-buy')).toBeDisabled();
  await expect(node(page, 'speed').locator('.node-level')).toHaveText('MAX');
  await expect(node(page, 'speed')).toHaveAttribute('data-state', 'maxed');

  // Coin Value, then Bulk Discount up to 10; Heavy Balls up to 1.
  await buy(page, 'coinValue');
  await node(page, 'bulk').tap();
  for (let i = 0; i < 20 && (await page.locator('#tree-buy').isEnabled()); i++) await page.locator('#tree-buy').tap();
  await buy(page, 'heavyUnlock');
  await expect(page.locator('#tree-buy')).toBeDisabled();
  const h = await game(page);
  expect(h.tree.bulk).toBe(10);
  expect(h.tree.heavyUnlock).toBe(1);
  await page.screenshot({ path: `${SHOTS}/tree-bought.png` });
});

test('Speed applies to existing balls at once; coins keep rising while the tree is open (criteria 23, 24)', async ({ page }) => {
  await open(page, '?seed=1&nosave=1&balls=20&coins=1000');
  await page.locator('#btn-tree').tap();
  const c0 = (await game(page)).coins;
  await page.waitForTimeout(1000);
  expect((await game(page)).coins).toBeGreaterThan(c0);

  const s0 = (await game(page)).derived.speedBasic;
  await node(page, 'speed').tap();
  await expect(page.locator('#panel-effect')).toHaveText(/^Speed \+0% → \+\d+%$/);
  await page.locator('#tree-buy').tap();
  const g = await game(page);
  expect(g.tree.speed).toBe(1);
  expect(g.derived.speedBasic).toBeGreaterThan(s0);
  for (const b of await snapshot(page)) expect(Math.hypot(b.vx, b.vy)).toBeCloseTo(g.derived.speedBasic, 9);
  await page.screenshot({ path: `${SHOTS}/tree.png` });
});

test('Heavy Balls unlocks the Heavy chip with NEW; selecting it buys heavy balls (criterion 25)', async ({ page }) => {
  await open(page, '?seed=1&nosave=1&coins=100000');
  await page.locator('#btn-tree').tap();
  await buy(page, 'power');
  await buy(page, 'heavyUnlock');
  await page.locator('#tree-close').tap();
  await frames(page, 2);

  const chip = page.locator('#chip-heavy');
  await expect(chip).toBeVisible();
  await expect(chip.locator('.chip-new')).toBeVisible();
  await expect(chip.locator('.chip-new')).toHaveText('NEW');
  const g0 = await game(page);
  expect(g0.layout.buttons.chipHeavy).not.toBeNull();
  expect(g0.selected).toBe('basic'); // selection does not change by itself
  const price = g0.nextPrice.heavy!;
  await expect(chip.locator('.chip-price')).toHaveText(String(price));
  await page.screenshot({ path: `${SHOTS}/game-heavy-chip-new.png` });

  await chip.tap();
  await expect(chip.locator('.chip-new')).toBeHidden();
  expect((await game(page)).selected).toBe('heavy');

  const r = await syncSummon(page);
  expect(r.result).toBe('bought');
  const g = await game(page);
  expect(g.ballsByClass.heavy).toBe(1);
  expect(g.balls).toBe(1);
  expect(r.coins).toBe(g0.coins - price);
  expect(r.snapshot[0]!.cls).toBe('heavy');
  expect(Math.hypot(r.snapshot[0]!.vx, r.snapshot[0]!.vy)).toBeCloseTo(g.derived.speedHeavy, 9);

  // Drawn as a heavy ball: pause, then sample the canvas at the ball centre and 0.27 cell out.
  await page.locator('#btn-pause').tap();
  await frames(page, 2);
  const px = await page.evaluate(() => {
    const w = window as unknown as {
      __game: { camera: { originX: number; originY: number; cellPx: number }; ballsSnapshot(): { x: number; y: number }[] };
    };
    const g = w.__game;
    const b = g.ballsSnapshot()[0]!;
    const c = document.getElementById('game') as HTMLCanvasElement;
    const ctx = c.getContext('2d')!;
    const gx = g.camera.originX;
    const gy = g.camera.originY;
    const at = (dx: number, dy: number) => {
      const d = ctx.getImageData(Math.round(gx + (b.x + dx) * g.camera.cellPx), Math.round(gy + (b.y + dy) * g.camera.cellPx), 1, 1).data;
      return [d[0], d[1], d[2]];
    };
    return { centre: at(0, 0), ring: [at(0.27, 0), at(-0.27, 0), at(0, 0.27), at(0, -0.27)] };
  });
  const near = (a: number[], b: number[], tol: number) => a.every((v, i) => Math.abs(v - b[i]!) <= tol);
  expect(near(px.centre, [0x5a, 0x5f, 0x6e], 6), `centre ${px.centre}`).toBe(true);
  // At 0.27 cell (outside a basic ball's 0.25 radius) the heavy ball is still there: fill or rim.
  // Fill #5a5f6e, rim #c9cfdb and their anti-aliased blends are all blue-greys with B ≈ R + 20;
  // the background is darker and the picture colours are warm (B < R).
  const heavyish = px.ring.filter((c) => c[0]! >= 0x5a - 8 && c[0]! <= 0xc9 + 8 && c[2]! - c[0]! >= 10 && c[2]! - c[0]! <= 30);
  expect(heavyish.length, `ring ${JSON.stringify(px.ring)}`).toBeGreaterThanOrEqual(3);
  await page.locator('#btn-resume').tap();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${SHOTS}/game-heavy-ball.png` });
});

test('chip prices are bright when FREE or affordable and dimmed when unaffordable', async ({ page }) => {
  // 1300 coins: Power (175) + Heavy Balls (1000) leaves 125, so after the free ball
  // Basic costs 50 (affordable) and Heavy 1050 (unaffordable).
  await open(page, '?seed=1&nosave=1&coins=1300');
  const basic = page.locator('#chip-basic .chip-price');
  const heavy = page.locator('#chip-heavy .chip-price');
  await expect(basic).toHaveText('FREE');
  await expect(basic).toHaveAttribute('data-state', 'free');
  await page.locator('#btn-tree').tap();
  await buy(page, 'power');
  await buy(page, 'heavyUnlock');
  await page.locator('#tree-close').tap();
  await frames(page, 2);

  expect((await syncSummon(page)).result).toBe('bought');
  await frames(page, 2);
  const g = await game(page);
  expect(g.nextPrice.basic).toBe(50);
  expect(g.coins).toBeGreaterThanOrEqual(50);
  expect(g.coins).toBeLessThan(g.nextPrice.heavy!);
  await expect(basic).toHaveText('50');
  await expect(basic).toHaveAttribute('data-state', 'affordable');
  await expect(heavy).toHaveText(String(g.nextPrice.heavy));
  await expect(heavy).toHaveAttribute('data-state', 'unaffordable');

  const color = (sel: string) => page.locator(sel).evaluate((e) => getComputedStyle(e).color);
  const bright = await color('#chip-basic .chip-price');
  const dim = await color('#chip-heavy .chip-price');
  expect(bright).toBe('rgb(247, 187, 53)'); // --coin
  expect(dim).not.toBe(bright);
  const l = g.layout;
  await page.screenshot({
    path: `${SHOTS}/game-chip-price-states.png`,
    clip: { x: 0, y: l.bottomBar.y - 20, width: l.cssWidth, height: l.cssHeight - l.bottomBar.y + 20 },
  });
});
