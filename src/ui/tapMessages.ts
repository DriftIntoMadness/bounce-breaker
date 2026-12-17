import { TAP_MESSAGE_S } from '../config/balance';

/**
 * Most tap messages on screen at once. One: rapid taps would otherwise stack
 * into unreadable overlapping text, so a new message replaces the old one.
 */
export const MAX_TAP_MESSAGES = 1;

/**
 * "Need <price>" / "Max balls" / "Ready in Ns" message shown above the
 * Summon or Bomb button for TAP_MESSAGE_S real seconds. A new message replaces the visible one (new
 * text and position) and restarts its timer. Fixed-size arrays (read by the
 * renderer): no allocations per frame (the text string is made once, at tap time).
 */
export class TapMessages {
  /** Message rect top-left, CSS px. */
  readonly x = new Float64Array(MAX_TAP_MESSAGES);
  readonly y = new Float64Array(MAX_TAP_MESSAGES);
  /** Message rect size, CSS px. */
  w = 0;
  h = 0;
  /** Real seconds left; ≤ 0 = slot free. */
  readonly left = new Float64Array(MAX_TAP_MESSAGES);
  readonly text: string[] = new Array<string>(MAX_TAP_MESSAGES).fill('');

  add(text: string, x: number, y: number, w = 0, h = 0): void {
    this.x[0] = x;
    this.y[0] = y;
    this.w = w;
    this.h = h;
    this.left[0] = TAP_MESSAGE_S;
    this.text[0] = text;
  }

  /** Advances real time. */
  update(dtSeconds: number): void {
    for (let i = 0; i < MAX_TAP_MESSAGES; i++) if (this.left[i]! > 0) this.left[i] = this.left[i]! - dtSeconds;
  }

  /** Text of the visible message, or ''. */
  get latestText(): string {
    return this.left[0]! > 0 ? this.text[0]! : '';
  }

  clear(): void {
    this.left.fill(0);
  }
}
