/**
 * Every tunable number of ball skins, boxes and achievements (docs/specs/skins.md,
 * "Designer notes (rules)"). Owned by the game designer. Skins are looks only:
 * nothing here may be read by gameplay code in src/game/** except the box,
 * collection and achievement logic itself.
 *
 * Class unlock Levels are imported from balance.ts (never copied).
 */
import {
  BOUNCY_UNLOCK_LEVEL,
  BURNING_UNLOCK_LEVEL,
  DRILL_UNLOCK_LEVEL,
  EXPLOSIVE_UNLOCK_LEVEL,
  HEAVY_UNLOCK_LEVEL,
  MIDAS_UNLOCK_LEVEL,
  RARITIES,
  SEEKER_UNLOCK_LEVEL,
  SPLITTER_UNLOCK_LEVEL,
  type Rarity,
} from './balance';

export { RARITIES, type Rarity };

// ---------------------------------------------------------------- classes

/** The 9 skinnable ball classes (the Splitter mini is not one; it uses the Splitter skin). Keys = BALL_CLASSES[c].key. */
export type SkinClassKey = 'basic' | 'bouncy' | 'burning' | 'drill' | 'splitter' | 'seeker' | 'midas' | 'explosive' | 'heavy';

/** Skinnable classes in unlock order (collection tab order). */
export const SKIN_CLASSES: readonly SkinClassKey[] = ['basic', 'bouncy', 'burning', 'drill', 'splitter', 'seeker', 'midas', 'explosive', 'heavy'];

/**
 * Level each class unlocks at (Basic 0 = always). Only used to find the "newest" class
 * (highest value among the unlocked ones) for the fresh-class rule; whether a class is
 * unlocked is always read from the tree (its Unlock node level ≥ 1), never from this.
 */
export const SKIN_CLASS_UNLOCK_LEVEL: Readonly<Record<SkinClassKey, number>> = {
  basic: 0,
  bouncy: BOUNCY_UNLOCK_LEVEL,
  burning: BURNING_UNLOCK_LEVEL,
  drill: DRILL_UNLOCK_LEVEL,
  splitter: SPLITTER_UNLOCK_LEVEL,
  seeker: SEEKER_UNLOCK_LEVEL,
  midas: MIDAS_UNLOCK_LEVEL,
  explosive: EXPLOSIVE_UNLOCK_LEVEL,
  heavy: HEAVY_UNLOCK_LEVEL,
};

/** Id of every class's always-owned Default skin (today's look; not counted in the 20). */
export const DEFAULT_SKIN_ID = 'default';

// ---------------------------------------------------------------- box skins per class (lead, skins.md §1)

/** Box skins per class by rarity (lead's choice): 8 / 5 / 4 / 2 / 1 = 20 per class, 180 in total. */
export const BOX_SKINS_PER_CLASS: Readonly<Record<Rarity, number>> = { common: 8, uncommon: 5, rare: 4, epic: 2, legendary: 1 };

// ---------------------------------------------------------------- box odds and pity

/**
 * Chance of each rarity per box before pity (sums to 1). Shown to the player on the box screen.
 * Like the spawn odds, each step up is about half as likely or less; legendary 2% so a lucky early
 * legendary can happen (~6% within the first 3 boxes), but most players get it from pity.
 */
export const BOX_ODDS: Readonly<Record<Rarity, number>> = { common: 0.5, uncommon: 0.28, rare: 0.14, epic: 0.06, legendary: 0.02 };

/**
 * Pity: the Nth box in a row without a skin of this rarity or better is guaranteed this rarity or
 * better ("at least one rare+ in every 4 boxes, epic+ in every 8, legendary in every 12").
 * Checked from the top: legendary pity wins over epic pity wins over rare pity. A forced box rolls
 * among the allowed rarities with BOX_ODDS renormalised (rare pity: 14 : 6 : 2; epic pity: 6 : 2).
 * With the base box flow (one per Tier 3) the latest dates are: rare+ by the Tier 12 box (first boss),
 * epic+ by the Tier 24 box, legendary by the Tier 36 box.
 */
export const BOX_PITY: ReadonlyArray<{ readonly rarity: Rarity; readonly every: number }> = [
  { rarity: 'legendary', every: 12 },
  { rarity: 'epic', every: 8 },
  { rarity: 'rare', every: 4 },
];

/** Random numbers drawn per box opening, always exactly this many in this order: rarity, class, skin (unused ones are still drawn). */
export const BOX_RNG_DRAWS = 3;
/**
 * Box n (0-based count of boxes opened before it) uses `new Rng((boxSeed + Math.imul(n + 1, BOX_RNG_STRIDE)) >>> 0)`,
 * so a box's result depends only on the saved boxSeed, the open count and the collection: reloading never rerolls.
 */
