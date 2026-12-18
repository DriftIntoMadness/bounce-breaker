import type { Page } from '@playwright/test';
import { endRun, expect, frames, game, open, play, runWithHeavy, snapshot, summon, syncSummon, test, until, type GameApi } from './helpers';

const KEY = 'bounce-breaker:save';

/** Records every localStorage write (key, Date.now()) in window.__writes. */
async function recordWrites(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __writes: { k: string; t: number }[] };
    w.__writes = [];
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k: string, v: string) {
      w.__writes.push({ k, t: Date.now() });
      return orig.call(this, k, v);
    };
  });
}
const writes = (page: Page) =>
  page.evaluate(() => (window as unknown as { __writes: { k: string; t: number }[] }).__writes.filter((x) => x.k === 'bounce-breaker:save').map((x) => x.t));

/** Pretends the page is hidden / visible (visibilitychange). */
async function setVisibility(page: Page, state: 'hidden' | 'visible'): Promise<void> {
  await page.evaluate((state) => {
    Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  }, state);
}

async function allHp(page: Page): Promise<number[]> {
  return page.evaluate(() => {
    const g = (window as unknown as { __game: { pixelHp(c: number, r: number): number } }).__game;
    const out: number[] = [];
    for (let r = 0; r < 40; r++) for (let c = 0; c < 40; c++) out.push(g.pixelHp(c, r));
    return out;
  });
}

