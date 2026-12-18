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
/** Heavy damage = Power damage × this × (1 + HEAVY_IMPACT_PER_LEVEL × Heavy Impact level). Phase 4c: 3.5 → 16 (legendary, ~10 × Basic). */
export const HEAVY_DAMAGE_MULT = 16;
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
/**
 * One price per summon (phase 4c: random spawns): the next paid Summon costs
 * max(1, round(BALL_PRICE_BASE × BALL_PRICE_GROWTH^(paid summons this run) × discount × tierPriceScale)),
 * whatever class it rolls. Free balls, minis and ball-pixel spawns do not climb the ladder.
 */
// Phase 4b: 5 → 4 and 1.18 → 1.12 (faster start); phase 4c: 1.12 → 1.11 (every summon is one ladder step now).
export const BALL_PRICE_BASE = 4;
export const BALL_PRICE_GROWTH = 1.11;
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
/** Ball HP (bounces) on tier 0, instead of the Toughness-based HP (phase 2d; phase 4b 12 → 20 so the first ball survives the weaker opening). */
export const TUTORIAL_BALL_HP = 20;

// ---------------------------------------------------------------- weaker opening (phase 4b, docs/specs/phase4b-feel.md §2)

/**
 * Opening (phase 4b; timer since the owner's 2026-12-18 feedback): for openingSeconds of real time from the run's
 * first ball (run.openingLeft) hits still chip pixels, but no pixel's HP can drop below OPENING_HP_FLOOR_FRAC × its
 * max HP, so nothing breaks and balls do not wear. openingSeconds = OPENING_S at First Break 0, linear down to
 * exactly 0 (breaks at once) at FIRST_BREAK_MAX.
 */
export const OPENING_S = 2.5;
/** Lowest HP a pixel can reach during the opening, as a fraction of its max HP (looks almost broken). */
export const OPENING_HP_FLOOR_FRAC = 0.1;
/** First Break node levels (opening OPENING_S → 0 s). */
export const FIRST_BREAK_MAX = 5;

// ---------------------------------------------------------------- economy

/** Coins per HP removed (before the coin multiplier). */
export const COINS_PER_DAMAGE = 1;
/** Break bonus = max HP × this (before the coin multiplier). */
export const BREAK_BONUS_MULT = 1;

// ---------------------------------------------------------------- skill points (phase 3b, docs/specs/phase3b-skill-points.md)

/** Coins every run starts with (coins are per run: they reset at every run start and only buy balls). */
export const RUN_START_COINS = 0;
/**
 * Skill points a run on tier T ≥ 1 pays at its end (win, fail or End run):
 * max(POINTS_MIN, round(POINTS_BASE × (budget(T) / boss(T) / TIER_HP_BASE)^POINTS_TIER_EXP × boss(T)^POINTS_BOSS_EXP
 * × (progress / 100)^POINTS_PROGRESS_EXP × (won ? POINTS_CLEAR_MULT : 1))).
 * Weighted by the tier's total HP, so pushing always pays more than an easier tier.
 */
// Phase 4c: 82 → 120 with the exponent 0.48 → 0.46: more points early, about the same by tier 30. Replaces the
// early boost Heavy used to give (Heavy is now a Level 9 legendary), so tiers 7–9 stay faster than tier 1.
export const POINTS_BASE = 120;
/** Points grow with tier HP to this power (×1.41 per tier while HP grows ×2.1; phase 4: 0.5 → 0.48; phase 4c: 0.46). */
export const POINTS_TIER_EXP = 0.46;
/** Boss tiers pay × bossMult^this on top (0: a boss pays like a normal tier of the same number). */
export const POINTS_BOSS_EXP = 0;
/** Progress curve of a failed run (1 = linear in % broken). */
export const POINTS_PROGRESS_EXP = 1.5;
/** A clear pays this × the 100% value. */
export const POINTS_CLEAR_MULT = 1.5;
/** Every played run pays at least this. */
export const POINTS_MIN = 1;
/** The tutorial clear (tier 0) pays this: enough for the first few tree nodes (phase 4b 25 → 32: faster tier 1; 4c preview 3 32 → 40: tier 1 lost its free special pixels). */
export const TUTORIAL_POINTS = 40;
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
export const TIER_HP_BASE = 900;
/** HP growth per tier up to TIER_HP_LATE_FROM (phase 4b 2.0 → 2.1: cheaper balls make early tiers fast; this keeps the wall at tier 12 and tier 30 at ~50 min). */
export const TIER_HP_GROWTH = 2.1;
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
/** The boss extra (PEAK − MAP_FINAL_TIER_HP_MULT) is multiplied by this per level after BOSS_FROM_LEVEL (phase 4b 0.75 → 0.7). */
export const BOSS_HP_DECAY = 0.7;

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
/** Fraction of max HP a collapsing pixel loses per game second (phase 4b 0.25 → 0.5: the last 10% crumbles in 2 s, not 4). */
export const COLLAPSE_RATE = 0.5;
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
/** Game seconds of recharge after an explosion or fizzle (Recharge level 0). Phase 4b: every run also starts with a full recharge, counting from the first ball. */
export const BOMB_COOLDOWN_S = 20;
/** Recharge time at the Recharge node's max level; linear in between (phase 2d). */
export const BOMB_COOLDOWN_MIN_S = 5;
/** Game seconds a bomb may fly without touching a pixel. */
export const BOMB_FIZZLE_S = 8;
/** Game seconds of the explosion ring. */
export const BOMB_RING_S = 0.25;

