import { AUTO_SPEEDS, BOMB_COOLDOWN_S, TIERS_PER_MAP } from '../src/config/balance';
import { endRun, expect, frames, game, open, sampleFrames, SHOTS, summon, syncSummon, test, until } from './helpers';

// Phase 2d (docs/specs/phase2d-feedback.md): one coin balance, tutorial wear, "+X" pop-ups,
// auto speed-up, "Level L - Map - Tier t" names, bomb recharge, the 1 s intro.

const N = TIERS_PER_MAP;
const SPEED_1 = AUTO_SPEEDS[0]!;
const SPEED_2 = AUTO_SPEEDS[1]!;

/** True when the element's text is fully shown inside it (no overflow either way). */
function fits(page: import('@playwright/test').Page, sel: string) {
  return page.locator(sel).evaluate((e) => e.scrollWidth <= e.clientWidth + 1 && e.scrollHeight <= e.clientHeight + 1);
}

test.describe('360x640', () => {
  test.use({ viewport: { width: 360, height: 640 } });

  test('naming: HUD "0% · Level L - Map - Tier t" fits, Play button "Play Level L - Tier t" fits (§5)', async ({ page }) => {
    // A long map name ("Burger Combo") on a two-digit level, last tier of the map.
    let tier = 0;
    for (let k = 0; k < 16; k++) {
      await open(page, `?seed=1&nosave=1&tier=${k * N + N}`);
      if ((await game(page)).mapId === 'burger') {
        tier = k * N + N;
        break;
      }
    }
    expect(tier).toBeGreaterThan(0);
    const g = await game(page);
    expect(g.levelNumber).toBe(Math.floor((tier - 1) / N) + 1);
    expect(g.tierInLevel).toBe(N);
    await expect(page.locator('#progress-text')).toHaveText(`0% · Level ${g.levelNumber} - Burger Combo - Tier ${N}`);
    expect(await fits(page, '#progress-text')).toBe(true);
    await page.screenshot({ path: `${SHOTS}/hud-naming-360x640.png` });

    // Tree Play button and the summary title / map line.
    await endRun(page);
    await expect(page.locator('#summary-map')).toHaveText(`Level ${g.levelNumber} - Burger Combo - Tier ${N}`);
    await page.locator('#btn-summary-upgrade').tap();
    await expect(page.locator('#tree-play')).toHaveText(`Play Level ${g.levelNumber} - Tier ${N}`);
    expect(await fits(page, '#tree-play')).toBe(true);
    const pb = (await page.locator('#tree-play').boundingBox())!;
    expect(pb.x).toBeGreaterThanOrEqual(0);
    expect(pb.x + pb.width).toBeLessThanOrEqual(360);
    await page.screenshot({ path: `${SHOTS}/tree-play-naming-360x640.png` });
  });

  test(`auto speed-up: ×${SPEED_1.speed} badge after ${SPEED_1.at} s of the run, ×${SPEED_2.speed} after ${SPEED_2.at} s; the clock runs faster (§4)`, async ({ page }) => {
    test.setTimeout(90_000);
    // A big late map with few balls, so the run does not end; speed=16 reaches 60 s quickly.
    await open(page, `?seed=1&nosave=1&tier=${13 * N + 1}&balls=3&wear=0&speed=16`);
    expect((await game(page)).autoSpeed).toBe(1);
    await expect(page.locator('#speed-badge')).toBeHidden();
    // The clock starts at the first launch: before it, no speed-up however long the run waits.
    await page.waitForTimeout(5000);
    expect((await game(page)).autoSpeed).toBe(1);
    expect((await syncSummon(page)).result).toBe('bought');
    const g0 = await game(page);

    await until(page, `g.autoSpeed === ${SPEED_1.speed}`, 20_000);
    const t1 = Date.now();
    const g1 = await game(page);
    expect(g1.runState).toBe('playing');
    expect(g1.gameTime - g0.gameTime).toBeGreaterThanOrEqual(SPEED_1.at - 1);
    await expect(page.locator('#speed-badge')).toBeVisible();
    await expect(page.locator('#speed-badge')).toHaveText(`×${SPEED_1.speed}`);
    expect(await fits(page, '#progress-text')).toBe(true);
    // Badge and text inside the progress area, the badge right of the text.
    const pr = (await page.locator('.progress').boundingBox())!;
    const bb = (await page.locator('#speed-badge').boundingBox())!;
    const tb = (await page.locator('#progress-text').boundingBox())!;
    expect(bb.x + bb.width).toBeLessThanOrEqual(pr.x + pr.width + 0.5);
    expect(bb.x).toBeGreaterThanOrEqual(tb.x + tb.width - 0.5);
    await page.screenshot({ path: `${SHOTS}/hud-speed-x3-360x640.png` });

    await until(page, `g.autoSpeed === ${SPEED_2.speed}`, 30_000);
    const wall = (Date.now() - t1) / 1000;
    const g2 = await game(page);
    // (at2 − at1) real-equivalent seconds pass at ×speed1 game time: ≥ that much game time went by,
    // and in well under the wall time a ×1 clock would need (the UI clock runs debug speed × autoSpeed).
    expect(g2.gameTime - g1.gameTime).toBeGreaterThanOrEqual((SPEED_2.at - SPEED_1.at) * SPEED_1.speed - 2);
    expect(wall).toBeLessThan(((SPEED_2.at - SPEED_1.at) * SPEED_1.speed) / 16 / 1.5);
    await expect(page.locator('#speed-badge')).toHaveText(`×${SPEED_2.speed}`);
    console.log(`Auto speed: ×${SPEED_1.speed} → ×${SPEED_2.speed} took ${wall.toFixed(1)} s wall at speed=16`);
    await page.screenshot({ path: `${SHOTS}/hud-speed-x5-360x640.png` });

    // A new run starts at ×1 again.
    await endRun(page);
    expect((await game(page)).autoSpeed).toBe(1);
    await page.locator('#btn-summary-next').tap();
    await until(page, 'g.runState === "playing"', 5000);
    await frames(page, 2);
    expect((await game(page)).autoSpeed).toBe(1);
    await expect(page.locator('#speed-badge')).toBeHidden();
  });
});

