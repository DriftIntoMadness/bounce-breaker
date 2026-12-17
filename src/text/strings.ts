/**
 * Every player-facing string. Placeholders from docs/specs/phase2-core.md;
 * the writer polishes them later. Numbers come in already formatted by
 * formatNumber() where they are coins or prices.
 */
import type { TreeNodeId } from '../config/balance';

export const STR = {
  hint: 'Tap to launch a ball',
  need: (price: string): string => `Need ${price}`,
  maxBalls: 'Max balls',

  free: 'FREE',
  max: 'MAX',
  newLabel: 'NEW',
  classNames: { basic: 'Basic', heavy: 'Heavy' } as const,

  progress: (percent: number, tier: number): string => `${percent}% · Tier ${tier}`,

  cleared: 'Picture cleared!',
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
  buildLine: (buildTime: string): string => `phase 2 · build ${buildTime} UTC`,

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
  },
} as const;
