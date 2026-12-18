/** Most particles alive at once (GAME_DESIGN "Feel and juice": about 600). */
export const MAX_PARTICLES = 600;

/**
 * Pooled square particles in grid units (cells), real-time seconds.
 * Live particles are packed in 0..count-1 (dead ones swap-removed), so
 * drawing is one tight loop. Fixed typed arrays: no allocations after
 * construction. Headless; the renderer draws them.
 */
export class Particles {
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly vx: Float32Array;
  readonly vy: Float32Array;
  readonly age: Float32Array;
  readonly life: Float32Array;
  /** Edge length in cells. */
  readonly size: Float32Array;
  /** Downward acceleration, cells/s². */
  readonly grav: Float32Array;
  /** Palette index (the renderer's colour strings). */
  readonly color: Uint16Array;
  count = 0;
  spawned = 0;
  skipped = 0;

  constructor(readonly capacity = MAX_PARTICLES) {
    this.x = new Float32Array(capacity);
    this.y = new Float32Array(capacity);
    this.vx = new Float32Array(capacity);
    this.vy = new Float32Array(capacity);
    this.age = new Float32Array(capacity);
    this.life = new Float32Array(capacity);
    this.size = new Float32Array(capacity);
    this.grav = new Float32Array(capacity);
    this.color = new Uint16Array(capacity);
  }

  get free(): number {
    return this.capacity - this.count;
  }

  /** Adds one particle; false (and counted as skipped) when the pool is full. */
  spawn(x: number, y: number, vx: number, vy: number, life: number, size: number, grav: number, color: number): boolean {
    if (this.count >= this.capacity) {
      this.skipped++;
      return false;
    }
    const i = this.count++;
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.age[i] = 0;
    this.life[i] = life;
    this.size[i] = size;
    this.grav[i] = grav;
    this.color[i] = color;
    this.spawned++;
    return true;
  }

  /** Advances `dt` real seconds: gravity, motion, expiry. */
  update(dt: number): void {
    let i = 0;
    while (i < this.count) {
      const a = this.age[i]! + dt;
      if (a >= this.life[i]!) {
        this.removeAt(i);
        continue;
      }
      this.age[i] = a;
      const vy = this.vy[i]! + this.grav[i]! * dt;
      this.vy[i] = vy;
      this.x[i] = this.x[i]! + this.vx[i]! * dt;
      this.y[i] = this.y[i]! + vy * dt;
      i++;
    }
  }

  clear(): void {
    this.count = 0;
  }

  private removeAt(i: number): void {
    const j = --this.count;
    if (i === j) return;
    this.x[i] = this.x[j]!;
    this.y[i] = this.y[j]!;
    this.vx[i] = this.vx[j]!;
    this.vy[i] = this.vy[j]!;
    this.age[i] = this.age[j]!;
    this.life[i] = this.life[j]!;
    this.size[i] = this.size[j]!;
    this.grav[i] = this.grav[j]!;
    this.color[i] = this.color[j]!;
  }
}

/** Opacity at age/life: full for the first half, then linear to 0. */
export function particleAlpha(age: number, life: number): number {
  const t = life > 0 ? age / life : 1;
  if (t <= 0.5) return 1;
  if (t >= 1) return 0;
  return 2 * (1 - t);
}
