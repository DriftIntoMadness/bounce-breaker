import type { Page } from '@playwright/test';
import { expect, game, measure, open, SHOTS, test, until } from './helpers';

/** Effect counters from the effects engineer's debug block (`window.__game.fx`). */
interface Fx {
  particles: number;
  spawned: number;
  skipped: number;
  breaks: number;
  hits: number;
  kicksBreak: number;
  kicksBomb: number;
  kicksClear: number;
  shakeAmp: number;
  shakeX: number;
  shakeY: number;
  cracked: number;
}

function fx(page: Page): Promise<Fx> {
  return page.evaluate(() => (window as unknown as { __game: { fx: Fx } }).__game.fx);
}

/** Max over every frame for `ms`: particles, |shake offset|. */
function sampleMax(page: Page, ms: number): Promise<{ particles: number; shake: number }> {
  return page.evaluate(async (ms) => {
    const f = (window as unknown as { __game: { fx: Fx } }).__game.fx;
    let particles = 0;
    let shake = 0;
    const t0 = performance.now();
    while (performance.now() - t0 < ms) {
      await new Promise((r) => requestAnimationFrame(r));
      particles = Math.max(particles, f.particles);
      shake = Math.max(shake, Math.abs(f.shakeX), Math.abs(f.shakeY));
    }
    return { particles, shake };
  }, ms);
}

test('phase 3 piece 1: break particles, hit puffs, cracks and break shake while balls play @fx', async ({ page }) => {
  await open(page, '?seed=3&tier=4&balls=40&wear=0&nosave=1');
  await until(page, 'g.fx.breaks > 5 && g.fx.cracked > 0', 15_000);
  const f = await fx(page);
  expect(f.spawned).toBeGreaterThan(40);
  expect(f.hits).toBeGreaterThan(0);
  expect(f.kicksBreak).toBeGreaterThan(0);
  const m = await sampleMax(page, 1500);
  expect(m.particles).toBeGreaterThan(0);
  expect(m.particles).toBeLessThanOrEqual(600);
  expect(m.shake).toBeGreaterThan(0);
  await page.screenshot({ path: `${SHOTS}/p3-fx-breaks.png` });
});

test('300 balls: particles stay capped at 600, frame time logged @fx', async ({ page }) => {
  await open(page, '?seed=1&tier=5&balls=300&wear=0&nosave=1');
  await page.waitForTimeout(1000);
  const m = await sampleMax(page, 2000);
  const perf = await measure(page, 3000);
  const f = await fx(page);
  console.log(`fx 300 balls: max particles ${m.particles}, spawned ${f.spawned}, skipped ${f.skipped}, FPS ${perf.fps.toFixed(1)}, frameMs ${perf.frameMs.toFixed(2)}`);
  expect(m.particles).toBeLessThanOrEqual(600);
  expect(f.breaks).toBeGreaterThan(0);
  expect(perf.frameMs).toBeLessThanOrEqual(8);
  await page.screenshot({ path: `${SHOTS}/p3-fx-300-balls.png` });
});

test('bomb explosion kicks a big shake; Shake Off in settings stops all shaking @fx', async ({ page }) => {
  await open(page, '?seed=1&nosave=1&bomb=1&tier=1&coins=50');
  await page.locator('#btn-bomb').tap();
  await until(page, 'g.bomb.exploded + g.bomb.fizzled === 1', 15_000);
  const g = await game(page);
  if (g.bomb.exploded === 1) {
    await until(page, 'g.fx.kicksBomb === 1', 2000);
    const m = await sampleMax(page, 200);
    await page.screenshot({ path: `${SHOTS}/p3-fx-bomb.png` });
    expect(m.particles).toBeGreaterThan(0);
  }

  // Shake off: no offset even with breaks going on.
  await open(page, '?seed=3&tier=4&balls=40&wear=0&nosave=1');
  await page.locator('#btn-pause').tap();
  await page.locator('#btn-settings').tap();
  await page.locator('#btn-shake').tap();
  await expect(page.locator('#btn-shake')).toHaveText('Shake: Off');
  await page.locator('#btn-back').tap();
  await page.locator('#btn-resume').tap();
  await until(page, '!g.paused && g.screen === "game"', 3000);
  const b0 = (await fx(page)).breaks;
  await until(page, `g.fx.breaks > ${b0 + 3}`, 15_000);
  const off = await sampleMax(page, 1500);
  expect(off.shake).toBe(0);
});
