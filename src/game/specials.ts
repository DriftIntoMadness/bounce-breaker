// [LOGIC B] Special pixels (phase 4, docs/specs/phase4-content.md §2): ball, gold and bomb pixels.
// Placement is a pure hash of (mapId, tier), NOT the game Rng stream, so it never shifts the
// seeded run (sim, bots, replays) and is recomputed identically after a reload (not saved).
// Phase 4c preview 3 (phase4c-random-spawns.md §8): how many of each kind comes from the tree
// (DerivedStats.*PixelShare: 0 until the kind's Unlock node is bought), on every map incl. the tutorial.
import { SPECIAL_MIN_COUNT, SPECIAL_START_CLEAR } from '../config/balance';
import type { Board } from './board';

export const SPECIAL_NONE = 0;
/** Breaking it spawns one free Basic ball at the cell. */
export const SPECIAL_BALL = 1;
/** Its coins × GOLD_COIN_MULT. */
export const SPECIAL_GOLD = 2;
/** Breaking it deals the breaking hit's damage to its 8 neighbours (may chain). */
export const SPECIAL_BOMB = 3;

/**
 * Special pixel breaks for the renderer, ring buffer of SPECIAL_FX_CAPACITY:
 * write at head % capacity, then head++. Cell centre (grid units), kind (1–3), game time.
 */
export interface SpecialFx {
  head: number;
  x: Float32Array;
  y: Float32Array;
  kind: Uint8Array;
  time: Float64Array;
}
export const SPECIAL_FX_CAPACITY = 64;

export function makeSpecialFx(): SpecialFx {
  return {
    head: 0,
    x: new Float32Array(SPECIAL_FX_CAPACITY),
    y: new Float32Array(SPECIAL_FX_CAPACITY),
    kind: new Uint8Array(SPECIAL_FX_CAPACITY),
    time: new Float64Array(SPECIAL_FX_CAPACITY),
  };
}

/** Writes one special-break effect. Allocation-free. */
export function writeSpecialFx(fx: SpecialFx, x: number, y: number, kind: number, time: number): void {
  const k = fx.head % SPECIAL_FX_CAPACITY;
  fx.x[k] = x;
  fx.y[k] = y;
  fx.kind[k] = kind;
  fx.time[k] = time;
  fx.head++;
}