test('"+X" pop-ups appear over broken pixels, zoomed in and at fit zoom; never more than 40 (§3)', async ({ page }) => {
  test.setTimeout(60_000);
  await open(page, '?seed=1&nosave=1&tier=1&balls=60&wear=0');
  // After the intro: zoomed in on the start.
  await until(page, 'g.camera.mode === "auto" && g.camera.cellPx > g.camera.fitCellPx', 5000);
  const z0 = (await game(page)).coinPops.spawned;
  await until(page, `g.coinPops.spawned > ${z0} && g.coinPops.count > 0`, 15_000);
  const g = await game(page);
  expect(g.coinFxHead).toBeGreaterThan(0);
  expect(g.coinPops.count).toBeLessThanOrEqual(40);
  await page.screenshot({ path: `${SHOTS}/coin-pops-zoomed.png` });
  // Show all (fit zoom): still spawning.
  if ((await game(page)).camera.cellPx > (await game(page)).camera.fitCellPx) {
    await page.locator('#btn-zoom').tap();
    await until(page, 'g.camera.cellPx === g.camera.fitCellPx', 3000);
  }
  const s0 = (await game(page)).coinPops.spawned;
  await until(page, `g.coinPops.spawned > ${s0} && g.coinPops.count > 0`, 10_000);
  await page.screenshot({ path: `${SHOTS}/coin-pops-fit.png` });

  // A storm of breaks at x16 with 300 balls: the pool is capped, extra ones are skipped.
  await open(page, '?seed=1&nosave=1&tier=1&balls=300&wear=0&speed=16');
  const counts = await sampleFrames<number>(page, 2500, 'g.coinPops.count');
  expect(Math.max(...counts)).toBeLessThanOrEqual(40);
  expect(Math.max(...counts)).toBeGreaterThan(0);
  console.log(`Coin pop-ups at x16 / 300 balls: max ${Math.max(...counts)} on screen, ${(await game(page)).coinPops.skipped} skipped`);
});

