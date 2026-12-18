import type { Page } from '@playwright/test';
import { ALL_SKINS } from '../src/skins';
import { SKIN_CLASSES } from '../src/skins/types';
import { expect, game, measure, open, SHOTS, summon, test, until } from './helpers';

/**
 * Ball skins, boxes and achievements in the game (docs/specs/skins.md pieces 2 + 4).
 * `exskins=1` puts the artists' 5 example skins (Basic, one per rarity) into the catalogue, so boxes
 * give real skins while the content files are still being written.
 */

interface SkinsApi {
  boxes: number;
  shards: number;
  boxesOpened: number;
  outcome: string;
  tutorialBoxPending: boolean;
  owned: string[];
  equipped: Record<string, string>;
  drawn: string[];
  drawnBalls: number;
  achievements: string[];
  box: { state: string; skinId: string | null; rarity: string | null; cls: string | null; points: number; opened: number };
  equip(cls: string, id: string): void;
  collection: { open: boolean; cls: string; items: { id: string; owned: boolean; equipped: boolean; kind: string }[] };
  achievementsOpen: boolean;
  toasts: number;
  lastToast: string;
}
type Win = { __skins: SkinsApi; __game: { frames: number; screen: string } };

function skins(page: Page): Promise<SkinsApi> {
  return page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as Win).__skins)) as SkinsApi);
}
const skinsUntil = (page: Page, pred: string, timeout = 15_000): Promise<unknown> =>
  page.waitForFunction((p) => (new Function('s', `return (${p});`) as (s: unknown) => boolean)((window as unknown as Win).__skins), pred, { timeout });
const screenIs = (page: Page, s: string): Promise<unknown> =>
  page.waitForFunction((want) => (window as unknown as Win).__game.screen === want, s, { timeout: 60_000 });

async function boot(page: Page, query: string): Promise<void> {
  await page.goto(`./${query}`);
  await page.waitForFunction(() => {
    const w = window as unknown as Partial<Win>;
    return !!w.__game && w.__game.frames > 3 && !!w.__skins;
  });
}

/** CLS_BASIC (game class id 0). */
const BASIC = 0;

/** Opens the box on screen: tap the box after the skip delay, wait for the reveal. */
async function revealBox(page: Page): Promise<SkinsApi> {
  await skinsUntil(page, 's.box.state === "building"');
  await page.waitForTimeout(600);
  await page.locator('#box-stage').click();
  await skinsUntil(page, 's.box.state === "revealed"', 5000);
  return skins(page);
}

test('first launch: the tutorial clear opens the tutorial box (Basic uncommon), Equip, Done lands in the menu', async ({ page }) => {
  test.setTimeout(150_000);
  await boot(page, '?seed=1&speed=16&exskins=1');
  expect((await skins(page)).boxes).toBe(0);
  const t0 = Date.now();
  while ((await skins(page)).box.state === 'closed') {
    expect(Date.now() - t0).toBeLessThan(100_000);
    if ((await game(page)).screen === 'game') await page.locator('#btn-summon').click({ force: true }).catch(() => {});
    await page.waitForTimeout(250);
  }
  expect((await game(page)).screen).toBe('external');
  await expect(page.locator('#box-screen')).toBeVisible();
  await expect(page.locator('#box-title')).toHaveText('Your first box!');
  await expect(page.locator('#box-odds')).toHaveText('Your first box always holds an Uncommon Basic skin.');
  await page.screenshot({ path: `${SHOTS}/skins-box-ready.png` });
  await page.locator('#box-open').click();
  await skinsUntil(page, 's.box.state === "building"');
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${SHOTS}/skins-box-buildup.png` });
  await skinsUntil(page, 's.box.state === "revealed"', 5000);
  const s = await skins(page);
  expect(s.box.skinId).toBe('basic.ex-uncommon');
  expect(s.box.rarity).toBe('uncommon');
  expect(s.boxes).toBe(0);
  expect(s.boxesOpened).toBe(1);
  await expect(page.locator('#box-name')).toHaveText('Pearl Stripe');
  await expect(page.locator('#box-line')).toHaveText('Uncommon Basic skin');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/skins-box-reveal.png` });
  await page.locator('#box-equip').click();
  await expect(page.locator('#box-equip')).toHaveText('Equipped');
  const e = await skins(page);
  expect(e.equipped.basic).toBe('basic.ex-uncommon');
  expect(e.drawn[BASIC]).toBe('basic.ex-uncommon');
  await page.locator('#box-done').click();
  await screenIs(page, 'menu');
  await expect(page.locator('#box-screen')).toBeHidden();
  // Kept after a reload (account-wide meta).
  await page.reload();
  await screenIs(page, 'menu');
  const r = await skins(page);
  expect(r.owned).toContain('basic.ex-uncommon');
  expect(r.equipped.basic).toBe('basic.ex-uncommon');
  expect(r.box.state).toBe('closed');
});

