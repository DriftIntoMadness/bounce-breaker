import { test as base, expect, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';

export const SHOTS = 'qa/screenshots';
mkdirSync(SHOTS, { recursive: true });

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Ball {
  cls: 'basic' | 'heavy';
  x: number;
  y: number;
  vx: number;
  vy: number;
  nudges: number;
}

/** The parts of `window.__game` the tests read (docs/specs/phase2-core.md). */
export interface GameApi {
  fps: number;
  frames: number;
  taps: number;
  seed: number;
  gameTime: number;
  steps: number;
  paused: boolean;
  screen: 'game' | 'tree' | 'pause' | 'settings' | 'confirm-reset';
  coins: number;
  balls: number;
  ballsByClass: { basic: number; heavy: number };
  selected: 'basic' | 'heavy';
  nextPrice: { basic: number | null; heavy: number | null };
  tier: number;
  picturesCleared: number;
  pixelsTotal: number;
  pixelsLeft: number;
  progress: number;
  collapsing: boolean;
  bannerVisible: boolean;
  tree: Record<'power' | 'heavyUnlock' | 'heavyImpact' | 'speed' | 'coinValue' | 'bulk', number>;
  derived: { damageBasic: number; damageHeavy: number; speedBasic: number; speedHeavy: number; coinMult: number; priceMult: number };
  lastTapResult: 'bought' | 'too-poor' | 'max' | null;
  messageText: string;
  saves: number;
  lastSaveAt: number;
  rescues: number;
  frameMs: number;
  layout: {
    cssWidth: number;
    cssHeight: number;
    dpr: number;
    cellPx: number;
    grid: Rect;
    frame: Rect;
    playArea: Rect;
    startCell: { col: number; row: number };
    topBar: Rect;
    bottomBar: Rect;
    buttons: { pause: Rect; tree: Rect; chipBasic: Rect; chipHeavy: Rect | null };
  };
}

type Win = { __game: GameApi & { ballsSnapshot(): Ball[]; pixelHp(c: number, r: number): number } };

/** Fails every test that logs a console error or throws a page error (criterion 1). */
export const test = base.extend<{ pageErrors: string[] }>({
  pageErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      await use(errors);
      expect(errors, 'console / page errors').toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

/** Plain copy of `window.__game` (functions dropped). */
export function game(page: Page): Promise<GameApi> {
  return page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as Win).__game)) as GameApi);
}

export function snapshot(page: Page): Promise<Ball[]> {
  return page.evaluate(() => (window as unknown as Win).__game.ballsSnapshot());
}

/** Opens the game with a query string and waits until it runs. */
export async function open(page: Page, query: string): Promise<void> {
  await page.goto(`./${query}`);
  await page.waitForFunction(() => {
    const g = (window as unknown as Partial<Win>).__game;
    return !!g && g.frames > 3 && g.layout !== null;
  });
}

/** Waits for `n` more rendered frames. */
export async function frames(page: Page, n: number): Promise<void> {
  const start = (await game(page)).frames;
  await page.waitForFunction((target) => (window as unknown as Win).__game.frames >= target, start + n);
}

/** A point inside the play area, given as fractions of the grid rectangle. */
export async function gridPoint(page: Page, fx: number, fy: number): Promise<{ x: number; y: number }> {
  const l = (await game(page)).layout;
  return { x: l.grid.x + l.grid.w * fx, y: l.grid.y + l.grid.h * fy };
}

/** A real touch tap at CSS px. */
export async function tap(page: Page, x: number, y: number): Promise<void> {
  await page.touchscreen.tap(x, y);
}

/** Centre of a rect. */
export const mid = (r: Rect): { x: number; y: number } => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

/**
 * Dispatches a pointerdown on the canvas and reads `__game` in the same task,
 * i.e. before the next frame runs ("within one frame").
 */
export function syncTap(page: Page, x: number, y: number) {
  return page.evaluate(
    ({ x, y }) => {
      const c = document.getElementById('game')!;
      c.dispatchEvent(
        new PointerEvent('pointerdown', { clientX: x, clientY: y, button: 0, bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true }),
      );
      const g = (window as unknown as Win).__game;
      return { result: g.lastTapResult, balls: g.balls, coins: g.coins, message: g.messageText, snapshot: g.ballsSnapshot() };
    },
    { x, y },
  );
}

/** Measures average FPS and frameMs over `ms` of real time. */
export async function measure(page: Page, ms: number): Promise<{ fps: number; frameMs: number }> {
  return page.evaluate(async (ms) => {
    const g = (window as unknown as Win).__game;
    const f0 = g.frames;
    const t0 = performance.now();
    let sum = 0;
    let n = 0;
    while (performance.now() - t0 < ms) {
      await new Promise((r) => setTimeout(r, 250));
      sum += g.frameMs;
      n++;
    }
    return { fps: ((g.frames - f0) * 1000) / (performance.now() - t0), frameMs: sum / n };
  }, ms);
}
