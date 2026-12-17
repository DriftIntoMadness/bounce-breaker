import { expect, frames, game, gridPoint, measure, mid, open, SHOTS, snapshot, syncTap, tap, test } from './helpers';

test('loads full-screen on a phone in the fresh first-launch state (criteria 1, 3)', async ({ page }) => {
  await open(page, '?seed=42');
  await expect(page).toHaveTitle('Bounce Breaker');

  // Canvas fills the viewport, the page cannot scroll, the backing store is device pixels.
  const vp = page.viewportSize()!;
  const box = (await page.locator('#game').boundingBox())!;
  expect(Math.round(box.width)).toBe(vp.width);
  expect(Math.round(box.height)).toBe(vp.height);
  const dims = await page.evaluate(() => {
    const c = document.getElementById('game') as HTMLCanvasElement;
    return {
      scrollable: document.documentElement.scrollHeight > innerHeight || document.documentElement.scrollWidth > innerWidth,
      w: c.width,
      h: c.height,
      expW: innerWidth * devicePixelRatio,
      expH: innerHeight * devicePixelRatio,
    };
  });
  expect(dims.scrollable).toBe(false);
  expect(Math.abs(dims.w - dims.expW)).toBeLessThanOrEqual(1);
  expect(Math.abs(dims.h - dims.expH)).toBeLessThanOrEqual(1);

  // Manifest and icons are reachable ("Add to Home screen").
  const manifest = await page.request.get('manifest.webmanifest');
  expect(manifest.ok()).toBe(true);
  for (const icon of (await manifest.json()).icons as { src: string }[]) {
    expect((await page.request.get(icon.src)).ok(), icon.src).toBe(true);
  }

  // Criterion 3: fresh state.
  const g = await game(page);
  expect(g.coins).toBe(0);
  expect(g.balls).toBe(0);
  expect(g.tier).toBe(1);
  expect(g.progress).toBe(0);
  expect(g.nextPrice.basic).toBe(0);
  expect(g.nextPrice.heavy).toBeNull();
  expect(g.screen).toBe('game');
  expect(g.layout.buttons.chipHeavy).toBeNull();
  await expect(page.locator('#chip-basic .chip-price')).toHaveText('FREE');
  await expect(page.locator('#hint')).toBeVisible();
  await expect(page.locator('#hint')).toHaveText('Tap to launch a ball');
  await expect(page.locator('#chip-heavy')).toBeHidden();
  await expect(page.locator('#progress-text')).toHaveText('0% · Tier 1');
  await page.screenshot({ path: `${SHOTS}/game-fresh.png` });

  // Average FPS on the start screen.
  const m = await measure(page, 2000);
  console.log(`Start screen: average FPS ${m.fps.toFixed(1)}, frameMs ${m.frameMs.toFixed(2)}`);
  expect(m.fps).toBeGreaterThan(30);
});

test('the first tap launches the free ball from the start cell in the same frame (criterion 4)', async ({ page }) => {
  await open(page, '?seed=1');
  const p = await gridPoint(page, 0.8, 0.2);
  const r = await syncTap(page, p.x, p.y);
  expect(r.result).toBe('bought');
  expect(r.balls).toBe(1);
  expect(r.coins).toBe(0);
  const l = (await game(page)).layout;
  expect(r.snapshot[0]!.x).toBe(l.startCell.col + 0.5);
  expect(r.snapshot[0]!.y).toBe(l.startCell.row + 0.5);
  // Moves toward the tap (up and to the right of the start cell).
  expect(r.snapshot[0]!.vx).toBeGreaterThan(0);
  expect(r.snapshot[0]!.vy).toBeLessThan(0);
  await frames(page, 2);
  await expect(page.locator('#hint')).toBeHidden();
  await expect(page.locator('#chip-basic .chip-count')).toHaveText('1');

  // The hint stays gone after a reload (the purchase is saved within 1 s).
  await page.waitForFunction(() => (window as unknown as { __game: { saves: number } }).__game.saves >= 1);
  await open(page, '?seed=1');
  expect((await game(page)).balls).toBe(1);
  await expect(page.locator('#hint')).toBeHidden();
});

test('a tap without enough coins shows "Need <price>" for 1 s and changes nothing (criterion 7)', async ({ page }) => {
  await open(page, '?seed=1&nosave=1');
  const p = await gridPoint(page, 0.2, 0.8);
  await tap(page, p.x, p.y); // free ball
  await frames(page, 1);
  // Real touch tap with 0 coins.
  const before = await game(page);
  const price = before.nextPrice.basic!;
  expect(price).toBeGreaterThan(before.coins);
  await tap(page, p.x, p.y);
  const after = await game(page);
  expect(after.lastTapResult).toBe('too-poor');
  expect(after.balls).toBe(1);
  expect(after.messageText).toBe(`Need ${price}`);
  expect(after.coins).toBeGreaterThanOrEqual(before.coins);
  await page.screenshot({ path: `${SHOTS}/game-need-price.png` });
});

