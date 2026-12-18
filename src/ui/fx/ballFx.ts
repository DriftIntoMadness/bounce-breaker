/** Squash lasts this many real seconds after a bounce. */
export const SQUASH_S = 0.09;
/** Squash at the moment of the bounce: the ball is this much narrower along the bounce axis… */
export const SQUASH_IN = 0.3;
/** …and this much wider across it. */
export const SQUASH_OUT = 0.2;
/** Trail: the distance a ball covers in this many real seconds, at most TRAIL_MAX cells. */
export const TRAIL_S = 0.06;
export const TRAIL_MAX = 2.2;

/** Squash strength in [0, 1] at `age` real seconds after a bounce (1 at the bounce, 0 after SQUASH_S). */
export function squashK(age: number): number {
  if (!(age >= 0) || age >= SQUASH_S) return 0;
  return 1 - age / SQUASH_S;
}

/**
 * Trail length in cells: game speed (cells per game second) × auto speed ×
 * TRAIL_S, capped, and shortened right after a bounce so it never points
 * back through the wall it just left.
 */
export function trailLength(speed: number, autoSpeed: number, sinceBounce: number): number {
  let len = speed * autoSpeed * TRAIL_S;
  if (len > TRAIL_MAX) len = TRAIL_MAX;
  const real = sinceBounce >= 0 ? sinceBounce : 0;
  if (real < TRAIL_S) len *= real / TRAIL_S;
  return len > 0 ? len : 0;
}

/**
 * Bounce detection per ball slot from the direction signs (sx, sy): a sign
 * flip is a bounce. Stores the real time and axis (0 = x flipped, so the
 * ball squashes horizontally; 1 = y). When the ball list changed shape
 * (balls added, removed or broken) call with `resync` true: slots are
 * re-read without bounces, so shifted indices never fake one.
 * Fixed typed arrays; allocation-free.
 */
export class BounceTracker {
  readonly sx: Int8Array;
  readonly sy: Int8Array;
  /** Real time of the last bounce (−∞ when none). */
  readonly at: Float64Array;
  readonly axis: Uint8Array;
  /** Bounces seen in total (tests). */
  bounces = 0;
  private count = 0;

  constructor(capacity: number) {
    this.sx = new Int8Array(capacity);
    this.sy = new Int8Array(capacity);
    this.at = new Float64Array(capacity).fill(-Infinity);
    this.axis = new Uint8Array(capacity);
  }

  update(count: number, sx: ArrayLike<number>, sy: ArrayLike<number>, now: number, resync: boolean): void {
    const n = count < this.sx.length ? count : this.sx.length;
    const fresh = resync || n !== this.count;
    for (let i = 0; i < n; i++) {
      const a = sx[i]! < 0 ? -1 : 1;
      const b = sy[i]! < 0 ? -1 : 1;
      if (fresh) {
        if (i >= this.count || resync) this.at[i] = -Infinity;
      } else if (a !== this.sx[i] || b !== this.sy[i]) {
        this.at[i] = now;
        this.axis[i] = a !== this.sx[i] ? 0 : 1;
        this.bounces++;
      }
      this.sx[i] = a;
      this.sy[i] = b;
    }
    this.count = n;
  }
}