test('a Tier 3 clear offers a box on the summary; opening shows a skin and Equip changes the next ball', async ({ page }) => {
  test.setTimeout(150_000);
  await open(page, '?seed=1&nosave=1&tier=3&balls=300&wear=0&speed=16&exskins=1');
  await until(page, 'g.runState === "summary"', 110_000);
  await expect(page.locator('#summary-skins')).toBeVisible();
  await expect(page.locator('#summary-box-title')).toHaveText('Box earned!');
  await expect(page.locator('#summary-shards')).toHaveText('Shards 1 / 8');
  const before = await skins(page);
  expect(before.boxes).toBe(1);
  await page.screenshot({ path: `${SHOTS}/skins-summary-box.png` });
  await page.locator('#summary-box-open').click();
  const s = await revealBox(page);
  expect(s.box.cls).toBe('basic');
  expect(s.box.skinId).toMatch(/^basic\./);
  await page.screenshot({ path: `${SHOTS}/skins-box-reveal-rolled.png` });
  await page.locator('#box-equip').click();
  const id = s.box.skinId!;
  expect((await skins(page)).equipped.basic).toBe(id);
  await page.locator('#box-done').click();
  await expect(page.locator('#box-screen')).toBeHidden();
  await expect(page.locator('#summary-screen')).toBeVisible();
  // No box left: the offer is gone, the shards stay.
  await expect(page.locator('#summary-box-open')).toBeHidden();
  // Next run: the next Basic ball is drawn in the new skin.
  await page.locator('#btn-summary-next').click();
  await until(page, 'g.runState === "playing"', 5000);
  await summon(page, 2);
  await skinsUntil(page, 's.drawnBalls > 0', 5000);
  const d = await skins(page);
  expect(d.drawn[BASIC]).toBe(id);
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${SHOTS}/skins-ingame.png` });
});

test('collection from the menu Skins tile: tabs, locked classes show the lock, tap equips; achievements list 19', async ({ page }) => {
  test.setTimeout(90_000);
  // A save on tier 4 (tutorial done) with every catalogue skin owned, then the menu.
  await boot(page, '?seed=1&menu=0&tier=4&exskins=1&allskins=1');
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await boot(page, '?seed=1&exskins=1');
  await screenIs(page, 'menu');
  await page.click('#menu-skins');
  await screenIs(page, 'skins');
  await page.click('#skin-tile-basic');
  await screenIs(page, 'external');
  await expect(page.locator('#collection-screen')).toBeVisible();
  let s = await skins(page);
  expect(s.collection.cls).toBe('basic');
  // Default, the 5 examples and Basic's 3 achievement skins.
  expect(s.collection.items.filter((i) => i.kind === 'default')).toHaveLength(1);
  expect(s.collection.items.filter((i) => i.kind === 'achievement')).toHaveLength(3);
  expect(s.collection.items.filter((i) => i.owned).length).toBeGreaterThanOrEqual(6);
  await expect(page.locator('#collection-count')).toHaveText(/^Basic \d+ \/ \d+$/);
  await expect(page.locator('#collection-total')).toHaveText(/^Total \d+ \/ \d+$/);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/skins-collection-basic.png` });
  // Tap an owned skin: equipped.
  await page.click('[data-skin="basic.ex-epic"]');
  s = await skins(page);
  expect(s.equipped.basic).toBe('basic.ex-epic');
  expect(s.drawn[BASIC]).toBe('basic.ex-epic');
  await expect(page.locator('[data-skin="basic.ex-epic"]')).toHaveClass(/equipped/);
  // A class locked in every slot: black tab with a lock and "Unlock in the skill tree".
  await expect(page.locator('#collection-tab-heavy')).toHaveClass(/locked/);
  await page.click('#collection-tab-heavy');
  await expect(page.locator('#collection-lock')).toBeVisible();
  await expect(page.locator('#collection-lock')).toContainText('Unlock in the skill tree');
  await page.screenshot({ path: `${SHOTS}/skins-collection-locked.png` });
  await page.click('#collection-back');
  await screenIs(page, 'skins');
  await expect(page.locator('#collection-screen')).toBeHidden();

  // Achievements screen from the menu.
  await page.click('#skins-back');
  await screenIs(page, 'menu');
  await page.click('#menu-achievements');
  await screenIs(page, 'external');
  await expect(page.locator('#achievements-screen')).toBeVisible();
  await expect(page.locator('.ach-row')).toHaveCount(19);
  await expect(page.locator('#achievements-count')).toHaveText(/^\d+ \/ 19 unlocked$/);
  await expect(page.locator('#ach-pixels_1k .ach-name')).toHaveText('First Cracks');
  await page.screenshot({ path: `${SHOTS}/skins-achievements.png` });
  await page.click('#achievements-back');
  await screenIs(page, 'menu');
});