// ---------------------------------------------------------------- Auto Summon (phase 4c §9, active skill → permanent)

/** Highest level of the `autoSummon` node; at this level it is permanent (an On/Off toggle). */
export const AUTO_SUMMON_MAX = 10;
/** Game seconds the skill summons by itself at level 1, linear up to AUTO_SUMMON_DURATION_MAX_S at level AUTO_SUMMON_MAX − 1. */
export const AUTO_SUMMON_DURATION_S = 5;
export const AUTO_SUMMON_DURATION_MAX_S = 25;
/** Game seconds of recharge after it ends at level 1, linear down to AUTO_SUMMON_COOLDOWN_MIN_S at level AUTO_SUMMON_MAX − 1. Counts like the Bomb's (game time). */
export const AUTO_SUMMON_COOLDOWN_S = 45;
export const AUTO_SUMMON_COOLDOWN_MIN_S = 25;
/** Real seconds between two auto summon attempts: the hold-to-repeat rate of the Summon button. */
export const AUTO_SUMMON_INTERVAL_S = HOLD_REPEAT_INTERVAL_S;
/** "Reach Level N" of the node: a normal player can first buy it after ~30–45 min of play (sim: tree bot at 30–45 min). */
export const AUTO_SUMMON_UNLOCK_LEVEL = 8;
/** Cost = round(base × growth^level): steep on purpose, so level 10 (always on) takes ~1.5–2 h of play. */
export const AUTO_SUMMON_COST = 200_000;
export const AUTO_SUMMON_GROWTH = 1.75;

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

// ---------------------------------------------------------------- [LOGIC B] special pixels (phase 4, docs/specs/phase4-content.md §2)
// Phase 4c preview 3 (docs/specs/phase4c-random-spawns.md §8): no special pixels on any map (tutorial included)
// until that kind's Unlock node is bought; its "more of them" node raises the share of a picture's pixels.

/** One special pixel kind: share of a picture's pixels at Unlock (Chance level 0) and per Chance level. */
export interface SpecialShareDef {
  base: number;
  perLevel: number;
}
/**
 * Share of a picture's pixels per kind once unlocked: base + perLevel × Chance level (SPECIAL_CHANCE_LEVELS levels).
 * Count = max(SPECIAL_MIN_COUNT, round(share × pixels)), capped by the candidate cells.
 * Gold 0.3% → 0.8%, ball 0.15% → 0.4%, bomb 0.5% → 1.5%: all three at max ≈ 2.7% of a picture.
 */
export const SPECIAL_SHARE = {
  ball: { base: 0.0015, perLevel: 0.0005 },
  gold: { base: 0.003, perLevel: 0.001 },
  bomb: { base: 0.005, perLevel: 0.002 },
} as const satisfies Record<'ball' | 'gold' | 'bomb', SpecialShareDef>;
/** Levels of each special Chance node (goldPixelChance / ballPixelChance / bombPixelChance). */
export const SPECIAL_CHANCE_LEVELS = 5;
/** An unlocked kind gets at least this many pixels per picture. */
export const SPECIAL_MIN_COUNT = 1;
/** "Reach Level N" of the three Unlock nodes. */
export const GOLD_PIXEL_UNLOCK_LEVEL = 1;
export const BALL_PIXEL_UNLOCK_LEVEL = 2;
export const BOMB_PIXEL_UNLOCK_LEVEL = 3;
/**
 * Unlock costs (skill points). Gold: after the tutorial (40 points) it competes with Power / Toughness / Speed
 * (Coin Value 1 + Gold = 26). Ball / Bomb: cheap Unlocks (the "wow" of new pixels), bought by the tree bot after tiers 5 / 8.
 * The "More" nodes cost more on purpose: early they are worth less than Power per point (cheaper ones slowed tiers 7–9).
 */
