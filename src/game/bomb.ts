import { BOMB_FIZZLE_S, MAX_SUBSTEP_CELLS, STALL_BOUNCES, STEP_HZ } from '../config/balance';
import type { Board } from './board';
import { DEG, nudgeAngle, RESCUE_ANGLE_DEG, type Direction } from './direction';
import { HIT_KIND_BOMB } from './physics';

/** Steps a bomb may fly without touching a live pixel. */
export const FIZZLE_STEPS = Math.round(BOMB_FIZZLE_S * STEP_HZ);
/** Hit kind passed to BombSink.hitCell for blast damage ([LOGIC A] phase 4: 16, since 2 is now the Explosive class id). */
export { HIT_KIND_BOMB };

/** Receives the blast damage (the Game applies coins, flash, breaks, clear). */
export interface BombSink {
  /** Damage live pixel cell i by `damage` (kind = HIT_KIND_BOMB). */
  hitCell(i: number, damage: number, kind: number): number;
}

/** What one bomb step did. */
export const BOMB_NONE = 0;
export const BOMB_EXPLODED = 1;
export const BOMB_FIZZLED = 2;

/**
 * The single bomb (active skill, spec section 4). Position and direction are
 * stored like a ball (signs + angle); speed comes from the caller each step.
 * Also keeps the session counters and the last explosion (for the ring).
 */
export class Bomb {
  /** True while a bomb is flying. */
  active = false;
  x = 0;
  y = 0;
  prevX = 0;
  prevY = 0;
  sx = 1;
  sy = -1;
  angle = RESCUE_ANGLE_DEG;
  cos = Math.cos(RESCUE_ANGLE_DEG * DEG);
  sin = Math.sin(RESCUE_ANGLE_DEG * DEG);
  stall = 0;
  nudges = 0;
  /** Steps flown since launch (fizzles at FIZZLE_STEPS). */
  flightSteps = 0;
  /** Game seconds until ready (0 = ready). */
  cooldown = 0;
  /** Cooldown length when it last started (for the fill bar). */
  cooldownTotal = 0;
  /** Session counters (only go up). */
  launched = 0;
  exploded = 0;
  fizzled = 0;
  /** Cells the last explosion damaged. */
  lastExplosionCells = 0;
  /** Last explosion: centre (grid units), radius and game time (for the ring). */
  ringX = 0;
  ringY = 0;
  ringRadius = 0;
  ringTime = -1e9;

  /** Puts a bomb in flight at (x, y) with direction d. */
  launch(x: number, y: number, d: Direction): void {
    this.active = true;
    this.x = x;
    this.y = y;
    this.prevX = x;
    this.prevY = y;
    this.sx = d.sx;
    this.sy = d.sy;
    this.setAngle(d.angleDeg);
    this.stall = 0;
    this.flightSteps = 0;
    this.launched++;
  }

  setAngle(a: number): void {
    this.angle = a;
    this.cos = Math.cos(a * DEG);
    this.sin = Math.sin(a * DEG);
  }

  /** Removes a flying bomb and starts the cooldown (`length` game seconds). */
  remove(length: number): void {
    this.active = false;
    this.startCooldown(length);
  }

  startCooldown(length: number): void {
    this.cooldown = length;
    this.cooldownTotal = length;
  }

  /** Back to "never launched" (Reset progress, load). Counters keep counting. */
  clear(): void {
    this.active = false;
    this.cooldown = 0;
    this.cooldownTotal = 0;
    this.flightSteps = 0;
    this.stall = 0;
  }
}

// Scratch list of the live cells that blocked the move (≤ 3 boxes × 4 cells).
const blockers = new Int32Array(16);
let blockerCount = 0;

/** Adds every live pixel cell overlapped by box (x, y, h) to `blockers` (no duplicates). */
function collectLive(board: Board, x: number, y: number, h: number): void {
  const c0 = Math.max(0, Math.floor(x - h));
  const c1 = Math.min(board.width - 1, Math.ceil(x + h) - 1);
  const r0 = Math.max(0, Math.floor(y - h));
  const r1 = Math.min(board.height - 1, Math.ceil(y + h) - 1);
  const hp = board.hp;
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const i = r * board.width + c;
      if (!(hp[i]! > 0)) continue;
      let dup = false;
      for (let k = 0; k < blockerCount; k++) if (blockers[k] === i) dup = true;
      if (!dup && blockerCount < blockers.length) blockers[blockerCount++] = i;
    }
  }
}

/**
 * The blast: every live pixel cell whose centre lies within `radius` of
 * (cx, cy), plus every cell in `blocking[0..nBlocking)`, takes `damage` once,
 * in row-major order. The frame and empty or broken cells are ignored.
 * Returns how many cells were damaged. Allocation-free.
 */
