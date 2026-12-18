/**
 * Every tunable number of the game, in one place. Source:
 * docs/specs/phase2-core.md, docs/specs/phase2b-camera-summon-levels-sound.md,
 * docs/specs/phase2c-runs-economy.md "Exact numbers" and the skill tree table.
 * Game logic (src/game/) and the simulator (scripts/sim.ts) read these;
 * nothing else hard-codes them. The game designer tunes this file.
 */

// ---------------------------------------------------------------- physics

/** Fixed physics steps per game second (same as STEP in src/core/loop.ts). */
export const STEP_HZ = 120;
/** Max distance (cells) a ball moves in one sub-step. Prevents tunnelling. */
export const MAX_SUBSTEP_CELLS = 0.25;
/** Basic ball speed, cells per game second, before upgrades (phase 3: 8 → 9.6, owner: all balls 20% faster). */
export const BALL_SPEED = 9.6;
/** Basic ball collision box half-size, cells (drawn as a circle of diameter 0.5). */
export const BASIC_HALF_SIZE = 0.25;
/** Heavy ball collision box half-size, cells (drawn diameter 0.7). */
export const HEAVY_HALF_SIZE = 0.35;
/** Heavy speed relative to basic. */
export const HEAVY_SPEED_MULT = 0.75;
/** Heavy damage = floor(Power × this × (1 + HEAVY_IMPACT_PER_LEVEL × Heavy Impact level)). */
export const HEAVY_DAMAGE_MULT = 3.5;
/** Heavy ball HP lost per bounce (Basic loses 1): hits hard, wears out fast (phase 3, owner). */
export const HEAVY_WEAR_MULT = 2;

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
/** Free basic balls per run before Extra Ball (they cost 0 and do not raise the price). */
export const BASIC_FREE_BALLS = 1;
/** Free balls per Extra Ball level. */
export const EXTRA_BALL_PER_LEVEL = 1;
/** k-th paid basic ball of a run costs max(1, round(BASE × GROWTH^(k−1) × discount)). */
export const BASIC_BALL_BASE = 3;
export const BASIC_BALL_GROWTH = 1.25;
/** Heavy price per run = max(1, round(BASE × GROWTH^(heavy bought this run) × discount)). */
export const HEAVY_BALL_BASE = 40;
export const HEAVY_BALL_GROWTH = 1.35;
/**
 * Ball prices scale with the tier (phase 2d): × (budget(T) / budget(1))^this for T ≥ 1 (× 1 on tier 0).
 * 1 = prices track tier HP (and so income); 0 = no tier scaling.
 */
export const BALL_PRICE_TIER_EXP = 0.6;

// ---------------------------------------------------------------- ball wear (phase 2c)

/** Bounces a ball survives at Toughness 0 (ball HP). */
export const BALL_HP = 60;
/** Ball HP factor per Toughness level (additive). */
export const TOUGHNESS_PER_LEVEL = 0.05;
/** Balls wear on tier 0 (the tutorial), phase 2d: shows the mechanic early. */
export const TUTORIAL_WEAR = true;
/** Ball HP (bounces) on tier 0, instead of the Toughness-based HP (phase 2d). */
export const TUTORIAL_BALL_HP = 12;

// ---------------------------------------------------------------- economy

/** Coins per HP removed (before the coin multiplier). */
export const COINS_PER_DAMAGE = 1;
/** Break bonus = max HP × this (before the coin multiplier). */
export const BREAK_BONUS_MULT = 1;
/** Win bonus = this × total max HP at that tier (before the coin multiplier). */
export const CLEAR_BONUS_FRACTION = 0.35;
/** Tier 0 (tutorial) win bonus fraction. */
export const TUTORIAL_CLEAR_BONUS_FRACTION = 6;

// ---------------------------------------------------------------- skill points (phase 3b, docs/specs/phase3b-skill-points.md)