test('reload mid-run restores the run (save v7): tier, map, pixel HP, coins, earned, free/bought, ball classes and HP, tree, best (2c criterion 26, 2d §9)', async ({ page, context }) => {
  // Heavy unlocked and saved (Level 9); then a run with coins where every paid summon is Heavy (?force=heavy).
  await runWithHeavy(page, '', true);
  await open(page, '?seed=1&coins=1e15&force=heavy');
  await summon(page, 3); // free basic + 2 paid heavy
  // The opening (~2.5 s) lets nothing break: wait until pixels break, then a little wear.
  await until(page, 'g.pixelsLeft < g.pixelsTotal', 20_000);
  await page.waitForTimeout(500);

  // Freeze, then force a save by hiding the page.
  await page.locator('#btn-pause').tap();
  await frames(page, 2);
  const s0 = (await game(page)).saves;
  await setVisibility(page, 'hidden');
  const saved = await game(page);
  expect(saved.saves).toBe(s0 + 1);
  const hp = await allHp(page);
  const ballHp = await page.evaluate(() => (window as unknown as { __game: { ballHpLeft(): number[] } }).__game.ballHpLeft());
  expect(saved.pixelsLeft).toBeLessThan(saved.pixelsTotal);

  // Only the namespaced key, version 5, every field of "Save v5" (run coins + skill points, auto speed-up clock).
  const storage = await page.evaluate(() => {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i)!);
    return { keys, data: JSON.parse(localStorage.getItem('bounce-breaker:save')!) };
  });
  // Phase 4f: plus the account-wide meta key.
  expect(storage.keys.sort()).toEqual([KEY, 'bounce-breaker:meta'].sort());
  const d = storage.data;
  expect(d.v).toBe(7); // save v7 (phase 4c)
  expect(d).not.toHaveProperty('bank');
  for (const f of ['savedAt', 'coins', 'skillPoints', 'tier', 'best', 'tree', 'run', 'hintDone', 'hintWearDone', 'hint90Done', 'stats', 'settings']) {
    expect(d, f).toHaveProperty(f);
  }
  // Phase 4c: no class picker, so no selection is saved.
  expect(d).not.toHaveProperty('selected');
  expect(d).not.toHaveProperty('seenHeavy');
  for (const f of ['mapId', 'tier', 'hp', 'earned', 'freeLeft', 'boughtBasic', 'boughtHeavy', 'balls', 'bombCooldown', 'launched', 'realSince']) {
    expect(d.run, f).toHaveProperty(f);
  }
  for (const f of ['pixelsBroken', 'coinsEarned', 'picturesCleared', 'ballsBought', 'ballsBroken', 'bombsLaunched', 'runs', 'runsFailed', 'taps', 'playSeconds']) {
    expect(d.stats, f).toHaveProperty(f);
  }
  for (const id of ['power', 'toughness', 'extraBall', 'heavyUnlock', 'bombUnlock']) expect(d.tree, id).toHaveProperty(id);
  expect(d.tier).toBe(saved.tier);
  expect(d.run.tier).toBe(saved.tier);
  expect(d.run.mapId).toBe(saved.mapId);
  expect(d.run.boughtHeavy).toBe(2);
  expect(d.run.balls.length).toBe(saved.balls);
  expect(d.settings).toEqual({ sound: true, shake: true, haptics: true });
  await page.close();

  // Reload in a page that starts hidden, so no step runs before we look at the balls.
  const page2 = await context.newPage();
  const errors: string[] = [];
  page2.on('pageerror', (e) => errors.push(e.message));
  page2.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page2.addInitScript(() => Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }));
  await open(page2, '?seed=1');
  const g = await game(page2);
  expect(g.steps).toBe(0);
  expect(g.runState).toBe('playing');
  expect(g.tier).toBe(saved.tier);
  expect(g.mapId).toBe(saved.mapId);
  expect(g.coins).toBeCloseTo(saved.coins, 6);
  expect(g.best).toBe(saved.best);
  expect(g.run.earned).toBeCloseTo(saved.run.earned, 6);
  expect(g.run.freeLeft).toBe(saved.run.freeLeft);
  expect(g.run.boughtBasic).toBe(saved.run.boughtBasic);
  expect(g.run.boughtHeavy).toBe(saved.run.boughtHeavy);
  expect(g.ballsAlive).toEqual(saved.ballsAlive);
  expect(g.ballsAlive.heavy).toBe(2);
  expect(g.tree).toEqual(saved.tree);
  // Phase 2d §7: every first load starts with the 1 s whole-picture intro, also mid-run.
  expect(g.camera.mode).toBe('intro');
  // Saves round pixel HP to 7 significant digits (save.ts roundHp), so compare with that precision.
  const hpBack = await allHp(page2);
  expect(hpBack.length).toBe(hp.length);
  for (let i = 0; i < hp.length; i++) {
    if (hp[i] === 0) expect(hpBack[i], `pixel ${i}`).toBe(0);
    else expect(Math.abs(hpBack[i]! - hp[i]!) / hp[i]!, `pixel ${i}`).toBeLessThan(1e-6);
  }
  const hp2 = await page2.evaluate(() => (window as unknown as { __game: { ballHpLeft(): number[] } }).__game.ballHpLeft());
  expect([...hp2].sort((a, b) => a - b)).toEqual([...ballHp].sort((a, b) => a - b));
  const balls = await snapshot(page2);
  const sx = balls[0]!.x;
  const sy = balls[0]!.y;
  expect(sx % 1).toBe(0.5);
  expect(sy % 1).toBe(0.5);
  for (const b of balls) {
    expect(b.x).toBe(sx);
    expect(b.y).toBe(sy);
  }

  // Becoming visible continues the game.
  await setVisibility(page2, 'visible');
  await page2.waitForTimeout(500);
  expect((await game(page2)).gameTime).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('reload on the summary reopens it from the saved last run; reload on the tree reopens the tree (phase 4); no run in progress (2c criterion 27)', async ({ page }) => {
  await open(page, '?seed=1&tier=1&bank=12345');
  await summon(page, 1);
  await page.waitForTimeout(1000);
  await endRun(page);
  await until(page, 'g.saves >= 1', 5000);
  const g0 = await game(page);
  // Let the coin count-up (phase 3) finish before reading the numbers.
  await expect(page.locator('#summary-screen')).not.toHaveAttribute('data-counting', '1');
  const title = await page.locator('#summary-title').textContent();
  const map = await page.locator('#summary-map').textContent();
  const earned = await page.locator('#summary-earned').textContent();
  const best = await page.locator('#summary-best').textContent();
  const coinsText = await page.locator('#summary-balance').textContent();
  const pointsText = await page.locator('#summary-points').textContent();
  await page.waitForTimeout(1100); // let the run-end save land

  await open(page, '?seed=1');
  await until(page, 'g.runState === "summary"', 5000);
  const g = await game(page);
  expect(g.skillPoints).toBe(g0.skillPoints);
  expect(g.balls).toBe(0);
  expect(g.tier).toBe(1);
  await expect(page.locator('#summary-screen')).toBeVisible();
  await expect(page.locator('#summary-title')).toHaveText(title!);
  await expect(page.locator('#summary-map')).toHaveText(map!);
  await expect(page.locator('#summary-earned')).toHaveText(earned!);
  await expect(page.locator('#summary-best')).toHaveText(best!);
  await expect(page.locator('#summary-balance')).toHaveText(coinsText!);
  await expect(page.locator('#summary-points')).toHaveText(pointsText!);
  await expect(page.locator('#summary-broken')).toHaveText(/^Broken \d+ \/ \d+ \(\d+%\)$/);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('bounce-breaker:save')!));
  expect(saved.run).toBeNull();
  expect(saved.lastRun).not.toBeNull();

  // Upgrade → tree; reload there → the tree again (phase 4 screen hint), whose close button leads to the summary; Play starts the run.
  await page.locator('#btn-summary-upgrade').tap();
  await until(page, 'g.runState === "tree"', 5000);
  await page.waitForTimeout(300);
  await open(page, '?seed=1');
  await until(page, 'g.runState === "tree"', 5000);
  await expect(page.locator('#tree-screen')).toBeVisible();
  await page.locator('#tree-close').tap();
  await until(page, 'g.runState === "summary"', 5000);
  await expect(page.locator('#summary-title')).toHaveText(title!);
  // Closing the tree saved 'summary' again: a reload now reopens the summary.
  await page.waitForTimeout(300);
  await open(page, '?seed=1');
  await until(page, 'g.runState === "summary"', 5000);
  await page.locator('#btn-summary-upgrade').tap();
  await play(page);
  expect((await game(page)).tier).toBe(1);
});

