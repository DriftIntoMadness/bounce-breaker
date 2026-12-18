import {
  AUTO_SUMMON_COOLDOWN_MIN_S,
  AUTO_SUMMON_COOLDOWN_S,
  AUTO_SUMMON_DURATION_MAX_S,
  AUTO_SUMMON_DURATION_S,
  AUTO_SUMMON_MAX,
  BALL_CLASSES,
  BALL_HP,
  BOUNCY_DAMAGE_PER_LEVEL,
  BOUNCY_SPEED_CAP_BASE,
  BOUNCY_SPEED_CAP_MAX,
  BURN_FRAC_BASE,
  DRILL_DEPTH_BASE,
  DRILL_DEPTH_MAX,
  DRILL_HP_MULT_BASE,
  DRILL_HP_MULT_MAX,
  MIDAS_COIN_MULT_BASE,
  MIDAS_COIN_MULT_MAX,
  MIDAS_DAMAGE_PER_LEVEL,
  MINI_HP_BASE,
  MINI_HP_MAX,
  OPENING_S,
  SEEKER_DAMAGE_PER_LEVEL,
  SEEKER_TURN_BASE_DEG,
  SEEKER_TURN_MAX_DEG,
  SPLIT_EVERY_BASE,
  SPLIT_EVERY_MAX,
  BURN_FRAC_MAX,
  BURNING_HP_MULT_BASE,
  BURNING_HP_MULT_MAX,
  EXPLOSIVE_RADIUS_BASE,
  EXPLOSIVE_RADIUS_PER_LEVEL,
  EXPLOSIVE_SPLASH_BASE,
  EXPLOSIVE_SPLASH_MAX,
  BALL_SPEED,
  BASIC_FREE_BALLS,
  BLAST_POWER_PER_LEVEL,
  BLAST_RADIUS_PER_LEVEL,
  BOMB_COOLDOWN_S,
  BOMB_DAMAGE_MULT,
  BOMB_RADIUS_BASE,
  BOMB_COOLDOWN_MIN_S,
  BULK_DISCOUNT_PER_LEVEL,
  COIN_VALUE_MULT_PER_LEVEL,
  EXTRA_BALL_PER_LEVEL,
  HEAVY_DAMAGE_MULT,
  HEAVY_IMPACT_PER_LEVEL,
  HEAVY_SPEED_MULT,
  POWER_MULT_PER_LEVEL,
  SPECIAL_SHARE,
  type SpecialShareDef,
  SPEED_PER_LEVEL,
  TOUGHNESS_PER_LEVEL,
  TREE_NODES,
  type TreeNodeDef,
  type TreeNodeId,
} from '../config/balance';

import { CLS_BOUNCY, CLS_BURNING, CLS_DRILL, CLS_HEAVY, CLS_MIDAS, CLS_MINI, CLS_SEEKER } from './economy';

export type { TreeNodeId } from '../config/balance';

/** Number of tree nodes (including the root). */
export const NODE_COUNT = TREE_NODES.length;

const INDEX = new Map<TreeNodeId, number>(TREE_NODES.map((n, i) => [n.id, i]));

/** Index of a node id in TREE_NODES; −1 if unknown. */
export function nodeIndex(id: string): number {
  return INDEX.get(id as TreeNodeId) ?? -1;
}

function idx(id: TreeNodeId): number {
  return INDEX.get(id)!;
}

