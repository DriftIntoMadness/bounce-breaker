import { TREE_NODES } from '../src/config/balance';
import { buy, buyTo, endRun, expect, frames, game, node, open, openTree, play, runWithHeavy, SHOTS, syncSummon, test, until } from './helpers';

test('tree layout (phase 4 branches, every TREE_NODES node) and initial node states with almost no skill points (phase 2c section 2, 3b)', async ({ page }) => {
  await openTree(page, '?seed=1&nosave=1&tier=1');
  const g0 = await game(page);
  expect(g0.screen).toBe('tree');
  expect(g0.runState).toBe('tree');
  // An ended run pays a few skill points (at least 1), not enough for a node.
  expect(g0.skillPoints).toBeGreaterThanOrEqual(1);
  await expect(page.locator('#tree-coins')).toHaveText(`Points ${g0.skillPoints}`);
  await expect(page.locator('#tree-play')).toHaveText('Play Level 1 - Tier 1');
  await expect(page.locator('button.node')).toHaveCount(TREE_NODES.length);

  // Core branch: the root on top, Power / Toughness / Speed in a row under it; Coins branch: Coin Value → Cheaper Balls → Extra Ball.
  const ids = ['root', 'power', 'toughness', 'speed', 'coinValue', 'bulk', 'extraBall', 'bombUnlock', 'blastPower', 'blastRadius', 'recharge'];
  const b = Object.fromEntries(await Promise.all(ids.map(async (id) => [id, (await node(page, id).boundingBox())!] as const)));
  for (const id of ids) {
    expect(b[id]!.width, id).toBeGreaterThanOrEqual(64);
    expect(b[id]!.height, id).toBeGreaterThanOrEqual(64);
    expect(b[id]!.x + b[id]!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  }
  const same = (a: string, c: string, k: 'x' | 'y') => expect(Math.abs(b[a]![k] - b[c]![k]), `${a} ${k} ${c}`).toBeLessThan(1);
  same('power', 'toughness', 'y');
  same('toughness', 'speed', 'y');
  same('root', 'coinValue', 'y');
  same('root', 'toughness', 'x');
  same('coinValue', 'bulk', 'x');
  same('bulk', 'extraBall', 'x');
  same('blastPower', 'blastRadius', 'x');
  same('blastPower', 'recharge', 'y');
  expect(b.root!.y).toBeLessThan(b.power!.y);
  expect(b.bulk!.y).toBeLessThan(b.extraBall!.y);
  expect(b.power!.x).toBeLessThan(b.toughness!.x);
  expect(b.toughness!.x).toBeLessThan(b.speed!.x);
  expect(b.speed!.x).toBeLessThan(b.coinValue!.x);
  expect(b.bombUnlock!.y).toBeLessThan(b.blastPower!.y);
  // Branch headers, one per branch.
  await expect(page.locator('.tree-section[data-branch="core"] .tree-section-title')).toHaveText('Ball');
  await expect(page.locator('.tree-section[data-branch="crit"]')).toHaveCount(1);
  await expect(page.locator('.tree-section[data-branch="midas"] .tree-section-title')).toHaveText('Midas');

  for (const id of ['power', 'toughness', 'speed', 'coinValue']) {
    await expect(node(page, id)).toHaveAttribute('data-state', 'unaffordable');
    await expect(node(page, id).locator('.node-level')).toHaveText('Lv 0');
    await expect(node(page, id).locator('.node-cost')).toHaveText(/^\d+$/);
  }
  for (const [id, parent] of [
    ['heavyUnlock', 'Power'],
    ['heavyImpact', 'Heavy Balls'],
    ['bulk', 'Coin Value'],
    ['extraBall', 'Cheaper Balls'],
    ['bombUnlock', 'Power'],
    ['blastPower', 'Bomb'],
    ['blastRadius', 'Blast Power'],
    ['recharge', 'Bomb'],
  ]) {
    await expect(node(page, id!)).toHaveAttribute('data-state', 'locked');
    await expect(node(page, id!).locator('.node-needs')).toHaveText(`Needs ${parent}`);
  }
  // Phase 4: a class Unlock node with a level lock says "Reach Level N" (read from minLevel).
  for (const n of TREE_NODES) {
    if (!n.minLevel || n.minLevel <= 1) continue;
    await expect(node(page, n.id)).toHaveAttribute('data-state', 'locked');
    await expect(node(page, n.id).locator('.node-needs')).toHaveText(`Reach Level ${n.minLevel}`);
  }
  // Play is big (≥ 200 × 56) and reported in the layout.
  const tp = (await game(page)).layout.buttons.treePlay!;
  expect(tp.w).toBeGreaterThanOrEqual(200);
  expect(tp.h).toBeGreaterThanOrEqual(56);
  await page.screenshot({ path: `${SHOTS}/tree-between-runs-empty.png` });
});

test('buying pays exactly the shown cost from the skill points; damage = mult^Power (no floor); Play applies it (criteria 19, 21)', async ({ page }) => {
  await openTree(page, '?seed=1&nosave=1&tier=1&bank=1000000000000');
  await expect(page.locator('#tree-coins')).toHaveText(/^Points 1\.00T$/);
  const d0 = (await game(page)).derived.damage;
  expect(d0).toBe(1);
  let d1 = 0;
  for (let level = 0; level < 4; level++) {
    const shown = Number(await node(page, 'power').locator('.node-cost').textContent());
    expect(await buy(page, 'power')).toBe(shown);
    const g = await game(page);
    expect(g.tree.power).toBe(level + 1);
    if (level === 0) d1 = g.derived.damage;
    expect(g.derived.damage).toBeCloseTo(d1 ** (level + 1), 9);
  }
  expect(d1).toBeGreaterThan(1);
  expect(d1).toBeLessThan(2); // a fraction per level: no floor
  await expect(page.locator('#panel-effect')).toHaveText(/^Damage \d+\.\d\d → \d+\.\d\d$/);

  // Locked → Buy disabled.
  await node(page, 'bulk').tap();
  await expect(page.locator('#tree-buy')).toBeDisabled();
  await expect(page.locator('#panel-effect')).toHaveText(/^Ball prices ×1\.00 → ×0\.\d\d$/);

  // Toughness: "Ball HP a → b"; bought → derived.ballHp grows; balls of the next run start with it.
  await node(page, 'toughness').tap();
  await expect(page.locator('#panel-effect')).toHaveText(/^Ball HP \d+ → \d+$/);
  const hp0 = (await game(page)).derived.ballHp;
  await buy(page, 'toughness');
  const hp1 = (await game(page)).derived.ballHp;
  expect(hp1).toBeGreaterThan(hp0);

  // Speed stops at its max; Buy becomes disabled; the node shows MAX.
  await buyTo(page, 'speed', 999);
  await expect(page.locator('#tree-buy')).toBeDisabled();
  await expect(node(page, 'speed').locator('.node-level')).toHaveText('MAX');
  await expect(node(page, 'speed')).toHaveAttribute('data-state', 'maxed');

  // Extra Ball (needs Coin Value → Cheaper Balls): "Free balls 1 → 2".
  await buy(page, 'coinValue');
  await buy(page, 'bulk');
  await node(page, 'extraBall').tap();
  await expect(page.locator('#panel-effect')).toHaveText(/^Free balls \d+ → \d+$/);
  await buy(page, 'extraBall');
  const g = await game(page);
  expect(g.derived.freeBalls).toBeGreaterThanOrEqual(2);
  await page.screenshot({ path: `${SHOTS}/tree-bought.png` });

  // Play: a fresh run with the new values; the first freeBalls summons are free, new balls start with full ball HP.
  await play(page);
  const r = await game(page);
  expect(r.runState).toBe('playing');
  expect(r.skillPoints).toBeCloseTo(g.skillPoints, 6); // unspent skill points stay; coins start over (phase 3b)
  expect(r.coins).toBeLessThan(g.skillPoints);
  expect(r.run.freeLeft).toBe(g.derived.freeBalls);
  expect(r.derived.damage).toBeCloseTo(d1 ** 4, 9);
  for (let i = 0; i < g.derived.freeBalls; i++) expect((await syncSummon(page)).result).toBe('bought');
  const hps = await page.evaluate(() => (window as unknown as { __game: { ballHpLeft(): number[] } }).__game.ballHpLeft());
  expect(hps.length).toBe(g.derived.freeBalls);
  expect(r.ballHp).toBe(hp1);
  // Read a few frames after the summons: at most a few bounces have worn them.
  for (const h of hps) {
    expect(h).toBeLessThanOrEqual(hp1);
    expect(h).toBeGreaterThan(hp1 - 10);
  }
  expect((await game(page)).nextPrice.basic).toBeGreaterThan(0);
});

test('the tree is only open between runs; buying during a run is impossible (criterion 18)', async ({ page }) => {
  await open(page, '?seed=1&nosave=1&tier=1&bank=100000');
  const g = await game(page);
  expect(g.layout.buttons.tree).toBeNull();
  await expect(page.locator('#btn-tree')).toHaveCount(0);
  await expect(page.locator('#tree-screen')).toBeHidden();
  // Even forced from the page, Buy in the hidden tree buys nothing during a run.
  await page.evaluate(() => {
    (document.querySelector('button.node[data-node="power"]') as HTMLButtonElement).click();
    (document.getElementById('tree-buy') as HTMLButtonElement).click();
  });
  await frames(page, 2);
  const after = await game(page);
  expect(after.tree.power).toBe(0);
  expect(after.skillPoints).toBe(100000);

  // After the run: summary → Upgrade → tree; close returns to the summary; Play starts the run.
  await endRun(page);
  await page.locator('#btn-summary-upgrade').tap();
  await expect(page.locator('#tree-screen')).toBeVisible();
  await page.locator('#tree-close').tap();
  await expect(page.locator('#summary-screen')).toBeVisible();
  await page.locator('#btn-summary-upgrade').tap();
  await play(page);
  expect((await game(page)).layout.buttons.tree).toBeNull();
});

test('Heavy Balls unlocks the Heavy chip with NEW; selecting it buys heavy balls at the heavy price (criterion 25 of 2b)', async ({ page }) => {
  // Reload the saved run with 0 coins so Heavy is unaffordable.
  await runWithHeavy(page, '', true);
  await open(page, '?seed=1&coins=0');
  const chip = page.locator('#chip-heavy');
  await expect(chip).toBeVisible();
  await expect(chip.locator('.chip-new')).toHaveText('NEW');
  const g0 = await game(page);
  expect(g0.layout.buttons.chipHeavy).not.toBeNull();
  expect(g0.selected).toBe('basic');
  const price = g0.nextPrice.heavy!;
  await expect(chip.locator('.chip-price')).toHaveText(String(price));
  await page.screenshot({ path: `${SHOTS}/game-heavy-chip-new.png` });
  await chip.tap();
  await expect(chip.locator('.chip-new')).toBeHidden();
  // No ball alive and Heavy unaffordable (coins 0): the game selects the free Basic ball again (gate fix).
  await frames(page, 2);
  expect((await game(page)).selected).toBe('basic');
  expect((await syncSummon(page)).result).toBe('bought');
  // With a ball alive the Heavy selection stays; Summon then asks for the heavy price.
  await chip.tap();
  await frames(page, 2);
  expect((await game(page)).selected).toBe('heavy');
  const r = await syncSummon(page);
  expect(r.result).toBe('too-poor');
  expect(r.message).toBe(`Need ${price}`);
});

test('chip prices are bright when FREE or affordable and dimmed when unaffordable', async ({ page }) => {
  await open(page, '?seed=1&nosave=1&tier=1');
  const basic = page.locator('#chip-basic .chip-price');
  await expect(basic).toHaveText('FREE');
  await expect(basic).toHaveAttribute('data-state', 'free');
  expect((await syncSummon(page)).result).toBe('bought');
  await frames(page, 2);
  const g = await game(page);
  const price = g.nextPrice.basic!;
  await expect(basic).toHaveText(String(price));
  // The ball earns coins: unaffordable first (coins 0), then affordable.
  await until(page, `g.coins >= ${price}`, 30_000);
  await expect(basic).toHaveAttribute('data-state', 'affordable');
  const bright = await basic.evaluate((e) => getComputedStyle(e).color);
  expect(bright).toBe('rgb(247, 187, 53)'); // --coin
});

for (const [w, h] of [
  [360, 640],
  [412, 915],
] as const) {
  test.describe(`${w}x${h}`, () => {
    test.use({ viewport: { width: w, height: h } });
    test('every node label ("Needs …", name, level, cost) fits inside its node', async ({ page }) => {
      await openTree(page, '?seed=1&nosave=1&tier=1');
      const bad = await page.evaluate(() => {
        const out: string[] = [];
        for (const n of Array.from(document.querySelectorAll<HTMLElement>('button.node'))) {
          const nb = n.getBoundingClientRect();
          for (const c of Array.from(n.querySelectorAll<HTMLElement>('.node-name, .node-level, .node-cost, .node-needs'))) {
            if (c.offsetParent === null || c.textContent === '') continue;
            const r = c.getBoundingClientRect();
            // Inside the node's border (2 px) with no overflow of the text itself.
            const inside = r.left >= nb.left + 2 - 0.5 && r.right <= nb.right - 2 + 0.5 && r.top >= nb.top + 2 - 0.5 && r.bottom <= nb.bottom - 2 + 0.5;
            if (!inside || c.scrollWidth > c.clientWidth + 1) out.push(`${n.dataset.node} ${c.className} "${c.textContent}"`);
          }
        }
        return out;
      });
      expect(bad).toEqual([]);
      // The header's "Points …" is not cut off, even with a big total; Play fits too.
      await page.locator('#btn-test-coins').tap();
      await expect(page.locator('#tree-coins')).toHaveText(/^Points 1\.00M$/);
      const playCut = await page.locator('#tree-play').evaluate((e) => e.scrollWidth > e.clientWidth + 1);
      expect(playCut).toBe(false);
      const cut = await page.locator('.tree-coins').evaluate((e) => e.scrollWidth > e.clientWidth + 1);
      expect(cut).toBe(false);
      await page.screenshot({ path: `${SHOTS}/tree-labels-${w}x${h}.png` });
    });
  });
}
