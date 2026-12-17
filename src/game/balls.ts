import { MAX_BALLS } from '../config/balance';
import { DEG, type Direction } from './direction';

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
  /** Class id (CLS_BASIC / CLS_HEAVY). */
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
  }

  clear(): void {
    this.count = 0;
  }

  /** Adds a ball at (x, y) moving in direction d; returns its index, or −1 if full. */
  add(cls: number, x: number, y: number, d: Direction): number {
    if (this.count >= this.capacity) return -1;
    const i = this.count++;
    this.cls[i] = cls;
    this.place(i, x, y, d);
    this.nudges[i] = 0;
    return i;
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
  }

  setAngle(i: number, angleDeg: number): void {
    this.angle[i] = angleDeg;
    this.cos[i] = Math.cos(angleDeg * DEG);
    this.sin[i] = Math.sin(angleDeg * DEG);
  }
}