export const NODE_ROOT = idx('root');
export const NODE_POWER = idx('power');
export const NODE_HEAVY_UNLOCK = idx('heavyUnlock');
export const NODE_HEAVY_IMPACT = idx('heavyImpact');
export const NODE_SPEED = idx('speed');
export const NODE_COIN_VALUE = idx('coinValue');
export const NODE_BULK = idx('bulk');
export const NODE_TOUGHNESS = idx('toughness');
export const NODE_EXTRA_BALL = idx('extraBall');
export const NODE_BOMB_UNLOCK = idx('bombUnlock');
export const NODE_BLAST_POWER = idx('blastPower');
export const NODE_BLAST_RADIUS = idx('blastRadius');
export const NODE_RECHARGE = idx('recharge');
// [LOGIC A: class nodes]
export const NODE_EXPLOSIVE_UNLOCK = idx('explosiveUnlock');
export const NODE_EXPLOSIVE_POWER = idx('explosivePower');
export const NODE_EXPLOSIVE_SIZE = idx('explosiveSize');
export const NODE_BOUNCY_UNLOCK = idx('bouncyUnlock');
export const NODE_BOUNCY_SPEED = idx('bouncySpeed');
export const NODE_BOUNCY_DAMAGE = idx('bouncyDamage');
export const NODE_BURNING_UNLOCK = idx('burningUnlock');
export const NODE_BURN_DAMAGE = idx('burnDamage');
export const NODE_BURNING_TOUGHNESS = idx('burningToughness');
export const NODE_SPLITTER_UNLOCK = idx('splitterUnlock');
export const NODE_SPLIT_RATE = idx('splitRate');
export const NODE_MINI_LIFESPAN = idx('miniLifespan');
export const NODE_DRILL_UNLOCK = idx('drillUnlock');
export const NODE_DRILL_DEPTH = idx('drillDepth');
export const NODE_DRILL_TOUGHNESS = idx('drillToughness');
export const NODE_SEEKER_UNLOCK = idx('seekerUnlock');
export const NODE_SEEKER_TURN = idx('seekerTurn');
export const NODE_SEEKER_DAMAGE = idx('seekerDamage');
export const NODE_MIDAS_UNLOCK = idx('midasUnlock');
export const NODE_MIDAS_TOUCH = idx('midasTouch');
export const NODE_MIDAS_DAMAGE = idx('midasDamage');
export const NODE_FIRST_BREAK = idx('firstBreak');
// Phase 4c preview 3: special pixels
export const NODE_GOLD_PIXEL_UNLOCK = idx('goldPixelUnlock');
export const NODE_GOLD_PIXEL_CHANCE = idx('goldPixelChance');
export const NODE_BALL_PIXEL_UNLOCK = idx('ballPixelUnlock');
export const NODE_BALL_PIXEL_CHANCE = idx('ballPixelChance');
export const NODE_BOMB_PIXEL_UNLOCK = idx('bombPixelUnlock');
export const NODE_BOMB_PIXEL_CHANCE = idx('bombPixelChance');
// Phase 4c preview 4
export const NODE_AUTO_SUMMON = idx('autoSummon');

/** Unlock node index per class id (−1: always unlocked if buyable, or never sold). */
export const CLASS_UNLOCK_NODE: readonly number[] = BALL_CLASSES.map((c) => (c.unlockNode === null ? -1 : idx(c.unlockNode)));

/** Parent index per node (−1 for the root). */
const PARENT = TREE_NODES.map((n) => (n.parent === null ? -1 : idx(n.parent)));

export function nodeDef(i: number): TreeNodeDef {
  return TREE_NODES[i]!;
}

/** Fresh tree levels: everything 0 except the root at 1. */
export function freshTreeLevels(): Int32Array {
  const levels = new Int32Array(NODE_COUNT);
  levels[NODE_ROOT] = 1;
  return levels;
}

/** Cost of the next level of node i at its current level, ignoring max: round(base × growth^level), at least 1. */
export function nodeCostAt(i: number, level: number): number {
  const d = TREE_NODES[i]!;
  return Math.max(1, Math.round(d.base * d.growth ** level));
}

/** Level (levelNumber) node i needs reached before it can be bought ("Reach Level N"); 0 = none. */
export function nodeMinLevel(i: number): number {
  return TREE_NODES[i]?.minLevel ?? 0;
}

/**
 * True when the node's parent has the required level and `reachedLevel`
 * (levelNumber of the highest tier reached = game.levelNumber) ≥ the node's
 * minLevel. The root is never "unlocked" for buying.
 */
export function isNodeUnlocked(levels: Int32Array, i: number, reachedLevel: number): boolean {
  const p = PARENT[i]!;
  if (p < 0) return false;
  return levels[p]! >= TREE_NODES[i]!.parentLevel && reachedLevel >= nodeMinLevel(i);
}

export function isNodeMaxed(levels: Int32Array, i: number): boolean {
  return levels[i]! >= TREE_NODES[i]!.max;
}

