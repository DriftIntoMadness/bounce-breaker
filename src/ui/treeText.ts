import {
  BALL_HP,
  BASIC_FREE_BALLS,
  BLAST_POWER_PER_LEVEL,
  BOMB_DAMAGE_MULT,
  BALL_CLASSES,
  type BallClassKey,
  BULK_DISCOUNT_PER_LEVEL,
  BURN_TICKS,
  COIN_VALUE_MULT_PER_LEVEL,
  EXTRA_BALL_PER_LEVEL,
  HEAVY_DAMAGE_MULT,
  HEAVY_IMPACT_PER_LEVEL,
  POWER_MULT_PER_LEVEL,
  SPECIAL_SHARE,
  SPEED_PER_LEVEL,
  TOUGHNESS_PER_LEVEL,
  TREE_NODES,
  type TreeNodeId,
} from '../config/balance';
import { formatNumber } from '../game/format';
import { critChance, critMult } from '../game/crit';
import { CLS_BOUNCY, CLS_BURNING, CLS_DRILL, CLS_EXPLOSIVE, CLS_HEAVY, CLS_MIDAS, CLS_SEEKER, CLS_SPLITTER } from '../game/economy';
import { classChanceAt } from '../game/spawn';
import { autoSummonCooldown, autoSummonDuration, bombCooldown, bombRadius, isAutoPermanent, computeDerived, makeDerived, nodeCostAt, nodeIndex, openingSecondsAt, specialShareAt, type DerivedStats } from '../game/tree';
import { STR } from '../text/strings';

/** What the effect lines read from the game. */
export interface TreeTextView {
  nodeLevel(id: string): number;
  readonly heavyUnlocked: boolean;
}

/**
 * How many levels of node `id` (now at `level`) the points buy in a row, paying each next level's
 * cost like Game.buyNode (stops at the node's max). 0 for the root / an unknown id. Ignores locks.
 */
export function maxBuyCount(id: string, level: number, points: number): number {
  const i = nodeIndex(id);
  if (i < 0 || id === 'root') return 0;
  const max = TREE_NODES[i]!.max;
  let n = 0;
  let left = points;
  for (let lv = level; lv < max; lv++) {
    const cost = nodeCostAt(i, lv);
    if (left < cost) break;
    left -= cost;
    n++;
  }
  return n;
}

/** "1.3", "1.0", "1.15": two decimals with one trailing zero dropped. */
export function formatMult(x: number): string {
  const s = x.toFixed(2);
  return s.endsWith('0') ? s.slice(0, -1) : s;
}

/** Damage-like values: 2 decimals below 10 ("1.18"), then formatNumber ("12", "12.3K"). */
export function formatDamage(x: number): string {
  return x < 10 ? x.toFixed(2) : formatNumber(x);
}

function maxOf(id: TreeNodeId): number {
  return TREE_NODES.find((n) => n.id === id)?.max ?? 0;
}

// Formulas of docs/specs/phase2c-runs-economy.md section 2 (no floor anywhere).
const damageAt = (power: number): number => POWER_MULT_PER_LEVEL ** power;
const heavyAt = (power: number, impact: number): number =>
  damageAt(power) * HEAVY_DAMAGE_MULT * (1 + HEAVY_IMPACT_PER_LEVEL * impact);
const bombAt = (power: number, blast: number): number => damageAt(power) * BOMB_DAMAGE_MULT * (1 + BLAST_POWER_PER_LEVEL * blast);
export const ballHpAt = (toughness: number): number => Math.round(BALL_HP * (1 + TOUGHNESS_PER_LEVEL * toughness));
const freeBallsAt = (extra: number): number => BASIC_FREE_BALLS + EXTRA_BALL_PER_LEVEL * extra;

/** "0.1", "0.55", "1": up to 2 decimals, trailing zeros dropped. */
function trim2(x: number): string {
  return String(Math.round(x * 100) / 100);
}

/** One phase 4 stat: its value from the derived stats and its unit. */
interface Stat {
  value(d: DerivedStats, level: number): number;
  show(v: number): string;
}

const e4 = STR.effects;
/**
 * A percentage from a 0..1 fraction: one decimal at most, trailing zero dropped ("33%", "64.3%");
 * below 1% two decimals so small chances stay visible ("0.15%").
 */
export function formatPct(frac: number): string {
  const p = frac * 100;
  return String(p < 1 ? Math.round(p * 100) / 100 : Math.round(p * 10) / 10);
}
const pctOf = (v: number): string => e4.pct(formatPct(v));
const dmg = (v: number): string => formatDamage(v);

/**
 * Phase 4 upgrade nodes: the shown value is read from the game's own formulas
 * (computeDerived / crit.ts) at the current and the next level.
 */