test('save → reload keeps boxes waiting, owned and equipped skins; the menu badge shows the boxes', async ({ page }) => {
  await boot(page, '?seed=3&menu=0&tier=4&boxes=3&exskins=1&equip=basic.ex-rare');
  let s = await skins(page);
  expect(s.boxes).toBe(3);
  expect(s.equipped.basic).toBe('basic.ex-rare');
  expect(s.drawn[BASIC]).toBe('basic.ex-rare');
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await boot(page, '?seed=3&exskins=1');
  await screenIs(page, 'menu');
  s = await skins(page);
  expect(s.boxes).toBe(3);
  expect(s.owned).toContain('basic.ex-rare');
  expect(s.equipped.basic).toBe('basic.ex-rare');
  expect(s.drawn[BASIC]).toBe('basic.ex-rare');
  await expect(page.locator('#menu-skins')).toContainText('3');
  // Open one from the collection: 2 left after a reload, and the same result never rerolls.
  await page.click('#menu-skins');
  await page.click('#skin-tile-basic');
  await page.click('#collection-open-box');
  const r = await revealBox(page);
  expect(r.boxes).toBe(2);
  await page.locator('#box-done').click();
  await expect(page.locator('#collection-open-box')).toHaveText('Open box (2)');
  await page.reload();
  await screenIs(page, 'menu');
  s = await skins(page);
  expect(s.boxes).toBe(2);
  expect(s.boxesOpened).toBe(1);
  if (r.box.skinId) expect(s.owned).toContain(r.box.skinId);
});

test('an achievement unlock shows a small toast at the top, clear of the Summon button', async ({ page }) => {
  test.setTimeout(90_000);
  // Autoplay keeps breaking pictures run after run until 1,000 pixels ("First Cracks").
  await open(page, '?seed=1&nosave=1&tier=1&autoplay=1&speed=16');
  await skinsUntil(page, 's.toasts >= 1', 80_000);
  const s = await skins(page);
  expect(s.lastToast).toMatch(/^Achievement: .+\. New skin!$/);
  expect(s.achievements.length).toBeGreaterThanOrEqual(1);
  // An achievement also gives a box.
  expect(s.boxes).toBeGreaterThanOrEqual(1);
  const toast = await page.locator('#skin-toast').boundingBox();
  const btn = await page.locator('#btn-summon').boundingBox();
  expect(toast).not.toBeNull();
  expect(btn).not.toBeNull();
  expect(toast!.y + toast!.height).toBeLessThan(btn!.y);
  await page.screenshot({ path: `${SHOTS}/skins-toast.png` });
});

