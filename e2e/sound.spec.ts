import type { Page } from '@playwright/test';
import { buy, endRun, expect, frames, game, open, play, sampleFrames, SHOTS, summon, syncSummon, test, until } from './helpers';

async function setVisibility(page: Page, state: 'hidden' | 'visible'): Promise<void> {
  await page.evaluate((state) => {
    Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  }, state);
}

test('audio is locked until the first tap, then running (criterion 30)', async ({ page }) => {
  await open(page, '?seed=1&nosave=1');
  expect((await game(page)).audio.state).toBe('locked');
  await page.locator('#btn-summon').tap({ force: true });
  await frames(page, 2);
  expect((await game(page)).audio.state).toBe('running');
});

test('without AudioContext: unsupported, and summon + level clear still work with no errors (criterion 30)', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    delete w.AudioContext;
    delete w.webkitAudioContext;
  });
  await open(page, '?seed=1&nosave=1&balls=40&wear=0');
  expect((await game(page)).audio.state).toBe('unsupported');
  await page.locator('#btn-summon').tap({ force: true });
  const r = await syncSummon(page);
  expect(['bought', 'too-poor']).toContain(r.result);
  await until(page, 'g.runState === "summary"', 60_000);
  expect((await game(page)).audio.state).toBe('unsupported');
});

test('every trigger plays its sound, including ballBreak (criterion 31; 2c criterion 9)', async ({ page }) => {
  test.setTimeout(120_000);
  // Failed Summon → denied: the free ball and a second press in the same task (coins still 0).
  // A late tier: its pixels survive a hit (on early tiers every hit breaks a pixel, which plays 'break', not 'hit').
  await open(page, '?seed=1&nosave=1&tier=40');
  await page.locator('#btn-pause').tap(); // a tap unlocks audio
  await page.locator('#btn-resume').tap();
  await frames(page, 2);
  const d0 = (await game(page)).audio.played.denied;
  await page.evaluate(() => {
    const b = document.getElementById('btn-summon')!;
    for (const id of [41, 42]) {
      const init = { button: 0, bubbles: true, cancelable: true, pointerType: 'touch', pointerId: id, isPrimary: true };
      b.dispatchEvent(new PointerEvent('pointerdown', init));
      b.dispatchEvent(new PointerEvent('pointerup', init));
    }
  });
  expect((await game(page)).lastSummonResult).toBe('too-poor');
  expect((await game(page)).audio.played.denied).toBe(d0 + 1);
  await frames(page, 2); // the summon sound plays on the next frame (from the ball counter)
  let g = await game(page);
  expect(g.audio.played.summon).toBeGreaterThanOrEqual(1);

  // Button tap → click (phase 4c: the class chips are gone; the pause button clicks).
  const clicks = g.audio.played.click;
  await page.locator('#btn-pause').tap();
  await frames(page, 1);
  expect((await game(page)).audio.played.click).toBeGreaterThan(clicks);
  await page.locator('#btn-resume').tap();

  // Balls hit the picture → hit; wear → ballBreak (sound + counter).
  await until(page, 'g.audio.played.hit >= 1', 30_000);

  // Tree purchase between runs → purchase; Bomb unlocked (on tier 1, where the bomb breaks pixels).
  await open(page, '?seed=1&nosave=1&tier=1');
  await page.locator('#btn-pause').tap(); // a tap unlocks audio
  await page.locator('#btn-resume').tap();
  await endRun(page);
  await page.locator('#btn-summary-upgrade').tap();
  await page.evaluate(() => {
    // The run earned little; the +100T test button pays for the nodes.
    document.getElementById('btn-test-coins')!.click();
  });
  await buy(page, 'power');
  await buy(page, 'bombUnlock');
  g = await game(page);
  expect(g.audio.played.purchase).toBeGreaterThanOrEqual(2);
  await play(page);

  // Bomb launch (by itself once its countdown, which starts with the first ball, ends; phase 4b) → bomb;
  // explosion → explosion; pixels break → break. wear=0 keeps a ball alive through the full countdown.
  await open(page, '?seed=1&nosave=1&tier=1&bomb=1&wear=0');
  await page.locator('#btn-pause').tap(); // a tap unlocks audio
  await page.locator('#btn-resume').tap();
  const cd = (await game(page)).derived.bombCooldown;
  await summon(page, 1);
  await until(page, 'g.audio.played.bomb >= 1 && g.audio.played.explosion >= 1', (cd + 15) * 1000);
  await until(page, 'g.audio.played.break >= 1', 20_000);

  // A ball wears out → ballBreak (x8 so it happens quickly).
  await open(page, '?seed=1&nosave=1&tier=3&speed=8');
  await page.locator('#btn-pause').tap();
  await page.locator('#btn-resume').tap();
  await summon(page, 1);
  await until(page, 'g.events.ballsBroken >= 1 && g.audio.played.ballBreak >= 1', 60_000);

  // A tutorial clear → clear.
  await open(page, '?seed=1&nosave=1&balls=40&wear=0');
  await page.locator('#btn-pause').tap();
  await page.locator('#btn-resume').tap();
  await until(page, 'g.audio.played.clear >= 1', 60_000);
});

test('300 balls at x4: ≤ 12 voices, hit ≤ 21/s, break ≤ 29/s, some dropped (criterion 32)', async ({ page }) => {
  await open(page, '?seed=1&tier=1&wear=0&balls=300&speed=4&nosave=1');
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
  await open(page, '?seed=1&tier=1&wear=0&balls=50');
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
