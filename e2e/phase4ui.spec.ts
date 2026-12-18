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
      await loc.tap();
      if ((await loc.getAttribute('data-state')) === 'affordable') {
        await page.locator('#tree-buy').tap();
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

    test('tree: every node is reachable by scrolling and buyable with +100T points; branches fit the width (phase 4)', async ({ page }) => {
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

    test('class picker: a chip per unlocked class (dot, name, price, alive count), scrolls sideways; Summon buys the selected class (phase 4)', async ({ page }) => {
      test.setTimeout(120_000);
      await openTree(page, `?seed=1&nosave=1&tier=${ALL_TIER}`);
      await page.locator('#btn-test-coins').tap();
      await buyEveryNode(page);
      await play(page);
      await page.locator('#btn-test-coins').tap(); // coins for this run
      await frames(page, 2);
      const buyable = BALL_CLASSES.filter((c) => c.buyable);
      for (const c of buyable) await expect(page.locator(`#chip-${c.key}`)).toBeAttached();
      for (const c of buyable) await expect(page.locator(`#chip-${c.key}`)).not.toHaveAttribute('hidden', '');
      await expect(page.locator('#chip-mini')).toHaveCount(0);
      const sizes = await page.locator('#class-picker').evaluate((e) => ({ sw: e.scrollWidth, cw: e.clientWidth }));
      expect(sizes.sw).toBeGreaterThan(sizes.cw);
      // It hints that it scrolls: a fade at the right edge, none at the left.
      await expect(page.locator('#class-picker')).toHaveClass(/fade-right/);
      await expect(page.locator('#class-picker')).not.toHaveClass(/fade-left/);
      await page.screenshot({ path: `${SHOTS}/p4-picker-${w}x${h}.png` });
      // The last chip: scroll the row, select it, Summon buys that class.
      const last = buyable[buyable.length - 1]!;
      const chip = page.locator(`#chip-${last.key}`);
      await chip.scrollIntoViewIfNeeded();
      await chip.tap();
      await until(page, `g.selected === "${last.key}"`, 3000);
      await expect(chip).toHaveClass(/selected/);
      await expect(chip.locator('.chip-name')).toHaveText(/\S/);
      await expect(chip.locator('.chip-price')).toHaveText(/^\d|FREE/);
      await summon(page, 1);
      await until(page, `g.ballsSnapshot().some((b) => b.cls === "${last.key}")`, 3000);
      await expect(chip.locator('.chip-count')).toHaveText('1');
      // The chip is inside the screen after the selection scrolled it in.
      const box = (await chip.boundingBox())!;
      const pick = (await page.locator('#class-picker').boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(pick.x - 0.5);
      expect(box.x + box.width).toBeLessThanOrEqual(pick.x + pick.width + 0.5);
      // Scrolled to the end: the right fade is gone, the left one shows.
      await expect(page.locator('#class-picker')).not.toHaveClass(/fade-right/);
      await expect(page.locator('#class-picker')).toHaveClass(/fade-left/);
      // Selecting the first chip again brings it fully into view.
      const first = page.locator('#chip-basic');
      await page.evaluate(() => {
        const b = document.getElementById('chip-basic')!;
        const r = b.getBoundingClientRect();
        const init = { clientX: r.x + 5, clientY: r.y + 5, bubbles: true };
        b.dispatchEvent(new MouseEvent('click', init));
      });
      await until(page, 'g.selected === "basic"', 3000);
      await frames(page, 2);
      const fb = (await first.boundingBox())!;
      expect(fb.x).toBeGreaterThanOrEqual(pick.x - 0.5);
      await page.screenshot({ path: `${SHOTS}/p4-picker-selected-${w}x${h}.png` });
    });
  });
}
