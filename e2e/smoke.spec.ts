import { expect, frames, game, measure, mid, open, playPoint, SHOTS, snapshot, summon, syncSummon, tap, test, until, type GameApi } from './helpers';

test('loads full-screen on a phone in the fresh first-launch state (criteria 1, 11, 17)', async ({ page }) => {
  await open(page, '?seed=42&nosave=1');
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

  // Criterion 17: fresh state at level 0.
  const g = await game(page);
  expect(g.coins).toBe(0);
  expect(g.balls).toBe(0);
  expect(g.level).toBe(0);
  expect(g.levelId).toBe('p0');
  expect(g.tier).toBe(1);
  expect(g.progress).toBe(0);
  expect(g.nextPrice.basic).toBe(0);
  expect(g.nextPrice.heavy).toBeNull();
  expect(g.screen).toBe('game');
  expect(g.layout.buttons.chipHeavy).toBeNull();
  expect(g.layout.buttons.bomb).toBeNull();
  await expect(page.locator('#chip-basic .chip-price')).toHaveText('FREE');
  await expect(page.locator('#btn-summon')).toContainText('Summon');
  await expect(page.locator('#summon-price')).toHaveText('FREE');
  await expect(page.locator('#hint')).toBeVisible();
  await expect(page.locator('#hint')).toContainText('Tap Summon!');
  await expect(page.locator('#chip-heavy')).toBeHidden();
  await expect(page.locator('#progress-text')).toHaveText('0% · Level 0');
  // After the intro: zoomed in on the start cell.
  await until(page, 'g.camera.mode === "auto" && g.camera.cellPx === g.camera.startCellPx', 5000);
  await page.screenshot({ path: `${SHOTS}/game-fresh.png` });
  await page.screenshot({ path: `${SHOTS}/camera-start-zoomed-in.png` });

  // Average FPS on the start screen.
  const m = await measure(page, 2000);
  console.log(`Start screen: average FPS ${m.fps.toFixed(1)}, frameMs ${m.frameMs.toFixed(2)}`);
  expect(m.fps).toBeGreaterThan(30);
});

test('Summon buys the free ball at the start-cell centre in the same frame; hint gone after reload (criteria 11, 12)', async ({ page }) => {
  await open(page, '?seed=1');
  const g0 = await game(page);
  const r = await syncSummon(page);
  expect(r.result).toBe('bought');
  expect(r.balls).toBe(1);
  expect(r.coins).toBe(0);
  expect(r.taps).toBe(g0.taps + 1);
  // p0 start cell: the snapshot ball sits at its centre (x.5, y.5).
  expect(r.snapshot[0]!.x % 1).toBe(0.5);
  expect(r.snapshot[0]!.y % 1).toBe(0.5);
  await frames(page, 2);
  await expect(page.locator('#hint')).toBeHidden();
  await expect(page.locator('#chip-basic .chip-count')).toHaveText('1');
  const price = (await game(page)).nextPrice.basic!;
  await expect(page.locator('#summon-price')).toHaveText(String(price));

  // With enough coins: balls + 1 and coins − the shown price in the same frame.
  await page.waitForFunction(() => (window as unknown as { __game: { saves: number } }).__game.saves >= 1);
  await open(page, '?seed=1&coins=1000');
  expect((await game(page)).balls).toBe(1);
  await expect(page.locator('#hint')).toBeHidden();
  const r2 = await syncSummon(page);
  expect(r2.result).toBe('bought');
  expect(r2.balls).toBe(2);
  expect(Number(r2.shownPrice)).toBe(r2.priceBefore);
  expect(r2.coins).toBe(r2.coinsBefore - r2.priceBefore!);
  // The new ball starts at the start-cell centre.
  expect(r2.snapshot[1]!.x % 1).toBe(0.5);
  expect(r2.snapshot[1]!.y % 1).toBe(0.5);
});

test('Summon without enough coins shows "Need <price>" above the button for 1 s and changes nothing (criterion 14)', async ({ page }) => {
  await open(page, '?seed=1&nosave=1');
  await summon(page); // free ball (also unlocks audio)
  await frames(page, 2);
  const before = await game(page);
  const price = before.nextPrice.basic!;
  expect(price).toBeGreaterThan(before.coins);
  await page.locator('#btn-summon').tap();
  const after = await game(page);
  expect(after.lastSummonResult).toBe('too-poor');
  expect(after.balls).toBe(1);
  expect(after.messageText).toBe(`Need ${price}`);
  expect(after.coins).toBeGreaterThanOrEqual(before.coins);
  if (after.audio.state === 'running') expect(after.audio.played.denied).toBe(before.audio.played.denied + 1);
  // Shown in the message rect: above the Summon button.
  await frames(page, 2);
  const mbox = (await page.locator('#message').boundingBox())!;
  const mr = after.layout.messageRect;
  expect(Math.abs(mbox.y + mbox.height - (after.layout.buttons.summon.y - 8))).toBeLessThan(1.5);
  expect(Math.abs(mbox.x + mbox.width / 2 - (mr.x + mr.w / 2))).toBeLessThan(1.5);
  await expect(page.locator('#message')).toHaveText(`Need ${price}`);
  await page.screenshot({ path: `${SHOTS}/game-need-price.png` });
});

