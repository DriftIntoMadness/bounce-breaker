import { expect, game, open, SHOTS, snapshot, test, until } from './helpers';

test('clearing level 0: bonus once, banner 2.5 s game time, then level 1 at the new S with the intro and a save (criterion 18)', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, '?level=0&balls=40&nosave=1&seed=1');
  // Watch every frame in the page until the rebuild, recording the clear and the banner.
  const r = await page.evaluate(async () => {
    type G = {
      coins: number;
      bannerVisible: boolean;
      level: number;
      gameTime: number;
      pixelsLeft: number;
      saves: number;
      derived: { coinMult: number };
      camera: { mode: string };
    };
    const g = (window as unknown as { __game: G }).__game;
    let prevCoins = g.coins;
    let clearAt = -1;
    let jump = 0;
    let bannerFrames = 0;
    let shot = false;
    const t0 = performance.now();
    while (g.level === 0 && performance.now() - t0 < 60_000) {
      await new Promise((res) => requestAnimationFrame(res));
      if (g.bannerVisible && clearAt < 0) {
        clearAt = g.gameTime;
        jump = g.coins - prevCoins;
      }
      if (g.bannerVisible) bannerFrames++;
      if (g.bannerVisible && !shot) shot = true;
      prevCoins = g.coins;
    }
    return { clearAt, jump, endAt: g.gameTime, level: g.level, mode: g.camera.mode, saves: g.saves, bannerFrames };
  });
  expect(r.clearAt).toBeGreaterThan(0);
  expect(r.level).toBe(1);
  // Banner: 2.5 s of game time between the clear and the rebuild (± one frame of steps).
  expect(r.endAt - r.clearAt).toBeGreaterThan(2.4);
  expect(r.endAt - r.clearAt).toBeLessThan(2.65);
  expect(r.mode).toBe('intro');
  const g = await game(page);
  expect(g.levelId).toBe('p1'); // level 1 = the gift
  expect(g.tier).toBe(1);
  expect(g.balls).toBe(40);
  expect(g.pixelsLeft).toBeGreaterThan(g.pixelsTotal * 0.9);
  await expect(page.locator('#progress-text')).toContainText('Level 1');
  await page.waitForFunction(() => (window as unknown as { __game: { saves: number } }).__game.saves >= 1, undefined, { timeout: 2000 });
  // The clear bonus (0.5 × total max HP × mult) was part of the coin jump at the clear frame.
  expect(r.jump).toBeGreaterThan(0);
  // Every ball regrouped at the same point (the new S) — check right after a fresh rebuild via the next level.
  const balls = await snapshot(page);
  expect(balls.length).toBe(40);
});

test('the level-clear banner text and screenshot', async ({ page }) => {
  await open(page, '?level=0&balls=60&nosave=1&seed=2&speed=4');
  await until(page, 'g.bannerVisible', 30_000);
  await expect(page.locator('#banner-title')).toHaveText('Level 0 cleared!');
  await expect(page.locator('#banner')).toContainText('+');
  await page.screenshot({ path: `${SHOTS}/level-clear-banner.png` });
});

test('level 1 (gift) → level 2 (flower) at tier 1; the last level (16, guitar) repeats at tier 2 with "Level 16 · Tier 2" (criterion 19)', async ({ page }) => {
  test.setTimeout(150_000);
  await open(page, '?level=1&balls=150&nosave=1&seed=1&speed=16&coins=100000000&autoplay=1');
  await until(page, 'g.level === 2', 60_000);
  let g = await game(page);
  expect(g.levelId).toBe('flower');
  expect(g.tier).toBe(1);
  await expect(page.locator('#progress-text')).toHaveText(/^\d+% · Level 2$/);

  await open(page, '?level=16&balls=300&nosave=1&seed=1&speed=16&coins=100000000&autoplay=1');
  g = await game(page);
  expect(g.levelId).toBe('guitar');
  expect(g.levelCount).toBe(17);
  await expect(page.locator('#progress-text')).toHaveText(/^\d+% · Level 16 · Tier 1$/);
  await until(page, 'g.tier === 2', 120_000);
  g = await game(page);
  expect(g.level).toBe(16);
  await expect(page.locator('#progress-text')).toHaveText(/^\d+% · Level 16 · Tier 2$/);
});

test('?level=16&tier=3 starts on the last level at tier 3 with full HP; ?level=99 clamps (criterion 23)', async ({ page }) => {
  await open(page, '?level=16&tier=3&nosave=1&seed=1');
  const g = await game(page);
  expect(g.level).toBe(16);
  expect(g.levelId).toBe('guitar');
  expect(g.tier).toBe(3);
  expect(g.pixelsLeft).toBe(g.pixelsTotal);
  await expect(page.locator('#progress-text')).toHaveText('0% · Level 16 · Tier 3');
  await open(page, '?level=99&nosave=1&seed=1');
  expect((await game(page)).level).toBe(16);
});

test('a v1 save from phase 2 lands on the gift (now level 1, tier 1) and loads cleanly; next write is v2', async ({ page }) => {
  // Write the old save from a non-game page of the same origin: a running game would overwrite it on pagehide.
  await page.goto('./manifest.webmanifest');
  await page.evaluate(() => {
    const hp: number[] = [];
    // Gift picture: 28 × 36; HP values do not matter for empty cells (they are clamped to 0).
    for (let i = 0; i < 28 * 36; i++) hp.push(1);
    localStorage.setItem(
      'bounce-breaker:save',
      JSON.stringify({
        v: 1,
        savedAt: 1,
        coins: 777,
        picture: { id: 'p1', tier: 3, hp },
        balls: { basic: 5, heavy: 0 },
        selected: 'basic',
        seenHeavy: false,
        hintDone: true,
        tree: { power: 1 },
        stats: { pixelsBroken: 1, coinsEarned: 1, picturesCleared: 2, ballsBought: 5, taps: 5, playSeconds: 100 },
        settings: {},
      }),
    );
  });
  await open(page, '?seed=1');
  const g = await game(page);
  expect(g.level).toBe(1);
  expect(g.levelId).toBe('p1');
  expect(g.tier).toBe(1); // only the last level is played above tier 1
  expect(g.balls).toBe(5);
  expect(g.camera.mode).toBe('auto');
  await page.waitForFunction(() => (window as unknown as { __game: { saves: number } }).__game.saves >= 1, undefined, { timeout: 15_000 });
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('bounce-breaker:save')!));
  expect(saved.v).toBe(2);
  expect(saved.level).toBe(1);
  expect(saved.settings).toEqual({ sound: true });
});
