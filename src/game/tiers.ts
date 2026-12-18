import {
  BALL_PRICE_TIER_EXP,
  BOSS_FROM_LEVEL,
  BOSS_HP_DECAY,
  BOSS_HP_PEAK,
  MAP_FINAL_TIER_HP_MULT,
  MAPS,
  TIER_HP_BASE,
  TIER_HP_GROWTH,
  TIER_HP_LATE_FROM,
  TIER_HP_LATE_GROWTH,
  TIERS_PER_MAP,
  TUTORIAL_MAP,
} from '../config/balance';

/**
 * Tiers and maps (docs/specs/phase2c-runs-economy.md section 3). Tier 0 is the
 * tutorial; tier T ≥ 1 plays MAPS[((T − 1) div TIERS_PER_MAP) mod 16], so maps loop.
 * Display: "Level L - <map> - Tier t" with L = levelNumber(T), t = tierInLevel(T).
 */

/**
 * HP multiplier of the boss tier (Tier 3) of level L (phase 2d boss tiers):
 * MAP_FINAL_TIER_HP_MULT before BOSS_FROM_LEVEL; from there
 * MAP_FINAL_TIER_HP_MULT + (BOSS_HP_PEAK − MAP_FINAL_TIER_HP_MULT) × BOSS_HP_DECAY^(L − BOSS_FROM_LEVEL).
 * The player's lead over the tier HP shrinks with the tier, so the boss
 * extra shrinks too: each boss stays roughly one failed run.
 */
export function bossMult(level: number): number {
  if (level < BOSS_FROM_LEVEL) return MAP_FINAL_TIER_HP_MULT;
  return MAP_FINAL_TIER_HP_MULT + (BOSS_HP_PEAK - MAP_FINAL_TIER_HP_MULT) * BOSS_HP_DECAY ** (level - BOSS_FROM_LEVEL);
}

/**
 * Total HP of every map at tier T ≥ 1: TIER_HP_BASE × GROWTH^(min(T, LATE_FROM) − 1)
 * × LATE_GROWTH^max(0, T − LATE_FROM) × (bossMult(levelNumber(T)) on each level's boss tier, T % TIERS_PER_MAP == 0).
 * Tier 0 has no budget (pixels keep their base HP): returns 0.
 */
export function budget(tier: number): number {
  if (tier < 1) return 0;
  const early = Math.min(tier, TIER_HP_LATE_FROM) - 1;
  const late = Math.max(0, tier - TIER_HP_LATE_FROM);
  const final = tier % TIERS_PER_MAP === 0 ? bossMult(Math.floor((tier - 1) / TIERS_PER_MAP) + 1) : 1;
  return TIER_HP_BASE * TIER_HP_GROWTH ** early * TIER_HP_LATE_GROWTH ** late * final;
}

/** 0-based index into MAPS of the map for tier T ≥ 1 (before skipping missing maps); −1 for tier 0. */
export function mapIndexForTier(tier: number): number {
  if (tier < 1) return -1;
  return Math.floor((tier - 1) / TIERS_PER_MAP) % MAPS.length;
}

/**
 * Picture id for tier T. A map whose picture does not exist (`has(id)` false)
 * is skipped: the next existing map in MAPS order is used; if none exist, 'p1' (the Gift).
 */
export function mapIdForTier(tier: number, has: (id: string) => boolean = () => true): string {
  if (tier < 1) return TUTORIAL_MAP;
  const start = mapIndexForTier(tier);
  for (let k = 0; k < MAPS.length; k++) {
    const id = MAPS[(start + k) % MAPS.length]!;
    if (has(id)) return id;
  }
  return MAPS[0]!;
}

/** Display level of tier T: floor((T − 1) / TIERS_PER_MAP) + 1, keeps counting after the maps loop; 0 for the tutorial. */
export function levelNumber(tier: number): number {
  if (tier < 1) return 0;
  return Math.floor((tier - 1) / TIERS_PER_MAP) + 1;
}

/** Tier within its level, 1..TIERS_PER_MAP; 0 for the tutorial. */
export function tierInLevel(tier: number): number {
  if (tier < 1) return 0;
  return ((tier - 1) % TIERS_PER_MAP) + 1;
}

/**
 * Ball price factor of tier T: (budget(T) / budget(1))^BALL_PRICE_TIER_EXP for
 * T ≥ 1, 1 on the tutorial. Multiplies the Cheaper Balls discount in ballPrice.
 */
export function tierPriceScale(tier: number): number {
  if (tier < 1) return 1;
  return (budget(tier) / budget(1)) ** BALL_PRICE_TIER_EXP;
}

/** Boss HP multiplier of tier T (bossMult of its level on Tier 3, else 1; 1 on the tutorial). */
export function tierBossMult(tier: number): number {
  if (tier < 1 || tier % TIERS_PER_MAP !== 0) return 1;
  return bossMult(levelNumber(tier));
}