test('at 300 balls a tap shows "Max balls" and the chip shows MAX (criterion 8)', async ({ page }) => {
  await open(page, '?seed=1&balls=300&nosave=1&coins=1000000');
  const g = await game(page);
  expect(g.balls).toBe(300);
  expect(g.nextPrice.basic).toBe(-1);
  await expect(page.locator('#chip-basic .chip-price')).toHaveText('MAX');
  await expect(page.locator('#chip-basic .chip-price')).toHaveAttribute('data-state', 'max'); // dimmed
  const p = await gridPoint(page, 0.5, 0.9);
  await tap(page, p.x, p.y);
  const after = await game(page);
  expect(after.lastTapResult).toBe('max');
  expect(after.balls).toBe(300);
  expect(after.messageText).toBe('Max balls');

  // Tap messages show for 1.0 s (±0.15 s), measured in the page from tap to disappearance.
  const shown = await page.evaluate(async ({ x, y }) => {
    const g = (window as unknown as { __game: { messageText: string } }).__game;
    while (g.messageText !== '') await new Promise((r) => requestAnimationFrame(r));
    document.getElementById('game')!.dispatchEvent(
      new PointerEvent('pointerdown', { clientX: x, clientY: y, button: 0, bubbles: true, cancelable: true, pointerType: 'touch' }),
    );
    const t0 = performance.now();
    const text = g.messageText;
    while (g.messageText !== '') await new Promise((r) => requestAnimationFrame(r));
    return { ms: performance.now() - t0, text };
  }, p);
  expect(shown.text).toBe('Max balls');
  expect(shown.ms).toBeGreaterThan(850);
  expect(shown.ms).toBeLessThan(1150);
});

test('taps on bars and buttons never buy balls (criterion 9)', async ({ page }) => {
  await open(page, '?seed=1&nosave=1&coins=100000');
  const l = (await game(page)).layout;
  const b = l.buttons;

  await tap(page, mid(b.pause).x, mid(b.pause).y);
  await expect(page.locator('#pause-screen')).toBeVisible();
  await page.locator('#btn-resume').tap();
  await tap(page, mid(b.tree).x, mid(b.tree).y);
  await expect(page.locator('#tree-screen')).toBeVisible();
  await page.locator('#tree-close').tap();
  await tap(page, mid(b.chipBasic).x, mid(b.chipBasic).y);
  // Empty parts of both bars.
  await tap(page, l.topBar.x + l.topBar.w * 0.55, l.topBar.y + 4);
  await tap(page, (b.chipBasic.x + b.chipBasic.w + b.tree.x) / 2, l.bottomBar.y + l.bottomBar.h / 2);
  await tap(page, l.bottomBar.x + 2, l.bottomBar.y + 2);
  await frames(page, 2);
  const g = await game(page);
  expect(g.balls).toBe(0);
  expect(g.taps).toBe(0);
  expect(g.coins).toBe(100000);
  expect(g.screen).toBe('game');

  // Sanity: a play-area tap does buy.
  const p = await gridPoint(page, 0.5, 0.5);
  await tap(page, p.x, p.y);
  expect((await game(page)).balls).toBe(1);
});

test('@smoke autoplay at speed 16 reaches tier 2 within 60 s and saves after the rebuild (criteria 20, 21)', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, '?autoplay=1&speed=16&seed=1&nosave=1');
  const t0 = Date.now();
  let shotTaken = false;
  for (;;) {
    const g = await game(page);
    if (!shotTaken && g.balls >= 12 && g.progress > 20) {
      await page.screenshot({ path: `${SHOTS}/game-autoplay.png` });
      shotTaken = true;
    }
    if (g.tier >= 2) break;
    expect(Date.now() - t0, 'tier 2 within 60 s of real time').toBeLessThan(60_000);
    await page.waitForTimeout(250);
  }
  const g = await game(page);
  console.log(`Autoplay x16: tier 2 after ${((Date.now() - t0) / 1000).toFixed(1)} s real, ${g.gameTime.toFixed(0)} s game time, ${g.balls} balls, FPS ${g.fps}`);
  expect(g.picturesCleared).toBe(1);
  expect(g.pixelsLeft).toBeGreaterThan(g.pixelsTotal * 0.5); // rebuilt (balls are already breaking it again at x16)
  expect(g.rescues).toBe(0);
  const saves = g.saves;
  await page.waitForFunction((s) => (window as unknown as { __game: { saves: number } }).__game.saves > s, saves, { timeout: 2000 });
  // Snapshot of the fountain area right after the rebuild.
  await page.screenshot({ path: `${SHOTS}/game-tier2.png` });
  expect((await snapshot(page)).length).toBeGreaterThanOrEqual(g.balls); // the bot keeps buying
});
