import type { Page } from '@playwright/test';
import { expect, frames, game, open, SHOTS, test, until } from './helpers';

const node = (page: Page, id: string) => page.locator(`button.node[data-node="${id}"]`);

async function buy(page: Page, id: string): Promise<number> {
  await node(page, id).tap();
  const before = (await game(page)).coins;
  await page.locator('#tree-buy').tap();
  return before - (await game(page)).coins;
}

test.describe('360 px wide', () => {
  test.use({ viewport: { width: 360, height: 740 } });
  test('no Bomb button before the unlock; buying it (400) shows it right of Summon, both ≥ 96 × 64; node costs exact (criteria 24, 27)', async ({ page }) => {
    await open(page, '?seed=1&nosave=1&coins=100000');
    expect((await game(page)).layout.buttons.bomb).toBeNull();
    await expect(page.locator('#btn-bomb')).toBeHidden();
    await page.locator('#btn-tree').tap();
    await expect(node(page, 'bombUnlock')).toHaveAttribute('data-state', 'locked');
    await expect(node(page, 'bombUnlock').locator('.node-needs')).toHaveText('Needs Power');
    await buy(page, 'power');
    await node(page, 'bombUnlock').tap();
    await expect(page.locator('#panel-effect')).toHaveText('Unlocks the Bomb: blows up pixels around its first hit');
    expect(await buy(page, 'bombUnlock')).toBe(400);
    let g = await game(page);
    expect(g.bomb.state).toBe('ready');
    expect(g.derived.bombDamage).toBe(10);
    expect(g.derived.bombRadius).toBe(1.6);
    expect(g.derived.bombCooldown).toBe(25);

    await node(page, 'blastPower').tap();
    await expect(page.locator('#panel-effect')).toHaveText('Bomb damage 10 → 12');
    expect(await buy(page, 'blastPower')).toBe(700);
    expect(await buy(page, 'blastPower')).toBe(1260);
    await node(page, 'recharge').tap();
    await expect(page.locator('#panel-effect')).toHaveText('Recharge 25.0s → 22.5s');
    expect(await buy(page, 'recharge')).toBe(1000);
    expect(await buy(page, 'recharge')).toBe(2200);
    await node(page, 'blastRadius').tap();
    await expect(page.locator('#panel-effect')).toHaveText('Blast radius 1.6 → 2.0');
    expect(await buy(page, 'blastRadius')).toBe(1500);
    expect(await buy(page, 'blastRadius')).toBe(3900);
    g = await game(page);
    expect(g.derived.bombDamage).toBe(15);
    expect(g.derived.bombCooldown).toBe(20.25);
    expect(g.derived.bombRadius).toBe(2.4);
    await page.screenshot({ path: `${SHOTS}/tree-bomb-nodes-bought.png` });
    await page.locator('#tree-close').tap();
    await frames(page, 2);

    g = await game(page);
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

test('Bomb: launch → flying → explosion → cooling with fill bar and seconds; denied with "Ready in Ns"; ready after 25 s (criteria 25, 28)', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, '?seed=1&nosave=1&bomb=1&level=1&coins=50');
  let g = await game(page);
  expect(g.bomb.state).toBe('ready');
  const before = g;
  await page.locator('#btn-bomb').tap();
  g = await game(page);
  expect(['flying', 'cooling']).toContain(g.bomb.state);
  expect(g.bomb.launched).toBe(before.bomb.launched + 1);
  expect(g.balls).toBe(before.balls);
  expect(g.coins).toBeGreaterThanOrEqual(before.coins);
  // p2: the start cell is surrounded by HP-1 glow, so it explodes at once.
  await until(page, 'g.bomb.state === "cooling"', 10_000);
  g = await game(page);
  expect(g.bomb.exploded).toBe(1);
  expect(g.bomb.lastExplosionCells).toBeGreaterThan(0);
  await frames(page, 3);
  await expect(page.locator('#bomb-sub')).toHaveText(/^\d+s$/);
  const fill = await page.locator('#bomb-fill').evaluate((e) => getComputedStyle(e).transform);
  expect(fill).not.toBe('none');
  await page.screenshot({ path: `${SHOTS}/bomb-recharging.png` });

  // Tapping while recharging: nothing changes in the game, a message and (if audio runs) the denied sound.
  const c0 = await game(page);
  await page.locator('#btn-bomb').tap();
  const c1 = await game(page);
  expect(c1.bomb.launched).toBe(c0.bomb.launched);
  expect(c1.messageText).toMatch(/^Ready in \d+s$/);
  if (c1.audio.state === 'running') expect(c1.audio.played.denied).toBe(c0.audio.played.denied + 1);

  // Paused: the cooldown stops. Tree open: it keeps running.
  await page.locator('#btn-pause').tap();
  const p0 = (await game(page)).bomb.cooldownLeft;
  await page.waitForTimeout(800);
  expect((await game(page)).bomb.cooldownLeft).toBe(p0);
  await page.locator('#btn-resume').tap();
  await page.locator('#btn-tree').tap();
  const t0 = (await game(page)).bomb.cooldownLeft;
  await page.waitForTimeout(800);
  expect((await game(page)).bomb.cooldownLeft).toBeLessThan(t0);
  await page.locator('#tree-close').tap();

  // Ready again after the 25 s cooldown (game time).
  const startGame = c0.gameTime - (25 - c0.bomb.cooldownLeft);
  await until(page, 'g.bomb.state === "ready" || g.bomb.state === "blocked"', 40_000);
  const r = await game(page);
  expect(r.gameTime - startGame).toBeGreaterThan(24.9);
  expect(r.gameTime - startGame).toBeLessThan(25.6);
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
  expect(increases).toBeGreaterThanOrEqual(2);
  expect(g.bomb.launched).toBeGreaterThan(3);
});
