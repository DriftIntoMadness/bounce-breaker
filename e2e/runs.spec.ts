import type { Page } from '@playwright/test';
import {
  CLEAR_BANNER_S,
  TUTORIAL_POINTS,
  OUT_OF_BALLS_BANNER_S,
  TIERS_PER_MAP,
} from '../src/config/balance';
import { endRun, expect, frames, game, open, SHOTS, summon, syncSummon, test, until, type Rect } from './helpers';
import { TEST_POINTS_AMOUNT } from '../src/ui/testCoins';

// Phase 2c: runs, wins, fails, the summary, ball wear, tiers and maps (docs/specs/phase2c-runs-economy.md),
// updated for phase 2d (one coin balance, 3 tiers per map, "Level L - Map - Tier t" names).

const N = TIERS_PER_MAP;

/** Watches every frame in the page until the run ends; records the banner and the coin jump at the clear. */
function watchRun(page: Page, timeoutMs: number) {
  return page.evaluate(async (timeoutMs) => {
    type G = {
      runState: string;
      coins: number;
      gameTime: number;
      budget: number;
      tier: number;
      run: { earned: number };
      derived: { coinMult: number };
    };
    const g = (window as unknown as { __game: G }).__game;
    let prevCoins = g.coins;
    let bannerAt = -1;
    let bannerState = '';
    let jump = 0;
    let earned = 0;
    const coinsBefore = g.coins;
    const earnedBefore = g.run.earned;
    const budget = g.budget;
    const coinMult = g.derived.coinMult;
    let bannerText = '';
    let bonusText = '';
    const t0 = performance.now();
    while (g.runState !== 'summary' && performance.now() - t0 < timeoutMs) {
      await new Promise((r) => requestAnimationFrame(r));
      if ((g.runState === 'won-banner' || g.runState === 'fail-banner') && bannerAt < 0) {
        bannerAt = g.gameTime;
        bannerState = g.runState;
        jump = g.coins - prevCoins;
        await new Promise((r) => requestAnimationFrame(r));
        bannerText = document.getElementById('banner-title')?.textContent ?? '';
        bonusText = document.querySelector('.banner-bonus')?.textContent ?? '';
      }
      if (g.runState !== 'summary') earned = g.run.earned;
      prevCoins = g.coins;
    }
    return { bannerAt, bannerState, endAt: g.gameTime, jump, earned: earned - earnedBefore, coinsBefore, coinsAfter: g.coins, budget, coinMult, bannerText, bonusText, state: g.runState };
  }, timeoutMs);
}

/** Like a player mashing Summon: every frame, buys a basic ball when free or affordable. Stops at a banner. */
function mashUntil(page: Page, stopWhen: 'fail-banner', timeoutMs: number) {
  return page.evaluate(
    async ({ stopWhen, timeoutMs }) => {
      type G = {
        runState: string;
        coins: number;
        summonPrice: number;
        run: { freeLeft: number };
        events: { ballsBroken: number };
        gameTime: number;
      };
      const g = (window as unknown as { __game: G }).__game;
      // A fail banner the page already saw before this call (see watchFailBanner).
      const fw = (window as unknown as { __failWatch?: { at: number; endAt: number; text: string } }).__failWatch;
      const b = document.getElementById('btn-summon')!;
      const t0 = performance.now();
      let id = 100;
      while (performance.now() - t0 < timeoutMs) {
        await new Promise((r) => requestAnimationFrame(r));
        if (fw && fw.at >= 0) {
          while (fw.endAt < 0) await new Promise((r) => requestAnimationFrame(r));
          return { ok: stopWhen === 'fail-banner', at: fw.at, broken: g.events.ballsBroken, endAt: fw.endAt, text: fw.text };
        }
        if (g.runState === 'fail-banner') {
          const at = g.gameTime;
          const text = document.getElementById('banner-title')?.textContent ?? '';
          // Measured here, frame by frame: the banner's game-time length.
          while (g.runState === 'fail-banner') await new Promise((r) => requestAnimationFrame(r));
          return { ok: stopWhen === 'fail-banner', at, broken: g.events.ballsBroken, endAt: g.gameTime, text };
        }
        if (g.runState !== 'playing') continue;
        const p = g.summonPrice;
        if (p >= 0 && (g.run.freeLeft > 0 || g.coins >= p)) {
          const init = { button: 0, bubbles: true, cancelable: true, pointerType: 'touch', pointerId: id++, isPrimary: true };
          b.dispatchEvent(new PointerEvent('pointerdown', init));
          b.dispatchEvent(new PointerEvent('pointerup', init));
        }
      }
      return { ok: false, at: g.gameTime, broken: g.events.ballsBroken, endAt: 0, text: '' };
    },
    { stopWhen, timeoutMs },
  );
}

