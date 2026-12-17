import {
  MIN_AXIS_ANGLE_DEG,
  REGROUP_ANGLE_STEP_DEG,
  STALL_NUDGE_DEG,
  SUMMON_ELIGIBLE_SHARE,
  SUMMON_OFFSET_STEP,
  SUMMON_SECTORS,
  SUMMON_SPREAD_DEG,
  SUMMON_TOP_N,
} from '../config/balance';

/**
 * A ball direction: signs per axis plus the angle from horizontal (degrees,
 * always within [MIN_AXIS_ANGLE_DEG, 90 − MIN_AXIS_ANGLE_DEG]).
 * Grid coordinates: x right, y down. So sy = −1 means "up".
 * Velocity = (sx × cos(angle), sy × sin(angle)) × speed.
 */
export interface Direction {
  sx: number;
  sy: number;
  angleDeg: number;
}

export const DEG = Math.PI / 180;
const MAX_AXIS_ANGLE_DEG = 90 - MIN_AXIS_ANGLE_DEG;
/** Direction used by the physics safety net (a ball with a broken velocity): 60° up-right. */
export const RESCUE_ANGLE_DEG = 60;
/** Degrees per summon sector (22.5°). */
export const SECTOR_DEG = 360 / SUMMON_SECTORS;

/** Writes a new Direction object (not for the hot path). */
export function makeDirection(): Direction {
  return { sx: 1, sy: -1, angleDeg: RESCUE_ANGLE_DEG };
}

/**
 * Turns a vector into a clamped direction: an angle closer than 10° to an
 * axis snaps to exactly 10° from it, same quadrant. A zero x counts as
 * positive (right), a zero y as negative (up).
 */
export function clampDirection(dx: number, dy: number, out: Direction): Direction {
  out.sx = dx >= 0 ? 1 : -1;
  out.sy = dy > 0 ? 1 : -1;
  let a = Math.atan2(Math.abs(dy), Math.abs(dx)) / DEG;
  if (a < MIN_AXIS_ANGLE_DEG) a = MIN_AXIS_ANGLE_DEG;
  else if (a > MAX_AXIS_ANGLE_DEG) a = MAX_AXIS_ANGLE_DEG;
  out.angleDeg = a;
  return out;
}

/**
 * Regroup ("fountain") direction of ball i: i × 137.508°, measured
 * counter-clockwise on screen from "right" (so 90° = up), then clamped.
 */
export function regroupDirection(i: number, out: Direction): Direction {
  const t = ((i * REGROUP_ANGLE_STEP_DEG) % 360) * DEG;
  return clampDirection(Math.cos(t), -Math.sin(t), out);
}

/** Stall nudge: +7°, and above 80° wrap around by subtracting 70°. */
export function nudgeAngle(angleDeg: number): number {
  const a = angleDeg + STALL_NUDGE_DEG;
  return a > MAX_AXIS_ANGLE_DEG ? a - (MAX_AXIS_ANGLE_DEG - MIN_AXIS_ANGLE_DEG) : a;
}

/** Screen angle in degrees [0, 360), counter-clockwise from "right" (90 = up). For tests and debugging. */
export function screenAngleDeg(vx: number, vy: number): number {
  const a = Math.atan2(-vy, vx) / DEG;
  return a < 0 ? a + 360 : a;
}


/** Screen angle (degrees [0, 360), counter-clockwise from "right") of a Direction. */
export function directionScreenAngle(d: Direction): number {
  return screenAngleDeg(d.sx * Math.cos(d.angleDeg * DEG), d.sy * Math.sin(d.angleDeg * DEG));
}

/**
 * Sector of a point relative to the start-cell centre (sx, sy): the screen
 * angle counter-clockwise from "right" (y flipped), in SUMMON_SECTORS equal
 * slices starting at 0°. Spec "Direction rule" step 1.
 */
export function sectorOf(px: number, py: number, sx: number, sy: number): number {
  let a = Math.atan2(sy - py, px - sx) / DEG;
  if (a < 0) a += 360;
  const k = Math.floor(a / SECTOR_DEG);
  return k >= SUMMON_SECTORS ? SUMMON_SECTORS - 1 : k;
}

/**
 * Eligible sectors (spec step 3): count > 0 and ≥ SUMMON_ELIGIBLE_SHARE × the
 * fullest count, sorted by count descending (ties: lower index), at most
 * SUMMON_TOP_N. Writes indices into `out` (length ≥ SUMMON_TOP_N) and returns
 * how many. Allocation-free.
 */
export function eligibleSectors(counts: ArrayLike<number>, out: Int32Array): number {
  let max = 0;
  for (let k = 0; k < counts.length; k++) if (counts[k]! > max) max = counts[k]!;
  if (max <= 0) return 0;
  const min = SUMMON_ELIGIBLE_SHARE * max;
  let n = 0;
  while (n < SUMMON_TOP_N) {
    let best = -1;
    for (let k = 0; k < counts.length; k++) {
      const c = counts[k]!;
      if (c <= 0 || c < min) continue;
      let taken = false;
      for (let j = 0; j < n; j++) if (out[j] === k) taken = true;
      if (taken) continue;
      if (best < 0 || c > counts[best]!) best = k;
    }
    if (best < 0) break;
    out[n++] = best;
  }
  return n;
}

/** Golden-ratio offset of summon n, degrees in [−SUMMON_SPREAD_DEG, +SUMMON_SPREAD_DEG). */
export function summonOffsetDeg(n: number): number {
  const f = n * SUMMON_OFFSET_STEP;
  return (f - Math.floor(f) - 0.5) * 2 * SUMMON_SPREAD_DEG;
}

const eligibleScratch = new Int32Array(SUMMON_TOP_N);

/**
 * Summon direction number n (spec "Direction rule"): the n-th of the up-to-3
 * fullest sectors, its centre plus a golden-ratio offset, then the 10° axis
 * clamp. With no live pixels: n × 137.508° (golden angle), clamped.
 * Returns the unclamped screen angle in degrees (for tests). Allocation-free.
 */
export function summonDirection(n: number, counts: ArrayLike<number>, out: Direction): number {
  const m = eligibleSectors(counts, eligibleScratch);
  let a: number;
  if (m === 0) {
    a = (n * REGROUP_ANGLE_STEP_DEG) % 360;
  } else {
    const sector = eligibleScratch[n % m]!;
    a = (sector + 0.5) * SECTOR_DEG + summonOffsetDeg(n);
  }
  clampDirection(Math.cos(a * DEG), -Math.sin(a * DEG), out);
  return a;
}