export const BOX_RNG_STRIDE = 0x9e3779b1;

// ---------------------------------------------------------------- box sources

/** Tier within a Level whose clear gives a box (owner: "every time you beat tier 3"); tierInLevel() of the won tier. */
export const BOX_TIER_IN_LEVEL = 3;
/** Boxes per clear of such a tier. */
export const BOXES_PER_TIER3_CLEAR = 1;
/** Tutorial box: always this class... */
export const TUTORIAL_BOX_CLASS: SkinClassKey = 'basic';
/** ...at this rarity: a styled two-colour trail and outline on the very first opening; rare+ (animation, effects) stays to discover. */
export const TUTORIAL_BOX_RARITY: Rarity = 'uncommon';
/** The tutorial box does not advance the pity counters (it is not a rolled box). */
export const TUTORIAL_BOX_COUNTS_FOR_PITY = false;

/**
 * Box shards (owner-approved "Proposed change", 2026-12-18): every finished run outside the tutorial,
 * won or failed, gives 1 shard; SHARDS_PER_BOX shards turn into 1 box at once (leftover shards kept).
 * Account-wide, saved. No back-pay for old saves.
 */
export const SHARDS_PER_BOX = 8;
/**
 * Anti-farm guard (lead): a failed / ended run gives a shard only if it reached at least this picture
 * progress (fraction 0..1) before it ended, so "End run" spam gives nothing. A won run always gives one.
 */
export const SHARD_MIN_PROGRESS = 0.1;
/** Rolled boxes (normal pity rules) granted by every achievement unlock, on top of its reward skin (owner-approved). */
export const ACHIEVEMENT_BOX = 1;

/**
 * Old saves (made before skins): a save whose tier ≥ 1 (tutorial cleared) gets the tutorial box once, plus
 * back-pay of min(OLD_SAVE_BACKPAY_MAX, floor((tier − 1) / 3)) boxes for Tier 3s already cleared.
 * Designer's change from the lead's default (no back-pay): the only old saves are the owner's preview saves,
 * and a few boxes to open on the first load are the best preview of the feature. Capped so an old save does
 * not skip the early pity curve. Back-paid boxes are normal rolled boxes (pity counts them).
 */
export const OLD_SAVE_BACKPAY_MAX = 3;

/**
 * A box opened when every box skin of every unlocked class is owned gives skill points instead:
 * max(1, round(FULL_COLLECTION_POINTS_MULT × runPoints(max(1, tier − 1), 100, true))), i.e. what a clear
 * of the highest cleared tier pays. Pity counters do not change on such a box.
 */
export const FULL_COLLECTION_POINTS_MULT = 1;

// ---------------------------------------------------------------- box opening (UI timings, skins.md §2)

/** Glow build-up before the reveal, seconds, by the box's final rarity (rarer = longer). Tap skips the rest after BOX_SKIP_AFTER_S. */
export const BOX_BUILDUP_S: Readonly<Record<Rarity, number>> = { common: 0.8, uncommon: 1.1, rare: 1.5, epic: 2.0, legendary: 2.6 };
/** A tap during the build-up jumps to the reveal only after this many seconds (the shake always plays a little). */
export const BOX_SKIP_AFTER_S = 0.5;
/** Vibration pattern (ms) at the reveal, by rarity; empty = none. Only when the Vibration setting is on. */
export const BOX_VIBRATE_MS: Readonly<Record<Rarity, readonly number[]>> = {
  common: [],
  uncommon: [],
  rare: [],
  epic: [40],
  legendary: [60, 40, 120],
};

// ---------------------------------------------------------------- achievements

/**
 * What an achievement counts. All lifetime, all saved, all only ever go up.
 * - existing GameStats: pixelsBroken, bombsLaunched, runsFailed
 * - new saved counters: crits, bossesBeaten, minis, boxesOpened, pixelsByClass[cls], summonsByClass[cls]
 * pixelsByClass: pixels broken by a direct hit of that class, plus Burning's burn ticks (burning),
 * Explosive's splash (explosive) and Splitter minis' hits (splitter). Bomb skill, bomb pixels and the
 * 90% collapse count for no class. summonsByClass: every ball of that class that enters play (paid,
 * free or from a ball pixel; minis never).
 */
export type AchievementCounter =
  | 'pixelsBroken'
  | 'bombsLaunched'
  | 'runsFailed'
  | 'crits'
  | 'bossesBeaten'
  | 'minis'
  | 'boxesOpened'
  | 'pixelsByClass'
  | 'summonsByClass';

