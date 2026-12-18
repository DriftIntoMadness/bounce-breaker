# src/game – headless game logic (phase 2, 2b, 2c runs, 2d feedback)

No DOM, no canvas, no real time. Everything runs in fixed steps of 1/120 game second and is unit-tested. All numbers come from `src/config/balance.ts`. Coordinates are grid units: x right, y down, cell (c, r) spans [c, c+1] × [r, r+1], the frame is everything outside the grid. Full API contract: `docs/specs/phase2c-api.md`, with the phase 2d changes in `docs/specs/phase2d-feedback.md` (summarised in "Phase 2d" below).

## Setup

```ts
import { loadLevelPictures } from './game/levels'; // tutorial (p0) + every MAPS picture that exists
import { Game } from './game/game';

const game = new Game(loadLevelPictures());      // fresh first-launch state: tier 0 tutorial run in progress
// new Game(loadPicture(def)) = a one-picture game (tests): that picture is used for every tier
// each frame (skip while paused; as src/ui/app.ts does):
//   const auto = game.autoSpeed;
//   const n = clock.advance(dt, speed * auto);
//   for (let i = 0; i < n; i++) {
//     game.step();
//     if (game.autoSpeed !== auto) { clock.reset(); break; } // speed changed mid-frame: drop the remaining steps
//   }
```

## Phase 4b (`docs/specs/phase4b-feel.md`)