const STATS: Partial<Record<TreeNodeId, Stat>> = {
  critChance: { value: (_d, l) => critChance(l), show: pctOf },
  critDamage: { value: (_d, l) => critMult(l), show: (v) => e4.times(trim2(v)) },
  explosivePower: { value: (d) => d.explosiveSplash, show: (v) => e4.pctOfHit(formatPct(v)) },
  explosiveSize: { value: (d) => d.explosiveRadius, show: (v) => e4.cells(trim2(v), v === 1) },
  bouncySpeed: { value: (d) => d.bouncyCap, show: (v) => e4.times(trim2(v)) },
  bouncyDamage: { value: (d) => d.classDamage[CLS_BOUNCY]!, show: dmg },
  burnDamage: { value: (d) => d.burnFrac, show: (v) => e4.pctOfHit(formatPct(v)) },
  burningToughness: { value: (d) => d.classBallHp[CLS_BURNING]!, show: (v) => String(Math.round(v)) },
  splitRate: { value: (d) => d.splitEvery, show: (v) => e4.breaks(String(v), v === 1) },
  miniLifespan: { value: (d) => d.miniHp, show: (v) => String(v) },
  drillDepth: { value: (d) => d.drillDepth, show: (v) => e4.pixels(String(v), v === 1) },
  drillToughness: { value: (d) => d.classBallHp[CLS_DRILL]!, show: (v) => String(Math.round(v)) },
  seekerTurn: { value: (d) => d.seekerTurnDeg, show: (v) => e4.degPerSec(String(Math.round(v))) },
  seekerDamage: { value: (d) => d.classDamage[CLS_SEEKER]!, show: dmg },
  midasTouch: { value: (d) => d.midasCoinMult, show: (v) => e4.times(trim2(v)) },
  midasDamage: { value: (d) => d.classDamage[CLS_MIDAS]!, show: dmg },
  // Phase 4c Chance nodes: the class's own spawn chance "8% → 9%" (before the Basic floor, which the table never reaches).
  bouncyChance: { value: (_d, l) => classChanceAt(CLS_BOUNCY, l), show: pctOf },
  burningChance: { value: (_d, l) => classChanceAt(CLS_BURNING, l), show: pctOf },
  drillChance: { value: (_d, l) => classChanceAt(CLS_DRILL, l), show: pctOf },
  splitterChance: { value: (_d, l) => classChanceAt(CLS_SPLITTER, l), show: pctOf },
  seekerChance: { value: (_d, l) => classChanceAt(CLS_SEEKER, l), show: pctOf },
  midasChance: { value: (_d, l) => classChanceAt(CLS_MIDAS, l), show: pctOf },
  explosiveChance: { value: (_d, l) => classChanceAt(CLS_EXPLOSIVE, l), show: pctOf },
  heavyChance: { value: (_d, l) => classChanceAt(CLS_HEAVY, l), show: pctOf },
  // Phase 4c preview 3: special pixel shares (the line gets " of the picture" once, in phase4Effect).
  goldPixelChance: { value: (_d, l) => specialShareAt(SPECIAL_SHARE.gold, 1, l), show: pctOf },
  ballPixelChance: { value: (_d, l) => specialShareAt(SPECIAL_SHARE.ball, 1, l), show: pctOf },
  bombPixelChance: { value: (_d, l) => specialShareAt(SPECIAL_SHARE.bomb, 1, l), show: pctOf },
};

/** Class id whose Unlock node this is (index in BALL_CLASSES), or −1. */
function unlockedClass(id: TreeNodeId): number {
  return BALL_CLASSES.findIndex((c) => c.unlockNode === id);
}

/** What a class does, for its Unlock line. */
function classTrait(key: BallClassKey): string {
  if (key === 'burning') return e4.burningTrait(BURN_TICKS);
  if (key === 'heavy') return e4.heavyTrait(HEAVY_DAMAGE_MULT);
  return (e4.classTrait as Partial<Record<BallClassKey, string>>)[key] ?? '';
}

/** Tree levels as the game has them (allocates: only when the panel text changes). */
function levelsOf(game: TreeTextView): Int32Array {
  const a = new Int32Array(TREE_NODES.length);
  for (let i = 0; i < TREE_NODES.length; i++) a[i] = game.nodeLevel(TREE_NODES[i]!.id);
  return a;
}

/** Phase 4c preview 3: share of a special kind at its Unlock (Chance level 0). */
const SPECIAL_UNLOCK_SHARE = {
  goldPixelUnlock: SPECIAL_SHARE.gold.base,
  ballPixelUnlock: SPECIAL_SHARE.ball.base,
  bombPixelUnlock: SPECIAL_SHARE.bomb.base,
} as const;

