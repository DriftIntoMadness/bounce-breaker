import type { Page } from '@playwright/test';
import {
  CLEAR_BANNER_S,
  CLEAR_BONUS_FRACTION,
  LAST_BOMB_GRACE_S,
  OUT_OF_BALLS_BANNER_S,
  TUTORIAL_CLEAR_BONUS_FRACTION,
} from '../src/config/balance';
import { endRun, expect, frames, game, open, SHOTS, summon, syncSummon, test, until, type Rect } from './helpers';

// Phase 2c: runs, wins, fails, the summary, ball wear, tiers and maps (docs/specs/phase2c-runs-economy.md).

/** Watches every frame in the page until the run ends; records the banner and the wallet jump at the clear. */
function watchRun(page: Page, timeoutMs: number) {
  return page.evaluate(async (timeoutMs) => {
    type G = {
      runState: string;
      wallet: number;
      bank: number;
      gameTime: number;
      budget: number;
      tier: number;
      run: { earned: number };
      derived: { coinMult: number };
    };
    const g = (window as unknown as { __game: G }).__game;
    let prevWallet = g.wallet;
    let bannerAt = -1;
    let bannerState = '';
    let jump = 0;
    let earned = 0;
    const bankBefore = g.bank;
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
        jump = g.wallet - prevWallet;
        await new Promise((r) => requestAnimationFrame(r));
        bannerText = document.getElementById('banner-title')?.textContent ?? '';
        bonusText = document.querySelector('.banner-bonus')?.textContent ?? '';
      }
      if (g.runState !== 'summary') earned = g.run.earned;
      prevWallet = g.wallet;
    }
    return { bannerAt, bannerState, endAt: g.gameTime, jump, earned, bankBefore, bankAfter: g.bank, budget, coinMult, bannerText, bonusText, state: g.runState };
  }, timeoutMs);
}