test('FPS: 300 balls in the legendary example skin vs Default', async ({ page }) => {
  test.setTimeout(90_000);
  const run = async (q: string): Promise<{ fps: number; frameMs: number }> => {
    await open(page, `?seed=1&tier=5&balls=300&wear=0&nosave=1${q}`);
    expect((await game(page)).balls).toBe(300);
    await until(page, 'g.camera.mode === "auto" && g.camera.cellPx === g.camera.autoCellPx', 5000);
    await page.waitForTimeout(1000);
    return measure(page, 5000);
  };
  const base = await run('');
  const leg = await run('&exskins=1&allskins=1&equip=basic.ex-legendary');
  const s = await skins(page);
  expect(s.drawn[BASIC]).toBe('basic.ex-legendary');
  console.log(`300 balls Default: FPS ${base.fps.toFixed(1)}, frameMs ${base.frameMs.toFixed(2)} ms`);
  console.log(`300 balls legendary skin: FPS ${leg.fps.toFixed(1)}, frameMs ${leg.frameMs.toFixed(2)} ms, drawn by the skin engine ${s.drawnBalls}`);
  await page.screenshot({ path: `${SHOTS}/skins-300-legendary.png` });
  // Relative to Default on the same machine (busy CI / parallel runs lower both).
  expect(leg.fps).toBeGreaterThan(Math.min(45, base.fps * 0.75));
});

test('real content (no exskins): the tutorial box gives a real Uncommon Basic skin, kept after a reload', async ({ page }) => {
  test.setTimeout(150_000);
  await boot(page, '?seed=1&speed=16');
  const t0 = Date.now();
  while ((await skins(page)).box.state === 'closed') {
    expect(Date.now() - t0).toBeLessThan(100_000);
    if ((await game(page)).screen === 'game') await page.locator('#btn-summon').click({ force: true }).catch(() => {});
    await page.waitForTimeout(250);
  }
  expect((await skins(page)).outcome).toBe('skin');
  await page.locator('#box-open').click();
  await skinsUntil(page, 's.box.state === "revealed"', 8000);
  const s = await skins(page);
  expect(s.box.cls).toBe('basic');
  expect(s.box.rarity).toBe('uncommon');
  expect(s.box.skinId).toMatch(/^basic\./);
  expect(s.box.skinId).not.toMatch(/^basic\.ex-/);
  await page.screenshot({ path: `${SHOTS}/skins-box-reveal-real.png` });
  await page.locator('#box-equip').click();
  await page.locator('#box-done').click();
  await screenIs(page, 'menu');
  await page.reload();
  await screenIs(page, 'menu');
  const r = await skins(page);
  expect(r.owned).toContain(s.box.skinId);
  expect(r.equipped.basic).toBe(s.box.skinId);
});

