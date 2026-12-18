/** Most "CRIT!" pops on screen at once; when full the oldest is reused. */
export const MAX_CRIT_POPS = 12;
/** Real seconds a pop lives. */
export const CRIT_POP_S = 0.6;
/** Punch: starts this much bigger and settles to 1 within CRIT_PUNCH_S. */
export const CRIT_PUNCH = 0.8;
export const CRIT_PUNCH_S = 0.09;
/** Rise over the whole life, in font heights. */
export const CRIT_RISE = 0.9;
/** A new crit within this many cells of a pop younger than CRIT_MERGE_S re-punches it instead of stacking. */
export const CRIT_MERGE_CELLS = 2;
export const CRIT_MERGE_S = 0.25;

/**
 * Pooled "CRIT!" pops (phase 4 §3) in grid units and real time. Fixed
 * typed arrays, allocation-free; headless (the renderer draws them).
 */
export class CritPops {
  readonly x = new Float32Array(MAX_CRIT_POPS);
  readonly y = new Float32Array(MAX_CRIT_POPS);
  /** Real time the pop appeared; < 0 = free slot. */
  readonly born = new Float64Array(MAX_CRIT_POPS).fill(-1);
  count = 0;
  spawned = 0;
  merged = 0;

  spawn(x: number, y: number, now: number): void {
    const r2 = CRIT_MERGE_CELLS * CRIT_MERGE_CELLS;
    let free = -1;
    let oldest = 0;
    for (let i = 0; i < MAX_CRIT_POPS; i++) {
      const b = this.born[i]!;
      if (b < 0) {
        if (free < 0) free = i;
        continue;
      }
      if (now - b < CRIT_MERGE_S) {
        const dx = this.x[i]! - x;
        const dy = this.y[i]! - y;
        if (dx * dx + dy * dy <= r2) {
          this.born[i] = now;
          this.merged++;
          return;
        }
      }
      if (this.born[oldest]! < 0 || b < this.born[oldest]!) oldest = i;
    }
    let i = free;
    if (i < 0) i = oldest;
    else this.count++;
    this.x[i] = x;
    this.y[i] = y;
    this.born[i] = now;
    this.spawned++;
  }

  /** Frees expired pops (and every pop if time went back). */
  update(now: number): void {
    if (this.count === 0) return;
    for (let i = 0; i < MAX_CRIT_POPS; i++) {
      const b = this.born[i]!;
      if (b < 0) continue;
      const age = now - b;
      if (age >= CRIT_POP_S || age < 0) {
        this.born[i] = -1;
        this.count--;
      }
    }
  }

  clear(): void {
    this.born.fill(-1);
    this.count = 0;
  }
}

/** Text scale at `age`: 1 + CRIT_PUNCH at birth, settling to 1 (ease-out). */
export function critScale(age: number): number {
  const t = age / CRIT_PUNCH_S;
  if (t >= 1) return 1;
  const k = t <= 0 ? 1 : 1 - t;
  return 1 + CRIT_PUNCH * k * k;
}

/** Rise (font heights) at `age`: ease-out over the life. */
export function critRise(age: number): number {
  const t = age / CRIT_POP_S;
  if (t <= 0) return 0;
  if (t >= 1) return CRIT_RISE;
  return CRIT_RISE * (1 - (1 - t) * (1 - t));
}

/** Opacity: full, fading over the last 40% of the life. */
export function critAlpha(age: number): number {
  const t = age / CRIT_POP_S;
  if (t >= 1 || t < 0) return 0;
  return t <= 0.6 ? 1 : (1 - t) / 0.4;
}
