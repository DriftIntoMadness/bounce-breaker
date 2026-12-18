import { buy, expect, summon, frames, game, node, open, openTree, play, SHOTS, test, until } from './helpers';

test.describe('360 px wide', () => {
  test.use({ viewport: { width: 360, height: 740 } });
  test('no Bomb button before the unlock; buying it shows it right of Summon, both ≥ 96 × 64; coins pay the shown costs (criteria 24, 27)', async ({ page }) => {
    await openTree(page, '?seed=1&nosave=1&tier=1&bank=100000000');
    expect((await game(page)).layout.buttons.bomb).toBeNull();
    await expect(page.locator('#btn-bomb')).toBeHidden();
    await expect(node(page, 'bombUnlock')).toHaveAttribute('data-state', 'locked');
    await expect(node(page, 'bombUnlock').locator('.node-needs')).toHaveText('Needs Power');
    await buy(page, 'power');
    const unlockCost = Number(await node(page, 'bombUnlock').locator('.node-cost').textContent());
    expect(await buy(page, 'bombUnlock')).toBe(unlockCost); // a tap buys (phase 4b) and shows the text
    await expect(page.locator('#panel-effect')).toHaveText('Bomb unlocked');
    let g = await game(page);
    expect(g.tree.bombUnlock).toBe(1);
    const dmg0 = g.derived.bombDamage;
    const rad0 = g.derived.bombRadius;
    const cd0 = g.derived.bombCooldown;
    expect(dmg0).toBeGreaterThan(0);

    for (const [id, re] of [
      ['blastPower', /^Bomb damage \d+\.\d\d → \d+\.\d\d$/],
      ['recharge', /^Recharge \d+\.\ds → \d+\.\ds$/],
      ['blastRadius', /^Blast radius \d+\.\d → \d+\.\d$/],
    ] as const) {
      for (let k = 0; k < 2; k++) {
        const shown = Number(await node(page, id).locator('.node-cost').textContent());
        expect(await buy(page, id)).toBe(shown);
        if (k === 0) await expect(page.locator('#panel-effect')).toHaveText(re);
      }
    }
    g = await game(page);
    expect(g.derived.bombDamage).toBeGreaterThan(dmg0);
    expect(g.derived.bombCooldown).toBeLessThan(cd0);
    expect(g.derived.bombRadius).toBeGreaterThan(rad0);
    await page.screenshot({ path: `${SHOTS}/tree-bomb-nodes-bought.png` });
    await play(page);

    g = await game(page);
    // Phase 4b: every run starts with the full countdown (it runs from the first ball).
    expect(g.bomb.state).toBe('cooling');
    expect(g.bomb.cooldownTotal).toBeCloseTo(g.derived.bombCooldown, 6);
    expect(g.bomb.cooldownLeft).toBeCloseTo(g.bomb.cooldownTotal, 6);
    const s = g.layout.buttons.summon;
    const b = g.layout.buttons.bomb!;
    expect(b).not.toBeNull();
    expect(b.x).toBeGreaterThan(s.x + s.w);
    for (const r of [s, b]) {
      expect(r.w).toBeGreaterThanOrEqual(96);
      expect(r.h).toBeGreaterThanOrEqual(64);
    }
    await expect(page.locator('#btn-bomb')).toBeVisible();
  });
});

test('Bomb fires by itself with the first ball: flying → explosion → cooling with fill bar and seconds; the indicator ignores taps; fires again after the cooldown (criteria 25, 28; phase 3 auto-fire)', async ({ page }) => {
  test.setTimeout(90_000);
  // wear=0 keeps the ball alive: the Bomb only fires while a ball is in play (phase 4).
  await open(page, '?seed=1&nosave=1&bomb=1&tier=1&coins=50&wear=0');
  let g = await game(page);
  // Phase 4b: the run starts on the full countdown, which waits for the first ball.
  expect(g.bomb.state).toBe('cooling');
  const cd = g.derived.bombCooldown;
  expect(g.bomb.cooldownLeft).toBeCloseTo(cd, 6);
  const before = g;
  await page.waitForTimeout(300);
  expect((await game(page)).bomb.cooldownLeft).toBeCloseTo(cd, 6);
  expect((await game(page)).bomb.launched).toBe(before.bomb.launched);
  // The first Summon starts the countdown; when it ends the bomb launches by itself (a ball is alive).
  await summon(page, 1);
  await until(page, `g.bomb.cooldownLeft < ${cd}`, 5000);
  await until(page, `g.bomb.launched === ${before.bomb.launched + 1}`, (cd + 5) * 1000);
  await until(page, 'g.bomb.state === "cooling"', 15_000);
  await until(page, 'g.bombFlashes >= 1', 3000);
  await expect(page.locator('#bomb-sub')).toHaveText(/^\d+s$/);
  g = await game(page);
  expect(g.bomb.exploded + g.bomb.fizzled).toBe(1);
  await frames(page, 3);
  await expect(page.locator('#bomb-sub')).toHaveText(/^\d+s$/);
  const fill = await page.locator('#bomb-fill').evaluate((e) => getComputedStyle(e).transform);
  expect(fill).not.toBe('none');
  await page.screenshot({ path: `${SHOTS}/bomb-recharging.png` });

  // The indicator is not a button any more: a tap on it changes nothing and shows no message.
  const c0 = await game(page);
  await page.locator('#btn-bomb').tap({ force: true });
  const c1 = await game(page);
  expect(c1.bomb.launched).toBe(c0.bomb.launched);
  expect(c1.messageText).toBe('');

  // Paused: the cooldown stops.
  await page.locator('#btn-pause').tap();
  const p0 = (await game(page)).bomb.cooldownLeft;
  await page.waitForTimeout(800);
  expect((await game(page)).bomb.cooldownLeft).toBe(p0);
  await page.locator('#btn-resume').tap();

  // Ready again after the full cooldown (game time).
  const total = c0.bomb.cooldownTotal;
  const startGame = c0.gameTime - (total - c0.bomb.cooldownLeft);
  await until(page, `g.bomb.launched > ${c0.bomb.launched} || g.runState !== "playing"`, 60_000);
  const r = await game(page);
  if (r.runState === 'playing') {
    expect(r.gameTime - startGame).toBeGreaterThan(total - 0.1);
    expect(r.gameTime - startGame).toBeLessThan(total + 0.6);
  }
});

test('@smoke-bomb autoplay x16 with bomb=1 launches whenever ready and reaches tier 2 within 90 s (criterion 29)', async ({ page }) => {
  test.setTimeout(150_000);
  await open(page, '?autoplay=1&speed=16&seed=1&nosave=1&bomb=1');
  const t0 = Date.now();
  let lastLaunched = 0;
  let increases = 0;
  for (;;) {
    const g = await game(page);
    if (g.bomb.launched > lastLaunched) increases++;
    lastLaunched = g.bomb.launched;
    if ((g as unknown as { tier: number }).tier >= 2) break;
    expect(Date.now() - t0, 'tier 2 within 90 s').toBeLessThan(90_000);
    await page.waitForTimeout(500);
  }
  const g = await game(page);
  console.log(`Autoplay x16 with Bomb: tier 2 after ${((Date.now() - t0) / 1000).toFixed(1)} s, bombs ${g.bomb.launched}, exploded ${g.bomb.exploded}`);
  // The launch counter is read at the moment tier 2 starts, so only the increases seen on the way count.
  expect(increases).toBeGreaterThanOrEqual(2);
});
