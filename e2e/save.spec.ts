import type { Page } from '@playwright/test';
import { expect, frames, game, open, snapshot, summon, syncSummon, test, type GameApi } from './helpers';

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

test('reload mid level 1 restores the last save (v2); balls regroup; camera starts in auto without intro (phase 2 criteria 26, 27; 2b criterion 20)', async ({ page, context }) => {
  await open(page, '?seed=1&coins=20000&level=1');
  await page.locator('#btn-tree').tap();
  for (const id of ['power', 'heavyUnlock', 'coinValue']) {
    await page.locator(`button.node[data-node="${id}"]`).tap();
    await page.locator('#tree-buy').tap();
  }
  await page.locator('#tree-close').tap();
  await page.locator('#chip-heavy').tap();
  await summon(page); // heavy
  await page.locator('#chip-basic').tap();
  await summon(page, 3); // basic
  await page.locator('#chip-heavy').tap(); // selection is saved
  await page.waitForTimeout(1500); // let the balls break some pixels

  // Freeze, then force a save by hiding the page.
  await page.locator('#btn-pause').tap();
  await frames(page, 2);
  const s0 = (await game(page)).saves;
  await setVisibility(page, 'hidden');
  const saved = await game(page);
  expect(saved.saves).toBe(s0 + 1);
  const hp = await allHp(page);
  expect(saved.pixelsLeft).toBeLessThan(saved.pixelsTotal);

  // Only the namespaced key, version 2, every field of "Save v2".
  const storage = await page.evaluate(() => {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i)!);
    return { keys, data: JSON.parse(localStorage.getItem('bounce-breaker:save')!) };
  });
  expect(storage.keys).toEqual([KEY]);
  const d = storage.data;
  expect(d.v).toBe(2);
  for (const f of ['savedAt', 'coins', 'level', 'picture', 'balls', 'selected', 'seenHeavy', 'hintDone', 'tree', 'bomb', 'stats', 'settings']) {
    expect(d, f).toHaveProperty(f);
  }
  expect(d.level).toBe(1);
  expect(d.picture.id).toBe('p1');
  expect(d.bomb).toEqual({ cooldown: 0 });
  expect(d.settings).toEqual({ sound: true });
  for (const id of ['bombUnlock', 'blastPower', 'blastRadius', 'recharge']) expect(d.tree, id).toHaveProperty(id);
  for (const f of ['pixelsBroken', 'coinsEarned', 'picturesCleared', 'ballsBought', 'bombsLaunched', 'taps', 'playSeconds']) {
    expect(d.stats, f).toHaveProperty(f);
  }
  expect(d.balls).toEqual({ basic: 3, heavy: 1 });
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
  expect(g.coins).toBe(saved.coins);
  expect(g.ballsByClass).toEqual(saved.ballsByClass);
  expect(g.selected).toBe('heavy');
  expect(g.tree).toEqual(saved.tree);
  expect(g.tier).toBe(saved.tier);
  expect(g.level).toBe(1);
  expect(g.levelId).toBe('p1');
  expect(g.camera.mode).toBe('auto');
  expect(g.camera.cellPx).toBe(g.camera.autoCellPx);
  expect(g.picturesCleared).toBe(saved.picturesCleared);
  expect(await allHp(page2)).toEqual(hp);
  const balls = await snapshot(page2);
  const sx = balls[0]!.x;
  const sy = balls[0]!.y;
  expect(sx % 1).toBe(0.5);
  expect(sy % 1).toBe(0.5);
  for (const b of balls) {
    expect(b.x).toBe(sx);
    expect(b.y).toBe(sy);
  }
  // Fountain: every ball leaves in a different direction.
  const dirs = new Set(balls.map((b) => `${Math.sign(b.vx)}${Math.sign(b.vy)}${Math.abs(b.vy / b.vx).toFixed(3)}`));
  expect(dirs.size).toBe(balls.length);
  await expect(page2.locator('#chip-heavy .chip-new')).toBeHidden();

  // Becoming visible continues the game.
  await setVisibility(page2, 'visible');
  await page2.waitForTimeout(500);
  expect((await game(page2)).gameTime).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('save timing: within 1 s of a purchase, at most one write per second, every 10 s, on hide (criterion 28)', async ({ page }) => {
  test.setTimeout(90_000);
  await recordWrites(page);
  // On a big picture (the last level), so no level clear (which also saves) happens during the 10 s autosave check.
  await open(page, '?seed=1&coins=100000&level=16');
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