- **Weaker opening**: `run.opened` (false at `startRun()`, true at the run's first pixel break of any kind, incl. the collapse). While false, `hitCell` caps every hit (after the crit, any kind) at `board.maxHp[i] / game.openingHits`. `game.openingHits` = `derived.openingHits` = `openingHitsAt(First Break level)` (tree.ts): `OPENING_HITS_BASE` (6) at 0 → exactly 1 at max; at 1 the run starts opened. Node `firstBreak` (Power 1, `NODE_FIRST_BREAK`). Saved as `run.opened` (missing = true). `setWeakOpening(false)` / `weakOpening`: tests and debug only (`makeGame` turns it off; not saved).
- **Bomb start**: `startRun()` starts the Bomb on a full recharge (`derived.bombCooldown`, `cooldownTotal` too) when unlocked; `bomb.cooldown` only counts down while `run.launched`. Loading a run with `launched` false also starts it full; a launched run keeps its saved cooldown.

## Phase 4 ball classes ([LOGIC A], `docs/specs/phase4-content.md` §4–§5)

- **Table**: `BALL_CLASSES` (balance.ts) indexed by class id: `key`, `buyable`, `halfSize`, `speedMult`, `damageMult`, `hpMult`, `wearMult`, `plows`, `priceFactor`, `color` (CSS hex for the renderer), `unlockNode`. Ids: 0 basic, 1 heavy, 2 explosive, 3 bouncy, 4 burning, 5 splitter, 6 drill, 7 seeker, 8 midas, 9 mini (never sold). economy.ts: `CLS_*`, `CLASS_COUNT`, `CLASS_NAMES` (id → key), `BUYABLE_CLASSES` (ids, table order), `classId(key)` (−1 if unknown), `BallClass` = any key. All 8 buyable classes are built.
- **Unlocks**: each class has an Unlock node + 2 upgrades (`bouncyUnlock`/`bouncySpeed`/`bouncyDamage` L2, `explosiveUnlock`/`explosivePower`/`explosiveSize` L3, `burningUnlock`/`burnDamage`/`burningToughness` L4, `splitterUnlock`/`splitRate`/`miniLifespan` L5, `drillUnlock`/`drillDepth`/`drillToughness` L6, `seekerUnlock`/`seekerTurn`/`seekerDamage` L8, `midasUnlock`/`midasTouch`/`midasDamage` L10; Splitter and Midas hang off Coin Value, the rest off Power; Heavy keeps `heavyUnlock`/`heavyImpact`). `TreeNodeDef.minLevel` = "Reach Level N": `isNodeUnlocked(levels, i, reachedLevel)` / `nodeState(levels, i, points, reachedLevel)` need the level reached (`game.levelNumber`, the level of the current = highest tier); `nodeMinLevel(i)`. `game.nodeState(id)` is `'locked'` for both locks: show "Reach Level N" when `game.levelNumber < nodeMinLevel(i)`.
- **Game**: `selected` / `select(key)` / `nextPrice(key)` / `buyBall(key)` accept every class (null / `'locked'` / false when locked). `isClassUnlocked(key)`, `derived.classUnlocked[id]`. `ballsAlive` has one count per key (`ballsAlive.explosive`, ...), `owned[id]`. `run.bought[id]` (paid this run per class; `boughtBasic`/`boughtHeavy` are views of ids 0/1). `newBallHpFor(id)` = HP of a new ball of that class (renderer: use it as the class's max HP for wear stages); `newBallHp` = Basic. `derived.classDamage/classSpeed/classBallHp[id]`, `explosiveSplash`, `explosiveRadius`, `bouncyCap`, `burnFrac`, `burningHpMult`.
- **Explosive**: every direct pixel hit also hits the cells with dx² + dy² ≤ r² + r around it (r = 1: 8 neighbours; r = 2 at Explosive Size max) for `explosiveSplash` × the hit's damage (kind `HIT_KIND_SPLASH`); speed × 0.8, wear × 1.5.
- **Bouncy**: a blocked sub-step where only the frame blocked costs no ball HP; every bounce adds `BOUNCY_SPEED_PER_BOUNCE` to the ball's `balls.speedMult[i]` (per ball, Float32) up to `bouncyCap` (renderer: interpolation already follows; trail flair can read speedMult). Damage × 0.6 (+ Bouncy Damage).
- **Burning**: ball HP × `burningHpMult`; each direct hit that leaves the pixel alive ignites it (`HitSink.ignite`): `game.burn` (`BurnField`, burn.ts) – `burn.left[i]` > 0 = cell i of the current board is burning (ticks left; renderer flicker/embers), `burn.list`/`burn.count` = burning cells. 5 ticks, one per 0.5 game s, each `burnFrac` × hit damage (kind `HIT_KIND_BURN`); a re-hit refreshes the ticks, keeps the timer; cleared at run start; not saved.
- **Splitter** (5): every `derived.splitEvery` pixels its direct hits break (per-ball `balls.splitCount`), `HitSink.onSplit` queues a mini (class 9) at the ball's free position; the Game spawns them after the physics step (free, `newBallHpFor(CLS_MINI)` = `derived.miniHp`, summon-direction rule, up to MAX_BALLS and at most `MAX_MINIS` minis alive, while playing; `events.splits`++, `minisSpawned`). Minis are not saved (dropped on reload).
- **Drill** (6): every frame bounce sets `balls.drillLeft[i]` = `derived.drillDepth`. Blocked by pixels with depth left, it moves into them (`drillMode` 1), hitting each new cell once (ring `drillMem`) without bouncing or wear; a frame bounce while inside only flips (the ball stays put that sub-step); when the next cells would exceed the depth while inside, it turns straight back (`drillMode` 2: passes out untouched, frame bounces still apply), then mode 0. Not rescued while drilling. HP × `derived.drillHpMult`. Renderer: a drilling ball may overlap pixels.
- **Seeker** (7): every `SEEKER_STEER_EVERY_STEPS` steps (staggered) it turns toward its target (`balls.tx/ty`: nearest live pixel within `SEEKER_SEARCH_RADIUS`, retargeted every ~`SEEKER_RETARGET_S` or when it broke; NaN = none, flies straight) by ≤ `seekerTurnDeg` per second; speed constant; angle kept 10–80° from the axes (crossing an axis = one jump over the 20° band).
- **Midas** (8): damage × 0.5 (+ Midas Damage); its direct hits pay coins × `derived.midasCoinMult` (on top of `cellCoinMult`). The "+X" pop-up still shows the pixel's normal value.
- **Hit kinds** (physics.ts): `hitCell(i, damage, kind)` – kind = class id for a direct ball hit (`isBallKind(kind)`: < 16), `HIT_KIND_BOMB` 16 (was 2), `HIT_KIND_BURN` 17, `HIT_KIND_SPLASH` 18. Only ball kinds count in `events.hits`.
- **Save v6**: `SAVE_VERSION` 6, v5 → v6 lossless (`{ ...o, v: 6 }`); new tree ids default 0; `selected` any buyable class (unknown/locked → basic); `run.bought` per class (v5: from boughtBasic/boughtHeavy); run balls keep their class id (minis are not saved; unknown or locked → Basic; HP clamped to that class's new-ball HP); `screen`, `lastRun.endedByPlayer` (LOGIC B) are v6 fields.
- **Prices (shared ladder)**: one price ladder per run for every class: `ballPrice(cls, paid, priceMult)` = max(1, round(`BALL_PRICE_BASE` × `BALL_PRICE_GROWTH`^paid × `priceFactor[cls]` × priceMult)), `paid` = `game.paidBalls` (sum of `run.bought`: paid balls of every class this run; free balls, minis and ball-pixel spawns do not count). `run.bought` stays per class for stats/summary; saves need no change (the total is derived).
- **Bot**: a free Basic first, else the first affordable unlocked class of `BOT_CLASS_PREFERENCE` (bot.ts: seeker, drill, explosive, splitter, heavy, burning, midas, bouncy, basic), up to 10 per tick; then the Bomb only with a ball alive.

## Phase 4 rules, special pixels, crits (`docs/specs/phase4-content.md` §1–§3)

- **Bomb rule**: the Bomb auto-fires only while playing, after the run's first ball, and with ≥ 1 living ball (`balls.count > 0`); never with no ball in play. Fail check (each step while playing, not collapsing, pixels left): no living balls, no free balls, coins < cheapest unlocked next price, no bomb flying and no burning pixel (`burn.count === 0`, burns may still earn a ball) → fail. A ready bomb does not matter.
- **`lastRun.endedByPlayer`**: true when the run ended by the pause menu "End run" (`endRunNow()`): the summary says "Run ended". Saved; missing = false.
- **`screen`** (`'tree' | 'summary'`): between-runs screen hint the UI sets; `finishRun()` sets `'summary'`. Saved with the summary so a reload reopens the tree; missing / unknown = `'summary'`; ignored while playing.
- **Special pixels** (`specials.ts`): `board.special: Uint8Array` per cell — `SPECIAL_NONE` 0, `SPECIAL_BALL` 1 (breaking it spawns one free Basic ball at the cell, summon-direction rule, counts toward MAX_BALLS, not toward prices), `SPECIAL_GOLD` 2 (its coins × `GOLD_COIN_MULT`; `game.cellCoinMult(i)`), `SPECIAL_BOMB` 3 (from `SPECIAL_BOMB_FROM_LEVEL`: breaking it deals the breaking hit's damage to its 8 neighbours, kind `HIT_KIND_BOMB`, chains through other bomb pixels). `placeSpecials(board, tier)` places them at every run start by a hash of (mapId, tier) — not the game Rng — on pixels off the outer ring and away from the start cell; recomputed on load, never saved (broken ones stay gone with their HP 0). Tutorial: `TUTORIAL_SPECIAL_BALLS` ball + `TUTORIAL_SPECIAL_GOLD` gold, no bomb pixels. `BlastQueue` (FIFO of (cell, damage), capacity = cells, no recursion) runs the bomb-pixel chains; `SpawnQueue` collects ball pixels broken this step, spawned after the physics (`specialBallsSpawned`). `game.specialFx` `{ head, x, y, kind, time }`: ring buffer of `SPECIAL_FX_CAPACITY` (64) special breaks for the renderer (slot `k % 64`).
- **Critical hits** (`crit.ts`): only direct ball hits (`isBallKind(kind)`) roll a crit — never the Bomb skill, bomb pixels, splash (`HIT_KIND_SPLASH`) or burn ticks (`HIT_KIND_BURN`). Chance `game.critChance` = `critChance(Crit Chance level)` (0 at level 0, so no Rng draw at all; `CRIT_CHANCE_MIN` at 1 → `CRIT_CHANCE_MAX` at max), damage × `game.critMult` = `critMult(Crit Damage level)` (`CRIT_DAMAGE_BASE` → `CRIT_DAMAGE_MAX`). Nodes `critChance` (from Power) → `critDamage` (needs Crit Chance 1). Rolls use `game.rng`, seeded by `game.setSeed(seed)` (UI: URL `seed`; sim: each seed). `game.critFx` `{ head, x, y, time }`: ring buffer of `CRIT_FX_CAPACITY` (64) "CRIT!" pops.

## Phase 2d

- **Coins per run** (phase 3b, `docs/specs/phase3b-skill-points.md`): `coins: number` = this run's coins; `startRun()` sets it to `RUN_START_COINS` (0); every coin earned goes in at once (`run.earned` counts the run for the summary); only Summon spends it. Saved only with a run in progress. `addCoins(n)` (test button), `setCoins(n)` (`?coins=N`). The `bank` / `wallet` aliases and `setBank` are gone.
- **Skill points** (phase 3b): `skillPoints: number` (saved, persistent; only `reset()` zeroes it) pays `buyNode`. Credited once in the run end (`finishRun`, after the win/fail banner, or at once by `endRunNow()`): `run.pointsEarned = runPoints(tier, endProgress, won)` (economy.ts; tutorial = `TUTORIAL_POINTS`; tier ≥ 1 = max(`POINTS_MIN`, round(`POINTS_BASE` × (budget(T) / boss / `TIER_HP_BASE`)^`POINTS_TIER_EXP` × boss^`POINTS_BOSS_EXP` × (p/100)^`POINTS_PROGRESS_EXP` × (won ? `POINTS_CLEAR_MULT` : 1)))). `run.pointsEarned` is 0 until the run ends. `lastRun.pointsEarned`, `lastRun.pointsAfter` (= skillPoints after the run; replaces `bankAfter`). `addSkillPoints(n)` (test button), `setSkillPoints(n)` (debug). Ball prices still reset every run, and scale with the tier: `nextPrice` uses `ballPriceMult` (tier scale cached per tier) = Cheaper Balls discount × `tierPriceScale(T)` = (budget(T) / budget(1))^`BALL_PRICE_TIER_EXP` (1 on tier 0).
- **Tutorial wear**: tier 0 balls wear with `TUTORIAL_BALL_HP` (`newBallHp` = HP of a new ball on the current tier). Tier 0 cannot be lost: when the fail condition would trigger it sets `run.freeLeft = 1` instead (Summon FREE, `summonPulse`).
- **Coin pop-ups**: `coinFx { head, x, y, amount, time }`, ring buffer of `COIN_FX_CAPACITY` (128), slot `k % 128`. Written when a ball or the bomb breaks a pixel (not the collapse): cell centre (grid units), `amount` = `pixelCoins(maxHp, coinMult)` = maxHp × (COINS_PER_DAMAGE + BREAK_BONUS_MULT) × coinMult, which equals every coin credited for that pixel over all its hits (coinMult is fixed within a run), `time` = game time. "+X" always shows the pixel's full value, even when the collapse already took part of its HP before a ball or the bomb finished it (those collapse coins were credited for the same pixel).
- **Auto speed-up**: `run.launched` (first ball of the run summoned), `run.realSince` (+= STEP_S / autoSpeed per step while playing, after the first ball). `autoSpeed` = 1, then 3 at 60 s, 5 at 120 s (`AUTO_SPEEDS`); always 1 outside `'playing'`; reset by `startRun()`. The game never changes its step size: the UI runs its clock at `debugSpeed × autoSpeed`. Saved in the run (`launched`, `realSince`).
- **Levels**: `TIERS_PER_MAP = 3`; `levelNumber` (floor((T − 1) / 3) + 1, keeps counting after the maps loop; 0 on tier 0) and `tierInLevel` (1..3; 0 on tier 0), also as functions in `tiers.ts`. Boss tiers: on T % 3 == 0 the budget is multiplied by `bossMult(level)` (tiers.ts): `MAP_FINAL_TIER_HP_MULT` before `BOSS_FROM_LEVEL`, then `MAP_FINAL_TIER_HP_MULT` + (`BOSS_HP_PEAK` − `MAP_FINAL_TIER_HP_MULT`) × `BOSS_HP_DECAY`^(level − `BOSS_FROM_LEVEL`). Ball prices × `tierPriceScale(T)` = (budget(T)/budget(1))^`BALL_PRICE_TIER_EXP`.
- **Bomb**: `BOMB_COOLDOWN_S` 20 s at Recharge 0, linear down to exactly `BOMB_COOLDOWN_MIN_S` (5 s) at Recharge max (`bombCooldown(level)` in tree.ts).

## Runs (phase 2c)

- `runPhase`: `'playing' | 'won-banner' | 'fail-banner' | 'summary'`. Transitions happen inside `step()`: last pixel → `won-banner` (2.5 s) → `summary`; out of balls → `fail-banner` (1.5 s) → `summary`. The summary starts with `events.runEnds`++ (save then); coins were already credited.
- `startRun()` (from the summary: Next tier / Try again; a fresh run on `tier`), `endRunNow()` (pause menu "End run": fail at once, no banner; no-op on tier 0).
- `tier` (0 = tutorial), `mapId` ('p0' on tier 0), `mapIndex` (−1 on tier 0), `levelNumber`, `tierInLevel`, `budget` (total HP of the tier), `coins` (this run), `skillPoints` (persistent), `bestProgress` (0–100 on the current tier).
- `run` `{ earned, pointsEarned, clearBonus (deprecated, always 0: no coin clear bonus since phase 3b; a clear pays skill points via POINTS_CLEAR_MULT), freeLeft, boughtBasic, boughtHeavy, won, endProgress, summonPulse, launched, realSince }`.
- Fail check, each step while playing and not collapsing: no living balls, no free balls, coins < cheapest next price, no bomb in flight. Bomb ready → it launches (auto-fire, no fail while it flies); Bomb cooling/locked → fail at once. A ball affordable with no living balls → `run.summonPulse`, no fail. A clear on the same step wins.
- Tiers and maps: `tiers.ts` `budget(T)`, `mapIndexForTier(T)`, `mapIdForTier(T, has)` (missing maps skipped; none → Gift). Pixel max HP = base HP × budget(T) / picture total base HP (tier 0: base HP).

## Game (`game.ts`)

Input
- `summon(): 'bought' | 'too-poor' | 'max' | 'locked'` – counts `stats.taps`, buys one ball of `selected` (free basic balls first, then per-run prices), launched toward the fullest direction sector (`lastSummonAngleDeg`). `'locked'` also on the summary. `nextPrice(cls)`: 0 = FREE, −1 at 300 living balls, `null` if locked. `buyBall(cls)` = the same without counting a tap.
- `launchBomb()`, `bombState`, `bomb` – as in phase 2b; the Bomb is ready at every run start.
- `select('basic' | 'heavy')`.
- `buyNode(id): boolean` – only on the summary, paid from `skillPoints`; effects apply to the next run. Node ids: `power, toughness, speed, coinValue, bulk, extraBall, bombUnlock, blastPower, blastRadius, recharge, heavyUnlock, heavyImpact`.
- `markHint('wear' | '90')`, `hintWearDone`, `hint90Done` (saved); `hintDone` = "Tap Summon!" done for this run.
- `addCoins(n)`, `addSkillPoints(n)` – test button, any phase.
- `reset()` – fresh state (Reset progress; keeps `settings`).
- Debug: `setTier(n)` (`?tier=N`, fresh run there), `setCoins(n)` (`?coins=N`), `setSkillPoints(n)` (`?bank=N`), `setBallCounts(basic, heavy)` (`?balls=N`, full ball HP, regrouped), `setWear(false)` (`?wear=0`).

State to show
- `ballsAlive {basic, heavy}`, `owned[0|1]`, `totalBalls` (living balls), `balls.hp[i]` (ball HP left), `newBallHp` (tier 0: TUTORIAL_BALL_HP, else `derived.ballHp`).
- `ballBreakFx { head, x, y, cls, time }` – ring buffer of 64 ball breaks (slot `k % 64` for k in the last 64 heads).
- `pixelsTotal`, `pixelsLeft`, `progress`, `collapsing`, `bannerVisible`, `bannerTier`.
- `derived` `{ power, damage, damageBasic, damageHeavy, ballHp, freeBalls, speedBasic, speedHeavy, coinMult, priceMult, heavyUnlocked, bombUnlocked, bombDamage, bombRadius, bombCooldown }` (floats, never floored).
- `coinFx` (see Phase 2d), `autoSpeed`.
- tree: `nodeLevel`, `nodeCost` (−1 = maxed), `nodeState` and `anyNodeAffordable()` against `skillPoints`.
- `stats` (saved: + `ballsBroken`, `runs`, `runsFailed`), `events` `{ purchases, clears, rebuilds, rescues, hits, heavyHits, breaks, explosions, ballsBroken, runEnds }`. `rebuilds` goes up at every run start (camera intro, save).

Rendering data (allocation-free reads)
- `game.board` (changes object when the map changes: compare references): `width`, `height`, `openMin/MaxCol/Row`, `sector`/`sectorCount`, `startX/startY`, `hp`, `maxHp`, `lastHit`, `picture.colorIndex` / `picture.colorsRgb`; dirty list + `version` as before.
- `game.balls` (`BallPool`, typed arrays, living balls in purchase order; broken balls are removed at the end of the step): `count`, `cls`, `x/y`, `prevX/prevY`, `hp`.

## Other modules

- `save.ts`: save v6 (see "Phase 4" above for the v6 additions; v5 → v6 lossless) (coins of the run in progress, `skillPoints`, tier, best, tree, run in progress or null incl. `launched`/`realSince`, hints, stats, settings). A run saved during its banner is saved as finished. v1/v2 migrate to v3: tree kept (clamped), bank 0, tier 0, no run. v3 → v4: coins = bank + wallet of a saved mid-run; tier T ≥ 1 → map m = ceil(T / 2) → tier (m − 1) × 3 + 1; run, best and lastRun dropped (opens on the summary/tree of the new tier); tree (clamped), hints, stats, settings kept. v4 → v5 (`migrateV4`): `skillPoints` = round(runPoints(T, 100, true) × coins / (`V4_COINS_PER_CLEAR_BUDGETS` × budget(T))), T = max(1, tier), at least the cheapest next node of the saved tree if coins > 0; coins kept (a saved run keeps them); a saved lastRun gets `pointsEarned: 0, pointsAfter`. A run saved in its banner also credits its points. `saveToJson(game, Date.now())`; `await loadGame(store, game)` never throws. A loaded save with no run lands on the summary (tier ≥ 1) or a fresh tutorial run (tier 0).
- `tiers.ts`: budget and map lookup. `levels.ts`: `loadLevelPictures()`.
- `bot.ts`: `runBotTurn` (plays only while the run is playing: Bomb if ready; then buys balls while affordable, cheaper class first, ≤ 10 per tick, not during the collapse; coins are per run so it never saves or ends runs), `treeBot` / `cheapestNode` (cheapest affordable node from skill points until none), `botTurn` (both: on the summary buys and starts the next run). Same policy as `npm run sim`.
- `bomb.ts`, `autosave.ts`, `format.ts`, `direction.ts`, `physics.ts` (ball wear: `ClassStats.wear` × `WEAR_MULT[cls]` per blocked sub-step, Basic 1, Heavy `HEAVY_WEAR_MULT`), `economy.ts` (`ballPrice(cls, paidBalls, priceMult)` (shared ladder), `pixelCoins(maxHp, coinMult)`), `tree.ts`, `board.ts`, `balls.ts`: internals.
