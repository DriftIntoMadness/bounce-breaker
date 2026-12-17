import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const SHOTS = 'qa/screenshots';
mkdirSync(SHOTS, { recursive: true });

interface Layout {
  width: number;
  height: number;
  cell: number;
  frameTop: number;
  frameBottom: number;
  textTop: number;
  textBottom: number;
  footerTop: number;
  footerBottom: number;
  safeBottom: number;
}

// Text colours drawn by the placeholder: "coming soon", counter, footer.
const TEXT_COLORS = { soon: [0xa9, 0x9c, 0xc9], counter: [0x7e, 0x70, 0xa3], footer: [0x5a, 0x4f, 0x78] };

async function checkLayout(page: Page, name: string): Promise<void> {
  await page.goto('./?seed=42');
  await page.waitForFunction(() => (window as unknown as { __game: { frames: number } }).__game.frames > 5);

  const info = await page.evaluate((colors) => {
    const game = (window as unknown as { __game: { layout: unknown } }).__game;
    const canvas = document.getElementById('game') as HTMLCanvasElement;
    const ctx = canvas.getContext('2d')!;
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const counts: Record<string, number> = {};
    for (const [key, [r, g, b]] of Object.entries(colors)) {
      let n = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] === r && data[i + 1] === g && data[i + 2] === b) n++;
      }
      counts[key] = n;
    }
    return {
      layout: game.layout as Layout,
      canvasW: canvas.width,
      canvasH: canvas.height,
      expectedW: window.innerWidth * window.devicePixelRatio,
      expectedH: window.innerHeight * window.devicePixelRatio,
      counts,
    };
  }, TEXT_COLORS);

  // Backing store matches the screen's device pixels (crisp cells on DPR 2.625).
  expect(Math.abs(info.canvasW - info.expectedW)).toBeLessThanOrEqual(1);
  expect(Math.abs(info.canvasH - info.expectedH)).toBeLessThanOrEqual(1);

  // Picture, text and footer are stacked on screen without overlapping.
  const l = info.layout;
  expect(l.width).toBe(info.canvasW);
  expect(l.height).toBe(info.canvasH);
  expect(Number.isInteger(l.cell)).toBe(true);
  expect(l.frameTop).toBeGreaterThanOrEqual(0);
  expect(l.frameBottom).toBeLessThanOrEqual(l.textTop);
  expect(l.textBottom).toBeLessThanOrEqual(l.footerTop);
  expect(l.footerBottom).toBeLessThanOrEqual(l.height - l.safeBottom);

  // The text really is drawn inside the canvas (it was off-screen in landscape before).
  for (const [key, n] of Object.entries(info.counts)) expect(n, `${key} text pixels`).toBeGreaterThan(20);

  await page.screenshot({ path: `${SHOTS}/layout-${name}.png` });
}

test.describe('portrait', () => {
  test.use({ viewport: { width: 412, height: 839 } });
  test('placeholder fits on screen', async ({ page }) => {
    await checkLayout(page, 'portrait');
  });
});

test.describe('landscape', () => {
  test.use({ viewport: { width: 839, height: 412 } });
  test('placeholder fits on screen', async ({ page }) => {
    await checkLayout(page, 'landscape');
  });
});

test('a mouse click counts as one tap', async ({ page }) => {
  await page.goto('./?seed=1');
  await page.mouse.click(100, 100);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __game: { taps: number } }).__game.taps)).toBe(1);
});
