import { expect, game, measure, open, SHOTS, test } from './helpers';

test('300 balls: frameMs ≤ 8 ms and FPS above 30 (criterion 2)', async ({ page }) => {
  await open(page, '?seed=1&balls=300&nosave=1');
  expect((await game(page)).balls).toBe(300);
  await page.waitForTimeout(2000); // warm-up
  const m = await measure(page, 5000);
  const g = await game(page);
  console.log(`300 balls: average FPS ${m.fps.toFixed(1)}, frameMs ${m.frameMs.toFixed(2)} ms, rescues ${g.rescues}`);
  await page.screenshot({ path: `${SHOTS}/game-300-balls.png` });
  expect(m.frameMs).toBeLessThanOrEqual(8);
  expect(m.fps).toBeGreaterThan(30);
  expect(g.rescues).toBe(0);
});