/** Like a player mashing Summon: every frame, buys a basic ball when free or affordable. Stops at a banner or the grace. */
function mashUntil(page: Page, stopWhen: 'fail-banner' | 'grace', timeoutMs: number) {
  return page.evaluate(
    async ({ stopWhen, timeoutMs }) => {
      type G = {
        runState: string;
        wallet: number;
        nextPrice: { basic: number | null };
        run: { freeLeft: number; lastBombGrace: number | null };
        events: { ballsBroken: number };
        gameTime: number;
      };
      const g = (window as unknown as { __game: G }).__game;
      const b = document.getElementById('btn-summon')!;
      const t0 = performance.now();
      let id = 100;
      while (performance.now() - t0 < timeoutMs) {
        await new Promise((r) => requestAnimationFrame(r));
        if (stopWhen === 'grace' && g.run.lastBombGrace !== null) return { ok: true, at: g.gameTime, broken: g.events.ballsBroken, endAt: 0, text: '' };
        if (g.runState === 'fail-banner') {
          const at = g.gameTime;
          const text = document.getElementById('banner-title')?.textContent ?? '';
          // Measured here, frame by frame: the banner's game-time length.
          while (g.runState === 'fail-banner') await new Promise((r) => requestAnimationFrame(r));
          return { ok: stopWhen === 'fail-banner', at, broken: g.events.ballsBroken, endAt: g.gameTime, text };
        }
        if (g.runState !== 'playing') continue;
        const p = g.nextPrice.basic;
        if (p !== null && p >= 0 && (g.run.freeLeft > 0 || g.wallet >= p)) {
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

function expectBig(r: Rect | null, w: number, h: number): void {
  expect(r).not.toBeNull();
  expect(r!.w).toBeGreaterThanOrEqual(w);
  expect(r!.h).toBeGreaterThanOrEqual(h);
}

test('tutorial win: no wear, bonus once, "Tutorial cleared!" for the banner time, summary, Next tier starts tier 1 on the Gift (criteria 5, 15, 17)', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, '?seed=1&nosave=1&balls=40');
  const g0 = await game(page);
  expect(g0.tier).toBe(0);
  const r = await watchRun(page, 60_000);
  expect(r.state).toBe('summary');
  expect(r.bannerState).toBe('won-banner');
  expect(r.bannerText).toBe('Tutorial cleared!');
  expect(r.bonusText).toMatch(/^\+\d/);
  expect(r.endAt - r.bannerAt).toBeGreaterThan(CLEAR_BANNER_S - 0.1);
  expect(r.endAt - r.bannerAt).toBeLessThan(CLEAR_BANNER_S + 0.15);
  // Bonus = fraction × the tutorial's total HP × coin multiplier, part of the wallet jump at the clear.
  expect(r.jump).toBeGreaterThanOrEqual(TUTORIAL_CLEAR_BONUS_FRACTION * r.budget * r.coinMult - 1e-6);
  // Bank += everything earned in the run.
  expect(r.bankAfter - r.bankBefore).toBeCloseTo(r.earned, 6);

  const g = await game(page);
  expect(g.tier).toBe(1);
  expect(g.best).toBe(0);
  expect(g.events.ballsBroken).toBe(0); // no wear on tier 0
  await expect(page.locator('#summary-screen')).toBeVisible();
  await expect(page.locator('#summary-title')).toHaveText('Tutorial cleared!');
  await expect(page.locator('#summary-map')).toHaveText('Heart · Tutorial');
  await expect(page.locator('#summary-broken')).toHaveText(/^Broken (\d+) \/ \1 \(100%\)$/);
  await expect(page.locator('#summary-best')).toBeHidden();
  await expect(page.locator('#summary-earned')).toHaveText(/^Coins earned \+\d/);
  await expect(page.locator('#summary-bonus')).toHaveText(/^incl\. clear bonus \+\d/);
  await expect(page.locator('#summary-bank')).toHaveText(/^Bank \d/);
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
  expect(n.wallet).toBe(0);
  expect(n.balls).toBe(0);
  expect(n.pixelsLeft).toBe(n.pixelsTotal);
  expect(n.camera.mode).toBe('intro');
  await expect(page.locator('#progress-text')).toHaveText('0% · Gift · Tier 1');
});

test('tier 1 win: "Tier 1 cleared!" + bonus, summary with clear bonus, Next tier → tier 2 on the same map (criterion 15)', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, '?seed=1&nosave=1&tier=1&balls=300&wear=0&speed=4');
  const r = await watchRun(page, 60_000);
  expect(r.bannerState).toBe('won-banner');
  expect(r.bannerText).toBe('Tier 1 cleared!');
  expect(r.jump).toBeGreaterThanOrEqual(CLEAR_BONUS_FRACTION * r.budget * r.coinMult - 1e-6);
  expect(r.bankAfter - r.bankBefore).toBeCloseTo(r.earned, 6);
  await expect(page.locator('#summary-title')).toHaveText('Tier 1 cleared!');
  await expect(page.locator('#summary-map')).toHaveText('Gift · Tier 1');
  await expect(page.locator('#summary-bonus')).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/summary-win.png` });
  await page.locator('#btn-summary-next').tap();
  await until(page, 'g.runState === "playing"', 5000);
  await frames(page, 2);
  const g = await game(page);
  expect(g.tier).toBe(2);
  expect(g.mapId).toBe('p1');
  await expect(page.locator('#progress-text')).toHaveText('0% · Gift · Tier 2');
});

test('maps by tier and the HUD text "N% · Map · Tier T" with the 90% marker (criteria 24, 25)', async ({ page }) => {
  const want: Array<[number, string, string]> = [
    [1, 'p1', 'Gift'],
    [2, 'p1', 'Gift'],
    [3, 'flower', 'Flower'],
    [32, 'guitar', 'Guitar'],
    [33, 'p1', 'Gift'],
    [34, 'p1', 'Gift'],
  ];
  for (const [tier, id, name] of want) {
    await open(page, `?seed=1&nosave=1&tier=${tier}`);
    const g = await game(page);
    expect(g.tier).toBe(tier);
    expect(g.mapId, `tier ${tier}`).toBe(id);
    expect(g.pixelsLeft).toBe(g.pixelsTotal);
    expect(g.budget).toBeGreaterThan(0);
    await expect(page.locator('#progress-text')).toHaveText(`0% · ${name} · Tier ${tier}`);
  }
  // The marker sits at 90% of the bar.
  const track = (await page.locator('.progress .progress-track').boundingBox())!;
  const mark = (await page.locator('#progress-mark').boundingBox())!;
  expect(Math.abs(mark.x + mark.width / 2 - (track.x + track.width * 0.9))).toBeLessThan(2);
  // HP grows with the tier: tier 34 (even, final) > tier 33.
  await open(page, '?seed=1&nosave=1&tier=33');
  const b33 = (await game(page)).budget;
  await open(page, '?seed=1&nosave=1&tier=34');
  expect((await game(page)).budget).toBeGreaterThan(b33);
});

test('End run: not on tier 0; on tier 1 confirm → fail summary at once, bank + earned, Try again keeps the tier (criteria 16, 17)', async ({ page }) => {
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
  await expect(page.locator('#confirm-end-screen')).toContainText('End this run? Your coins go to your bank.');
  await page.locator('#btn-cancel-end').tap();
  await expect(page.locator('#pause-screen')).toBeVisible();
  expect((await game(page)).runState).toBe('playing');

  const before = await game(page);
  await page.locator('#btn-end-run').tap();
  await page.locator('#btn-confirm-end').tap();
  await until(page, 'g.runState === "summary"', 3000);
  const g = await game(page);
  expect(g.tier).toBe(1);
  expect(g.bank).toBeCloseTo(before.bank + before.run.earned, 6);
  expect(g.stats.runsFailed).toBe(before.stats.runsFailed + 1);
  expect(g.stats.runs).toBe(before.stats.runs + 1);
  expect(g.best).toBeCloseTo(before.progress, 6);
  await expect(page.locator('#summary-title')).toHaveText('Out of balls');
  await expect(page.locator('#summary-map')).toHaveText('Gift · Tier 1');
  await expect(page.locator('#summary-broken')).toHaveText(/^Broken \d+ \/ \d+ \(\d+%\)$/);
  await expect(page.locator('#summary-best')).toHaveText(/^Best: \d+%$/);
  await expect(page.locator('#summary-earned')).toHaveText(/^Coins earned \+\d/);
  await expect(page.locator('#summary-bonus')).toBeHidden();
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
  expect(n.wallet).toBe(0);
  expect(n.run.freeLeft).toBe(n.derived.freeBalls);
});

test('balls wear through 4 stages and break; a run with no upgrades fails "Out of balls!", then the summary (criteria 9, 10)', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, '?seed=1&nosave=1&tier=20&speed=16');
  const g0 = await game(page);
  expect(g0.ballHp).toBeGreaterThan(0);
  // Wear stages: sample every ball's HP / max until one breaks.
  await summon(page, 1);
  const stages = await page.evaluate(async () => {
    const g = (window as unknown as { __game: { ballHpLeft(): number[]; ballHp: number; events: { ballsBroken: number } } }).__game;
    const seen = new Set<number>();
    const t0 = performance.now();
    while (g.events.ballsBroken === 0 && performance.now() - t0 < 30_000) {
      await new Promise((r) => requestAnimationFrame(r));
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

  const before = await game(page);
  const r = await mashUntil(page, 'fail-banner', 80_000);
  expect(r.ok, 'the run failed').toBe(true);
  // The banner is set in the frame after the fail step; banner time ± one frame of steps at x16.
  expect(r.endAt - r.at).toBeGreaterThan(OUT_OF_BALLS_BANNER_S - 0.3);
  expect(r.endAt - r.at).toBeLessThan(OUT_OF_BALLS_BANNER_S + 0.3);
  await until(page, 'g.runState === "summary"', 5000);
  const g = await game(page);
  expect(g.tier).toBe(20);
  expect(g.stats.runsFailed).toBe(before.stats.runsFailed + 1);
  expect(g.bank).toBeGreaterThan(0);
  await expect(page.locator('#summary-title')).toHaveText('Out of balls');
  await expect(page.locator('#btn-summary-next')).toHaveText('Try again');
  await page.screenshot({ path: `${SHOTS}/summary-fail-out-of-balls.png` });
});

test('last bomb: out of balls with the Bomb ready → "Last bomb!" and a pulsing Bomb, then the fail after the grace (criterion 11)', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, '?seed=1&nosave=1&tier=20&speed=4&bomb=1');
  const r = await mashUntil(page, 'grace', 100_000);
  expect(r.ok, 'the grace started').toBe(true);
  await frames(page, 2);
  await expect(page.locator('#last-bomb')).toBeVisible();
  await expect(page.locator('#last-bomb')).toHaveText('Last bomb!');
  await expect(page.locator('#btn-bomb')).toHaveClass(/pulse/);
  expect((await game(page)).runState).toBe('playing');
  await page.screenshot({ path: `${SHOTS}/last-bomb.png` });
  // Not launched: the run fails after the grace (game time, ± a frame of steps at x4).
  const f = await page.evaluate(async () => {
    const g = (window as unknown as { __game: { runState: string; gameTime: number } }).__game;
    while (g.runState === 'playing') await new Promise((r) => requestAnimationFrame(r));
    const at = g.gameTime;
    const state = g.runState;
    await new Promise((r) => requestAnimationFrame(r));
    await new Promise((r) => requestAnimationFrame(r));
    return { at, state, text: document.getElementById('banner-title')?.textContent ?? '' };
  });
  expect(f.state).toBe('fail-banner');
  expect(f.text).toBe('Out of balls!');
  await page.screenshot({ path: `${SHOTS}/fail-banner.png` });
  const failAt = f.at;
  expect(failAt - r.at).toBeGreaterThan(LAST_BOMB_GRACE_S - 0.1);
  expect(failAt - r.at).toBeLessThan(LAST_BOMB_GRACE_S + 0.25);
  await expect(page.locator('#last-bomb')).toBeHidden();
});

test('last bomb launched in the grace: no fail while it flies (criterion 11)', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, '?seed=1&nosave=1&tier=20&speed=4&bomb=1');
  const r = await mashUntil(page, 'grace', 100_000);
  expect(r.ok).toBe(true);
  await page.locator('#btn-bomb').tap({ force: true });
  await frames(page, 1);
  const g = await game(page);
  expect(g.bomb.launched).toBe(1);
  expect(g.run.lastBombGrace).toBeNull();
  // While it flies the run goes on.
  const states = await page.evaluate(async () => {
    const g = (window as unknown as { __game: { runState: string; bomb: { state: string } } }).__game;
    const out: string[] = [];
    while (g.bomb.state === 'flying') {
      out.push(g.runState);
      await new Promise((r) => requestAnimationFrame(r));
    }
    return out;
  });
  for (const s of states) expect(s).toBe('playing');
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

test('+100T during the summary updates the bank shown at once (edge case)', async ({ page }) => {
  await open(page, '?seed=1&nosave=1&tier=1');
  await endRun(page);
  await page.locator('#btn-test-coins').tap();
  await frames(page, 2);
  expect((await game(page)).bank).toBe(1e14);
  await expect(page.locator('#summary-bank')).toHaveText('Bank 100T');
  await page.locator('#btn-summary-upgrade').tap();
  await expect(page.locator('#tree-bank')).toHaveText('Bank 100T');
  await page.screenshot({ path: `${SHOTS}/tree-between-runs.png` });
});