export const GOLD_PIXEL_UNLOCK_COST = 20;
export const BALL_PIXEL_UNLOCK_COST = 50;
export const BOMB_PIXEL_UNLOCK_COST = 100;
/** Cost growth of the three special Chance nodes (base costs in TREE_NODES). */
export const SPECIAL_CHANCE_GROWTH = 1.6;
/** Coins of a gold pixel × this. */
export const GOLD_COIN_MULT = 10;
/** Special pixels keep at least this many cells (Chebyshev) between them and the start cell. */
export const SPECIAL_START_CLEAR = 2;

// ---------------------------------------------------------------- [LOGIC B] critical hits (phase 4 §3)

/** Crit chance per direct ball hit: 0 at Crit Chance 0, CRIT_CHANCE_MIN at level 1, linear to CRIT_CHANCE_MAX at max. */
export const CRIT_CHANCE_MIN = 0.001;
export const CRIT_CHANCE_MAX = 0.01;
export const CRIT_CHANCE_MAX_LEVEL = 10;
/** Crit damage multiplier: CRIT_DAMAGE_BASE with Crit Damage 0, linear to CRIT_DAMAGE_MAX at max. */
export const CRIT_DAMAGE_BASE = 1.5;
export const CRIT_DAMAGE_MAX = 4.0;
export const CRIT_DAMAGE_MAX_LEVEL = 10;
/** Default seed of the game Rng (the UI passes the URL `seed`). */
export const GAME_RNG_SEED = 1;

// ---------------------------------------------------------------- [LOGIC A] ball classes (phase 4, docs/specs/phase4-content.md §4)
// Phase 4c (docs/specs/phase4c-random-spawns.md): Summon rolls the class by rarity; rarer = stronger. Value target
// (how many Basic balls one ball is worth, measured in the sim): uncommon ~1.5, rare ~2.5, epic ~6, legendary ~10.
// An upgrade value that goes "a → b" is linear in the node level: a at level 0, exactly b at the node's max level.

/** Level (levelNumber) that unlocks each class's Unlock node ("Reach Level N"), phase 4c order: rarer = later. */
export const BOUNCY_UNLOCK_LEVEL = 2;
export const BURNING_UNLOCK_LEVEL = 3;
export const DRILL_UNLOCK_LEVEL = 4;
export const SPLITTER_UNLOCK_LEVEL = 5;
export const SEEKER_UNLOCK_LEVEL = 6;
export const MIDAS_UNLOCK_LEVEL = 7;
export const EXPLOSIVE_UNLOCK_LEVEL = 8;
/** Heavy (legendary) also still needs Power ≥ 3 (its parent). Old saves that own it keep it. */
export const HEAVY_UNLOCK_LEVEL = 9;
/** Unlock costs (skill points) of the late classes. */
export const EXPLOSIVE_UNLOCK_COST = 220;
export const HEAVY_UNLOCK_COST = 260;
/** Cost growth per level of every Chance node (base costs in TREE_NODES). */
export const CHANCE_NODE_GROWTH = 1.6;

// ---------------------------------------------------------------- spawn odds (phase 4c §1)

/** Ball rarity, from most to least common. */
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export const RARITIES: readonly Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
/** Spawn chance of an unlocked special class at its Chance node level 0, by rarity (common = Basic: the rest). */
export const SPAWN_CHANCE_BASE: Readonly<Record<Rarity, number>> = { common: 0, uncommon: 0.08, rare: 0.04, epic: 0.02, legendary: 0.01 };
/** Spawn chance at the Chance node's max level (linear in between), by rarity. */
export const SPAWN_CHANCE_MAX: Readonly<Record<Rarity, number>> = { common: 0, uncommon: 0.15, rare: 0.08, epic: 0.05, legendary: 0.03 };
/** Max level of each class's Chance node, by rarity: +1% (uncommon, rare) or +0.5% (epic, legendary) per level. */
export const SPAWN_CHANCE_LEVELS: Readonly<Record<Rarity, number>> = { common: 0, uncommon: 7, rare: 4, epic: 6, legendary: 4 };
/**
 * Basic's chance never drops below this: if the unlocked specials add up to more than 1 − floor, they are all scaled
 * down proportionally. With the table above the specials reach at most 77%, so it is a safety net.
 */
export const SPAWN_BASIC_FLOOR = 0.2;

