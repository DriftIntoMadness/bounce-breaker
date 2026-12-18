/** A game ring buffer as the effects read it: entries 0..head-1 were written, slot n % capacity. */
export interface RingView {
  readonly head: number;
}

/**
 * Reads the new entries of a game ring buffer once each. `take` returns the
 * first new entry number (read entries from..head-1, slot n % capacity):
 * after a game reset (head went back) it starts over from the new head with
 * no entries; when more than `capacity` entries were written since the last
 * read, only the last `capacity` (the ones not overwritten) are returned.
 * The first call only syncs (no entries), so effects never replay a buffer
 * left over from before the renderer existed. Allocation-free.
 */
export class RingCursor {
  private last = -1;

  take(head: number, capacity: number): number {
    const last = this.last;
    this.last = head;
    if (last < 0 || head < last) return head;
    return head - last > capacity ? head - capacity : last;
  }

  /** Forget the position: the next take() only syncs. */
  reset(): void {
    this.last = -1;
  }
}
