import { test as base, expect, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { HEAVY_UNLOCK_LEVEL, TIERS_PER_MAP } from '../src/config/balance';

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

export type SoundName = 'hit' | 'break' | 'summon' | 'bomb' | 'explosion' | 'purchase' | 'clear' | 'click' | 'denied' | 'ballBreak' | 'combo' | 'reveal';

export type NodeId =
  | 'power'
  | 'toughness'
  | 'speed'
  | 'coinValue'
  | 'bulk'
  | 'extraBall'
  | 'heavyUnlock'
  | 'heavyImpact'
  | 'bombUnlock'
  | 'blastPower'
  | 'blastRadius'
  | 'recharge';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type RunState = 'playing' | 'won-banner' | 'fail-banner' | 'summary' | 'tree';

/** The parts of `window.__game` the tests read (phase 2, 2b and 2c specs). */
export interface GameApi {
  fps: number;
  frames: number;
  taps: number;
  seed: number;
  gameTime: number;
  steps: number;
  paused: boolean;
  screen: 'game' | 'tree' | 'pause' | 'settings' | 'confirm-reset' | 'confirm-end' | 'odds' | 'summary' | 'menu' | 'soon' | 'slots' | 'confirm-slot' | 'skins' | 'gallery' | 'external';
  runState: RunState;
  /** This run's coins (phase 3b). */
  coins: number;
  /** Skill points (persistent; pay the tree) and what the current / last run paid (phase 3b). */
  skillPoints: number;
  pointsEarned: number;
  /** Auto speed-up: 1, 3 or 5 (phase 2d §4). */
  autoSpeed: number;
  levelNumber: number;
  tierInLevel: number;
  coinFxHead: number;
  coinPops: { count: number; spawned: number; skipped: number };
  best: number;
  balls: number;
  ballsByClass: { basic: number; heavy: number };
  ballsAlive: { basic: number; heavy: number };
  ballHp: number;
  budget: number;
  run: { earned: number; freeLeft: number; boughtBasic: number; boughtHeavy: number; alive: number };
  events: { ballsBroken: number; runEnds: number };
  stats: { runs: number; runsFailed: number; ballsBroken: number };
  /** Phase 4c: price of the next Summon (−1 at max balls, 0 free). */
  summonPrice: number;
  /** Phase 4c: spawn chance per class id. */
  spawnChance: number[];
  /** Phase 4c: forced class id (URL force=<key>), −1 = roll. */
  forceClass: number;
  spawnFxHead: number;
  mapId: string;
  mapIndex: number;
  levelId: string;
  tier: number;
  picturesCleared: number;
  pixelsTotal: number;
  pixelsLeft: number;
  progress: number;
  collapsing: boolean;
  bannerVisible: boolean;
  tree: Record<NodeId, number>;
  derived: {
    damage: number;
    ballHp: number;
    freeBalls: number;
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
  /** Phase 4c §9 Auto Summon. */
  auto: {
    level: number;
    state: 'locked' | 'ready' | 'active' | 'cooling' | 'on' | 'off';
    timeLeft: number;
    cooldownLeft: number;
    duration: number;
    cooldown: number;
    on: boolean;
    summons: number;
  };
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
  /** Phase 3 UI: combo chain, haptics, settings. */
  combo: { count: number; best: number; milestones: number; lastPop: number };
  haptics: { supported: boolean; enabled: boolean; fired: { bomb: number; ballBreak: number; combo: number; clear: number; legendary: number } };
  /** Phase 4c spawn reveal, odds panel and tree press state. */
  reveal: {
    last: Rarity | '';
    label: string;
    labelRarity: Rarity | '';
    labelColor: string;
    counts: Record<Rarity, number>;
    labels: number;
    rings: number;
    ringsSkipped: number;
    kicks: number;
  };
  odds: { open: boolean; rows: { key: string; name: string; rarity: Rarity; rarityName: string; color: string; unlocked: boolean; chance: string; frac: number }[] };
  treePress: { pressing: boolean; holding: boolean };
  settings: { sound: boolean; shake: boolean; haptics: boolean };
  coinBumps: number;
  bombFlashes: number;
  audio: { state: 'locked' | 'running' | 'suspended' | 'off' | 'unsupported'; voices: number; dropped: number; played: Record<SoundName, number> };
  layout: {
    cssWidth: number;
    cssHeight: number;
    dpr: number;
    playArea: Rect;
    toolRow: Rect;
    view: Rect;
    topBar: Rect;
    bottomBar: Rect;
    buttons: {
      pause: Rect;
      tree: Rect | null;
      summon: Rect;
      /** Phase 4c: the "%" odds button beside Summon. */
      odds: Rect;
      bomb: Rect | null;
      /** Phase 4c §9: Auto Summon button (null until bought). */
      auto: Rect | null;
      zoom: Rect | null;
      testCoins: Rect | null;
      summaryUpgrade: Rect | null;
      summaryNext: Rect | null;
      treePlay: Rect | null;
      endRun: Rect | null;
    };
    messageRect: Rect;
    bombMessageRect: Rect | null;
  };
}

export type Win = {
  __game: GameApi & { ballsSnapshot(): Ball[]; ballHpLeft(): number[]; pixelHp(c: number, r: number): number; debugPinch(f: number): void };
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

/**
 * Opens the game with a query string and waits until it runs. Phase 4f: adds `menu=0` (play slot 1 directly,
 * no main menu) unless the query sets `menu` itself.
 */
export async function open(page: Page, query: string): Promise<void> {
  await page.goto(`./${withMenuParam(query)}`);
  await page.waitForFunction(() => {
    const g = (window as unknown as Partial<Win>).__game;
    return !!g && g.frames > 3 && g.layout !== null;
  });
}

/** `query` with `menu=0` added unless it already sets `menu` (phase 4f). */
export function withMenuParam(query: string): string {
  if (/[?&]menu=/.test(query)) return query;
  if (query === '' || query === '?') return '?menu=0';
  return `${query}${query.startsWith('?') ? '&' : '?'}menu=0`;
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
    const priceBefore = g.summonPrice;
    const shownPrice = document.getElementById('summon-price')?.textContent ?? '';
    b.dispatchEvent(new PointerEvent('pointerdown', init));
    const out = { coinsBefore, priceBefore, shownPrice, result: g.lastSummonResult, balls: g.balls, coins: g.coins, message: g.messageText, taps: g.taps, snapshot: g.ballsSnapshot() };
    b.dispatchEvent(new PointerEvent('pointerup', init));
    return out;
  });
}

/** Taps Summon `n` times with real touch taps (forced: Summon pulses while no ball is alive, so it is never "stable"). */
export async function summon(page: Page, n = 1): Promise<void> {
  for (let i = 0; i < n; i++) await page.locator('#btn-summon').tap({ force: true });
}

/** Pause → End run → confirm: the run ends as a fail and the summary shows (not on tier 0). */
export async function endRun(page: Page): Promise<void> {
  await page.locator('#btn-pause').tap();
  await page.locator('#btn-end-run').tap();
  await page.locator('#btn-confirm-end').tap();
  await until(page, 'g.runState === "summary"', 5000);
  await expect(page.locator('#summary-screen')).toBeVisible();
}

/**
 * Opens the game (a run on tier ≥ 1, e.g. `?tier=1&bank=1e9&nosave=1`), ends that run and
 * opens the tree from the summary's Upgrade button.
 */
export async function openTree(page: Page, query: string): Promise<void> {
  await open(page, query);
  await endRun(page);
  await page.locator('#btn-summary-upgrade').tap();
  await expect(page.locator('#tree-screen')).toBeVisible();
  // __game is copied once per frame: wait until it reports the tree.
  await until(page, 'g.runState === "tree"', 5000);
}

/** Tree node button. */
export const node = (page: Page, id: string) => page.locator(`button.node[data-node="${id}"]`);

/** In the tree: taps a node (a tap buys one level, phase 4b); returns the skill points paid. */
export async function buy(page: Page, id: string): Promise<number> {
  const before = (await game(page)).skillPoints;
  await node(page, id).tap();
  await frames(page, 1);
  return before - (await game(page)).skillPoints;
}

/** In the tree: taps `id` until it reaches `level` (or it is no longer affordable). */
export async function buyTo(page: Page, id: string, level: number): Promise<void> {
  for (let i = 0; i < 300 && (await game(page)).tree[id as NodeId] < level; i++) {
    if ((await node(page, id).getAttribute('data-state')) !== 'affordable') break;
    await node(page, id).tap();
    await frames(page, 1);
  }
}

/** Tree "Play Level L - Tier T": starts the next run. */
export async function play(page: Page): Promise<void> {
  await page.locator('#tree-play').tap();
  await until(page, 'g.runState === "playing"', 5000);
  await frames(page, 2);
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

/**
 * A fresh run on tier 1 with Heavy unlocked (Power to its Heavy prerequisite, then Heavy Balls), via
 * the tree between runs. `extra` is added to the query (e.g. `&bomb=1`); the skill points come from `bank=`.
 */
/** First tier of the level that opens Heavy Balls (phase 4c: Level 9). */
export const HEAVY_TIER = (HEAVY_UNLOCK_LEVEL - 1) * TIERS_PER_MAP + 1;

export async function runWithHeavy(page: Page, extra = '', save = false): Promise<void> {
  // Phase 4c: Heavy Balls needs Level 9 (tier 25) and Power 3. Add '&force=heavy' to make paid summons Heavy.
  await openTree(page, `?seed=1${save ? '' : '&nosave=1'}&tier=${HEAVY_TIER}&bank=1e12${extra}`);
  // Raise Power until Heavy Balls opens (its prerequisite level is a balance number).
  for (let i = 0; i < 50 && (await node(page, 'heavyUnlock').getAttribute('data-state')) === 'locked'; i++) {
    await buy(page, 'power');
  }
  await buy(page, 'heavyUnlock');
  // Tier 25 pixels are tough: max Power (right click buys max) so the balls break pixels and Heavy plows.
  await node(page, 'power').click({ button: 'right' });
  await until(page, 'g.tree.power >= 100', 5000);
  await play(page);
  // Phase 3b: ?bank=N funds the tree (skill points); coins start over every run, so give this run coins
  // for Heavy balls with the test button (+100Z coins).
  await page.locator('#btn-test-coins').tap();
  await until(page, 'g.coins >= 1e12', 5000);
  const saves = (await game(page)).saves;
  // With saving on: wait for a save after the coins were added (purchase saves within 1 s, autosave every 10 s).
  if (save) await until(page, `g.saves > ${saves}`, 12_000);
}

/** Reopens the saved game (e.g. `?seed=1&coins=1000` to give the restored run a wallet). */
export async function reopen(page: Page, query: string): Promise<void> {
  await open(page, query);
}