/** Explosive: speed and wear factors (slow, wears fast). */
export const EXPLOSIVE_SPEED_MULT = 0.8;
/** Explosive: direct-hit damage factor (phase 4c: 1 → 2; epic: ~4 × Basic at unlock, ~9 × with its upgrades). */
export const EXPLOSIVE_DAMAGE_MULT = 2;
export const EXPLOSIVE_WEAR_MULT = 1.5;
/** Explosive: every pixel hit also deals splash × the hit's damage to the cells around it (Explosive Power: base → max). */
// Phase 4c: 0.3 → 0.5 and 0.5 → 0.7.
export const EXPLOSIVE_SPLASH_BASE = 0.5;
export const EXPLOSIVE_SPLASH_MAX = 0.7;
/**
 * Explosive splash radius in cells at Explosive Size 0, + this per Explosive Size level. Cells with
 * dx² + dy² ≤ r² + r around the hit cell are splashed (r = 1: the 8 neighbours; r = 2: a 5 × 5 square minus its corners).
 */
export const EXPLOSIVE_RADIUS_BASE = 1;
export const EXPLOSIVE_RADIUS_PER_LEVEL = 1;

/** Bouncy: damage factor; frame bounces (only the frame blocked) do not wear it (phase 4c: 0.8 → 0.85; measured ~1.8 × Basic). */
export const BOUNCY_DAMAGE_MULT = 0.85;
/** Bouncy Damage: damage factor gained per level (additive on BOUNCY_DAMAGE_MULT). */
export const BOUNCY_DAMAGE_PER_LEVEL = 0.1;
/** Bouncy: speed factor gained per bounce (additive, per ball), up to the cap (Bouncy Top Speed: base → max). */
export const BOUNCY_SPEED_PER_BOUNCE = 0.08;
export const BOUNCY_SPEED_CAP_BASE = 1.8;
export const BOUNCY_SPEED_CAP_MAX = 2.5;

/** Burning: ball HP factor (Burning Toughness: base → max). Phase 4c: 0.35 → 0.4 (max stays 0.8): ~1.6 × Basic. */
export const BURNING_HP_MULT_BASE = 0.4;
export const BURNING_HP_MULT_MAX = 0.8;
/** Burning: a hit pixel burns for this many ticks, one every BURN_TICK_S game seconds; a re-hit refreshes the ticks (no stacking). */
export const BURN_TICKS = 5;
export const BURN_TICK_S = 0.5;
/** Burn tick damage = this × the hit's damage (Burn Damage: base → max). */
export const BURN_FRAC_BASE = 0.5;
export const BURN_FRAC_MAX = 1.5;

/** Splitter: every N pixel breaks by a splitter ball spawn one mini ball (Split Rate: base → max, rounded). */
export const SPLIT_EVERY_BASE = 3;
/** Splitter: direct-hit damage factor (phase 4c: 1 → 1.6; rare, ~2.3 × Basic). */
export const SPLITTER_DAMAGE_MULT = 1.6;
export const SPLIT_EVERY_MAX = 1;
/** Mini ball (splitter child): ball HP (Mini Lifespan: base → max, rounded); damage factor in BALL_CLASSES. No price; counts toward MAX_BALLS. */
export const MINI_HP_BASE = 20;
export const MINI_HP_MAX = 50;
/** At most this many mini balls alive at once (so minis never fill MAX_BALLS and block paid Summons). */
export const MAX_MINIS = 100;

/**
 * Drill: after each frame bounce it passes straight through the next P pixels it touches (Drill Depth: base → max,
 * rounded), damaging each once without bouncing. If it runs out while inside pixels it turns back along its path
 * and passes out untouched (then normal again).
 */
export const DRILL_DEPTH_BASE = 4;
export const DRILL_DEPTH_MAX = 12;
/** Drill: ball HP factor (Drill Toughness: base → max). Phase 4c: 0.6 → 1.0 and 1.2 → 1.5: ~1.6 × Basic. */
export const DRILL_HP_MULT_BASE = 1.0;
/** Drill: damage factor (phase 4c: uncommon). */
export const DRILL_DAMAGE_MULT = 1.0;
export const DRILL_HP_MULT_MAX = 1.5;

/** Seeker: turn rate toward the nearest live pixel, degrees per game second (Seeker Turning: base → max). */
export const SEEKER_TURN_BASE_DEG = 30;
export const SEEKER_TURN_MAX_DEG = 120;
/** Seeker: target search radius (cells, square) and retarget interval (game seconds, staggered per ball). */
export const SEEKER_SEARCH_RADIUS = 12;
export const SEEKER_RETARGET_S = 0.25;
/** Seeker: steering runs every this many fixed steps (staggered per ball) with this × the per-step turn (cheaper; same turn rate). */
export const SEEKER_STEER_EVERY_STEPS = 4;
/** Seeker Damage: damage factor gained per level (additive on the class damage factor). */
export const SEEKER_DAMAGE_PER_LEVEL = 0.1;
/** Seeker: damage factor before Seeker Damage (phase 4c: 1 → 1.75; rare, ~2.4 × Basic). */
export const SEEKER_DAMAGE_MULT = 1.75;