test('coins persist across a fail and a win; summary "Coins earned +X" and "Coins Y"; Try again / Next tier keep them (§1)', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, '?seed=1&nosave=1&tier=1&bank=5000&wear=0');
  expect((await game(page)).coins).toBe(5000);
  // Paid summons come out of the same balance.
  await summon(page, 3); // free + 2 paid
  const g1 = await game(page);
  expect(g1.coins).toBeLessThan(5000 + g1.run.earned);
  await page.waitForTimeout(1500);
  await endRun(page);
  const f = await game(page);
  await expect(page.locator('#summary-earned')).toHaveText(/^Coins earned \+\d/);
  await expect(page.locator('#summary-balance')).toHaveText(/^Coins \d/);
  await expect(page.locator('#summary-screen')).not.toContainText('Bank');
  await page.locator('#btn-summary-next').tap(); // Try again
  await until(page, 'g.runState === "playing"', 5000);
  expect((await game(page)).coins).toBeCloseTo(f.coins, 6);

  // A win: coins only go up by what was earned; Next tier keeps them.
  await open(page, `?seed=1&nosave=1&tier=1&bank=${Math.floor(f.coins)}&balls=300&wear=0&speed=4`);
  await until(page, 'g.runState === "summary"', 60_000);
  const w = await game(page);
  expect(w.tier).toBe(2);
  expect(w.coins).toBeGreaterThan(Math.floor(f.coins));
  await page.screenshot({ path: `${SHOTS}/summary-coins.png` });
  await page.locator('#btn-summary-next').tap();
  await until(page, 'g.runState === "playing"', 5000);
  expect((await game(page)).coins).toBeCloseTo(w.coins, 6);
});

test('tutorial balls wear out and break quickly, but the tutorial cannot be lost (§2)', async ({ page }) => {
  test.setTimeout(60_000);
  await open(page, '?seed=1&nosave=1');
  expect((await game(page)).tier).toBe(0);
  expect((await syncSummon(page)).result).toBe('bought');
  const t0 = (await game(page)).gameTime;
  await until(page, 'g.events.ballsBroken >= 1', 30_000);
  const g = await game(page);
  console.log(`Tutorial: first ball broke after ${(g.gameTime - t0).toFixed(1)} s of game time`);
  expect(g.gameTime - t0).toBeLessThan(20);
  // Out of balls: never a fail on the tutorial; Summon is FREE again or affordable.
  await until(page, 'g.balls === 0', 30_000);
  await frames(page, 3);
  const a = await game(page);
  expect(a.runState).toBe('playing');
  expect(a.run.freeLeft > 0 || a.coins >= a.nextPrice.basic!).toBe(true);
});

test('fresh load and every run start: whole picture for 1 s, then the zoom-in; Summon works during the intro (§7)', async ({ page }) => {
  await open(page, '?seed=1&nosave=1&tier=1');
  const g = await game(page);
  expect(g.camera.mode).toBe('intro');
  expect(g.camera.cellPx).toBe(g.camera.fitCellPx);
  // Summon during the intro.
  const r = await syncSummon(page);
  expect(r.result).toBe('bought');
  expect((await game(page)).camera.mode).toBe('intro');
  await until(page, 'g.camera.mode === "auto"', 3000);
  // A new run (Try again) shows the intro again.
  await endRun(page);
  await page.locator('#btn-summary-next').tap();
  await until(page, 'g.runState === "playing"', 5000);
  const n = await game(page);
  expect(n.camera.mode).toBe('intro');
  expect(n.camera.cellPx).toBe(n.camera.fitCellPx);
});

test(`bomb recharge: ${BOMB_COOLDOWN_S} s without the Recharge node (§6)`, async ({ page }) => {
  await open(page, '?seed=1&nosave=1&tier=1&bomb=1&balls=5&wear=0');
  await until(page, 'g.camera.mode === "auto"', 3000);
  // The bomb fires by itself once the run's first ball is out (phase 3).
  await summon(page, 1);
  await until(page, 'g.bomb.state === "cooling"', 15_000);
  const g = await game(page);
  expect(g.bomb.cooldownTotal).toBe(BOMB_COOLDOWN_S);
  expect(g.derived.bombCooldown).toBe(BOMB_COOLDOWN_S);
});
