import { TUTORIAL_POINTS } from '../src/config/balance';
import { expect, game, SHOTS, test } from './helpers';
import type { Page } from '@playwright/test';

/** Phase 4f: main menu and first-launch flow (docs/specs/phase4f-menu.md). These tests open the game WITHOUT menu=0. */

type Win = { __game: { frames: number; screen: string; tier: number; skillPoints: number; runState: string } };

async function boot(page: Page, query: string): Promise<void> {
  await page.goto(`./${query}`);
  await page.waitForFunction(() => {
    const g = (window as unknown as Partial<Win>).__game;
    return !!g && g.frames > 3;
  });
}

const screenIs = (page: Page, s: string): Promise<unknown> =>
  page.waitForFunction((want) => (window as unknown as Win).__game.screen === want, s, { timeout: 60_000 });

/** A save on tier 4 in slot 1 and a menu-ready meta, made by playing directly once. */
async function makeSave(page: Page): Promise<void> {
  await boot(page, '?seed=1&menu=0&tier=4');
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
}

/** Menu → Play → Continue / New game on slot n. */
async function playSlot(page: Page, n: number): Promise<void> {
  await page.click('#menu-play');
  await screenIs(page, 'slots');
  await page.click(`#slot-${n}-play`);
}

test('@smoke-menu first launch: tutorial, then the main menu; Play continues on the tree with the tutorial points', async ({ page }) => {
  test.setTimeout(120_000);
  // exskins=1: the tutorial box gives a skin (the example skins) while the content files are still empty.
  await boot(page, '?seed=1&speed=16&exskins=1');
  let g = await game(page);
  expect(g.screen).toBe('game');
  expect(g.tier).toBe(0);
  // No Menu button in the pause menu during the first tutorial.
  await page.click('#btn-pause');
  await expect(page.locator('#btn-main-menu')).toBeHidden();
  await page.click('#btn-resume');
  // Play the tutorial: summon until the menu opens.
  const t0 = Date.now();
  while ((await game(page)).screen !== 'menu') {
    expect(Date.now() - t0).toBeLessThan(90_000);
    if ((await game(page)).screen === 'game') await page.locator('#btn-summon').click({ force: true }).catch(() => {});
    // Skins: the tutorial box opens before the menu.
    if (await page.locator('#box-open').isVisible()) await page.locator('#box-open').click();
    if (await page.locator('#box-done').isVisible()) await page.locator('#box-done').click();
    await page.waitForTimeout(250);
  }
  await expect(page.locator('#menu-screen')).toBeVisible();
  for (const id of ['#menu-play', '#menu-achievements', '#menu-skins', '#menu-gallery', '#menu-daily', '#menu-settings']) {
    await expect(page.locator(id)).toBeVisible();
  }
  await page.screenshot({ path: `${SHOTS}/menu-main.png` });

  // A reload opens the menu again (the tutorial is done).
  await page.reload();
  await screenIs(page, 'menu');

  await page.click('#menu-play');
  await screenIs(page, 'slots');
  await expect(page.locator('#slot-1-place')).toHaveText('Level 1 - Gift - Tier 1');
  await expect(page.locator('#slot-2-place')).toHaveText('Empty');
  await page.click('#slot-1-play');
  await screenIs(page, 'tree');
  g = await game(page);
  expect(g.tier).toBe(1);
  expect(g.skillPoints).toBe(TUTORIAL_POINTS);
  await page.click('#tree-menu');
  await screenIs(page, 'menu');
});

test('a save from before the menu opens the menu; Play resumes the run; pause Menu goes back', async ({ page }) => {
  await makeSave(page);
  await boot(page, '?seed=1');
  await screenIs(page, 'menu');
  await playSlot(page, 1);
  await screenIs(page, 'game');
  expect((await game(page)).tier).toBe(4);
  await page.click('#btn-pause');
  await expect(page.locator('#btn-main-menu')).toBeVisible();
  await page.click('#btn-main-menu');
  await screenIs(page, 'menu');
  // Paused under the menu.
  const steps = await page.evaluate(() => (window as unknown as { __game: { steps: number } }).__game.steps);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => (window as unknown as { __game: { steps: number } }).__game.steps)).toBe(steps);
  await playSlot(page, 1);
  await screenIs(page, 'game');
  expect((await game(page)).tier).toBe(4);
});

