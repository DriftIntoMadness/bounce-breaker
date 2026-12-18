// Phase 4 screens (docs/specs/phase4-content.md §1 cleanup).
import { BALL_CLASSES, TREE_NODES, TIERS_PER_MAP } from '../src/config/balance';
import { endRun, expect, frames, game, node, open, openTree, play, SHOTS, summon, test, until } from './helpers';
import type { Page } from '@playwright/test';

/** A tier on the level that unlocks every class (highest minLevel of the tree). */
const ALL_LEVEL = Math.max(...TREE_NODES.map((n) => n.minLevel ?? 0));
const ALL_TIER = (ALL_LEVEL - 1) * TIERS_PER_MAP + 1;

/** Buys every node of the tree at least once (parents first; Heavy Balls needs Power 3), tapping each node (auto-scrolled). */
async function buyEveryNode(page: Page): Promise<void> {
  for (let pass = 0; pass < 6; pass++) {
    let left = 0;
    for (const n of TREE_NODES) {
      if (n.id === 'root') continue;
      const lv = (await game(page)).tree[n.id as keyof Awaited<ReturnType<typeof game>>['tree']];
      if (lv >= 1 && !(n.id === 'power' && lv < 3)) continue;
      const loc = node(page, n.id);
      if ((await loc.getAttribute('data-state')) === 'affordable') {
        await loc.tap(); // a tap buys one level (phase 4b)
        await frames(page, 1);
      }
      left++;
    }
    if (left === 0) return;
  }
}

test('End run: summary says "Run ended" (also after a reload); the speed-up bar is hidden under it (phase 4 §1)', async ({ page }) => {
  await open(page, '?seed=1&tier=1&wear=0');
  await summon(page, 1);
  await expect(page.locator('#speedup')).toBeVisible();
  await endRun(page);
  await expect(page.locator('#summary-title')).toHaveText('Run ended');
  await expect(page.locator('#speedup')).toBeHidden();
  await expect(page.locator('.banner-bonus')).toHaveCount(0);
  await page.screenshot({ path: `${SHOTS}/p4-run-ended.png` });
  // Upgrade → tree: still hidden.
  await page.locator('#btn-summary-upgrade').tap();
  await until(page, 'g.runState === "tree"', 5000);
  await expect(page.locator('#speedup')).toBeHidden();
  await page.locator('#tree-close').tap();
  await until(page, 'g.runState === "summary"', 5000);
  await page.waitForTimeout(300);
  await open(page, '?seed=1');
  await until(page, 'g.runState === "summary"', 5000);
  await expect(page.locator('#summary-title')).toHaveText('Run ended');
  await expect(page.locator('#speedup')).toBeHidden();
  // The next run shows the timer again after its first ball.
  await page.locator('#btn-summary-next').tap();
  await until(page, 'g.runState === "playing"', 5000);
  await frames(page, 2);
  await expect(page.locator('#speedup')).toBeHidden();
  await summon(page, 1);
  await expect(page.locator('#speedup')).toBeVisible();
});

test('reload while the tree is open returns to the tree (phase 4 §1 screen hint)', async ({ page }) => {
  await open(page, '?seed=1&tier=1');
  await endRun(page);
  await page.locator('#btn-summary-upgrade').tap();
  await until(page, 'g.runState === "tree"', 5000);
  await page.waitForTimeout(300);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('bounce-breaker:save')!));
  expect(saved.screen).toBe('tree');
  await open(page, '?seed=1');
  await until(page, 'g.runState === "tree"', 5000);
  await expect(page.locator('#tree-screen')).toBeVisible();
  await expect(page.locator('#summary-screen')).toBeHidden();
  // Its close button still leads to the saved summary.
  await expect(page.locator('#tree-close')).toBeVisible();
  expect((await game(page)).tier).toBe(1);
});

for (const [w, h] of [
  [360, 640],
  [412, 915],
] as const) {
  test.describe(`${w}x${h}`, () => {
    test.use({ viewport: { width: w, height: h } });

    test('tree: every node is reachable by scrolling and buyable with +100Z points; branches fit the width (phase 4)', async ({ page }) => {
      test.setTimeout(120_000);
      await openTree(page, `?seed=1&nosave=1&tier=${ALL_TIER}`);
      await page.locator('#btn-test-coins').tap();
      await expect(page.locator('button.node')).toHaveCount(TREE_NODES.length);
      // Nothing sticks out sideways; the tree scrolls vertically.
      const fits = await page.evaluate(() => {
        const s = document.getElementById('tree-scroll')!;
        const sr = s.getBoundingClientRect();
        const out: string[] = [];
        for (const n of Array.from(document.querySelectorAll<HTMLElement>('button.node, .tree-section'))) {
          const r = n.getBoundingClientRect();
          if (r.left < sr.left - 0.5 || r.right > sr.right + 0.5) out.push(n.dataset.node ?? n.dataset.branch ?? '?');
        }
        return { out, scrolls: s.scrollHeight > s.clientHeight };
      });
      expect(fits.out).toEqual([]);
      // A branch that grows from another branch says so under its header (polish).
      await expect(page.locator('.tree-section[data-branch="crit"] .tree-section-from')).toHaveText('↳ Power');
      await expect(page.locator('.tree-section[data-branch="core"] .tree-section-from')).toHaveCount(0);
      expect(fits.scrolls).toBe(true);
      await page.screenshot({ path: `${SHOTS}/p4-tree-top-${w}x${h}.png` });
      await buyEveryNode(page);
      const g = await game(page);
      for (const n of TREE_NODES) if (n.id !== 'root') expect(g.tree[n.id as keyof typeof g.tree], n.id).toBeGreaterThanOrEqual(1);
      // A phase 4 node shows its effect "now → next" in the panel.
      await node(page, 'critDamage').tap();
      await expect(page.locator('#panel-effect')).toHaveText(/^Crit damage ×[\d.]+ → ×[\d.]+$/);
      await node(page, 'midasTouch').tap();
      await expect(page.locator('#panel-effect')).toHaveText(/^Midas coins ×[\d.]+ → ×[\d.]+$/);
      await page.screenshot({ path: `${SHOTS}/p4-tree-bottom-${w}x${h}.png` });
    });

    test('phase 4c: every class unlocked, no picker; Summon rolls classes by chance and ?force=<key> spawns that class', async ({ page }) => {
      test.setTimeout(120_000);
      const last = BALL_CLASSES.filter((c) => c.buyable).at(-1)!;
      await openTree(page, `?seed=1&nosave=1&tier=${ALL_TIER}&force=${last.key}`);
      await page.locator('#btn-test-coins').tap();
      await buyEveryNode(page);
      await play(page);
      await page.locator('#btn-test-coins').tap(); // coins for this run
      await frames(page, 2);
      await expect(page.locator('#class-picker')).toHaveCount(0);
      const g = await game(page);
      // Every buyable class can spawn; the chances add up to 1; Basic keeps at least the floor.
      for (const c of BALL_CLASSES) expect(g.spawnChance[c.id]! > 0, c.key).toBe(c.buyable);
      expect(g.spawnChance.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
      expect(g.forceClass).toBe(last.id);
      await summon(page, 1 + g.run.freeLeft);
      await until(page, `g.ballsSnapshot().some((b) => b.cls === "${last.key}")`, 3000);
      await page.screenshot({ path: `${SHOTS}/p4c-force-${w}x${h}.png` });
    });
  });
}
