# Strings draft (writer) - to merge into src/text/strings.ts

Status: phase2c spec did not exist when written, so run/durability/starting-coins text is based on the brief. Keys marked `// NEW`. Existing keys are only listed again if the wording changed (`// CHANGED`). Placeholders are TS function args. Level names max 14 chars.

```ts
// ---------- LEVELS (NEW) ----------
// Play order = LEVELS order. Index 0 = heart tutorial.
levelNames: ['Heart', 'Gift', 'Flower', 'Panda', 'Car', 'Picture', 'Snowglobe', 'Old Monitor', 'Strawberry', 'Duck', 'Dinosaur', 'Sunflower', 'Burger Combo', 'Kiss', 'Skull', 'Penguin', 'Guitar'],
// Or keyed by picture id (preferred, order-proof): p0 = heart, p1 = gift, rest = new ids.
levelNameById: {
  heart: 'Heart',          // p0
  gift: 'Gift',            // p1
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
},
levelSubtitles: {
  heart: 'Warm-up. Pop it!',
  gift: 'Open your present.',
  flower: 'Daisy in a pot.',
  panda: 'Black, white, bouncy.',
  car: 'Beep beep, boom.',
  picture: 'A sunny day, framed.',
  snowglobe: 'Shake it. Smash it.',
  monitor: 'Retro game over.',
  strawberry: 'Sweet and seedy.',
  duck: 'Quack attack.',
  dinosaur: 'Roar. Then crumble.',
  sunflower: 'Chase the sun.',
  burger: 'Fries on the side.',
  mouth: 'Mwah!',
  skull: 'Spooky stuff.',
  penguin: 'Cool customer.',
  guitar: 'Rock it to bits.',
},
levelTitle: (name: string): string => name,                       // NEW banner title
mapProgress: (n: number, total: number): string => `Map ${n}/${total}`, // NEW

// ---------- TUTORIAL HINTS (NEW) - one line, in order shown ----------
hintSummon: 'Tap Summon!',                       // CHANGED? same as existing `hint`
hintBreak: 'Your ball breaks pixels. Watch it go!',
hintBuyMore: 'Coins buy more balls. Keep summoning!',
hintZoom: 'Pinch or tap Show all to see it all.',
hintTree: 'Spend coins in the Skill tree. They stay forever.',

// ---------- HUD / BUTTONS ----------
// existing, keep: summon 'Summon', bomb 'Bomb', bombFlying 'Bomb…', showAll 'Show all', follow 'Follow',
// need(price), maxBalls, free, max, readyIn(s), sound(on)
bombReady: 'Bomb',                               // NEW (label when ready; same as `bomb`)
bombRecharging: (s: number): string => `${s}s`,  // NEW (same as bombSeconds)
progress: (percent: number, level: number, tier: number | null): string => ... // CHANGED: see below
progressMap: (percent: number, tier: number): string => `${percent}% · Tier ${tier}`, // NEW (level name shown elsewhere)
tierLabel: (tier: number): string => `Tier ${tier}`,       // NEW
levelLabel: (n: number): string => `Level ${n}`,           // keep existing `level`? existing is Lv n for tree
ballsLeft: (alive: number, total: number): string => `${alive}/${total} balls`, // NEW
durability: (pct: number): string => `${pct}%`,            // NEW ball health chip readout
durabilityLong: (hits: number): string => `${hits} hits left`, // NEW
ballBroke: 'A ball broke!',                      // NEW toast
ballsWearOut: 'Balls wear out. Keep some spares.', // NEW (optional hint)
coinsLabel: (c: string): string => `${c}`,       // NEW (HUD coins; add icon in render)
banked: (c: string): string => `Bank ${c}`,      // NEW HUD, coins saved for the tree

// ---------- RUN END ----------
runFailedTitle: 'Run failed',                    // NEW
runFailedSub: 'All balls broke.',                // NEW
runStatPixels: (n: string): string => `Pixels broken: ${n}`,    // NEW
runStatCoins: (n: string): string => `Coins earned: ${n}`,      // NEW
runStatBanked: (n: string): string => `Banked for tree: ${n}`,  // NEW
runStatBest: (tier: number): string => `Best tier: ${tier}`,    // NEW
runUpgrade: 'Upgrade',                           // NEW (opens skill tree)
runTryAgain: 'Try again',                        // NEW (new run, 0 coins)
runKeepNote: 'Your skills stay.',                // NEW

runWonTitle: 'Map cleared!',                     // NEW
tierCleared: (name: string, tier: number): string => `${name} · Tier ${tier} cleared!`, // NEW, replaces levelCleared for per-map tiers
levelCleared: (level: number, tier: number | null): string => ... // keep or replace by tierCleared
clearBonus: (bonus: string): string => `+${bonus}`,  // keep
nextTier: (tier: number): string => `Tier ${tier} is tougher.`,   // NEW
mapUnlocked: (name: string): string => `New map: ${name}!`,       // NEW banner
mapUnlockedSub: 'Pick it any time.',             // NEW
mapLocked: 'Locked',                             // NEW
mapLockedHint: (name: string): string => `Clear ${name} to unlock`, // NEW
mapBest: (tier: number): string => `Best: Tier ${tier}`,          // NEW
mapNew: 'NEW',                                   // same as newLabel

// ---------- SETTINGS ----------
// keep: settings, sound(on) -> 'Sound: On'/'Sound: Off', resetProgress 'Reset progress', cancel, delete
confirmReset: 'Delete ALL progress, including your skills? This cannot be undone.', // CHANGED (skills now permanent)
soundOn: 'Sound: On',   // NEW (optional, same as sound(true))
soundOff: 'Sound: Off', // NEW

// ---------- SKILL TREE ----------
// Names. Existing keep: Power, Heavy Balls, Heavy Impact, Speed, Coin Value, Bulk Discount, Bomb, Blast Power, Blast Radius, Recharge.
// NEW names (ids are PROPOSED; engineer/designer to match phase2c spec ids):
nodeNames_new: {
  durability: 'Tough Balls',      // NEW  ball durability
  startCoins: 'Head Start',       // NEW  starting coins per run
  freeBalls: 'Spare Balls',       // NEW  free balls at run start (if spec has it)
  repair: 'Self Repair',          // NEW  optional, slow ball healing
},
treeNote: 'Skills stay forever, even when a run fails.', // NEW tree footer
treeBank: (c: string): string => `Bank: ${c}`,            // NEW

effects: {
  // existing wording is fine: damage, speed, coins, bulk, heavyUnlock, heavyImpact, bombUnlock, blastPower, blastRadius, recharge
  // NEW:
  durability: (now: number, next: number): string => `Ball life ${now} → ${next} hits`,
  durabilityMax: (now: number): string => `Ball life ${now} hits`,
  startCoins: (now: string, next: string): string => `Start coins ${now} → ${next}`,
  startCoinsMax: (now: string): string => `Start coins ${now}`,
  freeBalls: (now: number, next: number): string => `Free balls ${now} → ${next}`,
  freeBallsMax: (now: number): string => `Free balls ${now}`,
  repair: (now: string, next: string): string => `Heal ${now}/s → ${next}/s`,
  repairMax: (now: string): string => `Heal ${now}/s`,
},
```

## Notes for the engineer

- Node ids/effects for durability, starting coins etc. are guesses; rename to match `docs/specs/phase2c-runs-economy.md` once it exists, and tell me if any node does something other than my one-liner.
- Level keys are by picture id; I guessed ids (`heart`, `flower`...). Use the real `PictureDef.id` values (p0, p1 are fixed; others from src/levels/*.ts).
- "Level N" numbering is replaced by map names + per-map "Tier N" in the HUD; keep `progress` only if you still show level numbers.
- Subtitle is optional on the banner; drop it if space is tight.
- `confirmReset` wording changed because skills now persist across runs.