/** Cost of the next level, or −1 if the node cannot be bought (root or maxed). Ignores locks. */
export function nextNodeCost(levels: Int32Array, i: number): number {
  if (i === NODE_ROOT || isNodeMaxed(levels, i)) return -1;
  return nodeCostAt(i, levels[i]!);
}

export type NodeState = 'owned-root' | 'locked' | 'maxed' | 'unaffordable' | 'affordable';

/** UI state of node i with the given points and level reached ('locked' covers both the parent and the "Reach Level N" lock). */
export function nodeState(levels: Int32Array, i: number, coins: number, reachedLevel: number): NodeState {
  if (i === NODE_ROOT) return 'owned-root';
  if (!isNodeUnlocked(levels, i, reachedLevel)) return 'locked';
  if (isNodeMaxed(levels, i)) return 'maxed';
  return coins >= nodeCostAt(i, levels[i]!) ? 'affordable' : 'unaffordable';
}

/** Stats derived from tree levels. Shared by all balls of a class, so upgrades apply to existing balls instantly. */
export interface DerivedStats {
  /** Basic ball damage = 1.18^Power (float). Same as `damage`. */
  power: number;
  /** Basic ball damage (float, never floored). */
  damage: number;
  /** Ball HP (bounces) of a new ball. */
  ballHp: number;
  /** Free basic balls per run. */
  freeBalls: number;
  damageBasic: number;
  damageHeavy: number;
  speedBasic: number;
  speedHeavy: number;
  coinMult: number;
  priceMult: number;
  heavyUnlocked: boolean;
  bombUnlocked: boolean;
  /** HP each cell in the blast loses. */
  bombDamage: number;
  /** Blast radius, cells. */
  bombRadius: number;
  /** Recharge time, game seconds. */
  bombCooldown: number;
  // [LOGIC A: classes] per class id (BALL_CLASSES order); filled by computeDerived.
  /** 1 = the class can be bought (buyable and its Unlock node owned). */
  classUnlocked: Uint8Array;
  /** Damage per hit, by class (floats). */
  classDamage: Float64Array;
  /** Speed, cells per game second, by class (Bouncy: before its per-ball bounce boost). */
  classSpeed: Float64Array;
  /** Ball HP of a new ball, by class, outside the tutorial: max(1, round(ballHp × class HP factor)). */
  classBallHp: Float64Array;
  /** Explosive: splash factor (× hit damage) and splash radius (whole cells). */
  explosiveSplash: number;
  explosiveRadius: number;
  /** Bouncy: per-ball speed factor cap. */
  bouncyCap: number;
  /** Burning: burn tick damage = burnFrac × the hit's damage; ball HP factor. */
  burnFrac: number;
  burningHpMult: number;
  /** Splitter: a mini every this many pixel breaks; mini ball HP. */
  splitEvery: number;
  miniHp: number;
  /** Drill: pixels passed through after each frame bounce; ball HP factor. */
  drillDepth: number;
  drillHpMult: number;
  /** Seeker: turn rate, degrees per game second. */
  seekerTurnDeg: number;
  /** Midas: coin multiplier on pixels it damages directly. */
  midasCoinMult: number;
  /** Phase 4b: opening length (real seconds from the run's first ball; 0 = no opening). See run.openingLeft. */
  openingSeconds: number;
  /** Phase 4c preview 3: share of a picture's pixels that are ball / gold / bomb pixels (0 = locked). See specials.ts. */
  ballPixelShare: number;
  goldPixelShare: number;
  bombPixelShare: number;
  /** Phase 4c preview 4: Auto Summon level (0 = locked; AUTO_SUMMON_MAX = always on), its active time and recharge (game s; 0 when locked or permanent). */
  autoLevel: number;
  autoDuration: number;
  autoCooldown: number;
}

