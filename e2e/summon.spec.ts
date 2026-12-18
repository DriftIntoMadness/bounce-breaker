import { expect, frames, game, open, runWithHeavy, SHOTS, syncSummon, test } from './helpers';

test.describe('360 px wide', () => {
  test.use({ viewport: { width: 360, height: 740 } });
  test('Summon is ≥ 200 × 56 inside the bottom bar above the safe area; FREE → price → MAX (criterion 11)', async ({ page }) => {
    await open(page, '?seed=1&nosave=1');
    const g = await game(page);
    const s = g.layout.buttons.summon;
    expect(s.w).toBeGreaterThanOrEqual(200);
    expect(s.h).toBeGreaterThanOrEqual(56);
    const bar = g.layout.bottomBar;
    expect(s.y).toBeGreaterThanOrEqual(bar.y);
    expect(s.y + s.h).toBeLessThanOrEqual(bar.y + bar.h);
    await expect(page.locator('#btn-summon')).toContainText('Summon');
    await expect(page.locator('#summon-price')).toHaveText('FREE');
    await expect(page.locator('#hint')).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/summon-fresh-360.png` });
    await page.locator('#btn-summon').tap({ force: true }); // Summon pulses until the first ball
    await frames(page, 2);
    await expect(page.locator('#summon-price')).toHaveText(/^\d+$/);
    await expect(page.locator('#hint')).toBeHidden();
  });
});

test('holding Summon repeats at 0.4 s then every 0.15 s; release and sliding off stop it (criterion 15)', async ({ page }) => {
  // Coins for 50+ balls.
  await open(page, '?seed=1&nosave=1&tier=1&wear=0&coins=1000000000');
  const b = (await game(page)).layout.buttons.summon;
  const x = b.x + b.w / 2;
  const y = b.y + b.h / 2;
  const n0 = (await game(page)).balls;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.waitForTimeout(2000);
  await page.mouse.up();
  const n1 = (await game(page)).balls;
  console.log(`Held 2.0 s: ${n1 - n0} balls`);
  expect(n1 - n0).toBeGreaterThanOrEqual(11);
  expect(n1 - n0).toBeLessThanOrEqual(13);
  await page.waitForTimeout(500);
  expect((await game(page)).balls).toBe(n1);

  // Slide off: repeats stop.
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.move(x, b.y - 120);
  const n2 = (await game(page)).balls;
  await page.waitForTimeout(800);
  expect((await game(page)).balls).toBe(n2);
  await page.mouse.up();
  expect(n2 - n1).toBeGreaterThanOrEqual(2);
});

test('phase 4c: no class picker; ?force=heavy makes Summon spawn Heavy at the one summon price', async ({ page }) => {
  // Heavy unlocked through the tree (saved), then the saved run reloaded with coins and the force param.
  await runWithHeavy(page, '', true);
  await open(page, '?seed=1&coins=1e15&force=heavy');
  const before = await game(page);
  expect(before.tree.heavyUnlock).toBe(1);
  expect(before.forceClass).toBe(1);
  expect(before.spawnChance[1]).toBeGreaterThan(0);
  await expect(page.locator('#class-picker')).toHaveCount(0);
  await frames(page, 2);
  // Free balls first (always Basic), then the paid one is Heavy.
  let r = await syncSummon(page);
  while (r.priceBefore === 0) r = await syncSummon(page);
  expect(r.result).toBe('bought');
  expect(r.priceBefore).toBeGreaterThan(0);
  expect(r.shownPrice).not.toBe('FREE');
  expect(r.coins).toBe(r.coinsBefore - r.priceBefore);
  expect(r.snapshot[r.snapshot.length - 1]!.cls).toBe('heavy');
});

test('summons fan out toward the fullest part of the picture (direction rule, criterion 13 in the browser)', async ({ page }) => {
  await open(page, '?seed=1&nosave=1&coins=100000000&tier=1');
  const angles: number[] = [];
  for (let i = 0; i < 6; i++) {
    await syncSummon(page);
    angles.push((await game(page)).lastSummonAngleDeg);
  }
  for (const a of angles) {
    const m = ((a % 90) + 90) % 90;
    expect(Math.min(m, 90 - m)).toBeGreaterThanOrEqual(10 - 1e-6);
  }
  // Consecutive summons spread out (the golden-ratio offset may land two on the same clamped 10° line).
  expect(new Set(angles.map((a) => a.toFixed(3))).size).toBeGreaterThanOrEqual(4);
});
