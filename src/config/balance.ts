/**
 * Every tunable number of the game, in one place. Source:
 * docs/specs/phase2-core.md, docs/specs/phase2b-camera-summon-levels-sound.md "Exact numbers" and the skill tree table.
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
/** Bounces without damage before a stall nudge. */
export const STALL_BOUNCES = 12;
/** Nudge size in degrees; an angle above (90 − MIN_AXIS_ANGLE_DEG) wraps by subtracting (90 − 2 × MIN_AXIS_ANGLE_DEG). */
export const STALL_NUDGE_DEG = 7;
/** Golden angle: ball i regroups with direction i × this (then clamped). */
export const REGROUP_ANGLE_STEP_DEG = 137.508;

// ---------------------------------------------------------------- summon (docs/specs/phase2b-camera-summon-levels-sound.md)

/** Direction sectors around the start cell (22.5° each). */
export const SUMMON_SECTORS = 16;
/** A sector is eligible if its live pixels ≥ this × the fullest sector's. */
export const SUMMON_ELIGIBLE_SHARE = 0.5;
/** At most this many eligible sectors are cycled. */
export const SUMMON_TOP_N = 3;
/** Golden-ratio offset range ± around the sector centre, degrees. */
export const SUMMON_SPREAD_DEG = 9;
/** Golden ratio fraction for the offset sequence. */
export const SUMMON_OFFSET_STEP = 0.618034;
/** Real seconds holding Summon before repeating. */
export const HOLD_REPEAT_DELAY_S = 0.4;
/** Real seconds between repeats while held. */
export const HOLD_REPEAT_INTERVAL_S = 0.15;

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
/** Default clear bonus = this × total max HP of the picture at that tier (before the coin multiplier). */
export const CLEAR_BONUS_FRACTION = 0.5;

/** One level: picture id (src/levels/) and its clear bonus fraction. */
export interface LevelDef {
  id: string;
  /** Clear bonus = this × total max HP at that tier (before the coin multiplier). */
  clearBonusFraction: number;
}

/** Level order (index = level number). The last one repeats at tier + 1. */
export const LEVELS: readonly LevelDef[] = [
  { id: 'p0', clearBonusFraction: 0.5 },
  { id: 'p1', clearBonusFraction: 0.5 },
  { id: 'flower', clearBonusFraction: 0.5 },
  { id: 'panda', clearBonusFraction: 0.5 },
  { id: 'car', clearBonusFraction: 0.5 },
  { id: 'picture', clearBonusFraction: 0.5 },
  { id: 'snowglobe', clearBonusFraction: 0.5 },
  { id: 'monitor', clearBonusFraction: 0.5 },
  { id: 'strawberry', clearBonusFraction: 0.5 },
  { id: 'duck', clearBonusFraction: 0.5 },
  { id: 'dinosaur', clearBonusFraction: 0.5 },
  { id: 'sunflower', clearBonusFraction: 0.5 },
  { id: 'burger', clearBonusFraction: 0.5 },
  { id: 'mouth', clearBonusFraction: 0.5 },
  { id: 'skull', clearBonusFraction: 0.5 },
  { id: 'penguin', clearBonusFraction: 0.5 },
  { id: 'guitar', clearBonusFraction: 0.5 },
];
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

// ---------------------------------------------------------------- camera (browser layer)

/** Cells added on every side of the opened box; untouched picture = 7 × 7 view. */
export const CAMERA_MARGIN_CELLS = 3;
/** Time constant (real s) of the zoom and centre easing. */
export const CAMERA_EASE_S = 0.3;
/** Real seconds the whole picture is shown before diving in (0 = no intro). */
export const CAMERA_INTRO_HOLD_S = 1.0;
/** CSS px margin around grid + frame at fitCellPx. */
export const CAMERA_FIT_MARGIN_CSS = 8;
/** Zoom factor per mouse-wheel event. */
export const ZOOM_WHEEL_STEP = 1.15;

// ---------------------------------------------------------------- bomb (active skill)

/** Bomb speed relative to the basic ball speed (with Speed upgrades). */
export const BOMB_SPEED_MULT = 1.0;
/** Bomb collision box half-size, cells (drawn diameter 0.6). */
export const BOMB_HALF_SIZE = 0.3;
/** bombDamage = floor(Power × this × (1 + BLAST_POWER_PER_LEVEL × Blast Power level)). */
export const BOMB_DAMAGE_MULT = 5;
/** Additive damage factor per Blast Power level. */
export const BLAST_POWER_PER_LEVEL = 0.25;
/** Explosion radius in cells (cell centres within it are hit). */
export const BOMB_RADIUS_BASE = 1.6;
/** Radius gained per Blast Radius level. */
export const BLAST_RADIUS_PER_LEVEL = 0.4;
/** Game seconds of recharge after an explosion or fizzle. */
export const BOMB_COOLDOWN_S = 25;
/** Cooldown multiplier per Recharge level (multiplicative). */
export const RECHARGE_PER_LEVEL = 0.9;
/** Game seconds a bomb may fly without touching a pixel. */
export const BOMB_FIZZLE_S = 8;
/** Game seconds of the explosion ring. */
export const BOMB_RING_S = 0.25;

// ---------------------------------------------------------------- sound (browser layer)

/** Master volume. */
export const SOUND_MASTER_GAIN = 0.7;
/** Max hit + break sounds playing at once. */
export const SOUND_MAX_VOICES = 12;
/** Minimum real ms between starts of the same sound. */
export const SOUND_GAP_MS = { hit: 50, break: 35, summon: 60, bomb: 60, purchase: 80, click: 40, denied: 250 } as const;
/** Summons within this many seconds raise the summon pitch. */
export const SUMMON_STREAK_S = 0.5;
/** Max semitones of the streak. */
export const SUMMON_STREAK_MAX = 12;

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

export type TreeNodeId =
  | 'root'
  | 'power'
  | 'heavyUnlock'
  | 'heavyImpact'
  | 'speed'
  | 'coinValue'
  | 'bulk'
  | 'bombUnlock'
  | 'blastPower'
  | 'blastRadius'
  | 'recharge';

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
  { id: 'bombUnlock', base: 400, growth: 1, max: 1, parent: 'power', parentLevel: 1 },
  { id: 'blastPower', base: 700, growth: 1.8, max: 100, parent: 'bombUnlock', parentLevel: 1 },
  { id: 'blastRadius', base: 1500, growth: 2.6, max: 5, parent: 'blastPower', parentLevel: 1 },
  { id: 'recharge', base: 1000, growth: 2.2, max: 10, parent: 'bombUnlock', parentLevel: 1 },
];
