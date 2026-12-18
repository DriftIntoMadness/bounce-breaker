import type { Page } from '@playwright/test';
import { RUN_START_COINS } from '../src/config/balance';
import { buy, endRun, expect, frames, game, node, open, openTree, SHOTS, summon, test, until } from './helpers';

/** Replaces navigator.vibrate with a counter (window.__vibes). */
async function stubVibrate(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __vibes: number };
    w.__vibes = 0;
    Object.defineProperty(Navigator.prototype, 'vibrate', {
      configurable: true,
      value: function () {
        w.__vibes++;
        return true;
      },
    });
  });
}
const vibes = (page: Page): Promise<number> => page.evaluate(() => (window as unknown as { __vibes: number }).__vibes);

async function openSettings(page: Page): Promise<void> {
  await page.locator('#btn-pause').tap();
  await page.locator('#btn-settings').tap();
  await expect(page.locator('#settings-screen')).toBeVisible();
}

test('Settings: Shake and Vibration toggles next to Sound, saved and restored (phase 3)', async ({ page }) => {
  await open(page, '?seed=1');
  await openSettings(page);
  await expect(page.locator('#btn-shake')).toHaveText('Shake: On');
  await expect(page.locator('#btn-haptics')).toHaveText('Vibration: On');
  await page.locator('#btn-shake').tap();
  await page.locator('#btn-haptics').tap();
  await expect(page.locator('#btn-shake')).toHaveText('Shake: Off');
  await expect(page.locator('#btn-haptics')).toHaveText('Vibration: Off');
  await frames(page, 2);
  const g = await game(page);
  expect(g.settings).toEqual({ sound: true, shake: false, haptics: false });
  expect(g.haptics.enabled).toBe(false);
  await page.screenshot({ path: `${SHOTS}/p3-settings.png` });
  // Saved within a second (autosave), then kept after a reload.
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('bounce-breaker:save') ?? '{}').settings?.haptics === false, null, { timeout: 5000 });
  await open(page, '?seed=1');
  await openSettings(page);
  await expect(page.locator('#btn-shake')).toHaveText('Shake: Off');
  await expect(page.locator('#btn-haptics')).toHaveText('Vibration: Off');
  expect((await game(page)).settings).toEqual({ sound: true, shake: false, haptics: false });
});

test('combo pops "xN!" at milestones and vibrates; bomb vibrates; Vibration Off stops it (phase 3)', async ({ page }) => {
  test.setTimeout(90_000);
  await stubVibrate(page);
  await open(page, '?seed=1&nosave=1&tier=1&bomb=1&balls=60&wear=0');
  let g = await game(page);
  expect(g.haptics.supported).toBe(true);
  // Vibration needs a first real tap (browsers block it before): pause / resume taps arm it.
  await page.locator('#btn-pause').tap();
  await page.locator('#btn-resume').tap();

  // Many balls break pixels quickly: combos reach milestones and the pop-up shows (vibration armed by the tap above).
  await until(page, 'g.combo.milestones >= 1 && g.haptics.fired.combo >= 1', 30_000);
  await expect(page.locator('#combo-pop')).toHaveClass(/pop/);
  await expect(page.locator('#combo-pop')).toHaveText(/^x\d+!$/);
  g = await game(page);
  expect(g.combo.lastPop).toBeGreaterThanOrEqual(5);
  expect(g.combo.best).toBeGreaterThanOrEqual(5);
  expect(g.haptics.fired.combo).toBeGreaterThanOrEqual(1);
  expect(await vibes(page)).toBeGreaterThanOrEqual(1);
  await page.screenshot({ path: `${SHOTS}/p3-combo-pop.png` });

  // The bomb fires by itself once a ball is out; an explosion vibrates.
  // Phase 4b: the run starts on the full countdown (from the first ball), so wait up to one cooldown.
  await page.locator('#btn-summon').tap({ force: true });
  const cd = (await game(page)).derived.bombCooldown;
  await until(page, 'g.bomb.exploded + g.bomb.fizzled >= 1', (cd + 15) * 1000);
  await frames(page, 2);
  g = await game(page);
  if (g.bomb.exploded > 0) expect(g.haptics.fired.bomb).toBeGreaterThanOrEqual(1);

  // Vibration Off: no more navigator.vibrate calls while combos go on.
  await page.locator('#btn-pause').tap();
  await page.locator('#btn-settings').tap();
  await page.locator('#btn-haptics').tap();
  await page.locator('#btn-back').tap();
  await page.locator('#btn-resume').tap();
  const v0 = await vibes(page);
  const m0 = (await game(page)).combo.milestones;
  await until(page, `g.combo.milestones > ${m0} || g.runState !== "playing"`, 30_000);
  await frames(page, 5);
  expect(await vibes(page)).toBe(v0);
});

test('without navigator.vibrate the game runs with no errors (phase 3)', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'vibrate', { configurable: true, value: undefined });
  });
  await open(page, '?seed=1&nosave=1&tier=1&balls=60&wear=0');
  await until(page, 'g.combo.milestones >= 1', 30_000);
  const g = await game(page);
  expect(g.haptics.supported).toBe(false);
  expect(g.haptics.fired.combo).toBe(0);
});

