import type { Page } from '@playwright/test';
import { expect, frames, game, open, sampleFrames, SHOTS, summon, syncSummon, test, until } from './helpers';

async function setVisibility(page: Page, state: 'hidden' | 'visible'): Promise<void> {
  await page.evaluate((state) => {
    Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  }, state);
}

test('audio is locked until the first tap, then running (criterion 30)', async ({ page }) => {
  await open(page, '?seed=1&nosave=1');
  expect((await game(page)).audio.state).toBe('locked');
  await page.locator('#btn-summon').tap();
  await frames(page, 2);
  expect((await game(page)).audio.state).toBe('running');
});

test('without AudioContext: unsupported, and summon + level clear still work with no errors (criterion 30)', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    delete w.AudioContext;
    delete w.webkitAudioContext;
  });
  await open(page, '?seed=1&nosave=1&balls=40');
  expect((await game(page)).audio.state).toBe('unsupported');
  await page.locator('#btn-summon').tap();
  const r = await syncSummon(page);
  expect(['bought', 'too-poor']).toContain(r.result);
  await until(page, 'g.level === 1', 60_000);
  expect((await game(page)).audio.state).toBe('unsupported');
});

test('every trigger plays its sound (criterion 31)', async ({ page }) => {
  test.setTimeout(90_000);
  // Failed Summon → denied (free ball first, then 0 coins).
  await open(page, '?seed=1&nosave=1');
  await summon(page);
  await frames(page, 2);
  const d0 = (await game(page)).audio.played.denied;
  await page.locator('#btn-summon').tap();
  expect((await game(page)).lastSummonResult).toBe('too-poor');
  expect((await game(page)).audio.played.denied).toBe(d0 + 1);

  await open(page, '?seed=1&nosave=1&coins=5000&level=0');
  await summon(page); // unlocks audio + summon sound
  await frames(page, 2);
  let g = await game(page);
  expect(g.audio.state).toBe('running');
  expect(g.audio.played.summon).toBeGreaterThanOrEqual(1);

  // Chip tap → click.
  const clicks = g.audio.played.click;
  await page.locator('#chip-basic').tap();
  await frames(page, 1);
  expect((await game(page)).audio.played.click).toBeGreaterThan(clicks);

  // Tree purchase → purchase; Bomb unlocked.
  await page.locator('#btn-tree').tap();
  for (const id of ['power', 'bombUnlock']) {
    await page.locator(`button.node[data-node="${id}"]`).tap();
    await page.locator('#tree-buy').tap();
  }
  await page.locator('#tree-close').tap();
  await frames(page, 3);
  g = await game(page);
  expect(g.audio.played.purchase).toBeGreaterThanOrEqual(1);

  // Bomb launch → bomb; explosion → explosion; pixels break → break; balls hit → hit.
  await page.locator('#btn-bomb').tap();
  await until(page, 'g.audio.played.bomb >= 1 && g.audio.played.explosion >= 1', 15_000);
  await until(page, 'g.audio.played.break >= 1', 15_000);

  // Level 0 has only HP 1–2 pixels, which Power 2 breaks in one hit (no "hit" sound there), so:
  // a level clear on level 0 with more balls, then hits on level 1 (HP up to 9).
  await summon(page, 8);
  await until(page, 'g.audio.played.clear >= 1', 60_000);
  await open(page, '?seed=1&nosave=1&level=1&balls=20');
  await page.locator('#btn-pause').tap(); // a tap unlocks audio
  await page.locator('#btn-resume').tap();
  await until(page, 'g.audio.played.hit >= 1', 30_000);
});

test('300 balls at x4: ≤ 12 voices, hit ≤ 21/s, break ≤ 29/s, some dropped (criterion 32)', async ({ page }) => {
  await open(page, '?seed=1&balls=300&speed=4&nosave=1');
  await page.locator('#btn-pause').tap(); // a tap unlocks audio
  await page.locator('#btn-resume').tap();
  await frames(page, 3);
  const g0 = await game(page);
  expect(g0.audio.state).toBe('running');
  const s = await sampleFrames<{ v: number; hit: number; brk: number; t: number }>(
    page,
    5000,
    '({ v: g.audio.voices, hit: g.audio.played.hit, brk: g.audio.played.break, t: performance.now() })',
  );
  for (const x of s) expect(x.v).toBeLessThanOrEqual(12);
  const secs = (s[s.length - 1]!.t - s[0]!.t) / 1000;
  const hits = s[s.length - 1]!.hit - s[0]!.hit;
  const brks = s[s.length - 1]!.brk - s[0]!.brk;
  console.log(`Sound rates: hit ${(hits / secs).toFixed(1)}/s, break ${(brks / secs).toFixed(1)}/s over ${secs.toFixed(1)} s`);
  expect(hits / secs).toBeLessThanOrEqual(21);
  expect(brks / secs).toBeLessThanOrEqual(29);
  expect((await game(page)).audio.dropped).toBeGreaterThan(0);
});

test('Sound Off: no sounds, saved across reload; On resumes; paused/hidden suspend (criterion 33)', async ({ page }) => {
  await open(page, '?seed=1&balls=50');
  await page.locator('#btn-pause').tap();
  await frames(page, 2); // __game is copied once per frame
  expect((await game(page)).audio.state).toBe('suspended');
  await page.locator('#btn-settings').tap();
  await expect(page.locator('#btn-sound')).toHaveText('Sound: On');
  await page.locator('#btn-sound').tap();
  await expect(page.locator('#btn-sound')).toHaveText('Sound: Off');
  await page.screenshot({ path: `${SHOTS}/settings-sound-toggle.png` });
  await page.locator('#btn-back').tap();
  await page.locator('#btn-resume').tap();
  await frames(page, 2);
  const a = await game(page);
  expect(a.audio.state).toBe('off');
  await page.waitForTimeout(5000);
  const b = await game(page);
  expect(b.audio.played).toEqual(a.audio.played);

  // Saved: still Off after reload.
  await page.waitForFunction(() => (window as unknown as { __game: { saves: number } }).__game.saves >= 1, undefined, { timeout: 15_000 });
  await page.waitForTimeout(1100);
  await open(page, '?seed=1');
  await page.locator('#btn-pause').tap();
  await page.locator('#btn-settings').tap();
  await expect(page.locator('#btn-sound')).toHaveText('Sound: Off');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('bounce-breaker:save')!));
  expect(saved.settings.sound).toBe(false);
  await page.locator('#btn-sound').tap();
  await page.locator('#btn-back').tap();
  await page.locator('#btn-resume').tap();
  await frames(page, 2);
  expect((await game(page)).audio.state).toBe('running');
  await until(page, 'g.audio.played.hit + g.audio.played.break > 0', 10_000);

  // Hidden → suspended; visible → running.
  await setVisibility(page, 'hidden');
  await frames(page, 2);
  expect((await game(page)).audio.state).toBe('suspended');
  await setVisibility(page, 'visible');
  await frames(page, 2);
  expect((await game(page)).audio.state).toBe('running');
});
