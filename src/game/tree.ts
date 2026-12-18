import {
  BALL_HP,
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
  SPEED_PER_LEVEL,
  TOUGHNESS_PER_LEVEL,
  TREE_NODES,
  type TreeNodeDef,
  type TreeNodeId,
} from '../config/balance';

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

/** True when the node's parent has the required level (the root is never "unlocked" for buying). */
export function isNodeUnlocked(levels: Int32Array, i: number): boolean {
  const p = PARENT[i]!;
  if (p < 0) return false;
  return levels[p]! >= TREE_NODES[i]!.parentLevel;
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

/** UI state of node i with the given coins. */
export function nodeState(levels: Int32Array, i: number, coins: number): NodeState {
  if (i === NODE_ROOT) return 'owned-root';
  if (!isNodeUnlocked(levels, i)) return 'locked';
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
  };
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
  return out;
}
