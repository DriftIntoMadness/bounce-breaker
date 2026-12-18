import {
  HP_EPSILON,
  MAX_SUBSTEP_CELLS,
  MIN_AXIS_ANGLE_DEG,
  SEEKER_RETARGET_S,
  SEEKER_SEARCH_RADIUS,
  SEEKER_STEER_EVERY_STEPS,
  STALL_BOUNCES,
  STEP_HZ,
} from '../config/balance';
import { DRILL_MEM, type BallPool } from './balls';
import type { Board } from './board';
import { DEG, nudgeAngle, RESCUE_ANGLE_DEG } from './direction';

/** Game seconds per fixed step. */
export const STEP_S = 1 / STEP_HZ;

/** Flags returned by HitSink.hitCell. */
export const HIT_DAMAGED = 1;
export const HIT_BROKE = 2;

/**
 * Hit kinds passed to HitSink.hitCell / BombSink.hitCell: a ball class id
 * (0..15, BALL_CLASSES) for a direct ball hit, or one of these. Only ball
 * kinds (< HIT_KIND_BOMB) count as ball hits (events.hits, crits).
 */
export const HIT_KIND_BOMB = 16;
/** A burn tick (Burning ball). */
export const HIT_KIND_BURN = 17;
/** Explosive ball splash on a cell around the hit one. */
export const HIT_KIND_SPLASH = 18;
/** True for a direct ball hit (kind = class id). */
export function isBallKind(kind: number): boolean {
  return kind < HIT_KIND_BOMB;
}

/** Receives pixel hits from the physics (the Game applies damage, coins, flash, clear). */
export interface HitSink {
  /** Damage pixel cell i (which has HP > 0); kind = ball class id or HIT_KIND_*. Returns HIT_DAMAGED / HIT_BROKE flags. */
  hitCell(i: number, damage: number, kind: number): number;
  /** A Burning ball hit pixel i (still alive): it burns, `tickDamage` per tick (refresh, no stacking). */
  ignite(i: number, tickDamage: number): void;
  /** A ball was found overlapping a solid cell at the start of a step and moved to the start cell. */
  onRescue(): void;
  /** [LOGIC A: splitter] Ball b (a Splitter) earned a mini ball at the free spot (x, y). */
  onSplit(b: number, x: number, y: number): void;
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
  // [LOGIC A: classes] per class id; 0 = the class does not have the effect.
  /** 0 = a bounce where only the frame blocked costs no ball HP (Bouncy). */
  frameWear: Uint8Array;
  /** Splash factor: every pixel hit also deals this × damage to the cells around it (Explosive). */
  splash: Float64Array;
  /** Splash radius, whole cells: dx² + dy² ≤ r² + r. */
  splashRadius: number;
  /** Speed factor gained per bounce, per ball (Bouncy), up to bounceCap. */
  bounceBoost: Float64Array;
  bounceCap: number;
  /** Burn tick damage factor (× hit damage) for pixels the ball hits (Burning). */
  burnFrac: Float64Array;
  /** A mini ball every this many pixel breaks (Splitter). */
  splitEvery: Float64Array;
  /** Pixels passed through after each frame bounce (Drill). */
  drillDepth: Float64Array;
  /** Turn rate toward the nearest live pixel, radians per game second (Seeker). */
  seekerTurn: Float64Array;
  /** Fixed steps so far (staggers the seeker retargeting); the Game increments it. */
  tick: number;
}

// Scratch state for one sub-step (module-level so nothing allocates).
let damaged = false;
/** The frame / a live pixel blocked during this blocked sub-step. */
let touchedFrame = false;
let touchedPixel = false;
/** Pixels broken by direct hits in this blocked sub-step (Splitter). */
let brokeCount = 0;
// Drill sub-step result (drillSub).
let outX = 0;
let outY = 0;
let outFlipX = false;
let outFlipY = false;
let outFrame = false;

/** Steps between seeker steers / retargets (each ball on its own phase; retargets fall on steer steps). */
const STEER_STEPS = Math.max(1, SEEKER_STEER_EVERY_STEPS);
const RETARGET_STEPS = STEER_STEPS * Math.max(1, Math.round((SEEKER_RETARGET_S * STEP_HZ) / STEER_STEPS));

