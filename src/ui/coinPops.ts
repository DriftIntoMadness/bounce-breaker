import { formatNumber } from '../game/format';
import { STR } from '../text/strings';
import type { CoinFxView } from './runView';

/** Most "+X" pop-ups on screen at once; when full, new amounts merge into a live one. */
export const MAX_COIN_POPS = 40;
/** Real seconds a pop-up rises over its pixel before it flies to the coin counter. */
export const POP_RISE_S = 0.3;
/** Real seconds of the flight to the coin counter. */
export const POP_FLY_S = 0.45;
/** Whole life (real s). */
export const COIN_POP_S = POP_RISE_S + POP_FLY_S;
/** New amounts merge into a pop-up nearby that is younger than this (real s). */
export const MERGE_AGE_S = 0.2;
/** Scale of the text when it reaches the counter. */
const END_SCALE = 0.55;
/** A merged pop-up's text is refreshed at most this often (real s), so merges never make strings every frame. */
export const LABEL_REFRESH_S = 0.1;
/** Distinct formatted amounts kept; the cache is emptied when it grows past this. */
const TEXT_CACHE_MAX = 512;

/** Visible grid-unit rectangle of the camera view (pop-ups outside it are not spawned or drawn). */
export interface GridView {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/**
 * The value a "+X" label shows, as a number (the cache key): from 10,000 the
 * 3 significant digits formatNumber keeps (so 12,345 and 12,399 share
 * "+12.3K"); 1..9,999 floored; below 1 one decimal, at least 0.1.
 */
export function shownValue(amount: number): number {
  if (amount < 1) return Math.max(1, Math.floor(amount * 10)) / 10;
  if (amount < 10000 || !Number.isFinite(amount)) return Math.floor(amount);
  let e = Math.floor(Math.log10(amount));
  let k = Math.floor(amount / 10 ** (e - 2));
  if (k >= 1000) {
    e++;
    k = Math.floor(amount / 10 ** (e - 2));
  } else if (k < 100) {
    e--;
    k = Math.floor(amount / 10 ** (e - 2));
  }
  return k * 10 ** (e - 2);
}

/**
 * Pooled "+X" coin pop-ups (phase 2d §3, phase 3). Reads new entries of the
 * game's `coinFx` ring buffer each frame (`sync`). A new amount merges into
 * a young pop-up within `mergeR` cells (no stacked texts when zoomed in), or
 * into the youngest one when all MAX_COIN_POPS are alive; otherwise it gets
 * its own slot. Each pop-up rises over its pixel, then flies to the coin
 * counter (real time, readable at any game speed). Fixed typed arrays and a
 * string cache keyed by the shown value: no allocations per frame.
 * Headless, unit-tested; the renderer draws them.
 */
export class CoinPops {
  readonly x = new Float32Array(MAX_COIN_POPS);
  readonly y = new Float32Array(MAX_COIN_POPS);
  /** Real time (s) the pop-up appeared; < 0 = free slot. */
  readonly born = new Float64Array(MAX_COIN_POPS).fill(-1);
  readonly amount = new Float64Array(MAX_COIN_POPS);
  readonly text: string[] = new Array<string>(MAX_COIN_POPS).fill('');
  /** Amount changed by a merge since the text was made; real time the text was made. */
  private readonly stale = new Uint8Array(MAX_COIN_POPS);
  private readonly labelAt = new Float64Array(MAX_COIN_POPS);
  /** Live pop-ups. */
  count = 0;
  /** Amounts not shown at all (kept for the debug API; merging means this stays 0). */
  skipped = 0;
  /** Pop-ups spawned in total (tests). */
  spawned = 0;
  /** Amounts merged into an existing pop-up (tests). */
  merged = 0;
  private lastHead = 0;
  private readonly cache = new Map<number, string>();

  constructor(fx: CoinFxView | null = null) {
    if (fx) this.lastHead = fx.head;
  }

  /** Forget everything (new picture, reset): no pop-up survives, old buffer entries are ignored. */
  clear(fx: CoinFxView): void {
    this.born.fill(-1);
    this.count = 0;
    this.lastHead = fx.head;
  }

