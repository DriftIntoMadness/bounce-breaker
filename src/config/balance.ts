/**
 * Every tunable number of the game, in one place. Source:
 * docs/specs/phase2-core.md "Exact numbers" and the skill tree table.
 * Game logic (src/game/) and the simulator (scripts/sim.ts) read these;
 * nothing else hard-codes them. The game designer tunes this file.
 */

// ---------------------------------------------------------------- physics

/** Fixed physics steps per game second (same as STEP in src/core/loop.ts). */
export const STEP_HZ = 120;
/** Max distance (cells) a ball moves in one sub-step. Prevents tunnelling. */
export const MAX_SUBSTEP_CELLS = 0.25;
/** Basic ball speed, cells per game second, before upgrades. */
export const BALL_SPEED = 6;
/** Basic ball collision box half-size, cells (drawn as a circle of diameter 0.5). */
export const BASIC_HALF_SIZE = 0.25;
/** Heavy ball collision box half-size, cells (drawn diameter 0.7). */
export const HEAVY_HALF_SIZE = 0.35;
/** Heavy speed relative to basic. */
export const HEAVY_SPEED_MULT = 0.75;
/** Heavy damage = floor(Power × this × (1 + HEAVY_IMPACT_PER_LEVEL × Heavy Impact level)). */
export const HEAVY_DAMAGE_MULT = 3;

// ---------------------------------------------------------------- directions

/** Launch directions stay at least this many degrees away from both axes. */
export const MIN_AXIS_ANGLE_DEG = 10;
/** Used when the tap is within DEAD_ZONE_CELLS of the start-cell centre: degrees above horizontal, to the right. */
export const DEFAULT_LAUNCH_ANGLE_DEG = 60;
/** Radius (cells) around the start-cell centre that uses the default direction. */
export const DEAD_ZONE_CELLS = 0.5;
/** Bounces without damage before a stall nudge. */
export const STALL_BOUNCES = 12;
/** Nudge size in degrees; an angle above (90 − MIN_AXIS_ANGLE_DEG) wraps by subtracting (90 − 2 × MIN_AXIS_ANGLE_DEG). */
export const STALL_NUDGE_DEG = 7;
/** Golden angle: ball i regroups with direction i × this (then clamped). */
export const REGROUP_ANGLE_STEP_DEG = 137.508;

// ---------------------------------------------------------------- balls and prices

/** All classes together. */
export const MAX_BALLS = 300;
/** Number of free basic balls at the start (they cost 0 and do not raise the price). */
export const BASIC_FREE_BALLS = 1;
/** Basic price = round(BASE × GROWTH^(basicOwned − BASIC_FREE_BALLS) × discount) once basicOwned ≥ BASIC_FREE_BALLS. */
export const BASIC_BALL_BASE = 50;
export const BASIC_BALL_GROWTH = 1.24;
/** Heavy price = round(BASE × GROWTH^heavyOwned × discount). */
export const HEAVY_BALL_BASE = 1050;
export const HEAVY_BALL_GROWTH = 1.35;

// ---------------------------------------------------------------- economy

/** Coins per HP removed (before the coin multiplier). */
export const COINS_PER_DAMAGE = 1;
/** Break bonus = max HP × this (before the coin multiplier). */
export const BREAK_BONUS_MULT = 1;
/** Clear bonus = this × total max HP of the picture at that tier (before the coin multiplier). */
export const CLEAR_BONUS_FRACTION = 0.5;
/** Pixel max HP = base HP × tier^this. */
export const TIER_HP_EXPONENT = 2.75;
/** Collapse starts when pixels left ≤ ceil(this × total pixels). */
export const COLLAPSE_THRESHOLD = 0.1;
/** Fraction of max HP a collapsing pixel loses per game second. */
export const COLLAPSE_RATE = 0.25;
/** A hit leaving at most this much HP breaks the pixel; damage below it does not count as "damage". */
export const HP_EPSILON = 0.000001;

// ---------------------------------------------------------------- timing and visuals

/** Game seconds between a clear and the rebuild (banner time). */
export const CLEAR_BANNER_S = 2.5;
/** Game seconds a hit pixel stays white. */
export const HIT_FLASH_S = 0.06;
/** Brightness of a pixel at ~0 HP (1 at full HP, linear in between). */
export const DAMAGE_MIN_BRIGHTNESS = 0.55;
/** Collapsing pixels blink this many times (half-periods) per game second; odd ones are white-tinted. */
export const COLLAPSE_BLINK_HZ = 8;
/** White tint strength of a collapsing pixel in its "on" half-period. */
export const COLLAPSE_BLINK_TINT = 0.5;
/** "Need …" / "Max balls" display time (real seconds). */
export const TAP_MESSAGE_S = 1.0;
/** Real seconds between autosaves while visible. */
export const AUTOSAVE_INTERVAL_S = 10;
/** A purchase guarantees a save within this many real seconds; at most one write per this many seconds. */
export const SAVE_AFTER_PURCHASE_S = 1;
/** Game seconds between bot taps (?autoplay=1 and npm run sim). */
export const AUTOPLAY_TAP_INTERVAL_S = 0.5;

// ---------------------------------------------------------------- skill tree

/** Speed bonus per Speed level (additive: 1 + this × level). */
export const SPEED_PER_LEVEL = 0.06;
/** Power gained per Power level (Power = 1 + this × level). */
export const POWER_PER_LEVEL = 1;
/** Heavy damage factor gained per Heavy Impact level (additive). */
export const HEAVY_IMPACT_PER_LEVEL = 0.1;
/** Coin multiplier gained per Coin Value level (additive: 1 + this × level). */
export const COIN_VALUE_PER_LEVEL = 0.1;
/** Ball price factor per Bulk Discount level (multiplicative: this^level). */
export const BULK_DISCOUNT_PER_LEVEL = 0.95;

export type TreeNodeId = 'root' | 'power' | 'heavyUnlock' | 'heavyImpact' | 'speed' | 'coinValue' | 'bulk';

export interface TreeNodeDef {
  id: TreeNodeId;
  /** Cost of the next level = round(base × growth^level), at least 1. */
  base: number;
  growth: number;
  /** Highest level. */
  max: number;
  /** Parent node; null for the root. */
  parent: TreeNodeId | null;
  /** Parent level needed before this node can be bought. */
  parentLevel: number;
}

/**
 * Skill tree nodes, in display/tie-break order. Player-facing names live in
 * src/text/strings.ts, keyed by id. The root is always owned at level 1 and
 * cannot be bought.
 */
export const TREE_NODES: readonly TreeNodeDef[] = [
  { id: 'root', base: 0, growth: 1, max: 1, parent: null, parentLevel: 0 },
  { id: 'power', base: 175, growth: 1.75, max: 100, parent: 'root', parentLevel: 1 },
  { id: 'heavyUnlock', base: 1000, growth: 1, max: 1, parent: 'power', parentLevel: 1 },
  { id: 'heavyImpact', base: 1600, growth: 1.85, max: 100, parent: 'heavyUnlock', parentLevel: 1 },
  { id: 'speed', base: 200, growth: 1.8, max: 15, parent: 'root', parentLevel: 1 },
  { id: 'coinValue', base: 300, growth: 1.7, max: 100, parent: 'root', parentLevel: 1 },
  { id: 'bulk', base: 1200, growth: 2.5, max: 10, parent: 'coinValue', parentLevel: 1 },
];