/** Explosive splash: hits every live cell around cell ci (not ci itself) within radius r for `damage`. */
export function splashAround(board: Board, sink: HitSink, ci: number, damage: number, r: number): void {
  const w = board.width;
  const hgt = board.height;
  const hp = board.hp;
  const c0 = ci % w;
  const r0 = (ci / w) | 0;
  const lim = r * r + r;
  for (let dy = -r; dy <= r; dy++) {
    const rr = r0 + dy;
    if (rr < 0 || rr >= hgt) continue;
    for (let dx = -r; dx <= r; dx++) {
      if ((dx === 0 && dy === 0) || dx * dx + dy * dy > lim) continue;
      const cc = c0 + dx;
      if (cc < 0 || cc >= w) continue;
      const j = rr * w + cc;
      if (hp[j]! > 0) sink.hitCell(j, damage, HIT_KIND_SPLASH);
    }
  }
}

/**
 * Seeker target: the centre of the nearest live pixel within SEEKER_SEARCH_RADIUS
 * cells (searched in growing square rings; nearest by distance within the first
 * ring that has one). Writes pool.tx/ty[b], NaN if none.
 */
export function findSeekerTarget(pool: BallPool, b: number, board: Board, x: number, y: number): void {
  const w = board.width;
  const hgt = board.height;
  const hp = board.hp;
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  for (let d = 1; d <= SEEKER_SEARCH_RADIUS; d++) {
    let best = Infinity;
    let bx = 0;
    let by = 0;
    const r0 = cy - d < 0 ? 0 : cy - d;
    const r1 = cy + d >= hgt ? hgt - 1 : cy + d;
    for (let r = r0; r <= r1; r++) {
      const edge = r === cy - d || r === cy + d;
      const step = edge ? 1 : 2 * d;
      for (let c = cx - d; c <= cx + d; c += step) {
        if (c < 0 || c >= w || !(hp[r * w + c]! > 0)) continue;
        const ddx = c + 0.5 - x;
        const ddy = r + 0.5 - y;
        const q = ddx * ddx + ddy * ddy;
        if (q < best) {
          best = q;
          bx = c + 0.5;
          by = r + 0.5;
        }
      }
    }
    if (best < Infinity) {
      pool.tx[b] = bx;
      pool.ty[b] = by;
      return;
    }
  }
  pool.tx[b] = NaN;
  pool.ty[b] = NaN;
}

const MIN_ANGLE = MIN_AXIS_ANGLE_DEG;
const MAX_ANGLE = 90 - MIN_AXIS_ANGLE_DEG;

/**
 * Seeker (every STEER_STEPS steps, staggered by ball): turns ball b toward its target by at most
 * `maxTurn` radians (speed unchanged; angle kept within the axis margins). Retargets every
 * RETARGET_STEPS steps, or at once when the target pixel broke.
 */
export function steerSeeker(pool: BallPool, b: number, board: Board, x: number, y: number, maxTurn: number, tick: number): void {
  const phase = (tick + b) % RETARGET_STEPS;
  if (phase % STEER_STEPS !== 0) return;
  const tx0 = pool.tx[b]!;
  let stale = phase === 0;
  if (!stale && !Number.isNaN(tx0)) {
    const c = Math.floor(tx0);
    const r = Math.floor(pool.ty[b]!);
    stale = !(board.hp[r * board.width + c]! > 0);
  }
  if (stale) findSeekerTarget(pool, b, board, x, y);
  const tx = pool.tx[b]!;
  if (Number.isNaN(tx)) return;
  const vx = pool.sx[b]! * pool.cos[b]!;
  const vy = pool.sy[b]! * pool.sin[b]!;
  const heading = Math.atan2(vy, vx);
  const want = Math.atan2(pool.ty[b]! - y, tx - x);
  let diff = want - heading;
  if (diff > Math.PI) diff -= 2 * Math.PI;
  else if (diff < -Math.PI) diff += 2 * Math.PI;
  if (diff > maxTurn) diff = maxTurn;
  else if (diff < -maxTurn) diff = -maxTurn;
  if (diff > -1e-9 && diff < 1e-9) return;
  const hd = heading + diff;
  const c = Math.cos(hd);
  const s = Math.sin(hd);
  let deg = Math.atan2(s < 0 ? -s : s, c < 0 ? -c : c) / DEG;
  let sx = c < 0 ? -1 : 1;
  let sy = s < 0 ? -1 : 1;
  // Directions within MIN_AXIS_ANGLE_DEG of an axis are not allowed: in that band the ball snaps to the
  // band edge on the target's side (so it can cross an axis: one jump of up to 2 × MIN_AXIS_ANGLE_DEG).
  if (deg < MIN_ANGLE) {
    deg = MIN_ANGLE;
    const ws = Math.sin(want);
    if (ws !== 0) sy = ws < 0 ? -1 : 1;
  } else if (deg > MAX_ANGLE) {
    deg = MAX_ANGLE;
    const wc = Math.cos(want);
    if (wc !== 0) sx = wc < 0 ? -1 : 1;
  }
  pool.sx[b] = sx;
  pool.sy[b] = sy;
  pool.setAngle(b, deg);
}