export function makeDerived(): DerivedStats {
  return {
    power: 0,
    damage: 0,
    ballHp: 0,
    freeBalls: 0,
    damageBasic: 0,
    damageHeavy: 0,
    speedBasic: 0,
    speedHeavy: 0,
    coinMult: 0,
    priceMult: 0,
    heavyUnlocked: false,
    bombUnlocked: false,
    bombDamage: 0,
    bombRadius: 0,
    bombCooldown: 0,
    classUnlocked: new Uint8Array(BALL_CLASSES.length),
    classDamage: new Float64Array(BALL_CLASSES.length),
    classSpeed: new Float64Array(BALL_CLASSES.length),
    classBallHp: new Float64Array(BALL_CLASSES.length),
    explosiveSplash: 0,
    explosiveRadius: 0,
    bouncyCap: 0,
    burnFrac: 0,
    burningHpMult: 0,
    splitEvery: 0,
    miniHp: 0,
    drillDepth: 0,
    drillHpMult: 0,
    seekerTurnDeg: 0,
    midasCoinMult: 0,
    openingSeconds: 0,
    ballPixelShare: 0,
    goldPixelShare: 0,
    bombPixelShare: 0,
    autoLevel: 0,
    autoDuration: 0,
    autoCooldown: 0,
  };
}

/** Ball HP factor of class c (Burning / Drill from their Toughness nodes, else the table). */
export function classHpMult(c: number, d: DerivedStats): number {
  if (c === CLS_BURNING) return d.burningHpMult;
  if (c === CLS_DRILL) return d.drillHpMult;
  return BALL_CLASSES[c]?.hpMult ?? 1;
}

/** a at node level 0, exactly b at node i's max level, linear in between (clamped). */
export function nodeLerp(i: number, level: number, a: number, b: number): number {
  const max = TREE_NODES[i]!.max;
  const t = max > 0 ? Math.min(1, Math.max(0, level / max)) : 0;
  return round9(a + (b - a) * t);
}

/** Basic ball damage at a Power level: 1.18^level (float). */
export function powerDamage(level: number): number {
  return POWER_MULT_PER_LEVEL ** level;
}

/** Heavy damage: basic damage × 3 × (1 + 0.1 × Heavy Impact level). Not floored. */
export function heavyDamage(damage: number, impactLevel: number): number {
  return damage * HEAVY_DAMAGE_MULT * (1 + HEAVY_IMPACT_PER_LEVEL * impactLevel);
}

/** Bomb damage: basic damage × 5 × (1 + 0.25 × Blast Power level). Not floored. */
export function bombDamage(damage: number, blastPowerLevel: number): number {
  return damage * BOMB_DAMAGE_MULT * (1 + BLAST_POWER_PER_LEVEL * blastPowerLevel);
}

/** Coin multiplier at a Coin Value level: 1.08^level. */
export function coinMultAt(level: number): number {
  return COIN_VALUE_MULT_PER_LEVEL ** level;
}

/** Ball HP at a Toughness level: round(60 × (1 + 0.1 × level)). */
export function ballHpAt(level: number): number {
  return Math.round(BALL_HP * (1 + TOUGHNESS_PER_LEVEL * level));
}

/** Free basic balls per run at an Extra Ball level. */
export function freeBallsAt(level: number): number {
  return BASIC_FREE_BALLS + EXTRA_BALL_PER_LEVEL * level;
}

/** Blast radius (cells) at a Blast Radius level. */
export function bombRadius(level: number): number {
  return round9(BOMB_RADIUS_BASE + BLAST_RADIUS_PER_LEVEL * level);
}

/**
 * Bomb cooldown (game seconds) at a Recharge level: linear from
 * BOMB_COOLDOWN_S at level 0 to exactly BOMB_COOLDOWN_MIN_S at the Recharge
 * node's max level (clamped outside 0..max).
 */
export function bombCooldown(level: number): number {
  const max = TREE_NODES[NODE_RECHARGE]!.max;
  const t = max > 0 ? Math.min(1, Math.max(0, level / max)) : 0;
  return round9(BOMB_COOLDOWN_S - (BOMB_COOLDOWN_S - BOMB_COOLDOWN_MIN_S) * t);
}

/**
 * Opening length (real seconds) at a First Break level (phase 4b): OPENING_S at level 0, linear down to
 * exactly 0 (pixels break at once) at the node's max level.
 */
export function openingSecondsAt(level: number): number {
  return Math.max(0, nodeLerp(NODE_FIRST_BREAK, level, OPENING_S, 0));
}

/**
 * Share of a picture's pixels of one special kind (phase 4c preview 3): 0 while its Unlock node is not owned,
 * else base + perLevel × its Chance level (0.3% → 0.8% for gold over 5 levels).
 */