/** Coins every run starts with (coins are per run: they reset at every run start and only buy balls). */
export const RUN_START_COINS = 0;
/**
 * Skill points a run on tier T ≥ 1 pays at its end (win, fail or End run):
 * max(POINTS_MIN, round(POINTS_BASE × (budget(T) / boss(T) / TIER_HP_BASE)^POINTS_TIER_EXP × boss(T)^POINTS_BOSS_EXP
 * × (progress / 100)^POINTS_PROGRESS_EXP × (won ? POINTS_CLEAR_MULT : 1))).
 * Weighted by the tier's total HP, so pushing always pays more than an easier tier.
 */
export const POINTS_BASE = 52;
/** Points grow with tier HP to this power (0.5: ×1.41 per tier while HP doubles). */
export const POINTS_TIER_EXP = 0.5;
/** Boss tiers pay × bossMult^this on top (0: a boss pays like a normal tier of the same number). */
export const POINTS_BOSS_EXP = 0;
/** Progress curve of a failed run (1 = linear in % broken). */
export const POINTS_PROGRESS_EXP = 1.5;
/** A clear pays this × the 100% value. */
export const POINTS_CLEAR_MULT = 1.5;
/** Every played run pays at least this. */
export const POINTS_MIN = 1;
/** The tutorial clear (tier 0) pays this: enough for the first tree node. */
export const TUTORIAL_POINTS = 25;
/** Save v4 → v5: v4 coins worth one tier-T clear = this × budget(T) (≈ coins a v4 clear earned). */
export const V4_COINS_PER_CLEAR_BUDGETS = 2.35;

// ---------------------------------------------------------------- tiers and maps (phase 2c)

/** Picture of tier 0 (the heart tutorial). */
export const TUTORIAL_MAP = 'p0';
/** Map order (picture ids from src/levels/); map m (1-based) has tiers 3m − 2, 3m − 1 and 3m, then they loop. */
export const MAPS: readonly string[] = [
  'p1',
  'flower',
  'panda',
  'car',
  'picture',
  'snowglobe',
  'monitor',
  'strawberry',
  'duck',
  'dinosaur',
  'sunflower',
  'burger',
  'mouth',
  'skull',
  'penguin',
  'guitar',
];
/** Highest tier accepted from a save or ?tier=N (keeps every budget(T) finite: 1.75^988 fits in a double). */
export const MAX_TIER = 1000;
/** Tiers per map (phase 2d: "Level L - <map> - Tier 1/2/3"). */
export const TIERS_PER_MAP = 3;
/** Total HP of tier 1. */
export const TIER_HP_BASE = 800;
/** HP growth per tier up to TIER_HP_LATE_FROM. */
export const TIER_HP_GROWTH = 2.0;
/** Tier after which the late growth applies. */
export const TIER_HP_LATE_FROM = 30;
/** HP growth per tier after TIER_HP_LATE_FROM. */
export const TIER_HP_LATE_GROWTH = 1.75;
/** Boss tier (Tier 3 of each level, T % TIERS_PER_MAP == 0) HP multiplier before BOSS_FROM_LEVEL, and the floor the boss extra decays to. */
export const MAP_FINAL_TIER_HP_MULT = 1.0;
/** First level with a real boss (level 4 = tiers 10–12: the first wall at tier 12). */
export const BOSS_FROM_LEVEL = 4;
/** Boss HP multiplier at BOSS_FROM_LEVEL. */
export const BOSS_HP_PEAK = 2.5;
/** The boss extra (PEAK − MAP_FINAL_TIER_HP_MULT) is multiplied by this per level after BOSS_FROM_LEVEL. */
export const BOSS_HP_DECAY = 0.75;

// ---------------------------------------------------------------- runs (phase 2c)

/** Game seconds of the "Out of balls!" banner. */
export const OUT_OF_BALLS_BANNER_S = 1.5;
/** Sim only: real seconds added per run for summary and tree. */
export const SIM_RUN_OVERHEAD_S = 4;