function inMem(mem: Int32Array, m0: number, i: number): boolean {
  for (let k = m0; k < m0 + DRILL_MEM; k++) if (mem[k] === i) return true;
  return false;
}

/**
 * Drill sub-step, called when the move to (nx, ny) is blocked and the ball is
 * drilling (mode 1 / 2) or has pixels left to pass through. Returns false to
 * let the normal bounce handle it; true with outX, outY, outFlipX, outFlipY, outFrame set.
 */
function drillSub(pool: BallPool, b: number, board: Board, sink: HitSink, x: number, y: number, nx: number, ny: number, h: number, damage: number, cls: number): boolean {
  const mode = pool.drillMode[b]!;
  const fx = nx - h < 0 || nx + h > board.width;
  const fy = ny - h < 0 || ny + h > board.height;
  outFlipX = false;
  outFlipY = false;
  outFrame = false;
  if (fx || fy) {
    if (mode === 0) return false;
    // Inside pixels or backing out: bounce off the frame on the blocked axes, stay in the mode. Stay put on both
    // axes (only flip), so the free-axis move cannot skip cells without hitting them.
    outX = x;
    outY = y;
    outFlipX = fx;
    outFlipY = fy;
    outFrame = true;
    return true;
  }
  outX = nx;
  outY = ny;
  if (mode === 2) {
    if (!board.overlapsSolid(nx, ny, h)) pool.drillMode[b] = 0;
    return true;
  }
  // Count the live cells of the new box not yet drilled this pass.
  const w = board.width;
  const hp = board.hp;
  const c0 = Math.floor(nx - h);
  const c1 = Math.ceil(nx + h) - 1;
  const r0 = Math.floor(ny - h);
  const r1 = Math.ceil(ny + h) - 1;
  const mem = pool.drillMem;
  const m0 = b * DRILL_MEM;
  let fresh = 0;
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const i = r * w + c;
      if (hp[i]! > 0 && !inMem(mem, m0, i)) fresh++;
    }
  }
  const left = pool.drillLeft[b]!;
  if (fresh > left) {
    if (mode === 0) return false; // not inside yet: a normal bounce
    // Out of depth inside pixels: turn straight back along the path and back out untouched.
    outX = x;
    outY = y;
    outFlipX = true;
    outFlipY = true;
    pool.drillMode[b] = 2;
    pool.drillLeft[b] = 0;
    return true;
  }
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const i = r * w + c;
      if (!(hp[i]! > 0) || inMem(mem, m0, i)) continue;
      const head = pool.drillHead[b]!;
      mem[m0 + head] = i;
      pool.drillHead[b] = (head + 1) % DRILL_MEM;
      const f = sink.hitCell(i, damage, cls);
      if ((f & HIT_DAMAGED) !== 0) damaged = true;
    }
  }
  pool.drillLeft[b] = left - fresh;
  if (board.overlapsSolid(nx, ny, h)) {
    pool.drillMode[b] = 1;
  } else {
    pool.drillMode[b] = 0;
    pool.clearDrillMem(b);
  }
  return true;
}

/**
 * Hits every solid cell overlapped by the box (x, y, h), once each.
 * Returns true only if every blocking cell was a pixel and every one broke
 * (so a plowing ball may continue). The frame never breaks.
 */
