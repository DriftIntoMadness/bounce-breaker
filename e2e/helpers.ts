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

export type SoundName = 'hit' | 'break' | 'summon' | 'bomb' | 'explosion' | 'purchase' | 'clear' | 'click' | 'denied';

/** The parts of `window.__game` the tests read (phase 2 + phase 2b specs). */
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
  level: number;
  levelCount: number;
  levelId: string;
  tier: number;
  picturesCleared: number;
  pixelsTotal: number;
  pixelsLeft: number;
  progress: number;
  collapsing: boolean;
  bannerVisible: boolean;
  tree: Record<
    'power' | 'heavyUnlock' | 'heavyImpact' | 'speed' | 'coinValue' | 'bulk' | 'bombUnlock' | 'blastPower' | 'blastRadius' | 'recharge',
    number
  >;
  derived: {
    damageBasic: number;
    damageHeavy: number;
    speedBasic: number;
    speedHeavy: number;
    coinMult: number;
    priceMult: number;
    bombDamage: number;
    bombRadius: number;
    bombCooldown: number;
  };
  lastSummonResult: 'bought' | 'too-poor' | 'max' | null;
  lastSummonAngleDeg: number;
  messageText: string;
  saves: number;
  lastSaveAt: number;
  rescues: number;
  frameMs: number;
  camera: {
    cellPx: number;
    z: number;
    cx: number;
    cy: number;
    mode: 'intro' | 'auto' | 'manual';
    fitCellPx: number;
    startCellPx: number;
    autoCellPx: number;
    manualCellPx: number;
    visibleCols: number;
    visibleRows: number;
    originX: number;
    originY: number;
  };
  open: { minCol: number; maxCol: number; minRow: number; maxRow: number };
  sectorCounts: number[];
  bomb: {
    unlocked: boolean;
    state: 'locked' | 'ready' | 'flying' | 'cooling' | 'blocked';
    cooldownLeft: number;
    cooldownTotal: number;
    x: number;
    y: number;
    launched: number;
    exploded: number;
    fizzled: number;
    lastExplosionCells: number;
  };
  audio: { state: 'locked' | 'running' | 'suspended' | 'off' | 'unsupported'; voices: number; dropped: number; played: Record<SoundName, number> };
  layout: {
    cssWidth: number;
    cssHeight: number;
    dpr: number;
    playArea: Rect;
    topBar: Rect;
    bottomBar: Rect;
    buttons: {
      pause: Rect;
      tree: Rect;
      chipBasic: Rect;
      chipHeavy: Rect | null;
      summon: Rect;
      bomb: Rect | null;
      zoom: Rect | null;
    };
    messageRect: Rect;
    bombMessageRect: Rect | null;
  };
}

export type Win = {
  __game: GameApi & { ballsSnapshot(): Ball[]; pixelHp(c: number, r: number): number; debugPinch(f: number): void };
};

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

/** A point inside the play area, given as fractions of it. */
export async function playPoint(page: Page, fx: number, fy: number): Promise<{ x: number; y: number }> {
  const p = (await game(page)).layout.playArea;
  return { x: p.x + p.w * fx, y: p.y + p.h * fy };
}

/** A real touch tap at CSS px. */
export async function tap(page: Page, x: number, y: number): Promise<void> {
  await page.touchscreen.tap(x, y);
}

/** Centre of a rect. */
export const mid = (r: Rect): { x: number; y: number } => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

/**
 * Presses and releases Summon (pointer events on #btn-summon) and reads
 * `__game` in the same task, i.e. before the next frame runs ("same frame").
 */
export function syncSummon(page: Page) {
  return page.evaluate(() => {
    const b = document.getElementById('btn-summon')!;
    const r = b.getBoundingClientRect();
    const init = { clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, button: 0, bubbles: true, cancelable: true, pointerType: 'touch', pointerId: 77, isPrimary: true };
    const g = (window as unknown as Win).__game;
    const coinsBefore = g.coins;
    const priceBefore = g.nextPrice[g.selected];
    const shownPrice = document.getElementById('summon-price')?.textContent ?? '';
    b.dispatchEvent(new PointerEvent('pointerdown', init));
    const out = { coinsBefore, priceBefore, shownPrice, result: g.lastSummonResult, balls: g.balls, coins: g.coins, message: g.messageText, taps: g.taps, snapshot: g.ballsSnapshot() };
    b.dispatchEvent(new PointerEvent('pointerup', init));
    return out;
  });
}

/** Taps Summon `n` times with real touch taps. */
export async function summon(page: Page, n = 1): Promise<void> {
  for (let i = 0; i < n; i++) await page.locator('#btn-summon').tap();
}

/** Samples `__game` every animation frame for `ms` in the page; returns the picked values per frame. */
export function sampleFrames<T>(page: Page, ms: number, pick: string): Promise<T[]> {
  return page.evaluate(
    async ({ ms, pick }) => {
      const f = new Function('g', `return (${pick});`) as (g: unknown) => unknown;
      const g = (window as unknown as Win).__game;
      const out: unknown[] = [];
      const t0 = performance.now();
      while (performance.now() - t0 < ms) {
        await new Promise((r) => requestAnimationFrame(r));
        out.push(JSON.parse(JSON.stringify(f(g))));
      }
      return out as T[];
    },
    { ms, pick },
  );
}

/** Waits until `pred(__game)` (a JS expression over `g`) is true. */
export async function until(page: Page, pred: string, timeout = 30_000): Promise<void> {
  await page.waitForFunction((pred) => (new Function('g', `return (${pred});`) as (g: unknown) => boolean)((window as unknown as Win).__game), pred, {
    timeout,
  });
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
