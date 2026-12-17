import {
  BULK_DISCOUNT_PER_LEVEL,
  COIN_VALUE_PER_LEVEL,
  HEAVY_DAMAGE_MULT,
  POWER_PER_LEVEL,
  SPEED_PER_LEVEL,
  TREE_NODES,
  type TreeNodeId,
} from '../config/balance';
import type { Game } from '../game/game';
import { bombCooldown, bombDamage, bombRadius, heavyDamage } from '../game/tree';
import { STR } from '../text/strings';

/** "1.3", "1.0", "1.15": two decimals with one trailing zero dropped. */
export function formatMult(x: number): string {
  const s = x.toFixed(2);
  return s.endsWith('0') ? s.slice(0, -1) : s;
}

function maxOf(id: TreeNodeId): number {
  return TREE_NODES.find((n) => n.id === id)!.max;
}

/** Effect line "now → next" for the tree panel (spec "Skill tree screen"). */
export function nodeEffect(game: Game, id: TreeNodeId): string {
  const e = STR.effects;
  const lv = game.nodeLevel(id);
  const maxed = lv >= maxOf(id);
  const power = 1 + POWER_PER_LEVEL * game.nodeLevel('power');
  const impact = game.nodeLevel('heavyImpact');
  switch (id) {
    case 'root':
      return e.root;
    case 'power': {
      if (maxed) return e.damageMax(power);
      const next = power + POWER_PER_LEVEL;
      const basic = e.damage(power, next);
      if (!game.heavyUnlocked) return basic;
      return `${basic} · ${e.heavyDamagePart(heavyDamage(power, impact), heavyDamage(next, impact))}`;
    }
    case 'speed': {
      const pct = (l: number): number => Math.round(SPEED_PER_LEVEL * l * 100);
      return maxed ? e.speedMax(pct(lv)) : e.speed(pct(lv), pct(lv + 1));
    }
    case 'coinValue': {
      const m = (l: number): string => formatMult(1 + COIN_VALUE_PER_LEVEL * l);
      return maxed ? e.coinsMax(m(lv)) : e.coins(m(lv), m(lv + 1));
    }
    case 'bulk': {
      const m = (l: number): string => (BULK_DISCOUNT_PER_LEVEL ** l).toFixed(2);
      return maxed ? e.bulkMax(m(lv)) : e.bulk(m(lv), m(lv + 1));
    }
    case 'heavyUnlock':
      return maxed ? e.heavyUnlocked : e.heavyUnlock(HEAVY_DAMAGE_MULT);
    case 'heavyImpact':
      return maxed
        ? e.heavyImpactMax(heavyDamage(power, lv))
        : e.heavyImpact(heavyDamage(power, lv), heavyDamage(power, lv + 1));
    case 'bombUnlock':
      return maxed ? e.bombUnlocked : e.bombUnlock;
    case 'blastPower':
      return maxed ? e.blastPowerMax(bombDamage(power, lv)) : e.blastPower(bombDamage(power, lv), bombDamage(power, lv + 1));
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