/**
 * Starts a frame-by-frame watcher in the page that records the first fail banner (game time at its
 * start and end, its title) into window.__failWatch, so a banner that starts and ends between two
 * test round trips at x16 is still measured (mashUntil reads it).
 */
function watchFailBanner(page: Page) {
  return page.evaluate(() => {
    const g = (window as unknown as { __game: { runState: string; gameTime: number } }).__game;
    const w = { at: -1, endAt: -1, text: '' };
    (window as unknown as { __failWatch: typeof w }).__failWatch = w;
    const tick = (): void => {
      if (w.at < 0 && g.runState === 'fail-banner') {
        w.at = g.gameTime;
        w.text = document.getElementById('banner-title')?.textContent ?? '';
      } else if (w.at >= 0 && g.runState !== 'fail-banner') {
        w.endAt = g.gameTime;
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

function expectBig(r: Rect | null, w: number, h: number): void {
  expect(r).not.toBeNull();
  expect(r!.w).toBeGreaterThanOrEqual(w);
  expect(r!.h).toBeGreaterThanOrEqual(h);
}

test('tutorial win: no coin bonus (points instead), "Tutorial cleared!" for the banner time, summary, Next tier starts Level 1 - Gift - Tier 1 (criteria 5, 15, 17)', async ({ page }) => {
  test.setTimeout(90_000);
  // wear=0: 40 balls clear the heart without anyone pressing Summon (tutorial wear has its own test).
  await open(page, '?seed=1&nosave=1&balls=40&wear=0');
  const g0 = await game(page);
  expect(g0.tier).toBe(0);
  const r = await watchRun(page, 60_000);
  expect(r.state).toBe('summary');
  expect(r.bannerState).toBe('won-banner');
  expect(r.bannerText).toBe('Tutorial cleared!');
  expect(r.bonusText).toBe(''); // phase 3b: no coin clear bonus (coins reset at the run start)
  expect(r.endAt - r.bannerAt).toBeGreaterThan(CLEAR_BANNER_S - 0.1);
  expect(r.endAt - r.bannerAt).toBeLessThan(CLEAR_BANNER_S + 0.15);
  // Coins += everything earned while watching (nothing was bought).
  expect(r.coinsAfter - r.coinsBefore).toBeCloseTo(r.earned, 6);

  const g = await game(page);
  expect(g.tier).toBe(1);
  expect(g.best).toBe(0);
  expect(g.events.ballsBroken).toBe(0); // wear=0
  await expect(page.locator('#summary-screen')).toBeVisible();
  await expect(page.locator('#summary-title')).toHaveText('Tutorial cleared!');
  await expect(page.locator('#summary-map')).toHaveText('Heart · Tutorial');
  await expect(page.locator('#summary-broken')).toHaveText(/^Broken (\d+) \/ \1 \(100%\)$/);
  await expect(page.locator('#summary-best')).toBeHidden();
  await expect(page.locator('#summary-earned')).toHaveText(/^Coins earned \+\d/);
  await expect(page.locator('#summary-bonus')).toHaveCount(0);
  // The tutorial clear pays TUTORIAL_POINTS skill points (phase 3b), shown big, and the total.
  expect(g.pointsEarned).toBe(TUTORIAL_POINTS);
  await expect(page.locator('#summary-points')).toHaveText(`Skill points +${TUTORIAL_POINTS}`);
  await expect(page.locator('#summary-balance')).toHaveText(`Points ${g.skillPoints}`);
  await expect(page.locator('#btn-summary-next')).toHaveText('Next tier');
  expectBig(g.layout.buttons.summaryUpgrade, 140, 56);
  expectBig(g.layout.buttons.summaryNext, 140, 56);
  await page.screenshot({ path: `${SHOTS}/summary-win-tutorial.png` });

  await page.locator('#btn-summary-next').tap();
  await until(page, 'g.runState === "playing"', 5000);
  await frames(page, 2);
  const n = await game(page);
  expect(n.tier).toBe(1);
  expect(n.mapId).toBe('p1');
  expect(n.coins).toBe(0); // coins start over every run (phase 3b)
  expect(n.skillPoints).toBe(g.skillPoints);
  expect(n.balls).toBe(0);
  expect(n.pixelsLeft).toBe(n.pixelsTotal);
  expect(n.camera.mode).toBe('intro');
  await expect(page.locator('#progress-text')).toHaveText('0% · Level 1 - Gift - Tier 1');
});

test('tier 1 win: "Level 1 - Tier 1 cleared!", summary with skill points, Next tier → tier 2 on the same map (criterion 15)', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, '?seed=1&nosave=1&tier=1&balls=300&wear=0&speed=4');
  const r = await watchRun(page, 60_000);
  expect(r.bannerState).toBe('won-banner');
  expect(r.bannerText).toBe('Level 1 - Tier 1 cleared!');
  expect(r.bonusText).toBe('');
  expect(r.coinsAfter - r.coinsBefore).toBeCloseTo(r.earned, 6);
  await expect(page.locator('#summary-title')).toHaveText('Level 1 - Tier 1 cleared!');
  await expect(page.locator('#summary-map')).toHaveText('Level 1 - Gift - Tier 1');
  await expect(page.locator('#summary-points')).toHaveText(/^Skill points \+\d/);
  await page.screenshot({ path: `${SHOTS}/summary-win.png` });
  await page.locator('#btn-summary-next').tap();
  await until(page, 'g.runState === "playing"', 5000);
  await frames(page, 2);
  const g = await game(page);
  expect(g.tier).toBe(2);
  expect(g.mapId).toBe('p1');
  await expect(page.locator('#progress-text')).toHaveText('0% · Level 1 - Gift - Tier 2');
});

test('maps by tier (3 per map) and the HUD text "N% · Level L - Map - Tier t" with the 90% marker (criteria 24, 25, 2d §5)', async ({ page }) => {
  // [tier, map id, map name, level, tier in level]
  const want: Array<[number, string, string, number, number]> = [
    [1, 'p1', 'Gift', 1, 1],
    [N, 'p1', 'Gift', 1, N],
    [N + 1, 'flower', 'Flower', 2, 1],
    [15 * N + 1, 'guitar', 'Guitar', 16, 1],
    [16 * N, 'guitar', 'Guitar', 16, N],
    [16 * N + 1, 'p1', 'Gift', 17, 1], // the maps loop, the level number keeps counting
  ];
  for (const [tier, id, name, level, t] of want) {
    await open(page, `?seed=1&nosave=1&tier=${tier}`);
    const g = await game(page);
    expect(g.tier).toBe(tier);
    expect(g.mapId, `tier ${tier}`).toBe(id);
    expect(g.levelNumber, `tier ${tier}`).toBe(level);
    expect(g.tierInLevel, `tier ${tier}`).toBe(t);
    expect(g.pixelsLeft).toBe(g.pixelsTotal);
    expect(g.budget).toBeGreaterThan(0);
    await expect(page.locator('#progress-text')).toHaveText(`0% · Level ${level} - ${name} - Tier ${t}`);
  }
  // The marker sits at 90% of the bar.
  const track = (await page.locator('.progress .progress-track').boundingBox())!;
  const mark = (await page.locator('#progress-mark').boundingBox())!;
  expect(Math.abs(mark.x + mark.width / 2 - (track.x + track.width * 0.9))).toBeLessThan(2);
  // HP grows with the tier: the map's final tier > the one before.
  await open(page, `?seed=1&nosave=1&tier=${17 * N - 1}`);
  const b0 = (await game(page)).budget;
  await open(page, `?seed=1&nosave=1&tier=${17 * N}`);
  expect((await game(page)).budget).toBeGreaterThan(b0);
});

test('End run: not on tier 0; on tier 1 confirm → fail summary at once, skill points paid, Try again keeps the tier and starts with fresh coins (criteria 16, 17, 3b)', async ({ page }) => {
  // Tier 0: no End run in the pause menu.
  await open(page, '?seed=1&nosave=1');
  await page.locator('#btn-pause').tap();
  await expect(page.locator('#btn-end-run')).toBeHidden();
  expect((await game(page)).layout.buttons.endRun).toBeNull();
  await page.locator('#btn-resume').tap();

  await open(page, '?seed=1&nosave=1&tier=1&bank=500');
  await summon(page, 1);
  await page.waitForTimeout(1500);
  await page.locator('#btn-pause').tap();
  await expect(page.locator('#btn-end-run')).toBeVisible();
  expect((await game(page)).layout.buttons.endRun).not.toBeNull();
  await page.screenshot({ path: `${SHOTS}/pause-end-run.png` });
  // Cancel goes back to the pause menu.
  await page.locator('#btn-end-run').tap();
  await expect(page.locator('#confirm-end-screen')).toContainText('End this run? You still get skill points.');
  await page.locator('#btn-cancel-end').tap();
  await expect(page.locator('#pause-screen')).toBeVisible();
  expect((await game(page)).runState).toBe('playing');

  const before = await game(page);
  await page.locator('#btn-end-run').tap();
  await page.locator('#btn-confirm-end').tap();
  await until(page, 'g.runState === "summary"', 3000);
  const g = await game(page);
  expect(g.tier).toBe(1);
  // The run pays skill points at its end (at least 1, phase 3b).
  expect(g.pointsEarned).toBeGreaterThanOrEqual(1);
  expect(g.skillPoints).toBeCloseTo(before.skillPoints + g.pointsEarned, 6);
  await expect(page.locator('#summary-points')).toHaveText(`Skill points +${g.pointsEarned}`);
  expect(g.stats.runsFailed).toBe(before.stats.runsFailed + 1);
  expect(g.stats.runs).toBe(before.stats.runs + 1);
  expect(g.best).toBeCloseTo(before.progress, 6);
  await expect(page.locator('#summary-title')).toHaveText('Run ended'); // phase 4: End run, not "Out of balls"
  await expect(page.locator('#summary-map')).toHaveText('Level 1 - Gift - Tier 1');
  await expect(page.locator('#summary-broken')).toHaveText(/^Broken \d+ \/ \d+ \(\d+%\)$/);
  await expect(page.locator('#summary-best')).toHaveText(/^Best: \d+%$/);
  await expect(page.locator('#summary-earned')).toHaveText(/^Coins earned \+\d/);
  await expect(page.locator('#summary-bonus')).toHaveCount(0);
  await expect(page.locator('#btn-summary-next')).toHaveText('Try again');
  expectBig(g.layout.buttons.summaryUpgrade, 140, 56);
  expectBig(g.layout.buttons.summaryNext, 140, 56);
  await page.screenshot({ path: `${SHOTS}/summary-fail.png` });

  // A tap outside the card does nothing.
  const vp = page.viewportSize()!;
  await page.touchscreen.tap(vp.width / 2, vp.height - 20);
  await frames(page, 2);
  expect((await game(page)).screen).toBe('summary');

  await page.locator('#btn-summary-next').tap();
  await until(page, 'g.runState === "playing"', 5000);
  const n = await game(page);
  expect(n.tier).toBe(1);
  expect(n.coins).toBe(0); // coins start over every run (phase 3b)
  expect(n.skillPoints).toBeCloseTo(g.skillPoints, 6);
  expect(n.run.freeLeft).toBe(n.derived.freeBalls);
});

test('balls wear through 4 stages and break; a run with no upgrades fails "Out of balls!", then the summary (criteria 9, 10)', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, '?seed=1&nosave=1&tier=20&speed=16');
  const g0 = await game(page);
  expect(g0.ballHp).toBeGreaterThan(0);
  // The run can fail right after the first ball breaks (nothing affordable at tier 20): watch for its banner
  // from now on, frame by frame.
  await watchFailBanner(page);
  // Wear stages: summon in the page and sample every ball's HP / max from that same task until one breaks
  // (at x16 a few frames are enough to wear a fresh ball past stage 0).
  const stages = await page.evaluate(async () => {
    const g = (window as unknown as { __game: { ballHpLeft(): number[]; ballHp: number; events: { ballsBroken: number } } }).__game;
    const b = document.getElementById('btn-summon')!;
    const init = { button: 0, bubbles: true, cancelable: true, pointerType: 'touch', pointerId: 91, isPrimary: true };
    b.dispatchEvent(new PointerEvent('pointerdown', init));
    b.dispatchEvent(new PointerEvent('pointerup', init));
    const seen = new Set<number>();
    const t0 = performance.now();
    for (let first = true; g.events.ballsBroken === 0 && performance.now() - t0 < 30_000; first = false) {
      if (!first) await new Promise((r) => requestAnimationFrame(r));
      for (const h of g.ballHpLeft()) {
        const f = h / g.ballHp;
        seen.add(f > 0.75 ? 0 : f >= 0.5 ? 1 : f > 0.25 ? 2 : 3);
      }
    }
    return [...seen].sort();
  });
  expect(stages).toEqual([0, 1, 2, 3]);
  expect((await game(page)).events.ballsBroken).toBeGreaterThanOrEqual(1);
  expect((await game(page)).stats.ballsBroken).toBeGreaterThanOrEqual(1);

  const before = g0;
  const r = await mashUntil(page, 'fail-banner', 80_000);
  expect(r.ok, 'the run failed').toBe(true);
  // The banner is set in the frame after the fail step; banner time ± one frame of steps at x16.
  expect(r.endAt - r.at).toBeGreaterThan(OUT_OF_BALLS_BANNER_S - 0.3);
  expect(r.endAt - r.at).toBeLessThan(OUT_OF_BALLS_BANNER_S + 0.3);
  await until(page, 'g.runState === "summary"', 5000);
  const g = await game(page);
  expect(g.tier).toBe(20);
  expect(g.stats.runsFailed).toBe(before.stats.runsFailed + 1);
  expect(g.run.earned).toBeGreaterThan(0);
  await expect(page.locator('#summary-title')).toHaveText('Out of balls');
  await expect(page.locator('#btn-summary-next')).toHaveText('Try again');
  await page.screenshot({ path: `${SHOTS}/summary-fail-out-of-balls.png` });
});

test('one-time hints on tier 1: "Balls wear out with every bounce", then "Break 90% and the rest crumbles!" after the first summon; once per save (criterion 25)', async ({ page }) => {
  await open(page, '?seed=1&nosave=1&tier=1');
  await expect(page.locator('#hint')).toContainText('Balls wear out with every bounce');
  await page.screenshot({ path: `${SHOTS}/hint-wear.png` });
  await summon(page, 1);
  await expect(page.locator('#hint')).toContainText('Break 90% and the rest crumbles!', { timeout: 6000 });
  // After 4 s of game time it is gone and does not come back in the next run.
  await expect(page.locator('#hint')).toBeHidden({ timeout: 6000 });
  await endRun(page);
  await page.locator('#btn-summary-next').tap();
  await until(page, 'g.runState === "playing"', 5000);
  await frames(page, 2);
  await expect(page.locator('#hint')).toHaveText(/^Tap Summon!/);
  expect((await syncSummon(page)).result).toBe('bought');
  await frames(page, 5);
  await expect(page.locator('#hint')).toBeHidden();
});

test('+100Z during the summary updates the points shown at once (edge case)', async ({ page }) => {
  await open(page, '?seed=1&nosave=1&tier=1');
  await endRun(page);
  const p0 = (await game(page)).skillPoints;
  await page.locator('#btn-test-coins').tap();
  await frames(page, 2);
  expect((await game(page)).skillPoints).toBe(p0 + TEST_POINTS_AMOUNT);
  await expect(page.locator('#summary-balance')).toHaveText(/^Points 100Z$/);
  await page.locator('#btn-summary-upgrade').tap();
  await expect(page.locator('#tree-coins')).toHaveText(/^Points 100Z$/);
  await page.screenshot({ path: `${SHOTS}/tree-between-runs.png` });
});