test('zoom with a legendary skin on every class: no sprite rebuild per zoom frame (frame times logged)', async ({ page }) => {
  test.setTimeout(90_000);
  // The legendary with the most body frames per class (the costliest sprites to rebuild).
  const frames = (d: (typeof ALL_SKINS)[number]): number => (d.body.kind === 'pixels' ? 1 + (d.body.anim?.frames.length ?? 0) : 1);
  const legs = SKIN_CLASSES.map((c) => ALL_SKINS.filter((d) => d.cls === c && d.rarity === 'legendary').sort((a, b) => frames(b) - frames(a))[0]).filter((d) => d !== undefined);
  expect(legs.length).toBe(SKIN_CLASSES.length);
  // Real frame intervals from page start (rAF deltas).
  await page.addInitScript(() => {
    const w = window as unknown as { __ft: number[] };
    w.__ft = [];
    let last = -1;
    const loop = (t: number): void => {
      if (last >= 0) w.__ft.push(t - last);
      last = t;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  const q = '?seed=1&tier=5&balls=20&wear=0&allskins=1';
  await open(page, q);
  await page.evaluate((list) => {
    const s = (window as unknown as Win).__skins;
    for (const [c, id] of list) s.equip(c, id);
  }, legs.map((d) => [d.cls, d.id] as [string, string]));
  const s = await skins(page);
  for (const d of legs) expect(s.equipped[d.cls]).toBe(d.id);
  // Reload: the picture starts with the intro (whole picture, then the zoom in) with every skin equipped.
  await page.reload();
  await page.waitForFunction(() => {
    const g = (window as unknown as { __game?: { frames: number; camera: { mode: string } } }).__game;
    return !!g && g.frames > 3;
  });
  await until(page, 'g.camera.mode === "auto" && g.camera.cellPx === g.camera.autoCellPx', 15_000);
  await page.waitForTimeout(300);
  const ft = await page.evaluate(() => (window as unknown as { __ft: number[] }).__ft.slice(3));
  const max = Math.max(...ft);
  const avg = ft.reduce((a, b) => a + b, 0) / ft.length;
  const slow = ft.filter((t) => t > 50).length;
  console.log(`intro zoom, legendary skins on ${legs.length} classes: ${ft.length} frames, avg ${avg.toFixed(1)} ms, max ${max.toFixed(1)} ms, frames over 50 ms: ${slow}`);
  await page.screenshot({ path: `${SHOTS}/skins-zoom-legendary.png` });
  // Before the fix every zoom frame rebuilt every sprite (~67 ms per frame on a desktop); now only a
  // few one-skin rebuilds once the zoom settles.
  expect(slow).toBeLessThanOrEqual(5);
});

test('real-play skin check URL: unlock=all + force=heavy + balls=40 gives 40 Heavy balls in Worldbreaker', async ({ page }) => {
  await open(page, '?seed=1&nosave=1&tier=5&unlock=all&force=heavy&allskins=1&equip=heavy.worldbreaker,drill.vortex-borer&balls=40&wear=0');
  const n = await page.evaluate(() => (window as unknown as { __game: { ballsSnapshot(): { cls: string | number }[] } }).__game.ballsSnapshot().length);
  expect(n).toBe(40);
  const s = await skins(page);
  // equip takes a comma list.
  expect(s.equipped.heavy).toBe('heavy.worldbreaker');
  expect(s.equipped.drill).toBe('drill.vortex-borer');
  await page.waitForTimeout(1500);
  expect((await skins(page)).drawnBalls).toBe(40);
  await page.screenshot({ path: `${SHOTS}/skins-realplay-worldbreaker.png` });
});

test('QA repro: ~270 legendary balls appearing at once (30 per class) keep frames going (per-frame effect caps)', async ({ page }) => {
  test.setTimeout(90_000);
  const legs = SKIN_CLASSES.map((c) => ALL_SKINS.find((d) => d.cls === c && d.rarity === 'legendary' && d.source === 'box')).filter((d) => d !== undefined);
  await open(page, `?seed=1&tier=5&wear=0&nosave=1&unlock=all&allskins=1&equip=${legs.map((d) => d.id).join(',')}`);
  await page.waitForTimeout(1000);
  const perSecond = await page.evaluate(
    () =>
      new Promise<number[]>((res) => {
        const g = (window as unknown as { __game: { fxAddBalls(c: number, n: number): void } }).__game;
        for (let c = 0; c < 9; c++) g.fxAddBalls(c, 30);
        const out: number[] = [];
        const t0 = performance.now();
        let mark = t0;
        let frames = 0;
        const step = (t: number): void => {
          frames++;
          if (t - mark >= 1000) {
            out.push(Math.round((frames * 1000) / (t - mark)));
            mark = t;
            frames = 0;
          }
          if (t - t0 < 6000) requestAnimationFrame(step);
          else res(out);
        };
        requestAnimationFrame(step);
      }),
  );
  console.log(`270 legendary balls at once, FPS per second: ${perSecond.join(' ')}`);
  // QA saw ~8 FPS for ~1 s twice; the engine now starts at most a few entrances / break effects per frame.
  expect(Math.min(...perSecond)).toBeGreaterThan(20);
  expect(perSecond[perSecond.length - 1]!).toBeGreaterThan(25);
});