test('Achievements opens the achievements screen; Daily rewards says coming soon; Settings from the menu has no reset and is shared', async ({ page }) => {
  await makeSave(page);
  await boot(page, '?seed=1');
  await screenIs(page, 'menu');

  // Skins session: the Achievements item opens its screen (e2e/skins.spec.ts tests it in full).
  await page.click('#menu-achievements');
  await expect(page.locator('#achievements-screen')).toBeVisible();
  await page.click('#achievements-back');
  await screenIs(page, 'menu');

  await page.click('#menu-daily');
  await expect(page.locator('#soon-title')).toHaveText('Daily rewards');
  await expect(page.locator('#soon-screen')).toContainText('every day');
  await page.screenshot({ path: `${SHOTS}/menu-soon.png` });
  await page.click('#soon-back');

  await page.click('#menu-settings');
  await screenIs(page, 'settings');
  await expect(page.locator('#btn-reset')).toBeHidden();
  await expect(page.locator('#btn-sound')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#btn-sound');
  await expect(page.locator('#btn-sound')).toHaveAttribute('aria-pressed', 'false');
  await page.click('#btn-back');
  await screenIs(page, 'menu');
  const meta = await page.evaluate(() => JSON.parse(localStorage.getItem('bounce-breaker:meta') ?? 'null') as { settings: { sound: boolean } });
  expect(meta.settings.sound).toBe(false);

  // The setting carries into the game; Settings from the pause menu still has Reset.
  await playSlot(page, 1);
  await screenIs(page, 'game');
  await page.click('#btn-pause');
  await page.click('#btn-settings');
  await expect(page.locator('#btn-sound')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#btn-reset')).toBeVisible();
  await page.click('#btn-back');
  await screenIs(page, 'pause');
});

test('three save slots: a new game skips the tutorial, slots keep their own progress, Delete asks first', async ({ page }) => {
  await makeSave(page);
  await boot(page, '?seed=1');
  await screenIs(page, 'menu');
  await page.click('#menu-play');
  await screenIs(page, 'slots');
  await expect(page.locator('#slot-1-place')).toHaveText('Level 2 - Flower - Tier 1');
  await expect(page.locator('#slot-1-play')).toHaveText('Continue');
  await expect(page.locator('#slot-1-sub')).toContainText('Run in progress');
  for (const n of [2, 3]) {
    await expect(page.locator(`#slot-${n}-place`)).toHaveText('Empty');
    await expect(page.locator(`#slot-${n}-play`)).toHaveText('New game');
    await expect(page.locator(`#slot-${n}-delete`)).toBeHidden();
  }
  await page.screenshot({ path: `${SHOTS}/menu-slots.png` });

  // New game in slot 2: Level 1 Tier 1 with the tutorial's points, on the tree.
  await page.click('#slot-2-play');
  await screenIs(page, 'tree');
  let g = await game(page);
  expect(g.tier).toBe(1);
  expect(g.skillPoints).toBe(TUTORIAL_POINTS);
  await page.click('#tree-menu');
  await screenIs(page, 'menu');
  await page.click('#menu-play');
  await expect(page.locator('#slot-2-place')).toHaveText('Level 1 - Gift - Tier 1');
  expect(await page.evaluate(() => localStorage.getItem('bounce-breaker:save:2') !== null)).toBe(true);

  // Slot 1 still where it was.
  await page.click('#slot-1-play');
  await screenIs(page, 'game');
  g = await game(page);
  expect(g.tier).toBe(4);

  // Delete slot 2: Cancel keeps it, Delete removes it.
  await page.click('#btn-pause');
  await page.click('#btn-main-menu');
  await page.click('#menu-play');
  await page.click('#slot-2-delete');
  await screenIs(page, 'confirm-slot');
  await expect(page.locator('#confirm-slot-text')).toContainText('Save 2');
  await page.click('#confirm-slot-cancel');
  await screenIs(page, 'slots');
  await expect(page.locator('#slot-2-place')).toHaveText('Level 1 - Gift - Tier 1');
  await page.click('#slot-2-delete');
  await page.click('#confirm-slot-delete');
  await screenIs(page, 'slots');
  await expect(page.locator('#slot-2-place')).toHaveText('Empty');
  expect(await page.evaluate(() => localStorage.getItem('bounce-breaker:save:2'))).toBeNull();

  // Deleting the slot in play: it is not written back, and stays empty after a reload.
  await page.click('#slot-1-delete');
  await page.click('#confirm-slot-delete');
  await expect(page.locator('#slot-1-place')).toHaveText('Empty');
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await page.reload();
  await screenIs(page, 'menu');
  await page.click('#menu-play');
  await expect(page.locator('#slot-1-place')).toHaveText('Empty');
  await page.click('#slot-1-play');
  await screenIs(page, 'tree');
  expect((await game(page)).tier).toBe(1);
});

test('Skins shows every ball class: unlocked ones in their look, the rest black with a lock', async ({ page }) => {
  await makeSave(page);
  // On the menu nothing is loaded or saved, so the save can be edited: slot 1 owns Bouncy (as if bought in the
  // tree); the menu reads it from the save at start.
  await boot(page, '?seed=1');
  await screenIs(page, 'menu');
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('bounce-breaker:save')!) as { tree: Record<string, number> };
    d.tree.bouncyUnlock = 1;
    localStorage.setItem('bounce-breaker:save', JSON.stringify(d));
  });
  await page.reload();
  await screenIs(page, 'menu');
  await page.click('#menu-skins');
  await screenIs(page, 'skins');
  await expect(page.locator('.skin-tile')).toHaveCount(9);
  await expect(page.locator('#skins-count')).toHaveText('2 / 9 balls unlocked');
  await expect(page.locator('#skin-tile-basic .skin-name')).toHaveText('Basic');
  await expect(page.locator('#skin-tile-bouncy .skin-name')).toHaveText('Bouncy');
  await expect(page.locator('#skin-tile-heavy')).toHaveClass(/locked/);
  await expect(page.locator('#skin-tile-heavy .skin-name')).toHaveText('Locked');
  await expect(page.locator('#skin-tile-heavy .skin-sub')).toHaveText('Level 9');
  // Tile order: unlock order, Basic first, Heavy last.
  const order = await page.locator('.skin-tile').evaluateAll((els) => els.map((e) => e.id.replace('skin-tile-', '')));
  expect(order).toEqual(['basic', 'bouncy', 'burning', 'drill', 'splitter', 'seeker', 'midas', 'explosive', 'heavy']);
  // A locked icon is mostly black; an unlocked Basic is white in the middle.
  const centre = (id: string): Promise<number[]> =>
    page.locator(`#skin-tile-${id} canvas`).evaluate((c) => Array.from((c as HTMLCanvasElement).getContext('2d')!.getImageData(3, 8, 1, 1).data.slice(0, 3)));
  expect(await centre('basic')).toEqual([255, 255, 255]);
  expect(await centre('heavy')).toEqual([0x0b, 0x09, 0x12]);
  await page.screenshot({ path: `${SHOTS}/menu-skins.png` });
  await page.click('#skins-back');
  await screenIs(page, 'menu');
});

