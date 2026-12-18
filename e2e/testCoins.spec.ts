import { expect, frames, game, open, SHOTS, test } from './helpers';

// TEMPORARY: the "+100Z (test)" button. Delete this file together with src/ui/testCoins.ts.
test('@smoke the +100Z test button adds 100Z (1e80) coins to the run and 100Z skill points, and buys nothing', async ({ page }) => {
  await open(page, '?seed=1&nosave=1');
  const bank = () => page.evaluate(() => (window as unknown as { __game: { coins: number } }).__game.coins);
  const before = await bank();
  const g0 = await game(page);
  const balls = g0.balls;
  await page.locator('#btn-test-coins').tap();
  await frames(page, 2);
  expect((await bank()) - before).toBeGreaterThanOrEqual(1e80);
  await expect(page.locator('#btn-test-coins')).toHaveText('+100Z (test)');
  expect((await game(page)).balls).toBe(balls);
  expect((await game(page)).skillPoints - g0.skillPoints).toBeGreaterThanOrEqual(1e80);
  await page.screenshot({ path: `${SHOTS}/test-coins-button.png` });
});
