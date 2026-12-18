import type { Page } from '@playwright/test';
import { expect, game, measure, open, runWithHeavy, SHOTS, summon, test, until } from './helpers';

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
  bounces: number;
  ballBreaks: number;
  summonFlashes: number;
  dust: number;
  trailStrokes: number;
  popsMerged: number;
  fireworks: number;
  specialBall: number;
  specialGold: number;
  specialBomb: number;
  kicksPixelBomb: number;
  crits: number;
  critPops: number;
  specialsDrawn: number;
  flashes: number;
  streaks: number;
  burning: number;
  burnDrawn: number;
  splashes: number;
  sparks: number;
  embers: number;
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
  // The Bomb fires by itself when ready once balls are playing: summon one and wait for it.
  // Phase 4b: the run starts on the full countdown (from the first ball); wear=0 keeps the ball alive through it.
  await open(page, '?seed=1&nosave=1&bomb=1&tier=1&coins=50&wear=0');
  const cd = (await game(page)).derived.bombCooldown;
  await summon(page, 1);
  await until(page, 'g.bomb.exploded + g.bomb.fizzled === 1', (cd + 15) * 1000);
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

test('phase 3 piece 2: summon flash, trails, squash on bounce, ball-break shards @fx', async ({ page }) => {
  await open(page, '?seed=42&nosave=1');
  await summon(page, 1);
  await until(page, 'g.fx.summonFlashes === 1', 3000);
  await page.screenshot({ path: `${SHOTS}/p3-fx-summon.png` });
  await until(page, 'g.fx.bounces > 0 && g.fx.trailStrokes > 0', 10_000);
  // The tutorial balls wear out quickly: a break shows the shard burst.
  await until(page, 'g.fx.ballBreaks > 0', 60_000);
  expect((await fx(page)).spawned).toBeGreaterThan(0);
});

test('phase 3 piece 2: Heavy plow dust @fx', async ({ page }) => {
  test.setTimeout(60_000);
  await runWithHeavy(page, '&force=heavy'); // phase 4c: paid summons spawn Heavy
  await summon(page, 3);
  await until(page, 'g.ballsAlive.heavy > 0', 5000);
  await until(page, 'g.fx.dust > 0', 30_000);
  await page.screenshot({ path: `${SHOTS}/p3-fx-heavy-dust.png` });
});

test('phase 3 piece 3: "+X" pop-ups merge when many and fly to the coin counter @fx', async ({ page }) => {
  await open(page, '?seed=3&tier=4&balls=120&wear=0&nosave=1');
  await until(page, 'g.fx.popsMerged > 0 && g.coinPops.count > 0', 15_000);
  const counts = await page.evaluate(async () => {
    const g = (window as unknown as { __game: { coinPops: { count: number } } }).__game;
    let max = 0;
    const t0 = performance.now();
    while (performance.now() - t0 < 1500) {
      await new Promise((r) => requestAnimationFrame(r));
      max = Math.max(max, g.coinPops.count);
    }
    return max;
  });
  expect(counts).toBeLessThanOrEqual(40);
  expect((await game(page)).coinPops.skipped).toBe(0);
  await page.screenshot({ path: `${SHOTS}/p3-fx-pops-fly.png` });
});

test('phase 3 piece 4: clear shows the whole picture with fireworks in its colours @fx', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, '?seed=1&tier=1&balls=300&wear=0&nosave=1&speed=2');
  await until(page, 'g.runState === "won-banner"', 60_000);
  await until(page, 'g.fx.fireworks >= 3', 3000);
  const f = await fx(page);
  expect(f.kicksClear).toBe(1);
  await page.screenshot({ path: `${SHOTS}/p3-fx-clear.png` });
  await until(page, 'g.fx.fireworks >= 8 || g.runState !== "won-banner"', 5000);
});

test('phase 4 piece 1: special pixel looks (ball ring, gold shimmer, bomb mark) and their break effects @fx', async ({ page }) => {
  test.setTimeout(90_000);
  // Phase 4c preview 3: special pixels need their Unlock nodes (?specials=1); tier 4 then has all three kinds.
  // Zoomed to fit at the start of the intro, so overlays show.
  await open(page, '?seed=3&tier=4&specials=1&nosave=1');
  await until(page, 'g.fx.specialsDrawn > 0', 10_000);
  await page.screenshot({ path: `${SHOTS}/p4-fx-specials.png` });
  await open(page, '?seed=3&tier=4&specials=1&balls=60&wear=0&nosave=1');
  await until(page, 'g.fx.specialGold > 0 && g.fx.specialBomb > 0 && g.fx.specialBall > 0', 60_000);
  const f = await fx(page);
  expect(f.kicksPixelBomb).toBeGreaterThan(0);
  const m = await sampleMax(page, 500);
  expect(m.particles).toBeLessThanOrEqual(600);
  await page.screenshot({ path: `${SHOTS}/p4-fx-special-breaks.png` });
});

/** Adds n balls of each class id in `classes` (the effects engineer's debug hook). */
function addBalls(page: Page, classes: number[], n: number): Promise<void> {
  return page.evaluate(
    ([classes, n]) => {
      const g = (window as unknown as { __game: { fxAddBalls(c: number, n: number): void } }).__game;
      for (const c of classes as number[]) g.fxAddBalls(c, n as number);
    },
    [classes, n] as const,
  );
}

test('phase 4 piece 2: class sprites and trails, explosive splash, burning pixels + embers, drill sparks, bouncy streaks @fx', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, '?seed=5&tier=4&wear=0&nosave=1');
  await addBalls(page, [2, 3, 4, 5, 6, 7, 8, 9], 6);
  await until(page, 'g.balls >= 48', 3000);
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${SHOTS}/p4-fx-classes.png` });
  await until(page, 'g.fx.splashes > 0 && g.fx.burning > 0 && g.fx.embers > 0 && g.fx.sparks > 0 && g.fx.streaks > 0', 30_000);
  const m = await sampleMax(page, 800);
  expect(m.particles).toBeLessThanOrEqual(600);
  await page.screenshot({ path: `${SHOTS}/p4-fx-classes-effects.png` });
});

test('phase 4: 300 balls of every class, frame time logged @fx', async ({ page }) => {
  await open(page, '?seed=1&tier=5&wear=0&nosave=1');
  await addBalls(page, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 30);
  await page.waitForTimeout(1500);
  const m = await sampleMax(page, 2000);
  const perf = await measure(page, 3000);
  const f = await fx(page);
  console.log(`fx 300 mixed balls: max particles ${m.particles}, burning ${f.burning} (drawn ${f.burnDrawn}), flashes ${f.flashes}, FPS ${perf.fps.toFixed(1)}, frameMs ${perf.frameMs.toFixed(2)}`);
  expect(m.particles).toBeLessThanOrEqual(600);
  expect(perf.frameMs).toBeLessThanOrEqual(8);
  await page.screenshot({ path: `${SHOTS}/p4-fx-300-mixed.png` });
});
