/**
 * Every player-facing string. Placeholders from docs/specs/phase2-core.md,
 * phase 2b and phase 2c (runs); wording merged from the writer's draft
 * (docs/text/strings-draft.md). Numbers come in already formatted by
 * formatNumber() where they are coins or prices.
 */
import type { BallClassKey, TreeNodeId } from '../config/balance';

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

/** "1 hit", "5 hits". */
const hits = (n: number): string => `${n} ${n === 1 ? 'hit' : 'hits'}`;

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
  /** Bomb sub-label while ready: it fires by itself with the first ball (phase 3). */
  bombAuto: 'Auto',
  showAll: 'Show all',
  follow: 'Follow',
  sound: (on: boolean): string => `Sound: ${on ? 'On' : 'Off'}`,
  shake: (on: boolean): string => `Shake: ${on ? 'On' : 'Off'}`,
  vibration: (on: boolean): string => `Vibration: ${on ? 'On' : 'Off'}`,
  /** Combo milestone pop-up (phase 3): "x25!". */
  combo: (n: number): string => `x${n}!`,

  free: 'FREE',
  max: 'MAX',
  newLabel: 'NEW',
  /** Ball class names (phase 4), keyed by BALL_CLASSES key; also the skill tree branch names of the classes. */
  classNames: {
    basic: 'Basic',
    heavy: 'Heavy',
    explosive: 'Explosive',
    bouncy: 'Bouncy',
    burning: 'Burning',
    splitter: 'Splitter',
    drill: 'Drill',
    seeker: 'Seeker',
    midas: 'Midas',
    mini: 'Mini',
  } satisfies Record<BallClassKey, string>,
  /** Aria label of the class picker row above Summon (phase 4). */
  classPicker: 'Ball type',

  /** Display name of a map by picture id (falls back to the id). */
  mapName: (id: string): string => MAP_NAMES[id] ?? id,
  tutorial: 'Tutorial',
  /** Level name (phase 2d): "Level 1 - Gift - Tier 1"; level 0 (tier 0) is "Tutorial". */
  levelName: (level: number, mapName: string, tierInLevel: number): string =>
    level === 0 ? 'Tutorial' : `Level ${level} - ${mapName} - Tier ${tierInLevel}`,
  /** Short form without the map name: "Level 1 - Tier 2" (tier 0: "Tutorial"). */
  levelShort: (level: number, tierInLevel: number): string => (level === 0 ? 'Tutorial' : `Level ${level} - Tier ${tierInLevel}`),

  /** HUD progress text: "37% · Level 1 - Gift - Tier 1"; tutorial: "37% · Tutorial". */
  progress: (percent: number, levelName: string): string => `${percent}% · ${levelName}`,
  /** Coin pop-up over a broken pixel: "+12". */
  coinPop: (coins: string): string => `+${coins}`,
  /** HUD badge while the auto speed-up is active: "×3". */
  speedBadge: (speed: number): string => `×${speed}`,
  /** Countdown to the next auto speed-up (phase 3): "×3 in 42s". */
  speedUpIn: (speed: number, secs: number): string => `×${speed} in ${secs}s`,

  // ---------- run end: banners and summary
  /** Banner and summary title; takes the short level name ("Level 1 - Tier 2" or "Tutorial"). */
  tierCleared: (levelShort: string): string => `${levelShort} cleared!`,
  outOfBallsBanner: 'Out of balls!',
  outOfBallsTitle: 'Out of balls',
  /** Summary title after the player chose End run (phase 4). */
  runEndedTitle: 'Run ended',
  /** Summary line under the title: the full level name ("Level 1 - Gift - Tier 1"); tutorial: "Heart · Tutorial". */
  summaryMap: (levelName: string, mapName: string, tutorial: boolean): string => (tutorial ? `${mapName} · Tutorial` : levelName),
  summaryBroken: (broken: string, total: string, percent: number): string => `Broken ${broken} / ${total} (${percent}%)`,
  summaryBest: (percent: number): string => `Best: ${percent}%`,
  summaryEarned: (coins: string): string => `Coins earned +${coins}`,
  /** Skill points the run paid (phase 3b; big line on the summary): "Skill points +12". */
  summaryPoints: (points: string): string => `Skill points +${points}`,
  /** Coin line (HUD-style counters). */
  coinsLine: (coins: string): string => `Coins ${coins}`,
  /** Skill point total (summary and skill tree header): "Points 340". */
  pointsLine: (points: string): string => `Points ${points}`,
  skillsStay: 'Skill points stay. Coins reset every run.',
  upgrade: 'Upgrade',
  nextTier: 'Next tier',
  tryAgain: 'Try again',
  /** Tree Play button; takes the short level name: "Play Level 1 - Tier 2" / "Play Tutorial". */
  playTier: (levelShort: string): string => `Play ${levelShort}`,

  pauseLabel: 'Pause',
  treeLabel: 'Skill tree',

  paused: 'Paused',
  resume: 'Resume',
  settings: 'Settings',
  back: 'Back',
  endRun: 'End run',
  confirmEndRun: 'End this run? You still get skill points.',
  resetProgress: 'Reset progress',
  confirmReset: 'Delete ALL progress, including your skills? This cannot be undone.',
  cancel: 'Cancel',
  delete: 'Delete',
  buildLine: (buildTime: string): string => `phase 2d · build ${buildTime} UTC`,

  treeTitle: 'Skill tree',
  close: 'Close',
  level: (n: number): string => `Lv ${n}`,
  needs: (parentName: string): string => `Needs ${parentName}`,
  /** Lock label of a node that needs a higher level reached (phase 4): "Reach Level 5". */
  reachLevel: (level: number): string => `Reach Level ${level}`,
  /** Skill tree branch headers (phase 4); ball class branches use classNames. */
  branchNames: { core: 'Ball', economy: 'Coins', bomb: 'Bomb', crit: 'Crit' } as const,
  /** Under a branch header when the branch grows from a node of another branch: "↳ Power" (fits a 1-column branch). */
  branchFrom: (parentName: string): string => `↳ ${parentName}`,
  owned: 'Owned',
  cost: (cost: string): string => `Cost ${cost}`,
  /** Skill tree panel hint (phase 4b): tap buys one level, a 2 s hold (or right click) buys as many as the points allow. */
  treeHint: 'Tap to buy · hold to buy max',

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
    critChance: 'Crit Chance',
    critDamage: 'Crit Damage',
    explosiveUnlock: 'Explosive Balls',
    explosivePower: 'Explosive Power',
    explosiveSize: 'Explosive Size',
    bouncyUnlock: 'Bouncy Balls',
    bouncySpeed: 'Top Speed',
    bouncyDamage: 'Bouncy Damage',
    burningUnlock: 'Burning Balls',
    burnDamage: 'Burn Damage',
    burningToughness: 'Burning Toughness',
    splitterUnlock: 'Splitter Balls',
    splitRate: 'Split Rate',
    miniLifespan: 'Mini Lifespan',
    drillUnlock: 'Drill Balls',
    drillDepth: 'Drill Depth',
    drillToughness: 'Drill Toughness',
    seekerUnlock: 'Seeker Balls',
    seekerTurn: 'Seeker Turning',
    seekerDamage: 'Seeker Damage',
    midasUnlock: 'Midas Balls',
    midasTouch: 'Midas Touch',
    midasDamage: 'Midas Damage',
    firstBreak: 'First Break',
    bouncyChance: 'Bouncy Chance',
    burningChance: 'Burning Chance',
    drillChance: 'Drill Chance',
    splitterChance: 'Splitter Chance',
    seekerChance: 'Seeker Chance',
    midasChance: 'Midas Chance',
    explosiveChance: 'Explosive Chance',
    heavyChance: 'Heavy Chance',
    // Phase 4c preview 3: special pixels
    goldPixelUnlock: 'Gold Pixels',
    goldPixelChance: 'More Gold',
    ballPixelUnlock: 'Ball Pixels',
    ballPixelChance: 'More Balls',
    bombPixelUnlock: 'Bomb Pixels',
    bombPixelChance: 'More Bombs',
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
    /** Phase 4 upgrade lines: "<label> <now> → <next>", at max "<label> <now>"; labels in `stat`. */
    statLine: (label: string, now: string, next: string): string => `${label} ${now} → ${next}`,
    statMax: (label: string, now: string): string => `${label} ${now}`,
    stat: {
      critChance: 'Crit chance',
      critDamage: 'Crit damage',
      explosivePower: 'Splash damage',
      explosiveSize: 'Splash radius',
      bouncySpeed: 'Top speed',
      bouncyDamage: 'Bouncy damage',
      burnDamage: 'Burn per tick',
      burningToughness: 'Burning ball HP',
      splitRate: 'Mini ball every',
      miniLifespan: 'Mini ball HP',
      drillDepth: 'Drills through',
      drillToughness: 'Drill ball HP',
      seekerTurn: 'Turning',
      seekerDamage: 'Seeker damage',
      midasTouch: 'Midas coins',
      midasDamage: 'Midas damage',
      bouncyChance: 'Bouncy spawn chance',
      burningChance: 'Burning spawn chance',
      drillChance: 'Drill spawn chance',
      splitterChance: 'Splitter spawn chance',
      seekerChance: 'Seeker spawn chance',
      midasChance: 'Midas spawn chance',
      explosiveChance: 'Explosive spawn chance',
      heavyChance: 'Heavy spawn chance',
      // Phase 4c preview 3: share of a picture's pixels ("Gold pixels 0.3% → 0.4% of the picture")
      goldPixelChance: 'Gold pixels',
      ballPixelChance: 'Ball pixels',
      bombPixelChance: 'Bomb pixels',
    } satisfies Partial<Record<TreeNodeId, string>>,
    /** Phase 4c preview 3: appended to the special pixel share lines ("Gold pixels 0.3% → 0.4% of the picture"). */
    ofPicture: ' of the picture',
    /** Phase 4c preview 3: Unlock lines of the special pixels (share = "0.3%"). */
    specialUnlock: {
      goldPixelUnlock: (share: string): string => `Gold pixels appear on every map (${share} of the picture): ×10 coins`,
      ballPixelUnlock: (share: string): string => `Ball pixels appear on every map (${share} of the picture): each drops a free ball`,
      bombPixelUnlock: (share: string): string => `Bomb pixels appear on every map (${share} of the picture): they blast their neighbours`,
    },
    specialUnlocked: {
      goldPixelUnlock: 'Gold pixels unlocked',
      ballPixelUnlock: 'Ball pixels unlocked',
      bombPixelUnlock: 'Bomb pixels unlocked',
    },
    /** Units of the phase 4 stats (numbers come in formatted). */
    pct: (n: string): string => `${n}%`,
    times: (n: string): string => `×${n}`,
    pctOfHit: (n: string): string => `${n}% of hit`,
    cells: (n: string, one: boolean): string => `${n} ${one ? 'cell' : 'cells'}`,
    breaks: (n: string, one: boolean): string => `${n} ${one ? 'break' : 'breaks'}`,
    pixels: (n: string, one: boolean): string => `${n} ${one ? 'pixel' : 'pixels'}`,
    degPerSec: (n: string): string => `${n}°/s`,
    /** Unlock node lines of the ball classes (phase 4). */
    classUnlock: {
      explosive: 'Unlocks Explosive balls: every hit splashes the pixels around it',
      bouncy: "Unlocks Bouncy balls: speed up with every bounce, the frame doesn't wear them",
      splitter: 'Unlocks Splitter balls: breaking pixels spawns mini balls',
      drill: 'Unlocks Drill balls: after a wall bounce they drill straight through pixels',
      seeker: 'Unlocks Seeker balls: they steer toward the nearest pixels',
      midas: 'Unlocks Midas balls: less damage, but pixels they hit pay more coins',
    } satisfies Partial<Record<BallClassKey, string>>,
    burningUnlock: (ticks: number): string => `Unlocks Burning balls: less HP, but every pixel they hit burns ${ticks} times`,
    classUnlocked: (name: string): string => `${name} balls unlocked`,
    /** First Break (phase 4b): hits the run's first pixel needs, now → next; at 1 hit "Breaks at once". */
    firstBreak: (now: number, next: number): string =>
      `First pixel: ${hits(now)} → ${next <= 1 ? 'breaks at once' : hits(next)}`,
    firstBreakMax: 'Breaks at once',
  },
} as const;
