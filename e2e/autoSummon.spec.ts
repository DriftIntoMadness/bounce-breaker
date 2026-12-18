import { AUTO_SUMMON_UNLOCK_LEVEL, TIERS_PER_MAP } from '../src/config/balance';
import { buy, expect, game, node, open, openTree, play, SHOTS, test, until, type Rect } from './helpers';

// Phase 4c §9: the Auto Summon button (docs/specs/phase4c-random-spawns.md §9).

const overlaps = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Shot of the bottom bar (plus the message line above it). */
async function barShot(page: import('@playwright/test').Page, name: string): Promise<void> {
  const g = await game(page);
  const b = g.layout.bottomBar;
  await page.screenshot({ path: `${SHOTS}/${name}`, clip: { x: 0, y: b.y - 48, width: g.layout.cssWidth, height: b.h + 48 } });
}

test('hidden while locked; no layout slot for it', async ({ page }) => {
  await open(page, '?seed=1&nosave=1&tier=1&bomb=1');
  const g = await game(page);
  expect(g.auto.state).toBe('locked');
  expect(g.layout.buttons.auto).toBeNull();
  await expect(page.locator('#btn-auto')).toBeHidden();
});

test.describe('360 px wide (small phone)', () => {
  test.use({ viewport: { width: 360, height: 740 } });

  test('level 1: Summon | % | Auto | Bomb fit without overlap; tap → it summons for ~5 s without taps (draining bar), then cooling (recharge countdown)', async ({ page }) => {
    test.setTimeout(60_000);
    await open(page, '?seed=1&nosave=1&tier=25&bomb=1&auto=1&coins=1e15&wear=0');
    let g = await game(page);
    expect(g.auto.state).toBe('ready');
    expect(g.auto.duration).toBe(5);
    expect(g.auto.cooldown).toBe(45);
    const b = g.layout.buttons;
    const row = [b.summon, b.odds, b.auto!, b.bomb!];
    for (let i = 0; i < row.length; i++) {
      expect(row[i]!.w).toBeGreaterThanOrEqual(44);
      if (i > 0) {
        expect(row[i]!.x).toBeGreaterThan(row[i - 1]!.x);
        expect(row[i]!.w).toBeLessThan(b.summon.w); // Summon stays the biggest
      }
      for (let j = i + 1; j < row.length; j++) expect(overlaps(row[i]!, row[j]!)).toBe(false);
    }
    await expect(page.locator('#btn-auto')).toBeVisible();
    await expect(page.locator('#auto-sub')).toHaveText('Tap');
    await barShot(page, 'auto-summon-ready-360.png');

    const taps = g.taps;
    const balls0 = g.balls;
    await page.locator('#btn-auto').tap();
    await until(page, 'g.auto.state === "active"', 2000);
    await page.waitForTimeout(1500);
    g = await game(page);
    expect(g.auto.state).toBe('active');
    expect(g.balls).toBeGreaterThan(balls0 + 4); // summons by itself
    expect(g.auto.summons).toBeGreaterThan(4);
    expect(g.taps).toBe(taps); // nobody tapped Summon
    await expect(page.locator('#auto-sub')).toHaveText(/^\d+s$/);
    await barShot(page, 'auto-summon-active-360.png');

    await until(page, 'g.auto.state === "cooling"', 8000);
    g = await game(page);
    const summons = g.auto.summons;
    expect(summons).toBeGreaterThanOrEqual(25); // ~5 s at the hold-to-repeat rate (one every 0.15 s)
    expect(summons).toBeLessThanOrEqual(40);
    await page.waitForTimeout(1500);
    g = await game(page);
    expect(g.auto.summons).toBe(summons); // nothing while cooling
    await expect(page.locator('#auto-sub')).toHaveText(/^\d+s$/);
    // A tap while cooling only says when it is ready.
    await page.locator('#btn-auto').tap();
    await expect(page.locator('#message')).toHaveText(/^Ready in \d+s$/);
    await barShot(page, 'auto-summon-cooling-360.png');
    expect((await game(page)).auto.state).toBe('cooling');
  });

  test('level 10: On summons all the time; Off stops; the toggle survives a reload', async ({ page }) => {
    test.setTimeout(60_000);
    await open(page, '?seed=1&tier=25&bomb=1&auto=10&coins=1e15&wear=0');
    let g = await game(page);
    expect(g.auto.state).toBe('on');
    await expect(page.locator('#auto-sub')).toHaveText('ON');
    await until(page, 'g.auto.summons > 10', 5000);
    await barShot(page, 'auto-summon-on-360.png');

    const saves = (await game(page)).saves;
    await page.locator('#btn-auto').tap();
    await until(page, 'g.auto.state === "off"', 2000);
    await expect(page.locator('#auto-sub')).toHaveText('OFF');
    const n = (await game(page)).auto.summons;
    await page.waitForTimeout(1000);
    g = await game(page);
    expect(g.auto.summons).toBe(n);
    await barShot(page, 'auto-summon-off-360.png');

    // The toggle saves within a second (autosave request); reload without the debug params.
    await until(page, `g.saves > ${saves}`, 5000);
    await open(page, '?seed=1');
    g = await game(page);
    expect(g.auto.level).toBe(10);
    expect(g.auto.state).toBe('off');
    await expect(page.locator('#auto-sub')).toHaveText('OFF');

    await page.locator('#btn-auto').tap();
    await until(page, 'g.auto.state === "on"', 2000);
    const m = (await game(page)).auto.summons;
    await until(page, `g.auto.summons > ${m + 3}`, 5000);
  });
});

test('level 1 at speed 16: active → cooling → ready again (game time, like the Bomb recharge)', async ({ page }) => {
  test.setTimeout(60_000);
  await open(page, '?seed=1&nosave=1&tier=25&auto=1&coins=1e15&wear=0&speed=16');
  await page.locator('#btn-auto').tap();
  await until(page, 'g.auto.state === "cooling"', 5000);
  await until(page, 'g.auto.state === "ready"', 20_000);
  await expect(page.locator('#auto-sub')).toHaveText('Tap');
});

test.describe('360 px wide tree', () => {
  test.use({ viewport: { width: 360, height: 740 } });

  test('tree: Auto Summon under Cheaper Balls, "Reach Level N" before, effect lines, buying it shows the button', async ({ page }) => {
    const tier = (AUTO_SUMMON_UNLOCK_LEVEL - 1) * TIERS_PER_MAP + 1;
    await openTree(page, `?seed=1&nosave=1&tier=${tier - 1}&bank=1e12`);
    await node(page, 'coinValue').tap();
    await node(page, 'bulk').tap();
    await expect(node(page, 'autoSummon')).toHaveAttribute('data-state', 'locked');
    await expect(node(page, 'autoSummon')).toContainText(`Reach Level ${AUTO_SUMMON_UNLOCK_LEVEL}`);

    await openTree(page, `?seed=1&nosave=1&tier=${tier}&bank=1e12`);
    await node(page, 'coinValue').tap();
    await node(page, 'bulk').tap();
    await node(page, 'autoSummon').scrollIntoViewIfNeeded();
    expect(await buy(page, 'autoSummon')).toBe(100_000);
    await expect(page.locator('#panel-effect')).toHaveText('Auto Summon 5s → 7.5s, recharge 45s → 42.5s');
    await page.screenshot({ path: `${SHOTS}/auto-summon-tree-360.png` });
    await play(page);
    await expect(page.locator('#btn-auto')).toBeVisible();
    expect((await game(page)).auto.state).toBe('ready');
  });
});
