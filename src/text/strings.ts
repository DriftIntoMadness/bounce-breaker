/**
 * Every player-facing string. Placeholders from docs/specs/phase2-core.md;
 * the writer polishes them later. Numbers come in already formatted by
 * formatNumber() where they are coins or prices.
 */
import type { TreeNodeId } from '../config/balance';

export const STR = {
  hint: 'Tap Summon!',
  need: (price: string): string => `Need ${price}`,
  maxBalls: 'Max balls',

  summon: 'Summon',
  bomb: 'Bomb',
  bombFlying: 'Bomb…',
  bombSeconds: (s: number): string => `${s}s`,
  readyIn: (s: number): string => `Ready in ${s}s`,
  showAll: 'Show all',
  follow: 'Follow',
  sound: (on: boolean): string => `Sound: ${on ? 'On' : 'Off'}`,

  free: 'FREE',
  max: 'MAX',
  newLabel: 'NEW',
  classNames: { basic: 'Basic', heavy: 'Heavy' } as const,

  /** Level numbers are 0-based as the owner named them; the tier shows on the last level only. */
  progress: (percent: number, level: number, tier: number | null): string =>
    tier === null ? `${percent}% · Level ${level}` : `${percent}% · Level ${level} · Tier ${tier}`,

  levelCleared: (level: number, tier: number | null): string =>
    tier === null ? `Level ${level} cleared!` : `Level ${level} · Tier ${tier} cleared!`,
  clearBonus: (bonus: string): string => `+${bonus}`,

  pauseLabel: 'Pause',
  treeLabel: 'Skill tree',

  paused: 'Paused',
  resume: 'Resume',
  settings: 'Settings',
  back: 'Back',
  resetProgress: 'Reset progress',
  confirmReset: 'Delete all progress? This cannot be undone.',
  cancel: 'Cancel',
  delete: 'Delete',
  buildLine: (buildTime: string): string => `phase 2b · build ${buildTime} UTC`,

  treeTitle: 'Skill tree',
  close: 'Close',
  level: (n: number): string => `Lv ${n}`,
  needs: (parentName: string): string => `Needs ${parentName}`,
  owned: 'Owned',
  buy: 'Buy',
  cost: (cost: string): string => `Cost ${cost}`,
  tapANode: 'Tap a node to see what it does.',

  nodeNames: {
    root: 'Ball',
    power: 'Power',
    heavyUnlock: 'Heavy Balls',
    heavyImpact: 'Heavy Impact',
    speed: 'Speed',
    coinValue: 'Coin Value',
    bulk: 'Bulk Discount',
    bombUnlock: 'Bomb',
    blastPower: 'Blast Power',
    blastRadius: 'Blast Radius',
    recharge: 'Recharge',
  } satisfies Record<TreeNodeId, string>,

  effects: {
    root: 'Your basic ball. Every branch grows from here.',
    damage: (now: number, next: number): string => `Damage ${now} → ${next}`,
    damageMax: (now: number): string => `Damage ${now}`,
    heavyDamagePart: (now: number, next: number): string => `Heavy ${now} → ${next}`,
    speed: (nowPct: number, nextPct: number): string => `Speed +${nowPct}% → +${nextPct}%`,
    speedMax: (nowPct: number): string => `Speed +${nowPct}%`,
    coins: (now: string, next: string): string => `Coins ×${now} → ×${next}`,
    coinsMax: (now: string): string => `Coins ×${now}`,
    bulk: (now: string, next: string): string => `Ball prices ×${now} → ×${next}`,
    bulkMax: (now: string): string => `Ball prices ×${now}`,
    heavyUnlock: (mult: number): string => `Unlocks Heavy balls: ${mult}× damage, plows through`,
    heavyUnlocked: 'Heavy balls unlocked',
    heavyImpact: (now: number, next: number): string => `Heavy damage ${now} → ${next}`,
    heavyImpactMax: (now: number): string => `Heavy damage ${now}`,
    bombUnlock: 'Unlocks the Bomb: blows up pixels around its first hit',
    bombUnlocked: 'Bomb unlocked',
    blastPower: (now: number, next: number): string => `Bomb damage ${now} → ${next}`,
    blastPowerMax: (now: number): string => `Bomb damage ${now}`,
    blastRadius: (now: string, next: string): string => `Blast radius ${now} → ${next}`,
    blastRadiusMax: (now: string): string => `Blast radius ${now}`,
    recharge: (now: string, next: string): string => `Recharge ${now}s → ${next}s`,
    rechargeMax: (now: string): string => `Recharge ${now}s`,
  },
} as const;
