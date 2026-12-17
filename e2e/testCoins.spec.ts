import { expect, frames, game, open, SHOTS, test } from './helpers';

// TEMPORARY: the "+100T (test)" button. Delete this file together with src/ui/testCoins.ts.
test('@smoke the +100T test button adds 100 trillion coins and buys nothing', async ({ page }) => {
  await open(page, '?seed=1&nosave=1');
  const before = await game(page);
  await page.locator('#btn-test-coins').tap();
  await frames(page, 2);
  const after = await game(page);
  expect(after.coins - before.coins).toBeGreaterThanOrEqual(100_000_000_000_000);
  expect(after.balls).toBe(before.balls);
  await expect(page.locator('#coins')).toContainText('100T');
  await page.screenshot({ path: `${SHOTS}/test-coins-button.png` });
});
