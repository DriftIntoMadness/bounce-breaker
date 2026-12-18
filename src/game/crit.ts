// [LOGIC B] Critical hits (phase 4, docs/specs/phase4-content.md §3).
// Only direct ball hits crit (not the Bomb skill, bomb pixels, splash or burn ticks); the roll uses the game Rng.
import {
  CRIT_CHANCE_MAX,
  CRIT_CHANCE_MAX_LEVEL,
  CRIT_CHANCE_MIN,
  CRIT_DAMAGE_BASE,
  CRIT_DAMAGE_MAX,
  CRIT_DAMAGE_MAX_LEVEL,
} from '../config/balance';

/** Crit chance (0..1) at Crit Chance level `level`: 0 at 0, CRIT_CHANCE_MIN at 1, exactly CRIT_CHANCE_MAX at max. */
export function critChance(level: number): number {
  if (level <= 0) return 0;
  if (level >= CRIT_CHANCE_MAX_LEVEL) return CRIT_CHANCE_MAX;
  return CRIT_CHANCE_MIN + ((CRIT_CHANCE_MAX - CRIT_CHANCE_MIN) * (level - 1)) / (CRIT_CHANCE_MAX_LEVEL - 1);
}

/** Crit damage multiplier at Crit Damage level `level`: CRIT_DAMAGE_BASE at 0, exactly CRIT_DAMAGE_MAX at max. */
export function critMult(level: number): number {
  if (level <= 0) return CRIT_DAMAGE_BASE;
  if (level >= CRIT_DAMAGE_MAX_LEVEL) return CRIT_DAMAGE_MAX;
  return CRIT_DAMAGE_BASE + ((CRIT_DAMAGE_MAX - CRIT_DAMAGE_BASE) * level) / CRIT_DAMAGE_MAX_LEVEL;
}

/** "CRIT!" pops for the renderer, ring buffer of CRIT_FX_CAPACITY: write at head % capacity, then head++. */
export interface CritFx {
  head: number;
  /** Cell centre, grid units. */
  x: Float32Array;
  y: Float32Array;
  /** Game time of the crit. */
  time: Float64Array;
}
export const CRIT_FX_CAPACITY = 64;

export function makeCritFx(): CritFx {
  return {
    head: 0,
    x: new Float32Array(CRIT_FX_CAPACITY),
    y: new Float32Array(CRIT_FX_CAPACITY),
    time: new Float64Array(CRIT_FX_CAPACITY),
  };
}

/** Allocation-free. */
export function writeCritFx(fx: CritFx, x: number, y: number, time: number): void {
  const k = fx.head % CRIT_FX_CAPACITY;
  fx.x[k] = x;
  fx.y[k] = y;
  fx.time[k] = time;
  fx.head++;
}
