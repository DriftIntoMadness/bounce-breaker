import { MAX_BALLS } from '../config/balance';
import { DEG, type Direction } from './direction';

/** Drill memory slots per ball (a box overlaps at most 4 cells; 8 covers cells left behind on a straight line). */
export const DRILL_MEM = 8;

/**
 * All balls, stored in preallocated typed arrays (structure of arrays) so the
 * physics step never allocates. Index = purchase order (0-based).
 *
 * Velocity is not stored: it is sx × cos(angle) × classSpeed,
 * sy × sin(angle) × classSpeed, so speed upgrades apply instantly and speed
 * stays exact. Positions are ball centres in grid units.
 */
export class BallPool {
  readonly capacity: number;
  count = 0;
  /** Class id (economy.ts CLS_*, index into BALL_CLASSES). */
  readonly cls: Uint8Array;
  readonly x: Float64Array;
  readonly y: Float64Array;
  /** Position at the start of the last step, for render interpolation. */
  readonly prevX: Float64Array;
  readonly prevY: Float64Array;
  /** Direction signs, +1 or −1 (y down: −1 = up). */
  readonly sx: Float64Array;
  readonly sy: Float64Array;
  /** Angle from horizontal (degrees, 10..80) and its |cos| / |sin|. */
  readonly angle: Float64Array;
  readonly cos: Float64Array;
  readonly sin: Float64Array;
  /** Bounces since this ball last damaged a pixel. */
  readonly stall: Int32Array;
  /** Stall nudges this ball has had (for tests). */
  readonly nudges: Int32Array;
  /** Ball HP left (bounces); the ball breaks at 0 (phase 2c wear). */
  readonly hp: Float32Array;
  /** Per-ball speed factor on top of the class speed (Bouncy: grows per bounce up to its cap; 1 otherwise). */
  readonly speedMult: Float32Array;
  /** Splitter: pixel breaks since its last mini. */
  readonly splitCount: Int32Array;
  /** Drill: pixels it may still pass through; mode 0 normal, 1 drilling (inside pixels), 2 backing out (ghost until free). */
  readonly drillLeft: Int32Array;
  readonly drillMode: Uint8Array;
  /** Drill: the last DRILL_MEM cells it damaged while drilling (ring, −1 = empty), so each is hit once per pass. */
  readonly drillMem: Int32Array;
  readonly drillHead: Uint8Array;
  /** Seeker: current target point (grid units; NaN = none). */
  readonly tx: Float32Array;
  readonly ty: Float32Array;
  /** 1 = broken this step, removed by removeBroken(). */
  readonly broken: Uint8Array;
  /** How many balls are marked broken. */
  brokenCount = 0;

  constructor(capacity = MAX_BALLS) {
    this.capacity = capacity;
    this.cls = new Uint8Array(capacity);
    this.x = new Float64Array(capacity);
    this.y = new Float64Array(capacity);
    this.prevX = new Float64Array(capacity);
    this.prevY = new Float64Array(capacity);
    this.sx = new Float64Array(capacity);
    this.sy = new Float64Array(capacity);
    this.angle = new Float64Array(capacity);
    this.cos = new Float64Array(capacity);
    this.sin = new Float64Array(capacity);
    this.stall = new Int32Array(capacity);
    this.nudges = new Int32Array(capacity);
    this.hp = new Float32Array(capacity);
    this.broken = new Uint8Array(capacity);
    this.speedMult = new Float32Array(capacity);
    this.splitCount = new Int32Array(capacity);
    this.drillLeft = new Int32Array(capacity);
    this.drillMode = new Uint8Array(capacity);
    this.drillMem = new Int32Array(capacity * DRILL_MEM);
    this.drillHead = new Uint8Array(capacity);
    this.tx = new Float32Array(capacity);
    this.ty = new Float32Array(capacity);
  }

  /** Forgets the drill memory of ball i. */
  clearDrillMem(i: number): void {
    this.drillMem.fill(-1, i * DRILL_MEM, i * DRILL_MEM + DRILL_MEM);
    this.drillHead[i] = 0;
  }

  clear(): void {
    this.count = 0;
    this.brokenCount = 0;
  }

  /** Adds a ball at (x, y) moving in direction d with `hp` ball HP; returns its index, or −1 if full. */
  add(cls: number, x: number, y: number, d: Direction, hp = 1): number {
    if (this.count >= this.capacity) return -1;
    const i = this.count++;
    this.cls[i] = cls;
    this.place(i, x, y, d);
    this.nudges[i] = 0;
    this.hp[i] = hp;
    this.speedMult[i] = 1;
    this.splitCount[i] = 0;
    this.drillLeft[i] = 0;
    this.drillMode[i] = 0;
    this.clearDrillMem(i);
    this.tx[i] = NaN;
    this.ty[i] = NaN;
    this.broken[i] = 0;
    return i;
  }

  /** Marks ball i as broken (removed by the next removeBroken()). */
  markBroken(i: number): void {
    if (this.broken[i] === 0) {
      this.broken[i] = 1;
      this.brokenCount++;
    }
  }

  /** Removes every ball marked broken, keeping the others in order. Allocation-free. */
  removeBroken(): void {
    if (this.brokenCount === 0) return;
    let w = 0;
    for (let r = 0; r < this.count; r++) {
      if (this.broken[r] === 1) {
        this.broken[r] = 0;
        continue;
      }
      if (w !== r) {
        this.cls[w] = this.cls[r]!;
        this.x[w] = this.x[r]!;
        this.y[w] = this.y[r]!;
        this.prevX[w] = this.prevX[r]!;
        this.prevY[w] = this.prevY[r]!;
        this.sx[w] = this.sx[r]!;
        this.sy[w] = this.sy[r]!;
        this.angle[w] = this.angle[r]!;
        this.cos[w] = this.cos[r]!;
        this.sin[w] = this.sin[r]!;
        this.stall[w] = this.stall[r]!;
        this.nudges[w] = this.nudges[r]!;
        this.hp[w] = this.hp[r]!;
        this.speedMult[w] = this.speedMult[r]!;
        this.splitCount[w] = this.splitCount[r]!;
        this.drillLeft[w] = this.drillLeft[r]!;
        this.drillMode[w] = this.drillMode[r]!;
        this.drillMem.copyWithin(w * DRILL_MEM, r * DRILL_MEM, r * DRILL_MEM + DRILL_MEM);
        this.drillHead[w] = this.drillHead[r]!;
        this.tx[w] = this.tx[r]!;
        this.ty[w] = this.ty[r]!;
      }
      w++;
    }
    this.count = w;
    this.brokenCount = 0;
  }

  /** Moves ball i to (x, y) with direction d, resetting its stall counter and interpolation. */
  place(i: number, x: number, y: number, d: Direction): void {
    this.x[i] = x;
    this.y[i] = y;
    this.prevX[i] = x;
    this.prevY[i] = y;
    this.sx[i] = d.sx;
    this.sy[i] = d.sy;
    this.setAngle(i, d.angleDeg);
    this.stall[i] = 0;
    this.drillMode[i] = 0;
  }

  setAngle(i: number, angleDeg: number): void {
    this.angle[i] = angleDeg;
    this.cos[i] = Math.cos(angleDeg * DEG);
    this.sin[i] = Math.sin(angleDeg * DEG);
  }
}