test.describe('360 × 640', () => {
  test.use({ viewport: { width: 360, height: 640 } });
  test('speed-up timer: hidden before the first ball, "×3 in Ns" with a filling bar, then "×5 in Ns", hidden at ×5 (phase 3)', async ({ page }) => {
    test.setTimeout(90_000);
    await open(page, '?seed=1&nosave=1&tier=20&wear=0&speed=16');
    await frames(page, 3);
    await expect(page.locator('#speedup')).toBeHidden();
    await summon(page, 1);
    await expect(page.locator('#speedup')).toBeVisible();
    await expect(page.locator('#speedup-text')).toHaveText(/^×3 in \d+s$/);
    await until(page, 'g.autoSpeed === 1 && g.gameTime > 20', 20_000);
    const fill = await page.locator('#speedup-fill').evaluate((e) => e.style.transform);
    expect(fill).toMatch(/^scaleX\(0\.\d+\)$/);
    // Fits between the test button and the zoom button, inside the screen.
    const box = (await page.locator('#speedup').boundingBox())!;
    const zoom = (await game(page)).layout.buttons.zoom;
    expect(box.x).toBeGreaterThanOrEqual(0);
    if (zoom) expect(box.x + box.width).toBeLessThanOrEqual(zoom.x);
    const textBox = (await page.locator('#speedup-text').boundingBox())!;
    expect(textBox.width).toBeLessThanOrEqual(box.width + 0.5);
    await page.screenshot({ path: `${SHOTS}/p3-speedup-360.png` });
    await until(page, 'g.autoSpeed === 3', 30_000);
    await expect(page.locator('#speedup-text')).toHaveText(/^×5 in \d+s$/);
    await until(page, 'g.autoSpeed === 5 || g.runState !== "playing"', 40_000);
    await frames(page, 2);
    await expect(page.locator('#speedup')).toBeHidden();
  });
});

test('coin counter bumps when coins arrive (phase 3)', async ({ page }) => {
  await open(page, '?seed=1&nosave=1&tier=1&balls=30&wear=0');
  await until(page, 'g.coinBumps >= 2', 15_000);
  await expect(page.locator('#coins')).toHaveClass(/bump-[ab]/);
});

test('summary: coins earned, skill points and the point total count up, then show the exact numbers (phase 3)', async ({ page }) => {
  await open(page, '?seed=1&nosave=1&tier=1&balls=30&wear=0');
  await until(page, 'g.run.earned > 50', 15_000);
  await endRun(page);
  await expect(page.locator('#summary-screen')).toHaveAttribute('data-counting', '1');
  await page.screenshot({ path: `${SHOTS}/p3-summary-counting.png` });
  await expect(page.locator('#summary-screen')).not.toHaveAttribute('data-counting', '1', { timeout: 4000 });
  const g = await game(page);
  const earned = await page.locator('#summary-earned').textContent();
  expect(earned).toMatch(/^Coins earned \+\d/);
  const bal = await page.locator('#summary-balance').textContent();
  expect(bal).toBe(`Points ${g.skillPoints}`);
  expect(g.run.earned).toBeGreaterThan(50);
});

test('tree: affordable nodes glow and pulse; a purchase pops the node (phase 3)', async ({ page }) => {
  await openTree(page, '?seed=1&nosave=1&tier=1&bank=1e9');
  const anim = await node(page, 'power').evaluate((e) => getComputedStyle(e).animationName);
  expect(anim).toBe('node-glow');
  await page.screenshot({ path: `${SHOTS}/p3-tree-glow.png` });
  await node(page, 'power').tap(); // a tap buys (phase 4b)
  await expect(node(page, 'power')).toHaveClass(/bought-[ab]/);
  // The pop ends and the glow comes back.
  await expect(node(page, 'power')).not.toHaveClass(/bought-[ab]/, { timeout: 3000 });
  expect(await buy(page, 'power')).toBeGreaterThan(0);
});

test('phase 3b: coins start over every run; skill points persist and grow after a fail and a win; the summary shows both', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, '?seed=1&nosave=1&tier=1&coins=5000&bank=10&wear=0');
  let g = await game(page);
  expect(g.coins).toBe(5000);
  expect(g.skillPoints).toBe(10);
  await summon(page, 3); // free + 2 paid from this run's coins
  await page.waitForTimeout(1500);

  // A fail (End run): the run pays skill points; coins stay on screen in the summary.
  await endRun(page);
  const f = await game(page);
  expect(f.pointsEarned).toBeGreaterThanOrEqual(1);
  expect(f.skillPoints).toBe(10 + f.pointsEarned);
  await expect(page.locator('#summary-earned')).toHaveText(/^Coins earned \+\d/);
  await expect(page.locator('#summary-points')).toHaveText(`Skill points +${f.pointsEarned}`);
  await expect(page.locator('#summary-balance')).toHaveText(`Points ${f.skillPoints}`);
  await expect(page.locator('#summary-note')).toHaveText('Skill points stay. Coins reset every run.');

  // Try again: coins back to RUN_START_COINS, points kept.
  await page.locator('#btn-summary-next').tap();
  await until(page, 'g.runState === "playing"', 5000);
  g = await game(page);
  expect(g.coins).toBe(RUN_START_COINS);
  expect(g.skillPoints).toBe(f.skillPoints);

  // A win pays more than the fail did; Next tier starts with RUN_START_COINS again.
  await open(page, `?seed=1&nosave=1&tier=1&bank=${f.skillPoints}&balls=300&wear=0&speed=4`);
  await until(page, 'g.runState === "summary"', 60_000);
  const w = await game(page);
  expect(w.tier).toBe(2);
  expect(w.pointsEarned).toBeGreaterThan(f.pointsEarned);
  expect(w.skillPoints).toBe(f.skillPoints + w.pointsEarned);
  await expect(page.locator('#summary-screen')).not.toHaveAttribute('data-counting', '1', { timeout: 4000 });
  await page.setViewportSize({ width: 360, height: 640 });
  await frames(page, 2);
  await page.screenshot({ path: `${SHOTS}/p3b-summary-points-360.png` });
  await page.locator('#btn-summary-next').tap();
  await until(page, 'g.runState === "playing"', 5000);
  g = await game(page);
  expect(g.coins).toBe(RUN_START_COINS);
  expect(g.skillPoints).toBe(w.skillPoints);
});
