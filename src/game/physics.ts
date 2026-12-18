import { HP_EPSILON, MAX_SUBSTEP_CELLS, STALL_BOUNCES, STEP_HZ } from '../config/balance';
import type { BallPool } from './balls';
import type { Board } from './board';
import { nudgeAngle, RESCUE_ANGLE_DEG } from './direction';

/** Game seconds per fixed step. */
export const STEP_S = 1 / STEP_HZ;

/** Flags returned by HitSink.hitCell. */
export const HIT_DAMAGED = 1;
export const HIT_BROKE = 2;

/** Receives pixel hits from the physics (the Game applies damage, coins, flash, clear). */
export interface HitSink {
  /** Damage pixel cell i (which has HP > 0) by a ball of class `cls`. Returns HIT_DAMAGED / HIT_BROKE flags. */
  hitCell(i: number, damage: number, cls: number): number;
  /** A ball was found overlapping a solid cell at the start of a step and moved to the start cell. */
  onRescue(): void;
  /** Ball i lost its last ball HP at (x, y) this sub-step; it is removed after the step. */
  onBallBroken(i: number, x: number, y: number, cls: number): void;
}

/** Per-class stats the physics needs, indexed by class id. Owned and updated by the Game. */
export interface ClassStats {
  speed: Float64Array;
  damage: Float64Array;
  half: Float64Array;
  /** 1 = plows through pixels it breaks (Heavy). */
  plows: Uint8Array;
  /** Ball HP lost per blocked sub-step before the class factor (1, or 0 when balls do not wear: ?wear=0). */
  wear: number;
  /** Per-class wear factor (Basic 1, Heavy HEAVY_WEAR_MULT): HP lost per blocked sub-step = wear × this. */
  wearMult: Float64Array;
}

// Scratch state for one sub-step (module-level so nothing allocates).
let damaged = false;

/**
 * Hits every solid cell overlapped by the box (x, y, h), once each.
 * Returns true only if every blocking cell was a pixel and every one broke
 * (so a plowing ball may continue). The frame never breaks.
 */
function hitBox(board: Board, sink: HitSink, x: number, y: number, h: number, damage: number, cls: number): boolean {
  const c0 = Math.floor(x - h);
  const c1 = Math.ceil(x + h) - 1;
  const r0 = Math.floor(y - h);
  const r1 = Math.ceil(y + h) - 1;
  const w = board.width;
  const hgt = board.height;
  const hp = board.hp;
  let allBroke = true;
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      if (c < 0 || r < 0 || c >= w || r >= hgt) {
        allBroke = false; // frame
        continue;
      }
      const i = r * w + c;
      if (!(hp[i]! > 0)) continue;
      const f = sink.hitCell(i, damage, cls);
      if ((f & HIT_DAMAGED) !== 0) damaged = true;
      if ((f & HIT_BROKE) === 0) allBroke = false;
    }
  }
  return allBroke;
}

/**
 * Advances every ball by one fixed step (spec "Ball movement"):
 * sub-steps of at most MAX_SUBSTEP_CELLS, box collision against pixels and
 * the frame, exact mirror bounces per blocked axis, exact-corner double flip,
 * heavy plow, stall nudge. Allocation-free.
 */