test('Gallery shows the pictures beaten in any slot (Tier 3 cleared; the heart after the tutorial)', async ({ page }) => {
  await makeSave(page); // slot 1 on tier 4: the heart and the Gift (tiers 1–3) are beaten
  await boot(page, '?seed=1');
  await screenIs(page, 'menu');
  await page.click('#menu-gallery');
  await screenIs(page, 'gallery');
  await expect(page.locator('#gallery-count')).toHaveText('2 / 17 pictures');
  await expect(page.locator('#gallery-p0')).toBeVisible();
  await expect(page.locator('#gallery-p1')).toBeVisible();
  await expect(page.locator('#gallery-flower')).toBeHidden();
  await expect(page.locator('#gallery-empty')).toBeHidden();
  await page.screenshot({ path: `${SHOTS}/menu-gallery.png` });
  await page.click('#gallery-p1');
  await expect(page.locator('#gallery-viewer')).toBeVisible();
  await expect(page.locator('#gallery-view-name')).toHaveText('Gift');
  await page.screenshot({ path: `${SHOTS}/menu-gallery-view.png` });
  await page.click('#gallery-view-close');
  await expect(page.locator('#gallery-viewer')).toBeHidden();
  await page.click('#gallery-back');
  await screenIs(page, 'menu');

  // A slot further on adds its pictures; deleting it keeps them.
  await page.click('#menu-play');
  await page.click('#slot-1-delete');
  await page.click('#confirm-slot-delete');
  await page.click('#slots-back');
  await page.click('#menu-gallery');
  await expect(page.locator('#gallery-count')).toHaveText('2 / 17 pictures');
});
