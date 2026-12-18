import type { Page } from '@playwright/test';
import { SPLITTER_UNLOCK_LEVEL, TIERS_PER_MAP } from '../src/config/balance';
import { buy, expect, frames, game, node, openTree, play, runWithHeavy, sampleFrames, SHOTS, syncSummon, test, until } from './helpers';

/** First tier of the level that opens Splitter Balls (rare). */
const SPLITTER_TIER = (SPLITTER_UNLOCK_LEVEL - 1) * TIERS_PER_MAP + 1;

/** A run on the Splitter level with Splitter unlocked through the tree; `extra` is added to the query. */
async function runWithSplitter(page: Page, extra = ''): Promise<void> {
  await openTree(page, `?seed=1&nosave=1&tier=${SPLITTER_TIER}&bank=1e12${extra}`);
  await buy(page, 'coinValue');
  await buy(page, 'splitterUnlock');
  expect((await game(page)).tree['splitterUnlock' as 'power']).toBe(1);
  await node(page, 'power').click({ button: 'right' });
  await play(page);
  await page.locator('#btn-test-coins').tap();
  await until(page, 'g.coins >= 1e12', 5000);
}

/** Summons (same-frame pointer events) until one paid ball came out; free balls are always Basic. */
async function summonPaid(page: Page): Promise<void> {
  await until(page, 'g.camera.mode !== "intro"', 5000);
  let r = await syncSummon(page);
  for (let i = 0; i < 20 && r.priceBefore === 0; i++) r = await syncSummon(page);
  expect(r.result).toBe('bought');
  expect(r.priceBefore).toBeGreaterThan(0);
}

test('phase 4c reveal: force=heavy shows the legendary gold ring, "LEGENDARY!", a shake kick and the chime', async ({ page }) => {
  await runWithHeavy(page, '&force=heavy');
  expect((await game(page)).forceClass).toBe(1);
  // A real tap first: audio unlocks and vibration is armed only after a trusted pointer event.
  await page.locator('#btn-summon').tap({ force: true });
  await summonPaid(page);
  await until(page, 'g.reveal.labelRarity === "legendary"', 3000);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `${SHOTS}/p4c-reveal-legendary.png` });
  const g = await game(page);
  expect(g.reveal.last).toBe('legendary');
  expect(g.reveal.label).toBe('LEGENDARY!');
  expect(g.reveal.labelColor).toBe('#ffc83d');
  expect(g.reveal.rings).toBeGreaterThanOrEqual(1);
  expect(g.reveal.kicks).toBeGreaterThanOrEqual(1);
  expect(g.audio.played.reveal).toBeGreaterThanOrEqual(1);
  if (g.haptics.supported) expect(g.haptics.fired.legendary).toBeGreaterThanOrEqual(1);
  // The label goes away by itself.
  await until(page, 'g.reveal.label === ""', 3000);
});

test('phase 4c reveal: with Shake off a legendary does not shake the screen', async ({ page }) => {
  await runWithHeavy(page, '&force=heavy');
  await page.locator('#btn-pause').tap();
  await page.locator('#btn-settings').tap();
  await page.locator('#btn-shake').tap();
  await page.locator('#btn-back').tap();
  await page.locator('#btn-resume').tap();
  await until(page, '!g.settings.shake && g.screen === "game"', 3000);
  await summonPaid(page);
  const amps = await sampleFrames<number>(page, 400, 'g.fx.shakeAmp');
  expect(Math.max(...amps)).toBe(0);
  expect((await game(page)).reveal.last).toBe('legendary');
});

test('phase 4c reveal: force=splitter shows the rare blue ring and "RARE!"', async ({ page }) => {
  await runWithSplitter(page, '&force=splitter');
  await summonPaid(page);
  await until(page, 'g.reveal.labelRarity === "rare"', 3000);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `${SHOTS}/p4c-reveal-rare.png` });
  const g = await game(page);
  expect(g.reveal.last).toBe('rare');
  expect(g.reveal.label).toBe('RARE!');
  expect(g.reveal.labelColor).toBe('#3b9cff');
  expect(g.reveal.kicks).toBe(0);
});