test('at 300 balls Summon shows "Max balls" and MAX, for 1.0 s (criteria 11, 14)', async ({ page }) => {
  await open(page, '?seed=1&balls=300&nosave=1&coins=1000000');
  const g = await game(page);
  expect(g.balls).toBe(300);
  expect(g.nextPrice.basic).toBe(-1);
  await expect(page.locator('#chip-basic .chip-price')).toHaveText('MAX');
  await expect(page.locator('#summon-price')).toHaveText('MAX');
  await page.locator('#btn-summon').tap();
  const after = await game(page);
  expect(after.lastSummonResult).toBe('max');
  expect(after.balls).toBe(300);
  expect(after.messageText).toBe('Max balls');

  // Messages show for 1.0 s (±0.15 s), measured in the page from press to disappearance.
  const shown = await page.evaluate(async () => {
    const g = (window as unknown as { __game: { messageText: string } }).__game;
    while (g.messageText !== '') await new Promise((r) => requestAnimationFrame(r));
    const b = document.getElementById('btn-summon')!;
    const init = { button: 0, bubbles: true, cancelable: true, pointerType: 'touch', pointerId: 5 };
    b.dispatchEvent(new PointerEvent('pointerdown', init));
    b.dispatchEvent(new PointerEvent('pointerup', init));
    const t0 = performance.now();
    const text = g.messageText;
    while (g.messageText !== '') await new Promise((r) => requestAnimationFrame(r));
    return { ms: performance.now() - t0, text };
  });
  expect(shown.text).toBe('Max balls');
  expect(shown.ms).toBeGreaterThan(850);
  expect(shown.ms).toBeLessThan(1150);
});

test('taps on the play area, bars and buttons never buy (criterion 9)', async ({ page }) => {
  await open(page, '?seed=1&nosave=1&coins=100000');
  const l = (await game(page)).layout;
  const b = l.buttons;

  // 20 single taps at random points of the play area.
  let seed = 7;
  const rnd = (): number => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const zoom = b.zoom;
  for (let i = 0; i < 20; i++) {
    const p = await playPoint(page, 0.05 + 0.9 * rnd(), 0.15 + 0.8 * rnd());
    if (zoom && p.x >= zoom.x - 4 && p.y <= zoom.y + zoom.h + 4) continue; // not the zoom button
    if (p.y < l.playArea.y + 60 && Math.abs(p.x - l.cssWidth / 2) < 90) continue; // not the temporary +test button
    await tap(page, p.x, p.y);
  }
  await tap(page, mid(b.pause).x, mid(b.pause).y);
  await expect(page.locator('#pause-screen')).toBeVisible();
  await page.locator('#btn-resume').tap();
  await tap(page, mid(b.tree).x, mid(b.tree).y);
  await expect(page.locator('#tree-screen')).toBeVisible();
  await page.locator('#tree-close').tap();
  await tap(page, mid(b.chipBasic).x, mid(b.chipBasic).y);
  // Empty parts of both bars.
  await tap(page, l.topBar.x + l.topBar.w * 0.55, l.topBar.y + 4);
  await tap(page, (b.chipBasic.x + b.chipBasic.w + b.tree.x) / 2, l.bottomBar.y + 20);
  await frames(page, 2);
  const g = await game(page);
  expect(g.balls).toBe(0);
  expect(g.taps).toBe(0);
  expect(g.coins).toBe(100000);
  expect(g.messageText).toBe('');
  expect(g.screen).toBe('game');

  // Sanity: Summon does buy.
  await summon(page);
  expect((await game(page)).balls).toBe(1);
});

test('@smoke autoplay at speed 16 clears level 0 and reaches level 2 within 60 s, saving after each rebuild (criteria 18, 19, 29)', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, '?autoplay=1&speed=16&seed=1&nosave=1');
  const t0 = Date.now();
  let shot = false;
  let lastLevel = 0;
  let saves = 0;
  for (;;) {
    const g: GameApi = await game(page);
    // Camera: whole numbers, never below fit (criterion 4, sampled).
    expect(Number.isInteger(g.camera.cellPx) && Number.isInteger(g.camera.originX) && Number.isInteger(g.camera.originY)).toBe(true);
    expect(g.camera.cellPx).toBeGreaterThanOrEqual(g.camera.fitCellPx);
    if (g.level !== lastLevel) {
      expect(g.level).toBe(lastLevel + 1);
      expect(g.camera.mode === 'intro' || g.camera.mode === 'auto').toBe(true);
      // The game saves right after the rebuild (at most one write per second).
      await page.waitForFunction((s) => (window as unknown as { __game: { saves: number } }).__game.saves > s, saves, { timeout: 2000 });
      lastLevel = g.level;
    }
    saves = (await game(page)).saves;
    if (!shot && g.level === 1 && g.progress > 20) {
      await page.screenshot({ path: `${SHOTS}/game-autoplay-level1.png` });
      shot = true;
    }
    if (g.level >= 2) break;
    expect(Date.now() - t0, 'level 2 within 60 s of real time').toBeLessThan(60_000);
    await page.waitForTimeout(250);
  }
  const g = await game(page);
  console.log(
    `Autoplay x16: level 2 after ${((Date.now() - t0) / 1000).toFixed(1)} s real, ${g.gameTime.toFixed(0)} s game time, ${g.balls} balls, bombs ${g.bomb.launched}, FPS ${g.fps}`,
  );
  expect(g.levelId).toBe('p1');
  expect(g.tier).toBe(1);
  expect(g.picturesCleared).toBe(2);
  expect(g.rescues).toBe(0);
  await frames(page, 30);
  await page.screenshot({ path: `${SHOTS}/game-level2.png` });
  expect((await snapshot(page)).length).toBeGreaterThanOrEqual(g.balls);
});
