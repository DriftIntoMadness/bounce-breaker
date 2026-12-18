/**
 * Player-facing text of the skins screens: box opening, collection, achievements,
 * toasts and the summary's box panel (docs/specs/skins.md). Kept apart from
 * strings.ts so parallel work never collides. Skin names / flavour live in
 * src/text/skins/<class>.ts; class and rarity words come from STR.
 */
export const SKINS_STR = {
  // Box opening (§2)
  boxTitle: 'Skin box',
  firstBoxTitle: 'Your first box!',
  firstBoxSub: 'You beat the tutorial. Open your reward!',
  boxesWaiting: (n: number): string => (n === 1 ? '1 box to open' : `${n} boxes to open`),
  open: 'Open',
  tapToOpen: 'Tap to open faster',
  /** Open buttons while no new skin can come out yet (skins still being made). */
  comingSoon: 'New skins coming soon',
  savedTitle: 'Box saved!',
  savedSub: 'Your box is saved for later: skins are coming soon.',
  ok: 'OK',
  equip: 'Equip',
  equipped: 'Equipped',
  done: 'Done',
  later: 'Later',
  openNext: (n: number): string => `Open next (${n})`,
  newSkin: 'New skin!',
  /** Shown under the name: "Rare Bouncy skin". */
  skinLine: (rarity: string, cls: string): string => `${rarity} ${cls} skin`,
  pointsTitle: 'Bonus!',
  pointsLine: (points: string): string => `+${points} skill points`,
  pointsSub: 'You already own every skin you can get right now.',
  /** Odds line (from src/config/skins.ts). */
  oddsLine: (parts: readonly string[]): string => parts.join(' · '),
  oddsPart: (rarity: string, pct: string): string => `${rarity} ${pct}`,
  pityLine: (rare: number, epic: number, legendary: number): string =>
    `Rare+ at least every ${rare} boxes, Epic+ every ${epic}, Legendary every ${legendary}.`,
  firstBoxOdds: 'Your first box always holds an Uncommon Basic skin.',

  // Run summary panel
  boxEarned: 'Box earned!',
  boxesEarned: (n: number): string => `${n} boxes earned!`,
  shards: (have: number, need: number): string => `Shards ${have} / ${need}`,
  shardsHint: 'Every run gives a shard. 8 shards make a box.',

  // Collection (§3)
  collectionTitle: 'Skins',
  total: (owned: number, all: number): string => `Total ${owned} / ${all}`,
  classCount: (owned: number, all: number): string => `${owned} / ${all}`,
  openBox: (n: number): string => `Open box (${n})`,
  lockedClass: 'Unlock in the skill tree',
  lockedClassSub: 'Buy this ball in the skill tree of any save to collect its skins.',
  defaultTag: 'Default',
  achievementTag: 'Achievement',
  notOwned: '???',
  tapToEquip: 'Tap a skin you own to equip it.',
  back: 'Back',

  // Achievements (§4)
  achievementsTitle: 'Achievements',
  achievementsCount: (n: number, all: number): string => `${n} / ${all} unlocked`,
  unlocked: 'Unlocked',
  progress: (have: string, need: string): string => `${have} / ${need}`,
  rewardLine: (skin: string | null): string => (skin ? `Reward: ${skin} + a box` : 'Reward: a new skin + a box'),
  toast: (name: string): string => `Achievement: ${name}. New skin!`,
} as const;

/** Achievement names and conditions by achievement id (writer's final names; drafts in src/config/skins.ts). */
export const ACHIEVEMENT_TEXT: Readonly<Record<string, { name: string; condition: string }>> = {
  pixels_1k: { name: 'First Cracks', condition: 'Break 1,000 pixels.' },
  bouncy_500: { name: 'Boing Boing', condition: 'Break 500 pixels with Bouncy balls.' },
  first_fail: { name: 'Not Today', condition: 'Fail a run. It happens to everyone.' },
  burning_1k: { name: 'Slow Burn', condition: 'Break 1,000 pixels with Burning balls.' },
  first_boss: { name: 'Boss Breaker', condition: 'Beat a boss.' },
  drill_1k: { name: 'Deep Core', condition: 'Break 1,000 pixels with Drill balls.' },
  minis_500: { name: 'Family Tree', condition: 'Make 500 Splitter minis.' },
  seeker_1k: { name: 'Homing In', condition: 'Break 1,000 pixels with Seeker balls.' },
  pixels_25k: { name: 'Wrecking Crew', condition: 'Break 25,000 pixels.' },
  midas_500: { name: 'Gold Digger', condition: 'Break 500 pixels with Midas balls.' },
  bombs_500: { name: 'Demolition Pro', condition: 'Fire the Bomb 500 times.' },
  explosive_1k: { name: 'Big Bada Boom', condition: 'Break 1,000 pixels with Explosive balls.' },
  crits_5k: { name: 'Bullseye', condition: 'Land 5,000 critical hits.' },
  heavy_100: { name: 'Heavyweight', condition: 'Summon 100 Heavy balls.' },
  boxes_12: { name: 'Collector', condition: 'Open 12 boxes.' },
  minis_2500: { name: 'Big Family', condition: 'Make 2,500 Splitter minis.' },
  burning_10k: { name: 'Wildfire', condition: 'Break 10,000 pixels with Burning balls.' },
  bosses_10: { name: 'Boss Hunter', condition: 'Beat 10 bosses.' },
  pixels_100k: { name: 'Masterpiece', condition: 'Break 100,000 pixels.' },
};