test('phase 4c odds panel: "%" opens it paused, chances sum to 100%, locked balls say "Reach Level N", Close resumes', async ({ page }) => {
  await runWithSplitter(page, '&bomb=1');
  await page.screenshot({ path: `${SHOTS}/p4c-summon-row.png` });
  const l = (await game(page)).layout;
  // The "%" button sits in the bottom bar right of Summon (the old class picker row is gone).
  expect(l.buttons.odds.x).toBeGreaterThanOrEqual(l.buttons.summon.x + l.buttons.summon.w);
  expect(l.bottomBar.h).toBe(80);
  await page.locator('#btn-odds').tap();
  await until(page, 'g.screen === "odds" && g.paused && g.odds.open', 3000);
  await expect(page.locator('#odds-screen')).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/p4c-odds-panel.png` });
  const t0 = (await game(page)).gameTime;
  await frames(page, 10);
  const g = await game(page);
  expect(g.gameTime).toBe(t0); // paused
  const rows = g.odds.rows;
  expect(rows.map((r) => r.key)).toContain('heavy');
  expect(rows.map((r) => r.key)).not.toContain('mini');
  expect(rows.reduce((s, r) => s + r.frac, 0)).toBeCloseTo(1, 6);
  const splitter = rows.find((r) => r.key === 'splitter')!;
  expect(splitter).toMatchObject({ unlocked: true, name: 'Splitter', rarityName: 'Rare', chance: '4%' });
  expect(rows.find((r) => r.key === 'basic')!.chance).toBe('96%');
  const heavy = rows.find((r) => r.key === 'heavy')!;
  expect(heavy).toMatchObject({ unlocked: false, name: '?', rarityName: 'Legendary' });
  expect(heavy.chance).toMatch(/^Reach Level \d+$/);
  await expect(page.locator('.odds-row[data-cls="splitter"] .odds-chance')).toHaveText('4%');
  await expect(page.locator('.odds-row[data-cls="heavy"] .odds-name')).toHaveText('?');
  await page.locator('#btn-odds-close').tap();
  await until(page, 'g.screen === "game" && !g.paused && !g.odds.open', 3000);
  await expect(page.locator('#odds-screen')).toBeHidden();
  await frames(page, 5);
  expect((await game(page)).gameTime).toBeGreaterThan(t0);
});

test('phase 4c tree: a node hold ends on window blur, pointercancel and a release elsewhere (no stuck buy max)', async ({ page }) => {
  await openTree(page, '?seed=1&nosave=1&tier=1&bank=1000000');
  const press = (type: string, target: 'node' | 'window') =>
    page.evaluate(
      ({ type, target }) => {
        const b = document.querySelector('button.node[data-node="power"]')!;
        const r = b.getBoundingClientRect();
        const init = { clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, button: 0, bubbles: true, cancelable: true, pointerType: 'touch', pointerId: 31, isPrimary: true };
        (target === 'node' ? b : window).dispatchEvent(new PointerEvent(type, init));
      },
      { type, target },
    );
  const power0 = (await game(page)).tree.power;
  for (const end of ['blur', 'pointercancel', 'pointerup-elsewhere'] as const) {
    await press('pointerdown', 'node');
    await until(page, 'g.treePress.holding', 2000);
    if (end === 'blur') await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    else if (end === 'pointercancel') await press('pointercancel', 'window');
    else
      await page.evaluate(() => {
        const init = { clientX: 5, clientY: 5, button: 0, bubbles: true, pointerType: 'touch', pointerId: 31 };
        document.getElementById('tree-screen')!.dispatchEvent(new PointerEvent('pointerup', init));
      });
    await until(page, '!g.treePress.pressing && !g.treePress.holding', 2000);
    await expect(node(page, 'power').locator('svg.node-hold')).toHaveCount(0);
  }
  // Past the 2 s hold time: nothing was bought, and a new tap still works.
  await page.waitForTimeout(2200);
  expect((await game(page)).tree.power).toBe(power0);
  await node(page, 'power').tap();
  await frames(page, 1);
  expect((await game(page)).tree.power).toBe(power0 + 1);
});
