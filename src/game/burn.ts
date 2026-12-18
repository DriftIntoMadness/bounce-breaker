import { BURN_TICK_S, BURN_TICKS } from '../config/balance';
import type { Board } from './board';
import { HIT_KIND_BURN } from './physics';

/** What a burn tick hits (the Game). */
export interface BurnSink {
  hitCell(i: number, damage: number, kind: number): number;
}

/**
 * Burning pixels (phase 4, Burning ball): a hit pixel burns for BURN_TICKS
 * ticks, one every BURN_TICK_S game seconds (the first BURN_TICK_S after it
 * caught fire), each dealing its tick damage with kind HIT_KIND_BURN. A re-hit
 * while burning refreshes the ticks left and takes the new tick damage but
 * keeps the running timer (no stacking, and constant re-hits cannot delay the
 * ticks). Burns are not saved. Allocation-free after construction.
 *
 * Renderer: `left[i]` > 0 = cell i of the current board is burning (ticks left),
 * for i < board.width × board.height.
 */
export class BurnField {
  /** Ticks left per cell (0 = not burning). */
  readonly left: Uint8Array;
  /** Damage per tick per cell. */
  readonly dmg: Float64Array;
  /** Game seconds to the next tick per cell. */
  readonly timer: Float64Array;
  /** Burning cells (first `count`). */
  readonly list: Int32Array;
  count = 0;

  constructor(capacity: number) {
    this.left = new Uint8Array(capacity);
    this.dmg = new Float64Array(capacity);
    this.timer = new Float64Array(capacity);
    this.list = new Int32Array(capacity);
  }

  /** Puts every fire out (run start, map change). */
  clear(): void {
    for (let k = 0; k < this.count; k++) this.left[this.list[k]!] = 0;
    this.count = 0;
  }

  /** Cell i catches fire (or its burn is refreshed) with `tickDamage` per tick. */
  ignite(i: number, tickDamage: number): void {
    if (i < 0 || i >= this.left.length || !(tickDamage > 0)) return;
    if (this.left[i] === 0) {
      this.list[this.count++] = i;
      this.timer[i] = BURN_TICK_S;
    }
    this.left[i] = BURN_TICKS;
    this.dmg[i] = tickDamage;
  }

  /** Advances every burn by dt game seconds; ticks hit through `sink`. Burns on broken pixels go out. */
  step(board: Board, sink: BurnSink, dt: number): void {
    const hp = board.hp;
    for (let k = this.count - 1; k >= 0; k--) {
      const i = this.list[k]!;
      if (hp[i]! > 0) {
        let t = this.timer[i]! - dt;
        if (t <= 1e-9) {
          t += BURN_TICK_S;
          this.left[i] = this.left[i]! - 1;
          sink.hitCell(i, this.dmg[i]!, HIT_KIND_BURN);
        }
        this.timer[i] = t;
        if (this.left[i]! > 0 && hp[i]! > 0) continue;
      }
      // Out: swap-remove (the moved entry was already processed this step).
      this.left[i] = 0;
      this.list[k] = this.list[--this.count]!;
    }
  }
}