  /**
   * Expires old pop-ups, then handles each new buffer entry inside `view`.
   * `capacity` is the ring buffer's size; `mergeR` the merge radius in cells.
   */
  sync(fx: CoinFxView, capacity: number, view: GridView, now: number, mergeR = 0): void {
    if (this.count > 0) {
      for (let i = 0; i < MAX_COIN_POPS; i++) {
        const b = this.born[i]!;
        if (b >= 0 && now - b >= COIN_POP_S) {
          this.born[i] = -1;
          this.count--;
        }
      }
    }
    const head = fx.head;
    if (head < this.lastHead) this.lastHead = head; // the game was reset
    let from = this.lastHead;
    if (head - from > capacity) from = head - capacity; // older entries were overwritten
    this.lastHead = head;
    const r2 = mergeR * mergeR;
    for (let n = from; n < head; n++) {
      const k = n % capacity;
      const amount = fx.amount[k]!;
      if (!(amount > 0)) continue;
      const x = fx.x[k]!;
      const y = fx.y[k]!;
      if (x < view.minX || x > view.maxX || y < view.minY || y > view.maxY) continue;
      // Merge: a young pop-up close by, or (pool full) the youngest of all.
      let target = -1;
      let youngest = -1;
      let youngBorn = -Infinity;
      for (let i = 0; i < MAX_COIN_POPS; i++) {
        const b = this.born[i]!;
        if (b < 0) continue;
        if (b > youngBorn) {
          youngBorn = b;
          youngest = i;
        }
        if (target < 0 && r2 > 0 && now - b < MERGE_AGE_S) {
          const dx = this.x[i]! - x;
          const dy = this.y[i]! - y;
          if (dx * dx + dy * dy <= r2) target = i;
        }
      }
      if (target < 0 && this.count >= MAX_COIN_POPS) target = youngest;
      if (target >= 0) {
        const a = this.amount[target]! + amount;
        this.amount[target] = a;
        this.stale[target] = 1;
        this.merged++;
        continue;
      }
      let slot = 0;
      while (this.born[slot]! >= 0) slot++;
      this.x[slot] = x;
      this.y[slot] = y;
      this.born[slot] = now;
      this.amount[slot] = amount;
      this.text[slot] = this.label(amount);
      this.stale[slot] = 0;
      this.labelAt[slot] = now;
      this.count++;
      this.spawned++;
    }
  }

  /**
   * Text to draw for pop-up i: refreshed after a merge, at most every
   * LABEL_REFRESH_S, and only when the shown value changed (cached strings).
   */
  textFor(i: number, now: number): string {
    if (this.stale[i] === 1 && now - this.labelAt[i]! >= LABEL_REFRESH_S) {
      this.stale[i] = 0;
      this.labelAt[i] = now;
      this.text[i] = this.label(this.amount[i]!);
    }
    return this.text[i]!;
  }

  /** "+X" for an amount, cached by the value it shows (shownValue). */
  label(amount: number): string {
    const key = shownValue(amount);
    let s = this.cache.get(key);
    if (s === undefined) {
      if (this.cache.size >= TEXT_CACHE_MAX) this.cache.clear();
      s = STR.coinPop(key >= 1 ? formatNumber(key) : key.toFixed(1));
      this.cache.set(key, s);
    }
    return s;
  }

  /** Cached labels (tests). */
  get cacheSize(): number {
    return this.cache.size;
  }
}

/** Rise over the pixel at `age` (s): 0 → 1, ease-out, done after POP_RISE_S. */
export function popRise(age: number): number {
  const t = age / POP_RISE_S;
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return 1 - (1 - t) * (1 - t);
}

/** Flight progress to the coin counter at `age` (s): 0 until POP_RISE_S, then ease-in to 1. */
export function popFly(age: number): number {
  const t = (age - POP_RISE_S) / POP_FLY_S;
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return t * t;
}

/** Text scale: 1, shrinking to END_SCALE on arrival. */
export function popScale(age: number): number {
  return 1 - (1 - END_SCALE) * popFly(age);
}

/** Opacity: full, fading over the last 30% of the flight (and when there is no counter to fly to, over the flight). */
export function popAlpha(age: number): number {
  const f = popFly(age);
  if (age >= COIN_POP_S) return 0;
  if (f <= 0.7) return 1;
  return (1 - f) / 0.3;
}

/** The canvas calls drawPopText makes (CanvasRenderingContext2D satisfies it; tests pass a recorder). */
export interface PopTextCtx {
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void;
  strokeText(text: string, x: number, y: number): void;
  fillText(text: string, x: number, y: number): void;
}

/**
 * Draws one outlined "+X" centred at (x, y) device px, scaled by `scale`.
 * Always sets its own full transform, so nothing leaks from one pop-up to
 * the next; the caller resets the transform after the last one.
 */
export function drawPopText(ctx: PopTextCtx, text: string, x: number, y: number, scale: number): void {
  ctx.setTransform(scale, 0, 0, scale, Math.round(x), Math.round(y));
  ctx.strokeText(text, 0, 0);
  ctx.fillText(text, 0, 0);
}
