import {
  BALL_SPEED,
  BLAST_POWER_PER_LEVEL,
  BLAST_RADIUS_PER_LEVEL,
  BOMB_COOLDOWN_S,
  BOMB_DAMAGE_MULT,
  BOMB_RADIUS_BASE,
  RECHARGE_PER_LEVEL,
  BULK_DISCOUNT_PER_LEVEL,
  COIN_VALUE_PER_LEVEL,
  HEAVY_DAMAGE_MULT,
  HEAVY_IMPACT_PER_LEVEL,
  HEAVY_SPEED_MULT,
  POWER_PER_LEVEL,
  SPEED_PER_LEVEL,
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
  power: number;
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

/**
 * Relative tolerance before flooring heavy damage. The balance constants are
 * short decimals (e.g. 0.1), so the exact product is a fraction with a small
 * denominator; float error is ~1e-15 relative and must not floor it 1 too low
 * (15 × 3 × 1.4 = 62.99999999999999 in floats).
 */
const HEAVY_FLOOR_EPS = 1e-9;

/** Heavy damage with the given Power and Heavy Impact level. */
export function heavyDamage(power: number, impactLevel: number): number {
  const x = power * HEAVY_DAMAGE_MULT * (1 + HEAVY_IMPACT_PER_LEVEL * impactLevel);
  return Math.floor(x + Math.max(1, Math.abs(x)) * HEAVY_FLOOR_EPS);
}

/** Bomb damage with the given Power and Blast Power level: floor(Power × 5 × (1 + 0.25 × level)). */
export function bombDamage(power: number, blastPowerLevel: number): number {
  const x = power * BOMB_DAMAGE_MULT * (1 + BLAST_POWER_PER_LEVEL * blastPowerLevel);
  return Math.floor(x + Math.max(1, Math.abs(x)) * HEAVY_FLOOR_EPS);
}

/** Blast radius (cells) at a Blast Radius level. */
export function bombRadius(level: number): number {
  return round9(BOMB_RADIUS_BASE + BLAST_RADIUS_PER_LEVEL * level);
}

/** Bomb cooldown (game seconds) at a Recharge level. */
export function bombCooldown(level: number): number {
  return round9(BOMB_COOLDOWN_S * RECHARGE_PER_LEVEL ** level);
}

/** Rounds away float noise (1.6 + 3 × 0.4 = 2.8000000000000003 → 2.8). */
function round9(x: number): number {
  return Math.round(x * 1e9) / 1e9;
}

/** Recomputes derived stats from tree levels into `out`. */
export function computeDerived(levels: Int32Array, out: DerivedStats): DerivedStats {
  const power = 1 + POWER_PER_LEVEL * levels[NODE_POWER]!;
  const speed = BALL_SPEED * (1 + SPEED_PER_LEVEL * levels[NODE_SPEED]!);
  out.power = power;
  out.damageBasic = power;
  out.damageHeavy = heavyDamage(power, levels[NODE_HEAVY_IMPACT]!);
  out.speedBasic = speed;
  out.speedHeavy = speed * HEAVY_SPEED_MULT;
  out.coinMult = 1 + COIN_VALUE_PER_LEVEL * levels[NODE_COIN_VALUE]!;
  out.priceMult = BULK_DISCOUNT_PER_LEVEL ** levels[NODE_BULK]!;
  out.heavyUnlocked = levels[NODE_HEAVY_UNLOCK]! >= 1;
  out.bombUnlocked = levels[NODE_BOMB_UNLOCK]! >= 1;
  out.bombDamage = bombDamage(power, levels[NODE_BLAST_POWER]!);
  out.bombRadius = bombRadius(levels[NODE_BLAST_RADIUS]!);
  out.bombCooldown = bombCooldown(levels[NODE_RECHARGE]!);
  return out;
}