export function specialShareAt(def: SpecialShareDef, unlockLevel: number, chanceLevel: number): number {
  if (unlockLevel < 1) return 0;
  return round9(def.base + def.perLevel * Math.max(0, chanceLevel));
}

/** True at the Auto Summon level that makes it permanent (an On/Off toggle). */
export function isAutoPermanent(level: number): boolean {
  return level >= AUTO_SUMMON_MAX;
}

/** Fraction 0..1 of the way from Auto Summon level 1 to level AUTO_SUMMON_MAX − 1 (clamped). */
function autoT(level: number): number {
  const span = AUTO_SUMMON_MAX - 2;
  return span > 0 ? Math.min(1, Math.max(0, (level - 1) / span)) : 0;
}

/**
 * Auto Summon active time (game seconds) at a level (phase 4c §9): 0 when locked (0) or permanent (max),
 * else AUTO_SUMMON_DURATION_S at level 1, linear to AUTO_SUMMON_DURATION_MAX_S at level max − 1 (5 s → 25 s).
 */
export function autoSummonDuration(level: number): number {
  if (level < 1 || isAutoPermanent(level)) return 0;
  return round9(AUTO_SUMMON_DURATION_S + (AUTO_SUMMON_DURATION_MAX_S - AUTO_SUMMON_DURATION_S) * autoT(level));
}

/** Auto Summon recharge (game seconds) at a level: 0 when locked or permanent, else 45 s at level 1 → 25 s at level max − 1. */
export function autoSummonCooldown(level: number): number {
  if (level < 1 || isAutoPermanent(level)) return 0;
  return round9(AUTO_SUMMON_COOLDOWN_S - (AUTO_SUMMON_COOLDOWN_S - AUTO_SUMMON_COOLDOWN_MIN_S) * autoT(level));
}

/** Rounds away float noise (1.6 + 3 × 0.4 = 2.8000000000000003 → 2.8). */
function round9(x: number): number {
  return Math.round(x * 1e9) / 1e9;
}