export function explode(
  board: Board,
  sink: BombSink,
  cx: number,
  cy: number,
  radius: number,
  damage: number,
  blocking: Int32Array,
  nBlocking: number,
): number {
  const w = board.width;
  let c0 = Math.ceil(cx - radius - 0.5);
  let c1 = Math.floor(cx + radius - 0.5);
  let r0 = Math.ceil(cy - radius - 0.5);
  let r1 = Math.floor(cy + radius - 0.5);
  for (let k = 0; k < nBlocking; k++) {
    const i = blocking[k]!;
    const c = i % w;
    const r = (i / w) | 0;
    if (c < c0) c0 = c;
    if (c > c1) c1 = c;
    if (r < r0) r0 = r;
    if (r > r1) r1 = r;
  }
  if (c0 < 0) c0 = 0;
  if (r0 < 0) r0 = 0;
  if (c1 > w - 1) c1 = w - 1;
  if (r1 > board.height - 1) r1 = board.height - 1;
  const r2 = radius * radius;
  const hp = board.hp;
  let cells = 0;
  for (let r = r0; r <= r1; r++) {
    const dy = r + 0.5 - cy;
    for (let c = c0; c <= c1; c++) {
      const i = r * w + c;
      if (!(hp[i]! > 0)) continue;
      const dx = c + 0.5 - cx;
      let hit = dx * dx + dy * dy <= r2;
      if (!hit) for (let k = 0; k < nBlocking; k++) if (blocking[k] === i) hit = true;
      if (!hit) continue;
      sink.hitCell(i, damage, HIT_KIND_BOMB);
      cells++;
    }
  }
  return cells;
}

/**
 * Advances a flying bomb by one fixed step: sub-steps of at most
 * MAX_SUBSTEP_CELLS with box collision (half-size `h`). A move blocked by a
 * live pixel (on either axis or by the exact-corner rule) explodes at the
 * bomb's centre at the start of that sub-step; a move blocked only by the
 * frame bounces with the mirror rules (and stall nudges). Fizzles after
 * FIZZLE_STEPS. On explode/fizzle the bomb is removed and the cooldown
 * (`cooldown` game seconds) starts. Returns BOMB_NONE / BOMB_EXPLODED / BOMB_FIZZLED.
 */
export function stepBomb(
  bomb: Bomb,
  board: Board,
  sink: BombSink,
  speed: number,
  h: number,
  damage: number,
  radius: number,
  cooldown: number,
  gameTime: number,
): number {
  if (!bomb.active) return BOMB_NONE;
  let x = bomb.x;
  let y = bomb.y;
  bomb.prevX = x;
  bomb.prevY = y;
  bomb.flightSteps++;
  if (bomb.flightSteps > FIZZLE_STEPS || !Number.isFinite(x) || !Number.isFinite(y) || board.overlapsSolid(x, y, h)) {
    bomb.fizzled++;
    bomb.remove(cooldown);
    return BOMB_FIZZLED;
  }
  const dist = speed * (1 / STEP_HZ);
  const subs = Math.max(1, Math.ceil(dist / MAX_SUBSTEP_CELLS - 1e-9));
  const len = dist / subs;
  let sx = bomb.sx;
  let sy = bomb.sy;
  for (let s = 0; s < subs; s++) {
    const nx = x + sx * bomb.cos * len;
    const ny = y + sy * bomb.sin * len;
    if (!board.overlapsSolid(nx, ny, h)) {
      x = nx;
      y = ny;
      continue;
    }
    const bx = board.overlapsSolid(nx, y, h);
    const by = board.overlapsSolid(x, ny, h);
    blockerCount = 0;
    if (bx) collectLive(board, nx, y, h);
    if (by) collectLive(board, x, ny, h);
    if (!bx && !by) collectLive(board, nx, ny, h);
    if (blockerCount > 0) {
      bomb.x = x;
      bomb.y = y;
      bomb.ringX = x;
      bomb.ringY = y;
      bomb.ringRadius = radius;
      bomb.ringTime = gameTime;
      bomb.lastExplosionCells = explode(board, sink, x, y, radius, damage, blockers, blockerCount);
      bomb.exploded++;
      bomb.remove(cooldown);
      return BOMB_EXPLODED;
    }
    // Only the frame blocks: mirror bounce (exact corner → straight back).
    let flipX = bx;
    let flipY = by;
    if (!bx && !by) {
      flipX = true;
      flipY = true;
    }
    if (!flipX) x = nx;
    if (!flipY) y = ny;
    if (flipX) sx = -sx;
    if (flipY) sy = -sy;
    const st = bomb.stall + 1;
    if (st >= STALL_BOUNCES) {
      bomb.setAngle(nudgeAngle(bomb.angle));
      bomb.nudges++;
      bomb.stall = 0;
    } else {
      bomb.stall = st;
    }
  }
  bomb.x = x;
  bomb.y = y;
  bomb.sx = sx;
  bomb.sy = sy;
  return BOMB_NONE;
}
