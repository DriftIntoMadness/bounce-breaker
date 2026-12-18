/**
 * Combo counter (phase 3, owner's call: look and sound only, no coins).
 * Pixel breaks (from `game.coinFx`, so the collapse is excluded) within
 * `COMBO_WINDOW_S` of each other build a chain; it resets once that long
 * passes without a break. Times are game seconds (`coinFx.time`), so the
 * chain follows the game and pausing never breaks it.
 */

/** Max gap between two breaks of one combo (game seconds). */
export const COMBO_WINDOW_S = 0.5;

/** The n-th milestone (0-based): 5, 10, 25, 50, 100, 250, 500, 1000, 2500, … */
export function comboMilestone(k: number): number {
  const base = k % 3 === 0 ? 5 : k % 3 === 1 ? 10 : 25;
  return base * 10 ** Math.floor(k / 3);
}

/** Reads breaks from a coinFx-like ring buffer and tracks the chain. Allocation-free. */
export class ComboTracker {
  /** Breaks in the current chain (0 = none). */
  count = 0;
  /** Longest chain since the tracker was made or reset. */
  best = 0;
  /** Milestone index the chain reaches next (comboMilestone(next)). */
  private next = 0;
  /** Game time of the last break of the chain. */
  private last = -1e9;
  /** Highest milestone crossed since the last `takeMilestone()` (0 = none). */
  private pending = 0;
  /** Milestone index of `pending` (for the rising pitch). */
  private pendingIndex = -1;
  /** Milestones reached so far (tests). */
  milestones = 0;
  /** coinFx writes already read. */
  private head = -1;

  /** One break at game time `t`. */
  add(t: number): void {
    if (this.count > 0 && t - this.last > COMBO_WINDOW_S) this.endChain();
    this.count++;
    this.last = t;
    if (this.count > this.best) this.best = this.count;
    while (this.count >= comboMilestone(this.next)) {
      this.pending = comboMilestone(this.next);
      this.pendingIndex = this.next;
      this.next++;
      this.milestones++;
    }
  }

  /** Ends the chain once `now` (game time) is past the window. Returns true if a chain just ended. */
  tick(now: number): boolean {
    if (this.count > 0 && now - this.last > COMBO_WINDOW_S) {
      this.endChain();
      return true;
    }
    return false;
  }

  /**
   * Reads new entries of a coin pop-up ring buffer (`head` counts writes; slot `k % capacity`).
   * The first call only syncs to the current head. If more than `capacity` entries arrived,
   * the missing ones count at the oldest time still in the buffer.
   */
  read(fx: { readonly head: number; readonly time: ArrayLike<number> }, capacity: number): void {
    const head = fx.head;
    if (this.head < 0 || head < this.head) {
      this.head = head;
      return;
    }
    let from = this.head;
    if (head - from > capacity) {
      const t = fx.time[(head - capacity) % capacity]!;
      for (; from < head - capacity; from++) this.add(t);
    }
    for (; from < head; from++) this.add(fx.time[from % capacity]!);
    this.head = head;
  }

  /** The highest milestone crossed since the last call (0 = none), and clears it. */
  takeMilestone(): number {
    const m = this.pending;
    this.pending = 0;
    return m;
  }

  /** Index (0-based) of the milestone last returned by `takeMilestone` or pending. */
  get milestoneIndex(): number {
    return this.pendingIndex;
  }

  private endChain(): void {
    this.count = 0;
    this.next = 0;
  }

  /** Forget the chain (new run, reset). Keeps the buffer position. */
  clear(): void {
    this.endChain();
    this.pending = 0;
    this.last = -1e9;
  }

  /** Forget everything incl. the buffer position (the next `read` resyncs). */
  resync(): void {
    this.clear();
    this.head = -1;
  }
}