export function stepBalls(pool: BallPool, board: Board, stats: ClassStats, sink: HitSink): void {
  const n = pool.count;
  for (let b = 0; b < n; b++) {
    const cls = pool.cls[b]!;
    const h = stats.half[cls]!;
    let x = pool.x[b]!;
    let y = pool.y[b]!;
    // Safety net: should never happen (positions only ever change to free spots).
    // NaN/Infinity would slip past overlapsSolid (every comparison is false), so check them too.
    const badVel = !Number.isFinite(pool.sx[b]! * pool.cos[b]!) || !Number.isFinite(pool.sy[b]! * pool.sin[b]!);
    if (badVel || !Number.isFinite(x) || !Number.isFinite(y) || board.overlapsSolid(x, y, h)) {
      x = board.startX;
      y = board.startY;
      if (badVel) {
        // Default launch direction; the speed always comes from the class stats.
        pool.sx[b] = 1;
        pool.sy[b] = -1;
        pool.setAngle(b, RESCUE_ANGLE_DEG);
      }
      sink.onRescue();
    }
    pool.prevX[b] = x;
    pool.prevY[b] = y;
    const dist = stats.speed[cls]! * STEP_S;
    const subs = Math.max(1, Math.ceil(dist / MAX_SUBSTEP_CELLS - 1e-9));
    const len = dist / subs;
    const damage = stats.damage[cls]!;
    const plows = stats.plows[cls] === 1;
    let sx = pool.sx[b]!;
    let sy = pool.sy[b]!;
    for (let s = 0; s < subs; s++) {
      const nx = x + sx * pool.cos[b]! * len;
      const ny = y + sy * pool.sin[b]! * len;
      if (!board.overlapsSolid(nx, ny, h)) {
        x = nx;
        y = ny;
        continue;
      }
      damaged = false;
      // Wear: every blocked sub-step (bounce on any axis, corner, or a heavy plow) costs wear × the class factor.
      const hpLeft = pool.hp[b]! - stats.wear * stats.wearMult[cls]!;
      pool.hp[b] = hpLeft;
      const bx = board.overlapsSolid(nx, y, h);
      const by = board.overlapsSolid(x, ny, h);
      let flipX = false;
      let flipY = false;
      if (bx && !(hitBox(board, sink, nx, y, h, damage, cls) && plows)) flipX = true;
      if (by && !(hitBox(board, sink, x, ny, h, damage, cls) && plows)) flipY = true;
      if (!bx && !by && !(hitBox(board, sink, nx, ny, h, damage, cls) && plows)) {
        // Exact corner: only the diagonal cell blocks. Go straight back.
        flipX = true;
        flipY = true;
      }
      let tx = flipX ? x : nx;
      let ty = flipY ? y : ny;
      if (!flipX && !flipY && board.overlapsSolid(tx, ty, h)) {
        // Only after a heavy plow: a diagonal cell still blocks the full move.
        if (!(hitBox(board, sink, tx, ty, h, damage, cls) && plows)) {
          // Flip an axis the ball did not plow through (a plowed axis is never flipped):
          // plowed y only → flip x; plowed x only (or both) → flip y.
          const keepY = by && !bx;
          if (!keepY && !board.overlapsSolid(nx, y, h)) {
            ty = y;
            flipY = true;
          } else if (!board.overlapsSolid(x, ny, h)) {
            tx = x;
            flipX = true;
          } else {
            tx = x;
            ty = y;
            flipX = true;
            flipY = true;
          }
        }
      }
      x = tx;
      y = ty;
      if (flipX) sx = -sx;
      if (flipY) sy = -sy;
      if (hpLeft <= 0) {
        // Broken at the end of this sub-step (the hit that took the last point still dealt its damage).
        pool.hp[b] = 0;
        pool.markBroken(b);
        sink.onBallBroken(b, x, y, cls);
        break;
      }
      if (damaged) {
        pool.stall[b] = 0;
      } else if (flipX || flipY) {
        const st = pool.stall[b]! + 1;
        if (st >= STALL_BOUNCES) {
          pool.setAngle(b, nudgeAngle(pool.angle[b]!));
          pool.nudges[b] = pool.nudges[b]! + 1;
          pool.stall[b] = 0;
        } else {
          pool.stall[b] = st;
        }
      }
    }
    pool.x[b] = x;
    pool.y[b] = y;
    pool.sx[b] = sx;
    pool.sy[b] = sy;
  }
  pool.removeBroken();
}

/** True if `removed` HP counts as damage for the stall counter. */
export function countsAsDamage(removed: number): boolean {
  return removed >= HP_EPSILON;
}
