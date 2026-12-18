import { BALL_CLASSES, type Rarity, SPAWN_BASIC_FLOOR, SPAWN_CHANCE_BASE, SPAWN_CHANCE_MAX, TREE_NODES } from '../config/balance';
import { CLS_BASIC } from './economy';
import { CLASS_UNLOCK_NODE, nodeIndex } from './tree';

/**
 * Phase 4c random spawns (docs/specs/phase4c-random-spawns.md §1–§2): every paid
 * Summon rolls its class from per-class chances. Pure functions, no allocations
 * after module load.
 */

/** Rarity per class id (Basic and the mini are 'common'). */
export const CLASS_RARITY: readonly Rarity[] = BALL_CLASSES.map((c) => c.rarity);

/** Chance node index per class id (−1: Basic, mini). */
export const CLASS_CHANCE_NODE: readonly number[] = BALL_CLASSES.map((c) => (c.chanceNode === null ? -1 : nodeIndex(c.chanceNode)));

/** Spawn rolls in a ring buffer of SPAWN_FX_CAPACITY; write at head % capacity, then head++. */
export interface SpawnFx {
  head: number;
  /** Class id of the spawned ball. */
  cls: Uint8Array;
  /** Game time of the spawn. */
  time: Float64Array;
}
export const SPAWN_FX_CAPACITY = 32;

export function makeSpawnFx(): SpawnFx {
  return { head: 0, cls: new Uint8Array(SPAWN_FX_CAPACITY), time: new Float64Array(SPAWN_FX_CAPACITY) };
}

/** Records one spawned ball (allocation-free). */
export function writeSpawnFx(fx: SpawnFx, cls: number, time: number): void {
  const k = fx.head % SPAWN_FX_CAPACITY;
  fx.cls[k] = cls;
  fx.time[k] = time;
  fx.head++;
}

/**
 * Raw chance of a special class (unlocked) at Chance node level `level`, before the Basic floor:
 * SPAWN_CHANCE_BASE[rarity] at 0, linear to exactly SPAWN_CHANCE_MAX[rarity] at the node's max level.
 * 0 for Basic, the mini and unknown ids.
 */
export function classChanceAt(cls: number, level: number): number {
  const node = CLASS_CHANCE_NODE[cls] ?? -1;
  if (node < 0) return 0;
  const r = CLASS_RARITY[cls]!;
  const max = TREE_NODES[node]!.max;
  const t = max > 0 ? Math.min(1, Math.max(0, level / max)) : 0;
  const a = SPAWN_CHANCE_BASE[r];
  return Math.round((a + (SPAWN_CHANCE_MAX[r] - a) * t) * 1e9) / 1e9;
}

/**
 * Spawn chance of every class from tree levels into `out` (length BALL_CLASSES.length), summing to 1:
 * locked classes and the mini 0; unlocked specials classChanceAt(their Chance level); Basic the rest. If the
 * specials add up to more than 1 − SPAWN_BASIC_FLOOR they are all scaled down proportionally so Basic gets
 * exactly the floor.
 */
export function computeSpawnChance(levels: Int32Array, out: Float64Array): Float64Array {
  for (let c = 0; c < out.length; c++) {
    out[c] = 0;
    if (c === CLS_BASIC || !BALL_CLASSES[c]!.buyable) continue;
    const u = CLASS_UNLOCK_NODE[c]!;
    if (u >= 0 && levels[u]! < 1) continue;
    const n = CLASS_CHANCE_NODE[c]!;
    out[c] = classChanceAt(c, n >= 0 ? levels[n]! : 0);
  }
  return applyBasicFloor(out);
}

/**
 * Sets Basic (index CLS_BASIC) to the rest of `out`'s special chances; if those add up to more than
 * 1 − SPAWN_BASIC_FLOOR, scales every special down by the same factor first so Basic gets exactly the floor.
 */
export function applyBasicFloor(out: Float64Array): Float64Array {
  out[CLS_BASIC] = 0;
  let sum = 0;
  for (let c = 0; c < out.length; c++) sum += out[c]!;
  const room = 1 - SPAWN_BASIC_FLOOR;
  if (sum > room) {
    const k = room / sum;
    for (let c = 0; c < out.length; c++) out[c] = out[c]! * k;
    sum = room;
  }
  out[CLS_BASIC] = 1 - sum;
  return out;
}

/**
 * Class id for a uniform roll `u` in [0, 1): the first class whose cumulative chance exceeds u (table order);
 * Basic if float rounding leaves u past the end. Allocation-free.
 */
export function rollClass(chance: Float64Array, u: number): number {
  let acc = 0;
  for (let c = 0; c < chance.length; c++) {
    const p = chance[c]!;
    if (p <= 0) continue;
    acc += p;
    if (u < acc) return c;
  }
  return CLS_BASIC;
}
