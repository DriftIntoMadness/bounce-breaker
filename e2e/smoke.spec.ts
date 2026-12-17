import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const SHOTS = 'qa/screenshots';
mkdirSync(SHOTS, { recursive: true });

interface GameStats {
  fps: number;
  frames: number;
  taps: number;
  seed: number;
}

const stats = (page: Page) => page.evaluate(() => (window as unknown as { __game: GameStats }).__game);

test('loads full-screen on a phone, responds to taps, and runs smoothly', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });

  await page.goto('./?seed=42');
  await expect(page).toHaveTitle('Bounce Breaker');

  // Canvas fills the whole viewport and the page cannot scroll.
  const box = await page.locator('#game').boundingBox();
  const vp = page.viewportSize()!;
  expect(box).not.toBeNull();
  expect(Math.round(box!.width)).toBe(vp.width);
  expect(Math.round(box!.height)).toBe(vp.height);
  const scrollable = await page.evaluate(
    () => document.documentElement.scrollHeight > window.innerHeight || document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(scrollable).toBe(false);

  // Manifest and icons are reachable (needed for "Add to Home screen").
  const manifest = await page.request.get('manifest.webmanifest');
  expect(manifest.ok()).toBe(true);
  for (const icon of (await manifest.json()).icons as { src: string }[]) {
    expect((await page.request.get(icon.src)).ok(), icon.src).toBe(true);
  }

  await page.screenshot({ path: `${SHOTS}/phase1-start.png` });

  // Real taps on the touchscreen launch the ball.
  await page.touchscreen.tap(vp.width * 0.2, vp.height * 0.15);
  await page.touchscreen.tap(vp.width * 0.8, vp.height * 0.9);
  await page.waitForTimeout(400);
  expect((await stats(page)).taps).toBe(2);
  await page.screenshot({ path: `${SHOTS}/phase1-after-taps.png` });

  // Measure average FPS over ~3 seconds.
  const before = await stats(page);
  const t0 = Date.now();
  await page.waitForTimeout(3000);
  const after = await stats(page);
  const avgFps = ((after.frames - before.frames) * 1000) / (Date.now() - t0);
  console.log(`Average FPS: ${avgFps.toFixed(1)}`);
  expect(avgFps).toBeGreaterThan(30);

  expect(errors).toEqual([]);
});

test('autoplay and speed debug parameters work', async ({ page }) => {
  await page.goto('./?seed=7&autoplay=1&speed=4');
  await page.waitForTimeout(2500);
  const s = await stats(page);
  expect(s.seed).toBe(7);
  // At 4x speed with one tap every 1.5 game-seconds, 2.5 real seconds => several taps.
  expect(s.taps).toBeGreaterThanOrEqual(3);
  await page.screenshot({ path: `${SHOTS}/phase1-autoplay.png` });
});
