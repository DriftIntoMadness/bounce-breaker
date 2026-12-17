import {
  BALL_HP,
  BASIC_FREE_BALLS,
  BLAST_POWER_PER_LEVEL,
  BOMB_DAMAGE_MULT,
  BULK_DISCOUNT_PER_LEVEL,
  COIN_VALUE_MULT_PER_LEVEL,
  EXTRA_BALL_PER_LEVEL,
  HEAVY_DAMAGE_MULT,
  HEAVY_IMPACT_PER_LEVEL,
  POWER_MULT_PER_LEVEL,
  SPEED_PER_LEVEL,
  TOUGHNESS_PER_LEVEL,
  TREE_NODES,
  type TreeNodeId,
} from '../config/balance';
import { formatNumber } from '../game/format';
import { bombCooldown, bombRadius } from '../game/tree';
import { STR } from '../text/strings';

/** What the effect lines read from the game. */
export interface TreeTextView {
  nodeLevel(id: string): number;
  readonly heavyUnlocked: boolean;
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

/** Effect line "now → next" for the tree panel (spec phase 2c "Panel effect lines"). */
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
    case 'heavyUnlock':
      return maxed ? e.heavyUnlocked : e.heavyUnlock(HEAVY_DAMAGE_MULT);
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
    case 'recharge': {
      const c = (l: number): string => bombCooldown(l).toFixed(1);
      return maxed ? e.rechargeMax(c(lv)) : e.recharge(c(lv), c(lv + 1));
    }
  }
}
