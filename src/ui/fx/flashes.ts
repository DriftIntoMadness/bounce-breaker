/** Flash kinds the renderer draws. */
export const FL_RING = 0; // ball pixel: a white ring growing out of the cell
export const FL_BOMB = 1; // bomb pixel: an orange-white square flash
export const FL_SPLASH = 2; // explosive ball hit: a short orange square over the splash area
/** Phase 4c spawn reveal rings at the start cell: FL_REVEAL + rank − 1 (uncommon 3, rare 4, epic 5, legendary 6). */
export const FL_REVEAL = 3;
export const FL_REVEAL_LEGENDARY = 6;
export const FL_KINDS = 7;

/** Real seconds each kind lasts. */
export const FLASH_LIFE: readonly number[] = [0.32, 0.22, 0.14, 0.42, 0.48, 0.55, 0.8];
/** Most flashes alive; when full the oldest is replaced (a new pop matters more than an old one). */
export const MAX_FLASHES = 48;

/**
 * Pooled short flashes (rings, squares) in grid units and real time.
 * Fixed typed arrays, swap-remove on expiry: allocation-free. Headless.
 */
export class Flashes {
  readonly x = new Float32Array(MAX_FLASHES);
  readonly y = new Float32Array(MAX_FLASHES);
  readonly born = new Float64Array(MAX_FLASHES);
  readonly kind = new Uint8Array(MAX_FLASHES);
  /** Size in cells (ring end radius / square half size). */
  readonly size = new Float32Array(MAX_FLASHES);
  count = 0;
  spawned = 0;
  replaced = 0;

  spawn(x: number, y: number, kind: number, size: number, now: number): void {
    let i = this.count;
    if (i >= MAX_FLASHES) {
      // Replace the oldest.
      i = 0;
      for (let k = 1; k < MAX_FLASHES; k++) if (this.born[k]! < this.born[i]!) i = k;
      this.replaced++;
    } else {
      this.count++;
    }
    this.x[i] = x;
    this.y[i] = y;
    this.born[i] = now;
    this.kind[i] = kind;
    this.size[i] = size;
    this.spawned++;
  }

  /** Drops expired flashes (and all of them if time went back). */
  update(now: number): void {
    let i = 0;
    while (i < this.count) {
      const age = now - this.born[i]!;
      if (age >= FLASH_LIFE[this.kind[i]!]! || age < 0) {
        const j = --this.count;
        this.x[i] = this.x[j]!;
        this.y[i] = this.y[j]!;
        this.born[i] = this.born[j]!;
        this.kind[i] = this.kind[j]!;
        this.size[i] = this.size[j]!;
        continue;
      }
      i++;
    }
  }

  clear(): void {
    this.count = 0;
  }
}

/** Progress 0..1 of flash i at `now`. */
export function flashT(f: Flashes, i: number, now: number): number {
  const t = (now - f.born[i]!) / FLASH_LIFE[f.kind[i]!]!;
  return t < 0 ? 0 : t > 1 ? 1 : t;
}
