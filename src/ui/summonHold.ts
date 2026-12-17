import { HOLD_REPEAT_DELAY_S, HOLD_REPEAT_INTERVAL_S } from '../config/balance';

/**
 * Hold-to-repeat timing for the Summon button (real time, ms): the press
 * itself is one attempt; if the same pointer is still down after
 * HOLD_REPEAT_DELAY_S another attempt happens, then one every
 * HOLD_REPEAT_INTERVAL_S. A second pointer while holding is ignored (two
 * fingers = one hold). At most one repeat per frame; time lost to a slow
 * frame is not caught up.
 */
export class SummonHold {
  /** Pointer holding the button, or −1. */
  pointerId = -1;
  private nextMs = 0;

  get holding(): boolean {
    return this.pointerId !== -1;
  }

  /** pointerdown on the button. Returns true if this press is an attempt (false while another pointer holds). */
  press(pointerId: number, nowMs: number): boolean {
    if (this.pointerId !== -1) return false;
    this.pointerId = pointerId;
    this.nextMs = nowMs + HOLD_REPEAT_DELAY_S * 1000;
    return true;
  }

  /** pointerup / pointercancel / pointer left the button. */
  release(pointerId: number): void {
    if (pointerId === this.pointerId) this.pointerId = -1;
  }

  cancel(): void {
    this.pointerId = -1;
  }

  /** Called every frame: true when a repeat attempt is due now. */
  due(nowMs: number): boolean {
    if (this.pointerId === -1 || nowMs < this.nextMs) return false;
    const step = HOLD_REPEAT_INTERVAL_S * 1000;
    this.nextMs += step;
    if (this.nextMs <= nowMs) this.nextMs = nowMs + step; // far behind (hidden tab): no burst
    return true;
  }
}
