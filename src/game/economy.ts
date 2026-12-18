import {
  BASIC_BALL_BASE,
  BASIC_BALL_GROWTH,
  BASIC_HALF_SIZE,
  BREAK_BONUS_MULT,
  COINS_PER_DAMAGE,
  COLLAPSE_THRESHOLD,
  HEAVY_BALL_BASE,
  HEAVY_BALL_GROWTH,
  HEAVY_HALF_SIZE,
  HEAVY_WEAR_MULT,
  HP_EPSILON,
  POINTS_BASE,
  POINTS_BOSS_EXP,
  POINTS_CLEAR_MULT,
  POINTS_MIN,
  POINTS_PROGRESS_EXP,
  POINTS_TIER_EXP,
  TIER_HP_BASE,
  TUTORIAL_POINTS,
} from '../config/balance';
import { budget, tierBossMult } from './tiers';

/** Ball classes. Numeric ids index the per-class typed arrays. */
export type BallClass = 'basic' | 'heavy';
export const CLS_BASIC = 0;
export const CLS_HEAVY = 1;
export const CLASS_COUNT = 2;
export const CLASS_NAMES: readonly BallClass[] = ['basic', 'heavy'];
/** Collision box half-size per class id. */
export const HALF_SIZE: readonly number[] = [BASIC_HALF_SIZE, HEAVY_HALF_SIZE];
/** Ball HP lost per bounce, by class id (Basic 1, Heavy HEAVY_WEAR_MULT). */
export const WEAR_MULT: readonly number[] = [1, HEAVY_WEAR_MULT];

export function classId(cls: BallClass): number {
  return cls === 'heavy' ? CLS_HEAVY : CLS_BASIC;
}

/**
 * Price of the next paid ball of a class in this run, given how many of that
 * class were already bought (paid) this run and the Cheaper Balls price
 * multiplier (the Game passes discount × tierPriceScale(T)):
 * max(1, round(base × growth^bought × priceMult)). Free balls are
 * handled by the Game. Ignores MAX_BALLS and locks.
 */
export function ballPrice(cls: number, bought: number, priceMult: number): number {
  if (cls === CLS_BASIC) return Math.max(1, Math.round(BASIC_BALL_BASE * BASIC_BALL_GROWTH ** bought * priceMult));
  return Math.max(1, Math.round(HEAVY_BALL_BASE * HEAVY_BALL_GROWTH ** bought * priceMult));
}

/** Collapse starts when pixels left ≤ this. */
export function collapseThreshold(totalPixels: number): number {
  return Math.ceil(COLLAPSE_THRESHOLD * totalPixels);
}

/** Result of one hit on one pixel. Reuse one object (no allocations in the loop). */
export interface HitResult {
  /** HP actually removed: min(damage, HP left). */
  removed: number;
  /** HP left after the hit (exactly 0 when broken). */
  hpAfter: number;
  broke: boolean;
  /** Coins earned: removed × coins/damage × mult, plus max HP × break bonus × mult if it broke. */
  coins: number;
}

export function makeHitResult(): HitResult {
  return { removed: 0, hpAfter: 0, broke: false, coins: 0 };
}

/** Applies `damage` to a pixel with `hpLeft` of `maxHp`. Pure: writes into `out`. */
export function resolveHit(hpLeft: number, maxHp: number, damage: number, coinMult: number, out: HitResult): HitResult {
  const removed = damage < hpLeft ? damage : hpLeft;
  let after = hpLeft - removed;
  let coins = removed * COINS_PER_DAMAGE * coinMult;
  const broke = after <= HP_EPSILON;
  if (broke) {
    after = 0;
    coins += maxHp * BREAK_BONUS_MULT * coinMult;
  }
  out.removed = removed;
  out.hpAfter = after;
  out.broke = broke;
  out.coins = coins;
  return out;
}

/**
 * Total coins a pixel of `maxHp` generates from full HP to broken: all its
 * damage coins (maxHp × COINS_PER_DAMAGE) plus the break bonus, × coinMult.
 * Equals the sum of resolveHit().coins over every hit on it (coinMult is fixed
 * within a run: the tree is only bought between runs). Used for "+X" pop-ups.
 */
export function pixelCoins(maxHp: number, coinMult: number): number {
  return maxHp * (COINS_PER_DAMAGE + BREAK_BONUS_MULT) * coinMult;
}

/**
 * Skill points a finished run pays (phase 3b): tier 0 (the tutorial) pays
 * TUTORIAL_POINTS; tier T ≥ 1 pays max(POINTS_MIN, round(POINTS_BASE ×
 * (budget(T) / boss / TIER_HP_BASE)^POINTS_TIER_EXP × boss^POINTS_BOSS_EXP
 * × (progress / 100)^POINTS_PROGRESS_EXP
 * × (won ? POINTS_CLEAR_MULT : 1))). `progress` is 0–100 (clamped).
 */
export function runPoints(tier: number, progress: number, won: boolean): number {
  if (tier < 1) return TUTORIAL_POINTS;
  const p = Math.min(100, Math.max(0, Number.isFinite(progress) ? progress : 0)) / 100;
  const boss = tierBossMult(tier);
  const tierWeight = (budget(tier) / boss / TIER_HP_BASE) ** POINTS_TIER_EXP * boss ** POINTS_BOSS_EXP;
  const raw = POINTS_BASE * tierWeight * p ** POINTS_PROGRESS_EXP * (won ? POINTS_CLEAR_MULT : 1);
  return Math.max(POINTS_MIN, Math.round(raw));
}
