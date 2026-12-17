/**
 * Every player-facing string. Placeholders from docs/specs/phase2-core.md,
 * phase 2b and phase 2c (runs); wording merged from the writer's draft
 * (docs/text/strings-draft.md). Numbers come in already formatted by
 * formatNumber() where they are coins or prices.
 */
import type { TreeNodeId } from '../config/balance';

/** Map display names keyed by picture id (src/levels). Max 14 characters. */
const MAP_NAMES: Readonly<Record<string, string>> = {
  p0: 'Heart',
  p1: 'Gift',
  flower: 'Flower',
  panda: 'Panda',
  car: 'Car',
  picture: 'Picture',
  snowglobe: 'Snowglobe',
  monitor: 'Old Monitor',
  strawberry: 'Strawberry',
  duck: 'Duck',
  dinosaur: 'Dinosaur',
  sunflower: 'Sunflower',
  burger: 'Burger Combo',
  mouth: 'Kiss',
  skull: 'Skull',
  penguin: 'Penguin',
  guitar: 'Guitar',
};

export const STR = {
  hint: 'Tap Summon!',
  hintWear: 'Balls wear out with every bounce',
  hint90: 'Break 90% and the rest crumbles!',
  need: (price: string): string => `Need ${price}`,
  maxBalls: 'Max balls',

  summon: 'Summon',
  bomb: 'Bomb',
  bombFlying: 'Bomb…',
  bombSeconds: (s: number): string => `${s}s`,
  readyIn: (s: number): string => `Ready in ${s}s`,
  lastBomb: 'Last bomb!',
  showAll: 'Show all',
  follow: 'Follow',
  sound: (on: boolean): string => `Sound: ${on ? 'On' : 'Off'}`,

  free: 'FREE',
  max: 'MAX',
  newLabel: 'NEW',
  classNames: { basic: 'Basic', heavy: 'Heavy' } as const,

  /** Display name of a map by picture id (falls back to the id). */
  mapName: (id: string): string => MAP_NAMES[id] ?? id,
  tutorial: 'Tutorial',
  tierLabel: (tier: number): string => `Tier ${tier}`,

  /** HUD progress text: "37% · Flower · Tier 4"; tier 0: "37% · Tutorial". */
  progress: (percent: number, mapName: string, tier: number): string =>
    tier === 0 ? `${percent}% · Tutorial` : `${percent}% · ${mapName} · Tier ${tier}`,

  // ---------- run end: banners and summary
  tierCleared: (tier: number): string => (tier === 0 ? 'Tutorial cleared!' : `Tier ${tier} cleared!`),
  outOfBallsBanner: 'Out of balls!',
  outOfBallsTitle: 'Out of balls',
  clearBonus: (bonus: string): string => `+${bonus}`,
  summaryMap: (mapName: string, tier: number): string =>
    tier === 0 ? `${mapName} · Tutorial` : `${mapName} · Tier ${tier}`,
  summaryBroken: (broken: string, total: string, percent: number): string => `Broken ${broken} / ${total} (${percent}%)`,
  summaryBest: (percent: number): string => `Best: ${percent}%`,
  summaryEarned: (coins: string): string => `Coins earned +${coins}`,
  summaryBonus: (coins: string): string => `incl. clear bonus +${coins}`,
  bank: (coins: string): string => `Bank ${coins}`,
  skillsStay: 'Your skills stay.',
  upgrade: 'Upgrade',
  nextTier: 'Next tier',
  tryAgain: 'Try again',
  playTier: (tier: number): string => (tier === 0 ? 'Play Tutorial' : `Play Tier ${tier}`),

  pauseLabel: 'Pause',
  treeLabel: 'Skill tree',

  paused: 'Paused',
  resume: 'Resume',
  settings: 'Settings',
  back: 'Back',
  endRun: 'End run',
  confirmEndRun: 'End this run? Your coins go to your bank.',
  resetProgress: 'Reset progress',
  confirmReset: 'Delete ALL progress, including your skills? This cannot be undone.',
  cancel: 'Cancel',
  delete: 'Delete',
  buildLine: (buildTime: string): string => `phase 2c · build ${buildTime} UTC`,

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
    toughness: 'Toughness',
    speed: 'Speed',
    coinValue: 'Coin Value',
    bulk: 'Cheaper Balls',
    extraBall: 'Extra Ball',
    heavyUnlock: 'Heavy Balls',
    heavyImpact: 'Heavy Impact',
    bombUnlock: 'Bomb',
    blastPower: 'Blast Power',
    blastRadius: 'Blast Radius',
    recharge: 'Recharge',
  } satisfies Record<TreeNodeId, string>,

  /** Effect lines; numbers come in formatted (treeText.ts). */
  effects: {
    root: 'Your basic ball. Every branch grows from here.',
    damage: (now: string, next: string): string => `Damage ${now} → ${next}`,
    damageMax: (now: string): string => `Damage ${now}`,
    heavyDamagePart: (now: string, next: string): string => `Heavy ${now} → ${next}`,
    ballHp: (now: number, next: number): string => `Ball HP ${now} → ${next}`,
    ballHpMax: (now: number): string => `Ball HP ${now}`,
    speed: (nowPct: number, nextPct: number): string => `Speed +${nowPct}% → +${nextPct}%`,
    speedMax: (nowPct: number): string => `Speed +${nowPct}%`,
    coins: (now: string, next: string): string => `Coins ×${now} → ×${next}`,
    coinsMax: (now: string): string => `Coins ×${now}`,
    bulk: (now: string, next: string): string => `Ball prices ×${now} → ×${next}`,
    bulkMax: (now: string): string => `Ball prices ×${now}`,
    freeBalls: (now: number, next: number): string => `Free balls ${now} → ${next}`,
    freeBallsMax: (now: number): string => `Free balls ${now}`,
    heavyUnlock: (mult: number): string => `Unlocks Heavy balls: ${mult}× damage, plows through`,
    heavyUnlocked: 'Heavy balls unlocked',
    heavyImpact: (now: string, next: string): string => `Heavy damage ${now} → ${next}`,
    heavyImpactMax: (now: string): string => `Heavy damage ${now}`,
    bombUnlock: 'Unlocks the Bomb: blows up pixels around its first hit',
    bombUnlocked: 'Bomb unlocked',
    blastPower: (now: string, next: string): string => `Bomb damage ${now} → ${next}`,
    blastPowerMax: (now: string): string => `Bomb damage ${now}`,
    blastRadius: (now: string, next: string): string => `Blast radius ${now} → ${next}`,
    blastRadiusMax: (now: string): string => `Blast radius ${now}`,
    recharge: (now: string, next: string): string => `Recharge ${now}s → ${next}s`,
    rechargeMax: (now: string): string => `Recharge ${now}s`,
  },
} as const;
