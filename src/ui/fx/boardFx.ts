import type { Particles } from './particles';
import type { FxRand } from './rand';

/** The board fields the effects read (Board satisfies this). */
export interface FxBoard {
  readonly width: number;
  readonly hp: ArrayLike<number>;
  readonly lastHit: ArrayLike<number>;
  readonly dirtyList: ArrayLike<number>;
  readonly dirtyCount: number;
}

/** Grid-unit rectangle where effects may spawn (the camera view). */
export interface FxView {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** Break burst: 8–16 squares (fewer when the pool fills up). */
export const BREAK_MIN = 8;
export const BREAK_MAX = 16;
/** Particles spawned per frame at most (keeps the frame cost bounded with 300 balls). */
export const SPAWN_BUDGET = 160;
/** Hit puffs only while the pool is below this fill, and at most this many particles per frame. */
const PUFF_MAX_FILL = 0.5;
const PUFF_BUDGET = 24;
const PUFF_N = 3;
const GRAVITY = 22; // cells/s²

export interface BoardFxEvents {
  breaks: number;
  hits: number;
}

/**
 * Detects pixel breaks and hits from the board's dirty list (before the
 * renderer clears it) and spawns particles: a burst in the pixel's colour
 * for every break, a small puff for hits. `alive` shadows which cells had a
 * pixel last frame, so a dirty cell that is now empty is a break (ball,
 * bomb or the collapse). Hits: dirty cells hit since the last scan.
 * Degrades by skipping spawns: per-frame budget, smaller bursts as the pool
 * fills. Headless, allocation-free.
 */
export class BoardFx {
  private alive: Uint8Array = new Uint8Array(0);
  private lastScan = -Infinity;
  /** Breaks / hits seen in the last scan (the renderer kicks the shake on breaks). */
  readonly last: BoardFxEvents = { breaks: 0, hits: 0 };

  constructor(
    private readonly p: Particles,
    private readonly rand: FxRand,
  ) {}

  /** Re-reads which cells have pixels (new board or full rebuild): no events. */
  resync(board: FxBoard, gameTime: number): void {
    const n = board.hp.length;
    if (this.alive.length !== n) this.alive = new Uint8Array(n);
    for (let i = 0; i < n; i++) this.alive[i] = board.hp[i]! > 0 ? 1 : 0;
    this.lastScan = gameTime;
  }

  /**
   * Scans the dirty cells. `colorOf(i)` gives the palette index of cell i.
   * Call once per frame before the dirty list is cleared.
   */
  scan(board: FxBoard, gameTime: number, view: FxView, colorOf: (i: number) => number): void {
    const ev = this.last;
    ev.breaks = 0;
    ev.hits = 0;
    if (this.alive.length !== board.hp.length) this.resync(board, gameTime);
    if (gameTime < this.lastScan) this.lastScan = -Infinity; // game time went back (reset)
    const since = this.lastScan;
    this.lastScan = gameTime;
    const p = this.p;
    const w = board.width;
    let budget = SPAWN_BUDGET;
    let puff = PUFF_BUDGET;
    for (let k = 0; k < board.dirtyCount; k++) {
      const i = board.dirtyList[k]!;
      const live = board.hp[i]! > 0;
      const broke = !live && this.alive[i] === 1;
      this.alive[i] = live ? 1 : 0;
      const hit = live && board.lastHit[i]! > since;
      if (!broke && !hit) continue;
      if (broke) ev.breaks++;
      else ev.hits++;
      const cx = (i % w) + 0.5;
      const cy = ((i / w) | 0) + 0.5;
      if (cx < view.minX - 1 || cx > view.maxX + 1 || cy < view.minY - 1 || cy > view.maxY + 1) continue;
      const color = colorOf(i);
      if (broke) {
        const fill = p.count / p.capacity;
        let n = Math.round((BREAK_MIN + this.rand.next() * (BREAK_MAX - BREAK_MIN + 1) - 0.5) * (1 - fill));
        if (n > budget) n = budget;
        if (n <= 0) {
          p.skipped++;
          continue;
        }
        budget -= n;
        this.burst(cx, cy, n, color);
      } else if (puff > 0 && p.count < p.capacity * PUFF_MAX_FILL) {
        const n = PUFF_N < puff ? PUFF_N : puff;
        puff -= n;
        this.puff(cx, cy, n, color);
      }
    }
  }

  /** Break burst: squares fly out of the cell (a bit upward) and fall. */
  burst(cx: number, cy: number, n: number, color: number): void {
    const r = this.rand;
    for (let j = 0; j < n; j++) {
      const a = r.next() * Math.PI * 2;
      const s = r.range(2.5, 7);
      this.p.spawn(cx + r.range(-0.35, 0.35), cy + r.range(-0.35, 0.35), Math.cos(a) * s, Math.sin(a) * s - 3, r.range(0.45, 0.8), r.range(0.18, 0.34), GRAVITY, color);
    }
  }

  /** Hit puff: a few small, short-lived squares in the pixel's colour. */
  puff(cx: number, cy: number, n: number, color: number): void {
    const r = this.rand;
    for (let j = 0; j < n; j++) {
      const a = r.next() * Math.PI * 2;
      const s = r.range(1, 2.8);
      this.p.spawn(cx + r.range(-0.4, 0.4), cy + r.range(-0.4, 0.4), Math.cos(a) * s, Math.sin(a) * s, r.range(0.18, 0.3), r.range(0.1, 0.16), 4, color);
    }
  }
}

