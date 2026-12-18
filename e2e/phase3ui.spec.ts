import type { Page } from '@playwright/test';
import { expect, frames, game, open, SHOTS, test, until } from './helpers';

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
  // Vibration needs a first real tap (browsers block it before): a chip tap arms it.
  await page.locator('#chip-basic').tap();

  // Many balls break pixels quickly: the combo reaches x5 and the pop-up shows under the progress bar.
  await until(page, 'g.combo.milestones >= 1', 30_000);
  await expect(page.locator('#combo-pop')).toHaveClass(/pop/);
  await expect(page.locator('#combo-pop')).toHaveText(/^x\d+!$/);
  g = await game(page);
  expect(g.combo.lastPop).toBeGreaterThanOrEqual(5);
  expect(g.combo.best).toBeGreaterThanOrEqual(5);
  expect(g.haptics.fired.combo).toBeGreaterThanOrEqual(1);
  expect(await vibes(page)).toBeGreaterThanOrEqual(1);
  await page.screenshot({ path: `${SHOTS}/p3-combo-pop.png` });

  // Bomb explosion → one bomb vibration.
  await page.locator('#btn-bomb').tap();
  await until(page, 'g.bomb.state === "cooling"', 15_000);
  g = await game(page);
  expect(g.haptics.fired.bomb).toBe(g.bomb.exploded > 0 ? 1 : 0);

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