/** Midas: coins from pixels it damages directly × this (Midas Touch: base → max). Phase 4c: 3 → 5 and 6 → 7 (2.5 → 7 × Basic's coins). */
export const MIDAS_COIN_MULT_BASE = 5;
export const MIDAS_COIN_MULT_MAX = 7;
/** Midas Damage: damage factor gained per level (additive on the class damage factor 0.5). Phase 4c: 0.1 → 0.05. */
export const MIDAS_DAMAGE_PER_LEVEL = 0.05;
/** Midas: damage factor before Midas Damage (its value is in coins). */
export const MIDAS_DAMAGE_MULT = 0.5;

/** Class key; its index in BALL_CLASSES is the numeric id. Ids 0 and 1 are fixed by old saves. */
export type BallClassKey = 'basic' | 'heavy' | 'explosive' | 'bouncy' | 'burning' | 'splitter' | 'drill' | 'seeker' | 'midas' | 'mini';

export interface BallClassDef {
  id: number;
  key: BallClassKey;
  /** False: never sold (the splitter's mini). */
  buyable: boolean;
  /** Collision box half-size, cells. */
  halfSize: number;
  /** × basic speed (with Speed upgrades). */
  speedMult: number;
  /** × basic damage (Power); Heavy also × (1 + Heavy Impact), Bouncy + Bouncy Damage. */
  damageMult: number;
  /** × ball HP (Toughness); Burning uses Burning Toughness instead. */
  hpMult: number;
  /** Ball HP lost per blocked sub-step (Basic 1). */
  wearMult: number;
  /** Plows through pixels it breaks (Heavy). */
  plows: boolean;
  /** Phase 4c: spawn rarity (Basic common; the mini is never rolled). Chances: SPAWN_CHANCE_BASE / _MAX by rarity. */
  rarity: Rarity;
  /** Ball colour for the renderer (CSS hex). */
  color: string;
  /** Tree node that unlocks the class (null: always unlocked if buyable). */
  unlockNode: TreeNodeId | null;
  /** Phase 4c: tree node that raises the class's spawn chance (null: Basic, mini). */
  chanceNode: TreeNodeId | null;
}

/** Every ball class, indexed by id. */
export const BALL_CLASSES: readonly BallClassDef[] = [
  { id: 0, key: 'basic', buyable: true, halfSize: BASIC_HALF_SIZE, speedMult: 1, damageMult: 1, hpMult: 1, wearMult: 1, plows: false, rarity: 'common', color: '#f4f4f4', unlockNode: null, chanceNode: null },
  { id: 1, key: 'heavy', buyable: true, halfSize: HEAVY_HALF_SIZE, speedMult: HEAVY_SPEED_MULT, damageMult: HEAVY_DAMAGE_MULT, hpMult: 1, wearMult: HEAVY_WEAR_MULT, plows: true, rarity: 'legendary', color: '#8c939e', unlockNode: 'heavyUnlock', chanceNode: 'heavyChance' },
  { id: 2, key: 'explosive', buyable: true, halfSize: BASIC_HALF_SIZE, speedMult: EXPLOSIVE_SPEED_MULT, damageMult: EXPLOSIVE_DAMAGE_MULT, hpMult: 1, wearMult: EXPLOSIVE_WEAR_MULT, plows: false, rarity: 'epic', color: '#ff2a2a', unlockNode: 'explosiveUnlock', chanceNode: 'explosiveChance' },
  { id: 3, key: 'bouncy', buyable: true, halfSize: BASIC_HALF_SIZE, speedMult: 1, damageMult: BOUNCY_DAMAGE_MULT, hpMult: 1, wearMult: 1, plows: false, rarity: 'uncommon', color: '#52ff6e', unlockNode: 'bouncyUnlock', chanceNode: 'bouncyChance' },
  { id: 4, key: 'burning', buyable: true, halfSize: BASIC_HALF_SIZE, speedMult: 1, damageMult: 1, hpMult: BURNING_HP_MULT_BASE, wearMult: 1, plows: false, rarity: 'uncommon', color: '#ffc21a', unlockNode: 'burningUnlock', chanceNode: 'burningChance' },
  { id: 5, key: 'splitter', buyable: true, halfSize: BASIC_HALF_SIZE, speedMult: 1, damageMult: SPLITTER_DAMAGE_MULT, hpMult: 1, wearMult: 1, plows: false, rarity: 'rare', color: '#a35cff', unlockNode: 'splitterUnlock', chanceNode: 'splitterChance' },
  { id: 6, key: 'drill', buyable: true, halfSize: BASIC_HALF_SIZE, speedMult: 1, damageMult: DRILL_DAMAGE_MULT, hpMult: DRILL_HP_MULT_BASE, wearMult: 1, plows: false, rarity: 'uncommon', color: '#9aa6b8', unlockNode: 'drillUnlock', chanceNode: 'drillChance' },
  { id: 7, key: 'seeker', buyable: true, halfSize: BASIC_HALF_SIZE, speedMult: 1, damageMult: SEEKER_DAMAGE_MULT, hpMult: 1, wearMult: 1, plows: false, rarity: 'rare', color: '#36e0ff', unlockNode: 'seekerUnlock', chanceNode: 'seekerChance' },
  { id: 8, key: 'midas', buyable: true, halfSize: BASIC_HALF_SIZE, speedMult: 1, damageMult: MIDAS_DAMAGE_MULT, hpMult: 1, wearMult: 1, plows: false, rarity: 'rare', color: '#b8780c', unlockNode: 'midasUnlock', chanceNode: 'midasChance' },
  { id: 9, key: 'mini', buyable: false, halfSize: 0.18, speedMult: 1, damageMult: 0.75, hpMult: 1, wearMult: 1, plows: false, rarity: 'common', color: '#c99aff', unlockNode: null, chanceNode: null },
];

