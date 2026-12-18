import { expect, frames, game, open, SHOTS, test } from './helpers';

// TEMPORARY: the "+100T (test)" button. Delete this file together with src/ui/testCoins.ts.
test('@smoke the +100T test button adds 100 trillion coins to the run and 1,000,000 skill points, and buys nothing', async ({ page }) => {
  await open(page, '?seed=1&nosave=1');
  const bank = () => page.evaluate(() => (window as unknown as { __game: { coins: number } }).__game.coins);
  const before = await bank();
  const g0 = await game(page);
  const balls = g0.balls;
  await page.locator('#btn-test-coins').tap();
  await frames(page, 2);
  expect((await bank()) - before).toBeGreaterThanOrEqual(100_000_000_000_000);
  expect((await game(page)).balls).toBe(balls);
  expect((await game(page)).skillPoints - g0.skillPoints).toBe(1_000_000);
  await page.screenshot({ path: `${SHOTS}/test-coins-button.png` });
});
