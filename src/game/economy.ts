import {
  BASIC_BALL_BASE,
  BASIC_BALL_GROWTH,
  BASIC_FREE_BALLS,
  BASIC_HALF_SIZE,
  BREAK_BONUS_MULT,
  CLEAR_BONUS_FRACTION,
  COINS_PER_DAMAGE,
  COLLAPSE_THRESHOLD,
  HEAVY_BALL_BASE,
  HEAVY_BALL_GROWTH,
  HEAVY_HALF_SIZE,
  HP_EPSILON,
  TIER_HP_EXPONENT,
} from '../config/balance';

/** Ball classes. Numeric ids index the per-class typed arrays. */
export type BallClass = 'basic' | 'heavy';
export const CLS_BASIC = 0;
export const CLS_HEAVY = 1;
export const CLASS_COUNT = 2;
export const CLASS_NAMES: readonly BallClass[] = ['basic', 'heavy'];
/** Collision box half-size per class id. */
export const HALF_SIZE: readonly number[] = [BASIC_HALF_SIZE, HEAVY_HALF_SIZE];

export function classId(cls: BallClass): number {
  return cls === 'heavy' ? CLS_HEAVY : CLS_BASIC;
}

/**
 * Price of the next ball of a class, given how many of that class are owned
 * and the Bulk Discount price multiplier. Free basic balls cost 0. Otherwise
 * round(base × growth^n × priceMult), at least 1. Ignores MAX_BALLS and locks.
 */
export function ballPrice(cls: number, owned: number, priceMult: number): number {
  if (cls === CLS_BASIC) {
    if (owned < BASIC_FREE_BALLS) return 0;
    return Math.max(1, Math.round(BASIC_BALL_BASE * BASIC_BALL_GROWTH ** (owned - BASIC_FREE_BALLS) * priceMult));
  }
  return Math.max(1, Math.round(HEAVY_BALL_BASE * HEAVY_BALL_GROWTH ** owned * priceMult));
}

/** Pixel max HP multiplier at a tier: tier^TIER_HP_EXPONENT. */
export function tierHpMult(tier: number): number {
  return tier ** TIER_HP_EXPONENT;
}

/** Collapse starts when pixels left ≤ this. */
export function collapseThreshold(totalPixels: number): number {
  return Math.ceil(COLLAPSE_THRESHOLD * totalPixels);
}

/** Clear bonus for a picture with the given total max HP at the current tier. */
export function clearBonus(totalMaxHp: number, coinMult: number): number {
  return CLEAR_BONUS_FRACTION * totalMaxHp * coinMult;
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
