import { expect, SHOTS, test } from './helpers';
import type { Page } from '@playwright/test';

interface LabState {
  ready: boolean;
  frozen: boolean;
  fps: number;
  boxes: number;
  particles: number;
  skins: { id: string; errors: number; warnings: number }[];
}

const lab = (page: Page): Promise<LabState> => page.evaluate(() => (window as unknown as { __skinlab: LabState }).__skinlab);

async function openLab(page: Page, query: string): Promise<LabState> {
  await page.goto(`./skinlab.html${query}`);
  await page.waitForFunction(() => (window as unknown as { __skinlab?: { frozen: boolean } }).__skinlab?.frozen === true, null, { timeout: 30_000 });
  return lab(page);
}

for (const size of ['tiny', 'normal', 'closeup'] as const) {
  test(`skin lab: basic at ${size} size, every skin valid, no console errors`, async ({ page }) => {
    const s = await openLab(page, `?cls=basic&size=${size}&seed=1&freeze=2.5`);
    // Default + the 5 examples at least; every skin passes the validator (no errors).
    expect(s.boxes).toBeGreaterThanOrEqual(6);
    expect(s.skins.map((k) => k.id)).toEqual(expect.arrayContaining(['basic.default', 'basic.ex-common', 'basic.ex-legendary']));
    for (const k of s.skins) expect(k.errors, k.id).toBe(0);
    await page.screenshot({ path: `${SHOTS}/skinlab-basic-${size}.png`, fullPage: true });
  });
}

test('skin lab: one skin big, and the Defaults of every class', async ({ page }) => {
  await openLab(page, '?skin=basic.ex-legendary&size=huge&seed=1&freeze=1.2');
  await page.screenshot({ path: `${SHOTS}/skinlab-legendary-huge.png`, fullPage: true });
  for (const cls of ['heavy', 'explosive', 'midas']) {
    const s = await openLab(page, `?cls=${cls}&size=closeup&seed=1&freeze=1`);
    expect(s.skins[0]!.id).toBe(`${cls}.default`);
  }
});

test('skin lab: stress mode runs 300 legendary balls and reports FPS', async ({ page }) => {
  await page.goto('./skinlab.html?cls=basic&size=normal&seed=1&stress=300');
  await page.waitForFunction(() => ((window as unknown as { __skinlab?: { fps: number } }).__skinlab?.fps ?? 0) > 0, null, { timeout: 15_000 });
  await page.waitForTimeout(3000);
  const s = await lab(page);
  expect(s.boxes).toBe(1);
  console.log(`skin lab stress: ${s.fps} FPS, ${s.particles} particles`);
  expect(s.fps).toBeGreaterThan(20);
  await page.screenshot({ path: `${SHOTS}/skinlab-stress-300.png` });
});

test('skin lab: the five reference examples big (the rarity ladder)', async ({ page }) => {
  for (const r of ['common', 'uncommon', 'rare', 'epic', 'legendary']) {
    await openLab(page, `?skin=basic.ex-${r}&size=huge&seed=3&freeze=1.6`);
    await page.screenshot({ path: `${SHOTS}/skinlab-ladder-${r}.png`, fullPage: true });
  }
});

test('skin lab: before / after sheets (body downscale + outline, wear, effect sizes) for every class', async ({ page }) => {
  test.setTimeout(180_000);
  const classes = ['basic', 'bouncy', 'burning', 'drill', 'splitter', 'seeker', 'midas', 'explosive', 'heavy'];
  for (const cls of classes) {
    for (const px of [10, 6]) {
      await openLab(page, `?compare=body&cls=${cls}&px=${px}`);
      await page.screenshot({ path: `${SHOTS}/skins-compare-body-${cls}-${px}px.png`, fullPage: true });
    }
    await openLab(page, `?compare=wear&cls=${cls}&px=10`);
    await page.screenshot({ path: `${SHOTS}/skins-compare-wear-${cls}.png`, fullPage: true });
  }
  for (const px of [10, 24]) {
    await openLab(page, `?compare=fx&cls=all&px=${px}`);
    await page.screenshot({ path: `${SHOTS}/skins-compare-fx-${px}px.png`, fullPage: true });
  }
});

test('skin lab: Splitter boxes bounce minis too', async ({ page }) => {
  await openLab(page, '?cls=splitter&size=closeup&seed=1&freeze=1.5');
  await page.screenshot({ path: `${SHOTS}/skinlab-splitter-minis.png`, fullPage: true });
});
