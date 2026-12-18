/**
 * Skin particles: a fixed, capped pool (typed arrays, no allocation after
 * construction). Positions in cells, real-time seconds. Live particles are
 * packed in 0..count-1; dead ones are swap-removed. Headless (tested in
 * pool.test.ts); SkinRenderer draws them from pre-rendered stamps.
 */

/** Default skin particle cap (the game's own particles are capped separately; total stays ~600 with SKIN_PARTICLES ≤ 200). */
export const SKIN_PARTICLES = 200;

export class SkinParticles {
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly vx: Float32Array;
  readonly vy: Float32Array;
  /** Downward acceleration, cells/s². */
  readonly g: Float32Array;
  readonly age: Float32Array;
  readonly life: Float32Array;
  /** Stamp index (SkinRenderer's stamp list). */
  readonly stamp: Uint16Array;
  count = 0;
  spawned = 0;
  /** Spawns refused because the pool was full. */
  dropped = 0;

  constructor(readonly capacity = SKIN_PARTICLES) {
    this.x = new Float32Array(capacity);
    this.y = new Float32Array(capacity);
    this.vx = new Float32Array(capacity);
    this.vy = new Float32Array(capacity);
    this.g = new Float32Array(capacity);
    this.age = new Float32Array(capacity);
    this.life = new Float32Array(capacity);
    this.stamp = new Uint16Array(capacity);
  }

  get free(): number {
    return this.capacity - this.count;
  }

  /** Adds one particle; false (counted in `dropped`) when the pool is full or life ≤ 0. */
  spawn(x: number, y: number, vx: number, vy: number, g: number, life: number, stamp: number): boolean {
    if (this.count >= this.capacity) {
      this.dropped++;
      return false;
    }
    if (!(life > 0)) return false;
    const i = this.count++;
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.g[i] = g;
    this.age[i] = 0;
    this.life[i] = life;
    this.stamp[i] = stamp;
    this.spawned++;
    return true;
  }

  /** Moves every particle by `dt` seconds and removes the expired ones. */
  update(dt: number): void {
    if (!(dt > 0)) return;
    let i = 0;
    while (i < this.count) {
      const a = this.age[i]! + dt;
      if (a >= this.life[i]!) {
        this.kill(i);
        continue;
      }
      this.age[i] = a;
      this.vy[i] = this.vy[i]! + this.g[i]! * dt;
      this.x[i] = this.x[i]! + this.vx[i]! * dt;
      this.y[i] = this.y[i]! + this.vy[i]! * dt;
      i++;
    }
  }

  clear(): void {
    this.count = 0;
  }

  private kill(i: number): void {
    const j = --this.count;
    if (i === j) return;
    this.x[i] = this.x[j]!;
    this.y[i] = this.y[j]!;
    this.vx[i] = this.vx[j]!;
    this.vy[i] = this.vy[j]!;
    this.g[i] = this.g[j]!;
    this.age[i] = this.age[j]!;
    this.life[i] = this.life[j]!;
    this.stamp[i] = this.stamp[j]!;
  }
}
