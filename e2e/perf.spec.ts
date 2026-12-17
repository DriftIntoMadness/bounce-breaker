import { expect, game, measure, open, SHOTS, test, until } from './helpers';

test('300 balls: frameMs ≤ 8 ms at the start zoom and after "Show all"; FPS above 30 (criterion 2)', async ({ page }) => {
  await open(page, '?seed=1&tier=5&balls=300&wear=0&nosave=1');
  expect((await game(page)).balls).toBe(300);
  await until(page, 'g.camera.mode === "auto" && g.camera.cellPx === g.camera.autoCellPx', 5000);
  await page.waitForTimeout(1000); // warm-up
  const zoomed = await measure(page, 5000);
  const g = await game(page);
  console.log(`300 balls, zoomed (cell ${g.camera.cellPx}): FPS ${zoomed.fps.toFixed(1)}, frameMs ${zoomed.frameMs.toFixed(2)} ms, rescues ${g.rescues}`);
  await page.screenshot({ path: `${SHOTS}/game-300-balls.png` });
  expect(zoomed.frameMs).toBeLessThanOrEqual(8);
  expect(zoomed.fps).toBeGreaterThan(30);

  if ((await game(page)).layout.buttons.zoom) {
    await page.locator('#btn-zoom').tap();
    await until(page, 'g.camera.cellPx === g.camera.fitCellPx', 3000);
  }
  const all = await measure(page, 5000);
  const h = await game(page);
  console.log(`300 balls, show all (cell ${h.camera.cellPx}): FPS ${all.fps.toFixed(1)}, frameMs ${all.frameMs.toFixed(2)} ms`);
  await page.screenshot({ path: `${SHOTS}/game-300-balls-show-all.png` });
  expect(all.frameMs).toBeLessThanOrEqual(8);
  expect(all.fps).toBeGreaterThan(30);
  expect(h.rescues).toBe(0);
});
