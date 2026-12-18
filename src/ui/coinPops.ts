import { formatNumber } from '../game/format';
import { STR } from '../text/strings';
import type { CoinFxView } from './runView';

/** Most "+X" pop-ups on screen at once (phase 2d §3: when full, new ones are skipped). */
export const MAX_COIN_POPS = 40;
/** Real seconds a pop-up lives (rises and fades). */
export const COIN_POP_S = 0.7;
/** Fraction of the life it stays fully opaque before fading. */
const HOLD_FRACTION = 0.35;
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
 * Pooled "+X" coin pop-ups (phase 2d §3). Reads new entries of the game's
 * `coinFx` ring buffer each frame (`sync`), keeps at most MAX_COIN_POPS alive
 * (real-time animation, so they stay readable at any game speed) and hands
 * them to the renderer. Fixed typed arrays and a string cache: no
 * allocations per frame (a string is made only the first time an amount is
 * seen). Headless, unit-tested; the renderer draws them.
 */
export class CoinPops {
  readonly x = new Float32Array(MAX_COIN_POPS);
  readonly y = new Float32Array(MAX_COIN_POPS);
  /** Real time (s) the pop-up appeared; < 0 = free slot. */
  readonly born = new Float64Array(MAX_COIN_POPS).fill(-1);
  readonly text: string[] = new Array<string>(MAX_COIN_POPS).fill('');
  /** Live pop-ups. */
  count = 0;
  /** Pop-ups skipped because the pool was full (tests). */
  skipped = 0;
  /** Pop-ups spawned in total (tests). */
  spawned = 0;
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
   * Expires old pop-ups, then spawns one per new buffer entry inside `view`
   * while there is room. `capacity` is the ring buffer's size.
   */
  sync(fx: CoinFxView, capacity: number, view: GridView, now: number): void {
    // Expire.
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
    for (let n = from; n < head; n++) {
      const k = n % capacity;
      const amount = fx.amount[k]!;
      if (!(amount > 0)) continue;
      const x = fx.x[k]!;
      const y = fx.y[k]!;
      if (x < view.minX || x > view.maxX || y < view.minY || y > view.maxY) continue;
      if (this.count >= MAX_COIN_POPS) {
        this.skipped++;
        continue;
      }
      let slot = 0;
      while (this.born[slot]! >= 0) slot++;
      this.x[slot] = x;
      this.y[slot] = y;
      this.born[slot] = now;
      this.text[slot] = this.label(amount);
      this.count++;
      this.spawned++;
    }
  }

  /**
   * "+X" for an amount, cached by what it shows: from 1 the short format
   * (floored, like the coin display); below 1 one decimal ("+0.4", at least
   * "+0.1"), so early fractional pixels never read "+0".
   */
  label(amount: number): string {
    const key = amount >= 1 ? Math.floor(amount) : Math.max(1, Math.floor(amount * 10)) / 10;
    let s = this.cache.get(key);
    if (s === undefined) {
      if (this.cache.size >= TEXT_CACHE_MAX) this.cache.clear();
      s = STR.coinPop(key >= 1 ? formatNumber(key) : key.toFixed(1));
      this.cache.set(key, s);
    }
    return s;
  }
}

/** Animation at age `age` (s): rise in [0, 1] (fraction of the full rise) and opacity in [0, 1]. */
export function popRise(age: number): number {
  const t = age / COIN_POP_S;
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return 1 - (1 - t) * (1 - t); // ease-out
}

export function popAlpha(age: number): number {
  const t = age / COIN_POP_S;
  if (t <= HOLD_FRACTION) return 1;
  if (t >= 1) return 0;
  return 1 - (t - HOLD_FRACTION) / (1 - HOLD_FRACTION);
}
