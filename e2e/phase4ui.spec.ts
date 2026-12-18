// Phase 4 screens (docs/specs/phase4-content.md §1 cleanup).
import { endRun, expect, frames, game, open, SHOTS, summon, test, until } from './helpers';

test('End run: summary says "Run ended" (also after a reload); the speed-up bar is hidden under it (phase 4 §1)', async ({ page }) => {
  await open(page, '?seed=1&tier=1&wear=0');
  await summon(page, 1);
  await expect(page.locator('#speedup')).toBeVisible();
  await endRun(page);
  await expect(page.locator('#summary-title')).toHaveText('Run ended');
  await expect(page.locator('#speedup')).toBeHidden();
  await expect(page.locator('.banner-bonus')).toHaveCount(0);
  await page.screenshot({ path: `${SHOTS}/p4-run-ended.png` });
  // Upgrade → tree: still hidden.
  await page.locator('#btn-summary-upgrade').tap();
  await until(page, 'g.runState === "tree"', 5000);
  await expect(page.locator('#speedup')).toBeHidden();
  await page.locator('#tree-close').tap();
  await until(page, 'g.runState === "summary"', 5000);
  await page.waitForTimeout(300);
  await open(page, '?seed=1');
  await until(page, 'g.runState === "summary"', 5000);
  await expect(page.locator('#summary-title')).toHaveText('Run ended');
  await expect(page.locator('#speedup')).toBeHidden();
  // The next run shows the timer again after its first ball.
  await page.locator('#btn-summary-next').tap();
  await until(page, 'g.runState === "playing"', 5000);
  await frames(page, 2);
  await expect(page.locator('#speedup')).toBeHidden();
  await summon(page, 1);
  await expect(page.locator('#speedup')).toBeVisible();
});

test('reload while the tree is open returns to the tree (phase 4 §1 screen hint)', async ({ page }) => {
  await open(page, '?seed=1&tier=1');
  await endRun(page);
  await page.locator('#btn-summary-upgrade').tap();
  await until(page, 'g.runState === "tree"', 5000);
  await page.waitForTimeout(300);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('bounce-breaker:save')!));
  expect(saved.screen).toBe('tree');
  await open(page, '?seed=1');
  await until(page, 'g.runState === "tree"', 5000);
  await expect(page.locator('#tree-screen')).toBeVisible();
  await expect(page.locator('#summary-screen')).toBeHidden();
  // Its close button still leads to the saved summary.
  await expect(page.locator('#tree-close')).toBeVisible();
  expect((await game(page)).tier).toBe(1);
});