export interface AchievementDef {
  /** Stable id (saved; never rename). */
  readonly id: string;
  /** Draft name (the writer finalises it in src/text/strings.ts; ≤ 18 characters). */
  readonly draftName: string;
  readonly counter: AchievementCounter;
  /** Class of a per-class counter (pixelsByClass / summonsByClass); null otherwise. */
  readonly cls: SkinClassKey | null;
  /** Unlocks when counter ≥ threshold. */
  readonly threshold: number;
  /** The reward skin: its class, rarity (looks follow the ladder for it) and id. Achievement skins never come from boxes. */
  readonly rewardClass: SkinClassKey;
  readonly rewardRarity: Rarity;
  readonly rewardSkinId: string;
  /** One-line art brief for the pixel artist. */
  readonly brief: string;
  /** Bot estimate (npm run sim pacing, seed 1) of real minutes to unlock; players take ~1.3× longer. Documentation only. */
  readonly estMinutes: number;
}

/** How often (game seconds) the game compares counters against thresholds during a run; also at every run end and box opening. */
export const ACHIEVEMENT_CHECK_INTERVAL_S = 0.5;

/** 19 achievements, ordered by expected unlock time. Every class gets at least one reward skin (Basic 3, the others 2). */
export const ACHIEVEMENTS: readonly AchievementDef[] = [
  {
    id: 'pixels_1k', draftName: 'First Cracks', counter: 'pixelsBroken', cls: null, threshold: 1_000,
    rewardClass: 'basic', rewardRarity: 'uncommon', rewardSkinId: 'basic.ach-first-cracks',
    brief: 'White ball with a hairline crack pattern; trail sheds tiny white chips.', estMinutes: 1,
  },
  {
    id: 'bouncy_500', draftName: 'Boing Boing', counter: 'pixelsByClass', cls: 'bouncy', threshold: 500,
    rewardClass: 'bouncy', rewardRarity: 'uncommon', rewardSkinId: 'bouncy.ach-boing',
    brief: 'Green coiled-spring ball (stripes as coils); dashed zig-zag trail.', estMinutes: 5,
  },
  {
    id: 'first_fail', draftName: 'Not Today', counter: 'runsFailed', cls: null, threshold: 1,
    rewardClass: 'basic', rewardRarity: 'rare', rewardSkinId: 'basic.ach-band-aid',
    brief: 'Scuffed white ball with a band-aid cross that blinks; bounces puff a tiny "never give up" spark.', estMinutes: 8,
  },
  {
    id: 'burning_1k', draftName: 'Slow Burn', counter: 'pixelsByClass', cls: 'burning', threshold: 1_000,
    rewardClass: 'burning', rewardRarity: 'rare', rewardSkinId: 'burning.ach-ember',
    brief: 'Orange ember with a pulsing dark-red core and a flickering flame mark; ash-dot trail.', estMinutes: 12,
  },
  {
    id: 'first_boss', draftName: 'Boss Breaker', counter: 'bossesBeaten', cls: null, threshold: 1,
    rewardClass: 'bouncy', rewardRarity: 'epic', rewardSkinId: 'bouncy.ach-champion',
    brief: 'Green ball with a tiny gold crown on top and a glow; glowing green-gold trail; confetti pixels drift off it.', estMinutes: 14,
  },
  {
    id: 'drill_1k', draftName: 'Deep Core', counter: 'pixelsByClass', cls: 'drill', threshold: 1_000,
    rewardClass: 'drill', rewardRarity: 'rare', rewardSkinId: 'drill.ach-deep-core',
    brief: 'Steel drill bit seen head-on, spiral grooves spin (3 frames); rock-dust dots trail.', estMinutes: 23,
  },
  {
    id: 'minis_500', draftName: 'Family Tree', counter: 'minis', cls: null, threshold: 500,
    rewardClass: 'splitter', rewardRarity: 'rare', rewardSkinId: 'splitter.ach-family-tree',
    brief: 'Purple seed pod with a split line; it pulses as if about to burst; leaf-shaped trail dots.', estMinutes: 24,
  },
  {
    id: 'seeker_1k', draftName: 'Homing In', counter: 'pixelsByClass', cls: 'seeker', threshold: 1_000,
    rewardClass: 'seeker', rewardRarity: 'rare', rewardSkinId: 'seeker.ach-homing',
    brief: 'Cyan radar ball: the eye is a sweeping radar line (4 frames); ring-dot trail like pings.', estMinutes: 28,
  },
  {
    id: 'pixels_25k', draftName: 'Wrecking Crew', counter: 'pixelsBroken', cls: null, threshold: 25_000,
    rewardClass: 'drill', rewardRarity: 'epic', rewardSkinId: 'drill.ach-wrecking',
    brief: 'Steel ball with hazard stripes and glowing glints; glowing grey-blue trail; spark particles; breaks throw orange sparks.', estMinutes: 32,
  },
  {
    id: 'midas_500', draftName: 'Gold Digger', counter: 'pixelsByClass', cls: 'midas', threshold: 500,
    rewardClass: 'midas', rewardRarity: 'rare', rewardSkinId: 'midas.ach-nugget',
    brief: 'Lumpy dark-gold nugget with a glint that travels across it; coin-dot trail.', estMinutes: 38,
  },
  {
    id: 'bombs_500', draftName: 'Demolition Pro', counter: 'bombsLaunched', cls: null, threshold: 500,
    rewardClass: 'explosive', rewardRarity: 'rare', rewardSkinId: 'explosive.ach-dynamite',
    brief: 'Red ball wrapped like a dynamite bundle, fuse spark blinks; smoke-puff dot trail.', estMinutes: 45,
  },
  {
    id: 'explosive_1k', draftName: 'Big Bada Boom', counter: 'pixelsByClass', cls: 'explosive', threshold: 1_000,
    rewardClass: 'explosive', rewardRarity: 'epic', rewardSkinId: 'explosive.ach-supernova',
    brief: 'Red-hot core with a white-orange aura that flares; glowing ember trail; ambient sparks; breaks tinted fire-orange.', estMinutes: 48,
  },
  {
    id: 'crits_5k', draftName: 'Bullseye', counter: 'crits', cls: null, threshold: 5_000,
    rewardClass: 'seeker', rewardRarity: 'epic', rewardSkinId: 'seeker.ach-bullseye',
    brief: 'Cyan target rings around the eye, glowing; glowing cyan trail; crosshair particles; breaks tinted cyan.', estMinutes: 50,
  },
  {
    id: 'heavy_100', draftName: 'Heavyweight', counter: 'summonsByClass', cls: 'heavy', threshold: 100,
    rewardClass: 'heavy', rewardRarity: 'epic', rewardSkinId: 'heavy.ach-anvil',
    brief: 'Dark iron ball stamped like an anvil face, light rim glows; glowing heavy trail; dust motes fall from it.', estMinutes: 63,
  },
  {
    id: 'boxes_12', draftName: 'Collector', counter: 'boxesOpened', cls: null, threshold: 12,
    rewardClass: 'midas', rewardRarity: 'epic', rewardSkinId: 'midas.ach-treasure',
    brief: 'Dark-gold ball with a gem inlay that glows; glowing gold trail; tiny coins orbit-drift off; breaks tinted gold.', estMinutes: 90,
  },
  {
    id: 'minis_2500', draftName: 'Big Family', counter: 'minis', cls: null, threshold: 2_500,
    rewardClass: 'splitter', rewardRarity: 'epic', rewardSkinId: 'splitter.ach-mitosis',
    brief: 'Purple cell mid-division: two glowing halves pulse apart and back; glowing twin-line trail; bubble particles.', estMinutes: 115,
  },
  {
    id: 'burning_10k', draftName: 'Wildfire', counter: 'pixelsByClass', cls: 'burning', threshold: 10_000,
    rewardClass: 'burning', rewardRarity: 'legendary', rewardSkinId: 'burning.ach-phoenix',
    brief: 'Phoenix: flame body with two orbiting wing-flames; red-orange-yellow gradient trail with afterimages; feather-ember burst on breaks; rises from a flame on spawn.', estMinutes: 125,
  },
  {
    id: 'bosses_10', draftName: 'Boss Hunter', counter: 'bossesBeaten', cls: null, threshold: 10,
    rewardClass: 'heavy', rewardRarity: 'legendary', rewardSkinId: 'heavy.ach-titan',
    brief: 'Titan: dark-iron ball with an orbiting stone ring and a glowing rune rim; multi-layer shockwave trail; boulder burst on breaks; lands with a ground-slam on spawn.', estMinutes: 180,
  },
  {
    id: 'pixels_100k', draftName: 'Masterpiece', counter: 'pixelsBroken', cls: null, threshold: 100_000,
    rewardClass: 'basic', rewardRarity: 'legendary', rewardSkinId: 'basic.ach-masterpiece',
    brief: 'A tiny framed painting ball: white body with a shifting multicolour paint swirl, orbiting brush dabs; rainbow paint trail; paint-splat burst; spawns with a brush stroke.', estMinutes: 185,
  },
];