/** Recomputes derived stats from tree levels into `out`. */
export function computeDerived(levels: Int32Array, out: DerivedStats): DerivedStats {
  const damage = powerDamage(levels[NODE_POWER]!);
  const speed = BALL_SPEED * (1 + SPEED_PER_LEVEL * levels[NODE_SPEED]!);
  out.power = damage;
  out.damage = damage;
  out.damageBasic = damage;
  out.damageHeavy = heavyDamage(damage, levels[NODE_HEAVY_IMPACT]!);
  out.speedBasic = speed;
  out.speedHeavy = speed * HEAVY_SPEED_MULT;
  out.coinMult = coinMultAt(levels[NODE_COIN_VALUE]!);
  out.priceMult = BULK_DISCOUNT_PER_LEVEL ** levels[NODE_BULK]!;
  out.ballHp = ballHpAt(levels[NODE_TOUGHNESS]!);
  out.freeBalls = freeBallsAt(levels[NODE_EXTRA_BALL]!);
  out.heavyUnlocked = levels[NODE_HEAVY_UNLOCK]! >= 1;
  out.bombUnlocked = levels[NODE_BOMB_UNLOCK]! >= 1;
  out.bombDamage = bombDamage(damage, levels[NODE_BLAST_POWER]!);
  out.bombRadius = bombRadius(levels[NODE_BLAST_RADIUS]!);
  out.bombCooldown = bombCooldown(levels[NODE_RECHARGE]!);
  // [LOGIC A: classes]
  out.explosiveSplash = nodeLerp(NODE_EXPLOSIVE_POWER, levels[NODE_EXPLOSIVE_POWER]!, EXPLOSIVE_SPLASH_BASE, EXPLOSIVE_SPLASH_MAX);
  out.explosiveRadius = EXPLOSIVE_RADIUS_BASE + EXPLOSIVE_RADIUS_PER_LEVEL * levels[NODE_EXPLOSIVE_SIZE]!;
  out.bouncyCap = nodeLerp(NODE_BOUNCY_SPEED, levels[NODE_BOUNCY_SPEED]!, BOUNCY_SPEED_CAP_BASE, BOUNCY_SPEED_CAP_MAX);
  out.burnFrac = nodeLerp(NODE_BURN_DAMAGE, levels[NODE_BURN_DAMAGE]!, BURN_FRAC_BASE, BURN_FRAC_MAX);
  out.burningHpMult = nodeLerp(NODE_BURNING_TOUGHNESS, levels[NODE_BURNING_TOUGHNESS]!, BURNING_HP_MULT_BASE, BURNING_HP_MULT_MAX);
  out.splitEvery = Math.round(nodeLerp(NODE_SPLIT_RATE, levels[NODE_SPLIT_RATE]!, SPLIT_EVERY_BASE, SPLIT_EVERY_MAX));
  out.miniHp = Math.round(nodeLerp(NODE_MINI_LIFESPAN, levels[NODE_MINI_LIFESPAN]!, MINI_HP_BASE, MINI_HP_MAX));
  out.drillDepth = Math.round(nodeLerp(NODE_DRILL_DEPTH, levels[NODE_DRILL_DEPTH]!, DRILL_DEPTH_BASE, DRILL_DEPTH_MAX));
  out.drillHpMult = nodeLerp(NODE_DRILL_TOUGHNESS, levels[NODE_DRILL_TOUGHNESS]!, DRILL_HP_MULT_BASE, DRILL_HP_MULT_MAX);
  out.seekerTurnDeg = nodeLerp(NODE_SEEKER_TURN, levels[NODE_SEEKER_TURN]!, SEEKER_TURN_BASE_DEG, SEEKER_TURN_MAX_DEG);
  out.midasCoinMult = nodeLerp(NODE_MIDAS_TOUCH, levels[NODE_MIDAS_TOUCH]!, MIDAS_COIN_MULT_BASE, MIDAS_COIN_MULT_MAX);
  out.openingSeconds = openingSecondsAt(levels[NODE_FIRST_BREAK]!);
  out.ballPixelShare = specialShareAt(SPECIAL_SHARE.ball, levels[NODE_BALL_PIXEL_UNLOCK]!, levels[NODE_BALL_PIXEL_CHANCE]!);
  out.goldPixelShare = specialShareAt(SPECIAL_SHARE.gold, levels[NODE_GOLD_PIXEL_UNLOCK]!, levels[NODE_GOLD_PIXEL_CHANCE]!);
  out.bombPixelShare = specialShareAt(SPECIAL_SHARE.bomb, levels[NODE_BOMB_PIXEL_UNLOCK]!, levels[NODE_BOMB_PIXEL_CHANCE]!);
  out.autoLevel = levels[NODE_AUTO_SUMMON]!;
  out.autoDuration = autoSummonDuration(out.autoLevel);
  out.autoCooldown = autoSummonCooldown(out.autoLevel);
  for (let c = 0; c < BALL_CLASSES.length; c++) {
    const def = BALL_CLASSES[c]!;
    const u = CLASS_UNLOCK_NODE[c]!;
    out.classUnlocked[c] = def.buyable && (u < 0 || levels[u]! >= 1) ? 1 : 0;
    out.classSpeed[c] = speed * def.speedMult;
    out.classDamage[c] = damage * def.damageMult;
    out.classBallHp[c] = Math.max(1, Math.round(out.ballHp * classHpMult(c, out)));
  }
  out.classBallHp[CLS_MINI] = out.miniHp; // own short life, not Toughness
  out.classDamage[CLS_HEAVY] = out.damageHeavy; // + Heavy Impact
  out.classSpeed[CLS_HEAVY] = out.speedHeavy;
  out.classDamage[CLS_BOUNCY] = damage * (BALL_CLASSES[CLS_BOUNCY]!.damageMult + BOUNCY_DAMAGE_PER_LEVEL * levels[NODE_BOUNCY_DAMAGE]!);
  out.classDamage[CLS_SEEKER] = damage * (BALL_CLASSES[CLS_SEEKER]!.damageMult + SEEKER_DAMAGE_PER_LEVEL * levels[NODE_SEEKER_DAMAGE]!);
  out.classDamage[CLS_MIDAS] = damage * (BALL_CLASSES[CLS_MIDAS]!.damageMult + MIDAS_DAMAGE_PER_LEVEL * levels[NODE_MIDAS_DAMAGE]!);
  return out;
}
