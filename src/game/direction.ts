import {
  DEAD_ZONE_CELLS,
  DEFAULT_LAUNCH_ANGLE_DEG,
  MIN_AXIS_ANGLE_DEG,
  REGROUP_ANGLE_STEP_DEG,
  STALL_NUDGE_DEG,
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

/** Writes a new Direction object (not for the hot path). */
export function makeDirection(): Direction {
  return { sx: 1, sy: -1, angleDeg: DEFAULT_LAUNCH_ANGLE_DEG };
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
 * Launch direction from the start-cell centre (fromX, fromY) toward the tap
 * (toX, toY), grid units. Within DEAD_ZONE_CELLS → default 60° up-right.
 */
export function launchDirection(fromX: number, fromY: number, toX: number, toY: number, out: Direction): Direction {
  const dx = toX - fromX;
  const dy = toY - fromY;
  if (dx * dx + dy * dy < DEAD_ZONE_CELLS * DEAD_ZONE_CELLS) {
    out.sx = 1;
    out.sy = -1;
    out.angleDeg = DEFAULT_LAUNCH_ANGLE_DEG;
    return out;
  }
  return clampDirection(dx, dy, out);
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
