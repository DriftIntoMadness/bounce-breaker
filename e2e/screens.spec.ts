import { buy, endRun, expect, frames, game, open, play, playPoint, SHOTS, summon, tap, test } from './helpers';

test('pause stops game time, overlay taps never buy, resume continues (criterion 31)', async ({ page }) => {
  await open(page, '?seed=1&nosave=1&tier=1&wear=0&balls=10&coins=100000');
  await page.locator('#btn-pause').tap();
  await expect(page.locator('#pause-screen')).toBeVisible();
  await expect(page.locator('#build-line')).toContainText('build');
  const a = await game(page);
  expect(a.paused).toBe(true);
  expect(a.screen).toBe('pause');
  await page.screenshot({ path: `${SHOTS}/pause.png` });

  // Taps on the overlay (over the play area) never buy.
  // An empty part of the overlay (the card with Resume sits in the middle).
  const p = await playPoint(page, 0.15, 0.92); // below the card, away from the +test button
  await tap(page, p.x, p.y);
  await page.waitForTimeout(2000);
  const b = await game(page);
  expect(b.gameTime).toBe(a.gameTime);
  expect(b.coins).toBe(a.coins);
  expect(b.balls).toBe(10);
  expect(b.screen).toBe('pause');

  await page.locator('#btn-resume').tap();
  await page.waitForTimeout(500);
  const c = await game(page);
  expect(c.paused).toBe(false);
  expect(c.screen).toBe('game');
  expect(c.gameTime).toBeGreaterThan(b.gameTime);
});

test('settings: Reset progress → Cancel changes nothing, Delete returns to the fresh tutorial (tier 0) with the intro, keeps Sound (2c criterion 29)', async ({ page }) => {
  // Build up some progress with a real save: a tree purchase between runs, then a run with balls.
  await open(page, '?seed=1&tier=1&bank=100000');
  await endRun(page);
  await page.locator('#btn-summary-upgrade').tap();
  await buy(page, 'power');
  await buy(page, 'coinValue');
  await play(page);
  await summon(page, 1);
  await page.waitForFunction(() => (window as unknown as { __game: { saves: number } }).__game.saves >= 1);
  const before = await game(page);
  expect(before.balls).toBeGreaterThanOrEqual(1);

  await page.locator('#btn-pause').tap();
  await page.locator('#btn-settings').tap();
  await expect(page.locator('#settings-screen')).toBeVisible();
  // Sound Off before the reset: Reset progress keeps it.
  await page.locator('#btn-sound').tap();
  await expect(page.locator('#btn-sound')).toHaveText('Sound: Off');
  expect((await game(page)).screen).toBe('settings');
  await page.screenshot({ path: `${SHOTS}/settings.png` });
  // Coins are credited as balls break pixels: compare with the paused value.
  const pausedCoins = (await game(page)).coins;

  // Cancel: back to settings, nothing changed.
  await page.locator('#btn-reset').tap();
  await expect(page.locator('#confirm-screen')).toBeVisible();
  await expect(page.locator('#confirm-screen')).toContainText('Delete ALL progress, including your skills? This cannot be undone.');
  expect((await game(page)).screen).toBe('confirm-reset');
  await page.screenshot({ path: `${SHOTS}/settings-confirm-reset.png` });
  await page.locator('#btn-cancel').tap();
  const afterCancel = await game(page);
  expect(afterCancel.screen).toBe('settings');
  expect(afterCancel.tree).toEqual(before.tree);
  expect(afterCancel.coins).toBe(pausedCoins);

  // Delete: fresh state of criterion 3, unpaused on the game screen, and written.
  const saves = afterCancel.saves;
  await page.locator('#btn-reset').tap();
  await page.locator('#btn-delete').tap();
  await frames(page, 2);
  const g = await game(page);
  expect(g.screen).toBe('game');
  expect(g.runState).toBe('playing');
  expect(g.paused).toBe(false);
  expect(g.coins).toBe(0);
  expect(g.balls).toBe(0);
  expect(g.tier).toBe(0);
  expect(g.mapId).toBe('p0');
  expect(g.camera.mode).toBe('intro');
  expect(g.progress).toBe(0);
  expect(g.nextPrice.basic).toBe(0);
  expect(g.nextPrice.heavy).toBeNull();
  expect(g.layout.buttons.chipHeavy).toBeNull();
  for (const [id, lv] of Object.entries(g.tree)) expect(lv, id).toBe(0);
  await expect(page.locator('#progress-text')).toHaveText('0% · Tutorial');
  expect(g.saves).toBeGreaterThan(saves);
  await expect(page.locator('#chip-basic .chip-price')).toHaveText('FREE');
  await expect(page.locator('#hint')).toBeVisible();
  await expect(page.locator('#chip-heavy')).toBeHidden();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('bounce-breaker:save')!));
  expect(saved.v).toBe(6); // save v6 (phase 4)
  expect(saved.tier).toBe(0);
  expect(saved.coins).toBe(0);
  expect(saved.settings).toEqual({ sound: false, shake: true, haptics: true });

  // And it stays fresh after a reload.
  await open(page, '?seed=1');
  const r = await game(page);
  expect(r.balls).toBe(0);
  expect(r.coins).toBe(0);
  expect(r.tier).toBe(0);
});