/** 32-bit FNV-1a of a string. */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** 32-bit integer mixer (murmur3 finaliser). */
export function mix32(x: number): number {
  x ^= x >>> 16;
  x = Math.imul(x, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return x >>> 0;
}

/** Placement seed of (mapId, tier). */
export function specialSeed(mapId: string, tier: number): number {
  return mix32(hashString(mapId) ^ mix32((tier + 1) * 0x9e3779b1));
}

/** How many special pixels of each kind a picture gets. */
export interface SpecialCounts {
  ball: number;
  gold: number;
  bomb: number;
}

/** Share of a picture's pixels per kind (0..1; 0 = locked). DerivedStats has these fields (computeDerived). */
export interface SpecialShares {
  ballPixelShare: number;
  goldPixelShare: number;
  bombPixelShare: number;
}

/** Pixels of one kind: 0 when locked (share 0), else max(SPECIAL_MIN_COUNT, round(share × pixelCount)). */
export function specialCount(share: number, pixelCount: number): number {
  if (!(share > 0) || pixelCount <= 0) return 0;
  return Math.max(SPECIAL_MIN_COUNT, Math.round(share * pixelCount));
}

/** Counts for a picture with `pixelCount` pixels (before capping to the candidate cells). Any tier, the tutorial too. */
export function specialCounts(pixelCount: number, shares: SpecialShares, out: SpecialCounts): SpecialCounts {
  out.ball = specialCount(shares.ballPixelShare, pixelCount);
  out.gold = specialCount(shares.goldPixelShare, pixelCount);
  out.bomb = specialCount(shares.bombPixelShare, pixelCount);
  return out;
}

/** True if cell (c, r) may hold a special: a pixel, not on the outer grid ring, away from the start cell. */
export function specialCandidate(board: Board, c: number, r: number): boolean {
  const w = board.width;
  const h = board.height;
  if (c <= 0 || r <= 0 || c >= w - 1 || r >= h - 1) return false;
  if (!(board.maxHp[r * w + c]! > 0)) return false;
  const sc = board.picture.startCol;
  const sr = board.picture.startRow;
  return Math.max(Math.abs(c - sc), Math.abs(r - sr)) > SPECIAL_START_CLEAR;
}

// Sort keys: hash × cells + index (exact in a double: < 2^32 × 2^20), grown once per bigger board.
let keys = new Float64Array(0);
const counts: SpecialCounts = { ball: 0, gold: 0, bomb: 0 };

/**
 * Fills `board.special` for (board.picture.id, tier, the tree's shares): every candidate cell gets
 * a hash; the lowest hashes become ball pixels, then gold, then bomb pixels.
 * Deterministic, independent of the game Rng. Returns the number placed.
 * Called at run start and after a load (not per step; the tree only changes between runs);
 * allocates only when a bigger board appears.
 */
export function placeSpecials(board: Board, tier: number, shares: SpecialShares): number {
  const special = board.special;
  special.fill(SPECIAL_NONE);
  specialCounts(board.pixelsTotal, shares, counts);
  if (counts.ball + counts.gold + counts.bomb === 0) return 0;
  const n = special.length;
  if (keys.length < n) keys = new Float64Array(n);
  const mapId = board.picture.id;
  const seed = specialSeed(mapId, tier);
  const w = board.width;
  let m = 0;
  for (let i = 0; i < n; i++) {
    if (!specialCandidate(board, i % w, (i / w) | 0)) continue;
    keys[m++] = mix32(seed ^ Math.imul(i + 1, 0x27d4eb2d)) * n + i;
  }
  const sorted = keys.subarray(0, m);
  sorted.sort();
  let k = 0;
  k = assign(sorted, k, counts.ball, n, special, SPECIAL_BALL);
  k = assign(sorted, k, counts.gold, n, special, SPECIAL_GOLD);
  k = assign(sorted, k, counts.bomb, n, special, SPECIAL_BOMB);
  return k;
}

function assign(sorted: Float64Array, from: number, count: number, n: number, special: Uint8Array, kind: number): number {
  const end = Math.min(sorted.length, from + count);
  for (let k = from; k < end; k++) special[sorted[k]! % n] = kind;
  return end;
}

/**
 * Fixed-capacity FIFO of bomb-pixel blasts waiting to go off (cell, damage), so a chain of
 * bomb pixels is processed without recursion. Each bomb pixel is queued at most once (its
 * break clears it), so capacity = cell count never overflows.
 */
export class BlastQueue {
  private cells: Int32Array;
  private dmg: Float64Array;
  private head = 0;
  private tail = 0;
  /** True while a chain is being drained (re-entrant breaks only enqueue). */
  draining = false;

  constructor(capacity: number) {
    this.cells = new Int32Array(Math.max(1, capacity));
    this.dmg = new Float64Array(Math.max(1, capacity));
  }

  get size(): number {
    return this.tail - this.head;
  }

  /** Queues a blast; returns false (dropped) if full. */
  push(cell: number, damage: number): boolean {
    if (this.tail - this.head >= this.cells.length) return false;
    const k = this.tail % this.cells.length;
    this.cells[k] = cell;
    this.dmg[k] = damage;
    this.tail++;
    return true;
  }

  /** Cell of the oldest blast (call only when size > 0). */
  peekCell(): number {
    return this.cells[this.head % this.cells.length]!;
  }
  peekDamage(): number {
    return this.dmg[this.head % this.cells.length]!;
  }
  pop(): void {
    this.head++;
    if (this.head === this.tail) this.head = this.tail = 0;
  }
  clear(): void {
    this.head = this.tail = 0;
    this.draining = false;
  }
}

/**
 * Fixed-capacity list of ball pixels broken this step, spawned after the physics
 * (never inside stepBalls' loop). Positions are cell centres.
 */
export class SpawnQueue {
  readonly x: Float64Array;
  readonly y: Float64Array;
  count = 0;
  constructor(capacity: number) {
    this.x = new Float64Array(Math.max(1, capacity));
    this.y = new Float64Array(Math.max(1, capacity));
  }
  push(x: number, y: number): void {
    if (this.count >= this.x.length) return;
    this.x[this.count] = x;
    this.y[this.count] = y;
    this.count++;
  }
}