// ---------------------------------------------------------------- skill tree

/** Speed bonus per Speed level (additive: 1 + this × level). */
export const SPEED_PER_LEVEL = 0.1;
/** Damage = this^Power level (a float, never floored). */
export const POWER_MULT_PER_LEVEL = 1.18;
/** Heavy damage factor gained per Heavy Impact level (additive). Phase 4c: 0.05 → 0.025 (Heavy's base is much higher). */
export const HEAVY_IMPACT_PER_LEVEL = 0.025;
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
  | 'recharge'
  // [LOGIC A: class nodes] phase 4 ball class branches (see BALL_CLASSES).
  | 'explosiveUnlock'
  | 'explosivePower'
  | 'explosiveSize'
  | 'bouncyUnlock'
  | 'bouncySpeed'
  | 'bouncyDamage'
  | 'burningUnlock'
  | 'burnDamage'
  | 'burningToughness'
  | 'splitterUnlock'
  | 'splitRate'
  | 'miniLifespan'
  | 'drillUnlock'
  | 'drillDepth'
  | 'drillToughness'
  | 'seekerUnlock'
  | 'seekerTurn'
  | 'seekerDamage'
  | 'midasUnlock'
  | 'midasTouch'
  | 'midasDamage'
  // [LOGIC B: crit nodes] phase 4 §3
  | 'critChance'
  | 'critDamage'
  // phase 4b: weaker opening
  | 'firstBreak'
  // phase 4c: spawn chance per special class
  | 'bouncyChance'
  | 'burningChance'
  | 'drillChance'
  | 'splitterChance'
  | 'seekerChance'
  | 'midasChance'
  | 'explosiveChance'
  | 'heavyChance'
  // phase 4c preview 3: special pixels (Unlock + "more of them")
  | 'goldPixelUnlock'
  | 'goldPixelChance'
  | 'ballPixelUnlock'
  | 'ballPixelChance'
  | 'bombPixelUnlock'
  | 'bombPixelChance'
  // phase 4c preview 4: Auto Summon (active skill, permanent at max)
  | 'autoSummon';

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
  /** [LOGIC A] Level reached (levelNumber(tier)) needed before this node can be bought ("Reach Level N"); missing = 0. */
  minLevel?: number;
}

/**
 * Skill tree nodes, in display/tie-break order. Costs are in skill points (phase 3b). Player-facing names live in
 * src/text/strings.ts, keyed by id. The root is always owned at level 1 and
 * cannot be bought.
 */