function hitBox(board: Board, sink: HitSink, stats: ClassStats, x: number, y: number, h: number, damage: number, cls: number): boolean {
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
        touchedFrame = true;
        continue;
      }
      const i = r * w + c;
      if (!(hp[i]! > 0)) continue;
      touchedPixel = true;
      const f = sink.hitCell(i, damage, cls);
      if ((f & HIT_DAMAGED) !== 0) damaged = true;
      if ((f & HIT_BROKE) !== 0) brokeCount++;
      if ((f & HIT_BROKE) === 0) {
        allBroke = false;
        const burn = stats.burnFrac[cls]!;
        if (burn > 0 && hp[i]! > 0) sink.ignite(i, burn * damage);
      }
      const splash = stats.splash[cls]!;
      if (splash > 0) splashAround(board, sink, i, splash * damage, stats.splashRadius);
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
    // A drilling ball (mode ≠ 0) is inside pixels on purpose.
    if (badVel || !Number.isFinite(x) || !Number.isFinite(y) || (pool.drillMode[b] === 0 && board.overlapsSolid(x, y, h))) {
      x = board.startX;
      y = board.startY;
      if (badVel) {
        // Default launch direction; the speed always comes from the class stats.
        pool.sx[b] = 1;
        pool.sy[b] = -1;
        pool.setAngle(b, RESCUE_ANGLE_DEG);
      }
      pool.drillMode[b] = 0;
      sink.onRescue();
    }
    const turn = stats.seekerTurn[cls]!;
    if (turn > 0) steerSeeker(pool, b, board, x, y, turn * STEP_S * STEER_STEPS, stats.tick);
    pool.prevX[b] = x;
    pool.prevY[b] = y;
    const dist = stats.speed[cls]! * pool.speedMult[b]! * STEP_S;
    const subs = Math.max(1, Math.ceil(dist / MAX_SUBSTEP_CELLS - 1e-9));
    const len = dist / subs;
    const damage = stats.damage[cls]!;
    const plows = stats.plows[cls] === 1;
    const boost = stats.bounceBoost[cls]!;
    const depth = stats.drillDepth[cls]!;
    const splitEvery = stats.splitEvery[cls]!;
    let sx = pool.sx[b]!;
    let sy = pool.sy[b]!;
    for (let s = 0; s < subs; s++) {
      const nx = x + sx * pool.cos[b]! * len;
      const ny = y + sy * pool.sin[b]! * len;
      if (!board.overlapsSolid(nx, ny, h)) {
        x = nx;
        y = ny;
        if (pool.drillMode[b] !== 0) {
          pool.drillMode[b] = 0; // out of the pixels: normal again
          pool.clearDrillMem(b);
        }
        continue;
      }
      damaged = false;
      if (depth > 0 && (pool.drillMode[b] !== 0 || pool.drillLeft[b]! > 0) && drillSub(pool, b, board, sink, x, y, nx, ny, h, damage, cls)) {
        // Drill: passed through (no wear), or a frame bounce / turn-back while inside (wears like a bounce).
        x = outX;
        y = outY;
        if (outFlipX) sx = -sx;
        if (outFlipY) sy = -sy;
        if (outFrame) pool.drillLeft[b] = depth;
        if (damaged) pool.stall[b] = 0;
        if (outFlipX || outFlipY) {
          const left = pool.hp[b]! - stats.wear * stats.wearMult[cls]!;
          pool.hp[b] = left;
          if (left <= 0) {
            pool.hp[b] = 0;
            pool.markBroken(b);
            sink.onBallBroken(b, x, y, cls);
            break;
          }
        }
        continue;
      }
      touchedFrame = false;
      touchedPixel = false;
      brokeCount = 0;
      const bx = board.overlapsSolid(nx, y, h);
      const by = board.overlapsSolid(x, ny, h);
      let flipX = false;
      let flipY = false;
      if (bx && !(hitBox(board, sink, stats, nx, y, h, damage, cls) && plows)) flipX = true;
      if (by && !(hitBox(board, sink, stats, x, ny, h, damage, cls) && plows)) flipY = true;
      if (!bx && !by && !(hitBox(board, sink, stats, nx, ny, h, damage, cls) && plows)) {
        // Exact corner: only the diagonal cell blocks. Go straight back.
        flipX = true;
        flipY = true;
      }
      let tx = flipX ? x : nx;
      let ty = flipY ? y : ny;
      if (!flipX && !flipY && board.overlapsSolid(tx, ty, h)) {
        // Only after a heavy plow: a diagonal cell still blocks the full move.
        if (!(hitBox(board, sink, stats, tx, ty, h, damage, cls) && plows)) {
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
      // Wear: every blocked sub-step (bounce on any axis, corner, or a heavy plow) costs wear × the class factor,
      // except a frame-only bounce of a class without frame wear (Bouncy).
      const frameOnly = touchedFrame && !touchedPixel;
      const hpLeft = frameOnly && stats.frameWear[cls] === 0 ? pool.hp[b]! : pool.hp[b]! - stats.wear * stats.wearMult[cls]!;
      pool.hp[b] = hpLeft;
      if (depth > 0 && touchedFrame) pool.drillLeft[b] = depth; // Drill: armed by every frame bounce
      if (splitEvery > 0 && brokeCount > 0) {
        // Splitter: a mini ball every `splitEvery` breaks, at the ball's (free) position.
        let k = pool.splitCount[b]! + brokeCount;
        while (k >= splitEvery) {
          k -= splitEvery;
          sink.onSplit(b, x, y);
        }
        pool.splitCount[b] = k;
      }
      if (boost > 0 && (flipX || flipY)) {
        const m = pool.speedMult[b]! + boost;
        pool.speedMult[b] = m < stats.bounceCap ? m : stats.bounceCap;
      }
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