/** Auto speed-up (phase 2d section 4): first threshold, real-time-equivalent seconds since the run's first ball. */
export const AUTO_SPEED_1_AT_S = 60;
/** Second threshold, real-time-equivalent seconds. */
export const AUTO_SPEED_2_AT_S = 120;
/**
 * Once a run has lasted `at` real-time-equivalent seconds since its first ball
 * launch, the game runs `speed`× faster (the UI multiplies its clock by
 * game.autoSpeed). Ascending by `at`.
 */
export const AUTO_SPEEDS: ReadonlyArray<{ readonly at: number; readonly speed: number }> = [
  { at: AUTO_SPEED_1_AT_S, speed: 3 },
  { at: AUTO_SPEED_2_AT_S, speed: 5 },
];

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
/** Game seconds of recharge after an explosion or fizzle (Recharge level 0). */
export const BOMB_COOLDOWN_S = 20;
/** @deprecated Phase 3: the Bomb fires automatically, so there is no last-bomb grace. Kept only until the e2e specs stop importing it. */
export const LAST_BOMB_GRACE_S = 5;
/** Recharge time at the Recharge node's max level; linear in between (phase 2d). */
export const BOMB_COOLDOWN_MIN_S = 5;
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
export const SPEED_PER_LEVEL = 0.1;
/** Damage = this^Power level (a float, never floored). */
export const POWER_MULT_PER_LEVEL = 1.18;
/** Heavy damage factor gained per Heavy Impact level (additive). */
export const HEAVY_IMPACT_PER_LEVEL = 0.12;
/** Coin multiplier = this^Coin Value level. */
export const COIN_VALUE_MULT_PER_LEVEL = 1.08;
/** Ball price factor per Cheaper Balls level (multiplicative: this^level). */
export const BULK_DISCOUNT_PER_LEVEL = 0.9;

export type TreeNodeId =
  | 'root'
  | 'power'
  | 'heavyUnlock'
  | 'heavyImpact'
  | 'speed'
  | 'coinValue'
  | 'bulk'
  | 'toughness'
  | 'extraBall'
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
 * Skill tree nodes, in display/tie-break order. Costs are in skill points (phase 3b). Player-facing names live in
 * src/text/strings.ts, keyed by id. The root is always owned at level 1 and
 * cannot be bought.
 */
export const TREE_NODES: readonly TreeNodeDef[] = [
  { id: 'root', base: 0, growth: 1, max: 1, parent: null, parentLevel: 0 },
  { id: 'power', base: 8, growth: 1.125, max: 200, parent: 'root', parentLevel: 1 },
  { id: 'toughness', base: 4, growth: 1.73, max: 10, parent: 'root', parentLevel: 1 },
  { id: 'speed', base: 5, growth: 1.67, max: 10, parent: 'root', parentLevel: 1 },
  { id: 'coinValue', base: 6, growth: 1.3, max: 200, parent: 'root', parentLevel: 1 },
  { id: 'bulk', base: 8, growth: 1.5, max: 15, parent: 'coinValue', parentLevel: 1 },
  { id: 'extraBall', base: 30, growth: 2.5, max: 4, parent: 'bulk', parentLevel: 1 },
  { id: 'bombUnlock', base: 12, growth: 1, max: 1, parent: 'power', parentLevel: 1 },
  { id: 'blastPower', base: 16, growth: 1.41, max: 20, parent: 'bombUnlock', parentLevel: 1 },
  { id: 'blastRadius', base: 60, growth: 2.03, max: 5, parent: 'blastPower', parentLevel: 1 },
  { id: 'recharge', base: 40, growth: 1.84, max: 8, parent: 'bombUnlock', parentLevel: 1 },
  { id: 'heavyUnlock', base: 32, growth: 1, max: 1, parent: 'power', parentLevel: 3 },
  { id: 'heavyImpact', base: 120, growth: 1.23, max: 20, parent: 'heavyUnlock', parentLevel: 1 },
];