export const TREE_NODES: readonly TreeNodeDef[] = [
  { id: 'root', base: 0, growth: 1, max: 1, parent: null, parentLevel: 0 },
  { id: 'power', base: 8, growth: 1.125, max: 200, parent: 'root', parentLevel: 1 },
  // Phase 4c: Toughness / Speed / Cheaper Balls growths 1.73 / 1.67 / 1.5 → 1.45 / 1.45 / 1.35: these capped boosts
  // now arrive by tiers 5–10 (still maxed long before tier 30), the early lift Heavy used to give.
  { id: 'toughness', base: 4, growth: 1.45, max: 10, parent: 'root', parentLevel: 1 },
  { id: 'speed', base: 5, growth: 1.45, max: 10, parent: 'root', parentLevel: 1 },
  { id: 'coinValue', base: 6, growth: 1.3, max: 200, parent: 'root', parentLevel: 1 },
  { id: 'bulk', base: 8, growth: 1.35, max: 15, parent: 'coinValue', parentLevel: 1 },
  { id: 'extraBall', base: 30, growth: 2.5, max: 4, parent: 'bulk', parentLevel: 1 },
  { id: 'bombUnlock', base: 12, growth: 1, max: 1, parent: 'power', parentLevel: 1 },
  { id: 'blastPower', base: 16, growth: 1.41, max: 20, parent: 'bombUnlock', parentLevel: 1 },
  { id: 'blastRadius', base: 60, growth: 2.03, max: 5, parent: 'blastPower', parentLevel: 1 },
  { id: 'recharge', base: 40, growth: 1.84, max: 8, parent: 'bombUnlock', parentLevel: 1 },
  { id: 'heavyUnlock', base: HEAVY_UNLOCK_COST, growth: 1, max: 1, parent: 'power', parentLevel: 3, minLevel: HEAVY_UNLOCK_LEVEL },
  { id: 'heavyImpact', base: 120, growth: 1.23, max: 20, parent: 'heavyUnlock', parentLevel: 1 },
  // [LOGIC A: class nodes] one branch per ball class: Unlock (needs its Level) + 2 upgrades + (phase 4c) a Chance node.
  { id: 'bouncyUnlock', base: 40, growth: 1, max: 1, parent: 'power', parentLevel: 1, minLevel: BOUNCY_UNLOCK_LEVEL },
  { id: 'bouncySpeed', base: 30, growth: 1.5, max: 5, parent: 'bouncyUnlock', parentLevel: 1 },
  { id: 'bouncyDamage', base: 30, growth: 1.35, max: 10, parent: 'bouncyUnlock', parentLevel: 1 },
  { id: 'explosiveUnlock', base: EXPLOSIVE_UNLOCK_COST, growth: 1, max: 1, parent: 'power', parentLevel: 1, minLevel: EXPLOSIVE_UNLOCK_LEVEL },
  { id: 'explosivePower', base: 40, growth: 1.45, max: 6, parent: 'explosiveUnlock', parentLevel: 1 },
  { id: 'explosiveSize', base: 250, growth: 1, max: 1, parent: 'explosiveUnlock', parentLevel: 1 },
  { id: 'burningUnlock', base: 80, growth: 1, max: 1, parent: 'power', parentLevel: 1, minLevel: BURNING_UNLOCK_LEVEL },
  { id: 'burnDamage', base: 50, growth: 1.4, max: 7, parent: 'burningUnlock', parentLevel: 1 },
  { id: 'burningToughness', base: 50, growth: 1.4, max: 6, parent: 'burningUnlock', parentLevel: 1 },
  { id: 'splitterUnlock', base: 100, growth: 1, max: 1, parent: 'coinValue', parentLevel: 1, minLevel: SPLITTER_UNLOCK_LEVEL },
  { id: 'splitRate', base: 80, growth: 1.8, max: 3, parent: 'splitterUnlock', parentLevel: 1 },
  { id: 'miniLifespan', base: 60, growth: 1.45, max: 5, parent: 'splitterUnlock', parentLevel: 1 },
  { id: 'drillUnlock', base: 120, growth: 1, max: 1, parent: 'power', parentLevel: 1, minLevel: DRILL_UNLOCK_LEVEL },
  { id: 'drillDepth', base: 70, growth: 1.4, max: 7, parent: 'drillUnlock', parentLevel: 1 },
  { id: 'drillToughness', base: 70, growth: 1.4, max: 6, parent: 'drillUnlock', parentLevel: 1 },
  { id: 'seekerUnlock', base: 160, growth: 1, max: 1, parent: 'power', parentLevel: 1, minLevel: SEEKER_UNLOCK_LEVEL },
  { id: 'seekerTurn', base: 90, growth: 1.45, max: 6, parent: 'seekerUnlock', parentLevel: 1 },
  { id: 'seekerDamage', base: 90, growth: 1.35, max: 10, parent: 'seekerUnlock', parentLevel: 1 },
  { id: 'midasUnlock', base: 200, growth: 1, max: 1, parent: 'coinValue', parentLevel: 1, minLevel: MIDAS_UNLOCK_LEVEL },
  { id: 'midasTouch', base: 120, growth: 1.5, max: 6, parent: 'midasUnlock', parentLevel: 1 },
  { id: 'midasDamage', base: 120, growth: 1.35, max: 10, parent: 'midasUnlock', parentLevel: 1 },
  // Phase 4c: Chance nodes (each needs its class's Unlock): spawn chance base → max over SPAWN_CHANCE_LEVELS[rarity] levels.
  { id: 'bouncyChance', base: 30, growth: CHANCE_NODE_GROWTH, max: SPAWN_CHANCE_LEVELS.uncommon, parent: 'bouncyUnlock', parentLevel: 1 },
  { id: 'burningChance', base: 60, growth: CHANCE_NODE_GROWTH, max: SPAWN_CHANCE_LEVELS.uncommon, parent: 'burningUnlock', parentLevel: 1 },
  { id: 'drillChance', base: 90, growth: CHANCE_NODE_GROWTH, max: SPAWN_CHANCE_LEVELS.uncommon, parent: 'drillUnlock', parentLevel: 1 },
  { id: 'splitterChance', base: 120, growth: CHANCE_NODE_GROWTH, max: SPAWN_CHANCE_LEVELS.rare, parent: 'splitterUnlock', parentLevel: 1 },
  { id: 'seekerChance', base: 150, growth: CHANCE_NODE_GROWTH, max: SPAWN_CHANCE_LEVELS.rare, parent: 'seekerUnlock', parentLevel: 1 },
  { id: 'midasChance', base: 180, growth: CHANCE_NODE_GROWTH, max: SPAWN_CHANCE_LEVELS.rare, parent: 'midasUnlock', parentLevel: 1 },
  { id: 'explosiveChance', base: 240, growth: CHANCE_NODE_GROWTH, max: SPAWN_CHANCE_LEVELS.epic, parent: 'explosiveUnlock', parentLevel: 1 },
  { id: 'heavyChance', base: 300, growth: CHANCE_NODE_GROWTH, max: SPAWN_CHANCE_LEVELS.legendary, parent: 'heavyUnlock', parentLevel: 1 },
  // [LOGIC B: crit nodes] Crit Chance (from Power) → Crit Damage (needs Crit Chance 1). Provisional costs.
  { id: 'critChance', base: 25, growth: 1.5, max: CRIT_CHANCE_MAX_LEVEL, parent: 'power', parentLevel: 1 },
  { id: 'critDamage', base: 30, growth: 1.45, max: CRIT_DAMAGE_MAX_LEVEL, parent: 'critChance', parentLevel: 1 },
  // phase 4b: First Break (Ball branch, needs Power 1): opening OPENING_S → 0 s at max.
  { id: 'firstBreak', base: 20, growth: 1.6, max: FIRST_BREAK_MAX, parent: 'power', parentLevel: 1 },
  // Phase 4c preview 3: special pixels. Unlock (needs its Level) + a Chance node (share base → max over 5 levels).
  { id: 'goldPixelUnlock', base: GOLD_PIXEL_UNLOCK_COST, growth: 1, max: 1, parent: 'coinValue', parentLevel: 1, minLevel: GOLD_PIXEL_UNLOCK_LEVEL },
  { id: 'goldPixelChance', base: 60, growth: SPECIAL_CHANCE_GROWTH, max: SPECIAL_CHANCE_LEVELS, parent: 'goldPixelUnlock', parentLevel: 1 },
  { id: 'ballPixelUnlock', base: BALL_PIXEL_UNLOCK_COST, growth: 1, max: 1, parent: 'extraBall', parentLevel: 1, minLevel: BALL_PIXEL_UNLOCK_LEVEL },
  { id: 'ballPixelChance', base: 100, growth: SPECIAL_CHANCE_GROWTH, max: SPECIAL_CHANCE_LEVELS, parent: 'ballPixelUnlock', parentLevel: 1 },
  { id: 'bombPixelUnlock', base: BOMB_PIXEL_UNLOCK_COST, growth: 1, max: 1, parent: 'bombUnlock', parentLevel: 1, minLevel: BOMB_PIXEL_UNLOCK_LEVEL },
  { id: 'bombPixelChance', base: 150, growth: SPECIAL_CHANCE_GROWTH, max: SPECIAL_CHANCE_LEVELS, parent: 'bombPixelUnlock', parentLevel: 1 },
  // Phase 4c preview 4: Auto Summon (Coins branch, needs Cheaper Balls 1 and its Level): levels 1–9 an active skill, 10 always on.
  { id: 'autoSummon', base: AUTO_SUMMON_COST, growth: AUTO_SUMMON_GROWTH, max: AUTO_SUMMON_MAX, parent: 'bulk', parentLevel: 1, minLevel: AUTO_SUMMON_UNLOCK_LEVEL },
];
