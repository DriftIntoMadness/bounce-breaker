import { expect, frames, game, open, SHOTS, test } from './helpers';

// TEMPORARY: the "+1B (test)" button. Delete this file together with src/ui/testCoins.ts.
test('@smoke the +1B test button adds 1 billion coins and buys nothing', async ({ page }) => {
  await open(page, '?seed=1&nosave=1');
  const before = await game(page);
  await page.locator('#btn-test-coins').tap();
  await frames(page, 2);
  const after = await game(page);
  expect(after.coins - before.coins).toBeGreaterThanOrEqual(1_000_000_000);
  expect(after.balls).toBe(before.balls);
  await expect(page.locator('#coins')).toContainText('1.00B');
  await page.screenshot({ path: `${SHOTS}/test-coins-button.png` });
});
