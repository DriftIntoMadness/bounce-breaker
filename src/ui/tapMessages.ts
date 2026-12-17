import { TAP_MESSAGE_S } from '../config/balance';

/** Most tap messages on screen at once; the oldest is replaced when full. */
export const MAX_TAP_MESSAGES = 8;

/**
 * "Need <price>" / "Max balls" messages shown at the tap point for
 * TAP_MESSAGE_S real seconds. Fixed-size pool: no allocations per frame
 * (the text string is made once, at tap time).
 */
export class TapMessages {
  /** Tap point, CSS px. */
  readonly x = new Float64Array(MAX_TAP_MESSAGES);
  readonly y = new Float64Array(MAX_TAP_MESSAGES);
  /** Real seconds left; ≤ 0 = slot free. */
  readonly left = new Float64Array(MAX_TAP_MESSAGES);
  readonly text: string[] = new Array<string>(MAX_TAP_MESSAGES).fill('');
  /** Slot of the newest message, −1 if none. */
  private newest = -1;

  add(text: string, x: number, y: number): void {
    let slot = -1;
    let oldest = 0;
    for (let i = 0; i < MAX_TAP_MESSAGES; i++) {
      if (this.left[i]! <= 0) {
        slot = i;
        break;
      }
      if (this.left[i]! < this.left[oldest]!) oldest = i;
    }
    if (slot < 0) slot = oldest;
    this.x[slot] = x;
    this.y[slot] = y;
    this.left[slot] = TAP_MESSAGE_S;
    this.text[slot] = text;
    this.newest = slot;
  }

  /** Advances real time. */
  update(dtSeconds: number): void {
    for (let i = 0; i < MAX_TAP_MESSAGES; i++) if (this.left[i]! > 0) this.left[i] = this.left[i]! - dtSeconds;
  }

  /** Text of the newest visible message, or ''. */
  get latestText(): string {
    const i = this.newest;
    return i >= 0 && this.left[i]! > 0 ? this.text[i]! : '';
  }

  clear(): void {
    this.left.fill(0);
    this.newest = -1;
  }
}