test('save timing: within 1 s of a purchase, at most one write per second, every 10 s, on hide (criterion 28)', async ({ page }) => {
  test.setTimeout(90_000);
  await recordWrites(page);
  // On a big map at a high tier, so no run end (which also saves) happens during the 10 s autosave check.
  await open(page, '?seed=1&coins=100000&tier=31&wear=0');
  await page.waitForTimeout(1200);

  // One purchase → a write within 1 s.
  const n0 = (await writes(page)).length;
  const t = await page.evaluate(() => Date.now());
  expect((await syncSummon(page)).result).toBe('bought');
  await page.waitForFunction((n) => (window as unknown as { __writes: { k: string }[] }).__writes.filter((x) => x.k === 'bounce-breaker:save').length > n, n0);
  const first = (await writes(page))[n0]!;
  expect(first - t).toBeLessThanOrEqual(1050);

  // Many purchases over 3 s → never two writes within a second.
  for (let i = 0; i < 12; i++) {
    await summon(page);
    await page.waitForTimeout(250);
  }
  await page.waitForTimeout(1200);
  const w = await writes(page);
  for (let i = 1; i < w.length; i++) expect(w[i]! - w[i - 1]!, `gap ${i}`).toBeGreaterThanOrEqual(990);
  const g = await game(page);
  expect(g.saves).toBe(w.length);
  // lastSaveAt is taken just before the JSON is built; the storage write is a few ms later on big maps.
  expect(Math.abs(g.lastSaveAt - w[w.length - 1]!)).toBeLessThanOrEqual(50);

  // No purchases → autosave every 10 s (±1 s).
  const k = w.length;
  await page.waitForFunction((k) => (window as unknown as { __writes: { k: string }[] }).__writes.filter((x) => x.k === 'bounce-breaker:save').length >= k + 2, k, {
    timeout: 25_000,
  });
  const w2 = await writes(page);
  const gap1 = w2[k]! - w2[k - 1]!;
  const gap2 = w2[k + 1]! - w2[k]!;
  console.log(`Autosave gaps: ${gap1} ms, ${gap2} ms`);
  expect(Math.abs(gap1 - 10_000)).toBeLessThanOrEqual(1000);
  expect(Math.abs(gap2 - 10_000)).toBeLessThanOrEqual(1000);

  // Hidden → saves at once, and game time stops while hidden (no catch-up when back).
  const before: GameApi = await game(page);
  await setVisibility(page, 'hidden');
  const hidden = await game(page);
  expect(hidden.saves).toBe(before.saves + 1);
  await page.waitForTimeout(600);
  const still = await game(page);
  expect(still.gameTime).toBe(hidden.gameTime);
  expect(still.screen).toBe('game'); // no pause overlay by itself
  await setVisibility(page, 'visible');
  await page.waitForTimeout(400);
  const back = await game(page);
  expect(back.gameTime).toBeGreaterThan(still.gameTime);
  expect(back.gameTime - still.gameTime).toBeLessThan(0.6);

  // pagehide also saves.
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  expect((await game(page)).saves).toBe(back.saves + 1);
});
