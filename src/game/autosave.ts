import { AUTOSAVE_INTERVAL_S, SAVE_AFTER_PURCHASE_S } from '../config/balance';

/**
 * When to write the save (real time, ms). Rules from the spec:
 * within 1 s after a purchase or rebuild, every 10 s, and never more than
 * one write per second. The app calls `due(now)` each frame and, when it
 * returns true, writes the save and calls `noteSaved(now)`.
 * Saves on page hide are the app's call (write and then `noteSaved`).
 */
export class AutosaveScheduler {
  private lastWrite: number;
  private pending = false;

  constructor(nowMs: number) {
    this.lastWrite = nowMs;
  }

  /** A ball or node was bought, or the picture was rebuilt: save within 1 s. */
  request(): void {
    this.pending = true;
  }

  /** True if a save should be written now. */
  due(nowMs: number): boolean {
    const since = nowMs - this.lastWrite;
    if (since < SAVE_AFTER_PURCHASE_S * 1000) return false;
    return this.pending || since >= AUTOSAVE_INTERVAL_S * 1000;
  }

  noteSaved(nowMs: number): void {
    this.lastWrite = nowMs;
    this.pending = false;
  }

  /** Ms timestamp of the last write (or of construction). */
  get lastWriteMs(): number {
    return this.lastWrite;
  }
}