function phase4Effect(game: TreeTextView, id: TreeNodeId, lv: number, maxed: boolean): string {
  if (id === 'goldPixelUnlock' || id === 'ballPixelUnlock' || id === 'bombPixelUnlock') {
    return maxed ? e4.specialUnlocked[id] : e4.specialUnlock[id](pctOf(SPECIAL_UNLOCK_SHARE[id]));
  }
  const cls = unlockedClass(id);
  if (cls >= 0) {
    // Phase 4c: an Unlock node adds the class to Summon at its base chance (its Chance node at 0).
    const def = BALL_CLASSES[cls]!;
    const name = STR.classNames[def.key];
    const rarity = STR.rarityNames[def.rarity];
    if (maxed) return e4.inSummon(name, rarity);
    return e4.addsToSummon(name, rarity, pctOf(classChanceAt(cls, 0)), classTrait(def.key));
  }
  const st = STATS[id];
  const label = (e4.stat as Partial<Record<TreeNodeId, string>>)[id];
  if (!st || label === undefined) return '';
  const levels = levelsOf(game);
  const i = TREE_NODES.findIndex((n) => n.id === id);
  const now = st.show(st.value(computeDerived(levels, makeDerived()), lv));
  // Phase 4c preview 3: "Gold pixels 0.3% → 0.4% of the picture".
  const tail = id === 'goldPixelChance' || id === 'ballPixelChance' || id === 'bombPixelChance' ? e4.ofPicture : '';
  if (maxed) return e4.statMax(label, now) + tail;
  levels[i] = lv + 1;
  return e4.statLine(label, now, st.show(st.value(computeDerived(levels, makeDerived()), lv + 1))) + tail;
}

/** Effect line "now → next" for the tree panel (spec phase 2c "Panel effect lines"; phase 4 nodes from the game's formulas). */
export function nodeEffect(game: TreeTextView, id: TreeNodeId): string {
  const e = STR.effects;
  const lv = game.nodeLevel(id);
  const maxed = lv >= maxOf(id);
  const power = game.nodeLevel('power');
  const impact = game.nodeLevel('heavyImpact');
  const d = formatDamage;
  switch (id) {
    case 'root':
      return e.root;
    case 'power': {
      if (maxed) return e.damageMax(d(damageAt(lv)));
      const basic = e.damage(d(damageAt(lv)), d(damageAt(lv + 1)));
      if (!game.heavyUnlocked) return basic;
      return `${basic} · ${e.heavyDamagePart(d(heavyAt(lv, impact)), d(heavyAt(lv + 1, impact)))}`;
    }
    case 'toughness':
      return maxed ? e.ballHpMax(ballHpAt(lv)) : e.ballHp(ballHpAt(lv), ballHpAt(lv + 1));
    case 'speed': {
      const pct = (l: number): number => Math.round(SPEED_PER_LEVEL * l * 100);
      return maxed ? e.speedMax(pct(lv)) : e.speed(pct(lv), pct(lv + 1));
    }
    case 'coinValue': {
      const m = (l: number): string => d(COIN_VALUE_MULT_PER_LEVEL ** l);
      return maxed ? e.coinsMax(m(lv)) : e.coins(m(lv), m(lv + 1));
    }
    case 'bulk': {
      const m = (l: number): string => (BULK_DISCOUNT_PER_LEVEL ** l).toFixed(2);
      return maxed ? e.bulkMax(m(lv)) : e.bulk(m(lv), m(lv + 1));
    }
    case 'extraBall':
      return maxed ? e.freeBallsMax(freeBallsAt(lv)) : e.freeBalls(freeBallsAt(lv), freeBallsAt(lv + 1));
    case 'heavyImpact':
      return maxed ? e.heavyImpactMax(d(heavyAt(power, lv))) : e.heavyImpact(d(heavyAt(power, lv)), d(heavyAt(power, lv + 1)));
    case 'bombUnlock':
      return maxed ? e.bombUnlocked : e.bombUnlock;
    case 'blastPower':
      return maxed ? e.blastPowerMax(d(bombAt(power, lv))) : e.blastPower(d(bombAt(power, lv)), d(bombAt(power, lv + 1)));
    case 'blastRadius': {
      const r = (l: number): string => bombRadius(l).toFixed(1);
      return maxed ? e.blastRadiusMax(r(lv)) : e.blastRadius(r(lv), r(lv + 1));
    }
    case 'firstBreak': {
      // Opening timer (seconds).
      const now = openingSecondsAt(lv);
      const next = openingSecondsAt(lv + 1);
      if (maxed || now <= 0) return e.firstBreakMax;
      return next <= 0 ? e.firstBreakLast(now.toFixed(1)) : e.firstBreak(now.toFixed(1), next.toFixed(1));
    }
    case 'autoSummon': {
      // Phase 4c §9: active time and recharge; the last level makes it permanent.
      if (maxed) return e.autoSummonMax;
      if (lv === 0) return e.autoSummonFirst(trim2(autoSummonDuration(1)), trim2(autoSummonCooldown(1)));
      if (isAutoPermanent(lv + 1)) return e.autoSummonLast(trim2(autoSummonDuration(lv)));
      return e.autoSummon(
        trim2(autoSummonDuration(lv)),
        trim2(autoSummonDuration(lv + 1)),
        trim2(autoSummonCooldown(lv)),
        trim2(autoSummonCooldown(lv + 1)),
      );
    }
    case 'recharge': {
      const c = (l: number): string => bombCooldown(l).toFixed(1);
      return maxed ? e.rechargeMax(c(lv)) : e.recharge(c(lv), c(lv + 1));
    }
    default:
      return phase4Effect(game, id, lv, maxed);
  }
}
