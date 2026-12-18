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

## Phase 2d

- **Coins per run** (phase 3b, `docs/specs/phase3b-skill-points.md`): `coins: number` = this run's coins; `startRun()` sets it to `RUN_START_COINS` (0); every coin earned goes in at once (`run.earned` counts the run for the summary; the clear bonus goes in at the win); only Summon spends it. Saved only with a run in progress. `addCoins(n)` (test button; `addBank` = deprecated alias kept for `src/ui/runView.ts`), `setCoins(n)` (`?coins=N`). The `bank` / `wallet` aliases and `setBank` are gone.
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
- `run` `{ earned, pointsEarned, clearBonus, freeLeft, boughtBasic, boughtHeavy, won, endProgress, lastBombGrace (s or null), summonPulse, launched, realSince }`.
- Fail check, each step while playing and not collapsing: no living balls, no free balls, coins < cheapest next price, no bomb in flight. Bomb ready → 5 real-second grace (`run.lastBombGrace`, real seconds: −STEP_S / autoSpeed per step), launching cancels it; Bomb locked/recharging → fail at once. A ball affordable with no living balls → `run.summonPulse`, no fail. A clear on the same step wins.
- Tiers and maps: `tiers.ts` `budget(T)`, `mapIndexForTier(T)`, `mapIdForTier(T, has)` (missing maps skipped; none → Gift). Pixel max HP = base HP × budget(T) / picture total base HP (tier 0: base HP).

## Game (`game.ts`)

Input
- `summon(): 'bought' | 'too-poor' | 'max' | 'locked'` – counts `stats.taps`, buys one ball of `selected` (free basic balls first, then per-run prices), launched toward the fullest direction sector (`lastSummonAngleDeg`). `'locked'` also on the summary. `nextPrice(cls)`: 0 = FREE, −1 at 300 living balls, `null` if locked. `buyBall(cls)` = the same without counting a tap.
- `launchBomb()`, `bombState`, `bomb` – as in phase 2b; the Bomb is ready at every run start.
- `select('basic' | 'heavy')`.
- `buyNode(id): boolean` – only on the summary, paid from `skillPoints`; effects apply to the next run. Node ids: `power, toughness, speed, coinValue, bulk, extraBall, bombUnlock, blastPower, blastRadius, recharge, heavyUnlock, heavyImpact`.
- `markHint('wear' | '90')`, `hintWearDone`, `hint90Done` (saved); `hintDone` = "Tap Summon!" done for this run.
- `addCoins(n)` (alias `addBank`) – test button, any phase.
- `reset()` – fresh state (Reset progress; keeps `settings`).
- Debug: `setTier(n)` (`?tier=N`, fresh run there), `setCoins(n)` (`?bank=N` / `?coins=N`), `setBallCounts(basic, heavy)` (`?balls=N`, full ball HP, regrouped), `setWear(false)` (`?wear=0`).

State to show
- `ballsAlive {basic, heavy}`, `owned[0|1]`, `totalBalls` (living balls), `balls.hp[i]` (ball HP left), `newBallHp` (tier 0: TUTORIAL_BALL_HP, else `derived.ballHp`).
- `ballBreakFx { head, x, y, cls, time }` – ring buffer of 64 ball breaks (slot `k % 64` for k in the last 64 heads).
- `pixelsTotal`, `pixelsLeft`, `progress`, `collapsing`, `bannerVisible`, `bannerBonus` (= `run.clearBonus`), `bannerTier`.
- `derived` `{ power, damage, damageBasic, damageHeavy, ballHp, freeBalls, speedBasic, speedHeavy, coinMult, priceMult, heavyUnlocked, bombUnlocked, bombDamage, bombRadius, bombCooldown }` (floats, never floored).
- `coinFx` (see Phase 2d), `autoSpeed`.
- tree: `nodeLevel`, `nodeCost` (−1 = maxed), `nodeState` and `anyNodeAffordable()` against `skillPoints`.
- `stats` (saved: + `ballsBroken`, `runs`, `runsFailed`), `events` `{ purchases, clears, rebuilds, rescues, hits, heavyHits, breaks, explosions, ballsBroken, runEnds }`. `rebuilds` goes up at every run start (camera intro, save).

Rendering data (allocation-free reads)
- `game.board` (changes object when the map changes: compare references): `width`, `height`, `openMin/MaxCol/Row`, `sector`/`sectorCount`, `startX/startY`, `hp`, `maxHp`, `lastHit`, `picture.colorIndex` / `picture.colorsRgb`; dirty list + `version` as before.
- `game.balls` (`BallPool`, typed arrays, living balls in purchase order; broken balls are removed at the end of the step): `count`, `cls`, `x/y`, `prevX/prevY`, `hp`.

## Other modules

- `save.ts`: save v5 (coins of the run in progress, `skillPoints`, tier, best, tree, run in progress or null incl. `launched`/`realSince`, hints, stats, settings). A run saved during its banner is saved as finished. v1/v2 migrate to v3: tree kept (clamped), bank 0, tier 0, no run. v3 → v4: coins = bank + wallet of a saved mid-run; tier T ≥ 1 → map m = ceil(T / 2) → tier (m − 1) × 3 + 1; run, best and lastRun dropped (opens on the summary/tree of the new tier); tree (clamped), hints, stats, settings kept. v4 → v5 (`migrateV4`): `skillPoints` = round(runPoints(T, 100, true) × coins / (`V4_COINS_PER_CLEAR_BUDGETS` × budget(T))), T = max(1, tier), at least the cheapest next node of the saved tree if coins > 0; coins kept (a saved run keeps them); a saved lastRun gets `pointsEarned: 0, pointsAfter`. A run saved in its banner also credits its points. `saveToJson(game, Date.now())`; `await loadGame(store, game)` never throws. A loaded save with no run lands on the summary (tier ≥ 1) or a fresh tutorial run (tier 0).
- `tiers.ts`: budget and map lookup. `levels.ts`: `loadLevelPictures()`.
- `bot.ts`: `runBotTurn` (plays only while the run is playing: Bomb if ready; then buys balls while affordable, cheaper class first, ≤ 10 per tick, not during the collapse; coins are per run so it never saves or ends runs), `treeBot` / `cheapestNode` (cheapest affordable node from skill points until none), `botTurn` (both: on the summary buys and starts the next run). Same policy as `npm run sim`.
- `bomb.ts`, `autosave.ts`, `format.ts`, `direction.ts`, `physics.ts` (now with ball wear: 1 per blocked sub-step, `ClassStats.wear`), `economy.ts` (`ballPrice(cls, boughtThisRun, priceMult)`, `pixelCoins(maxHp, coinMult)`), `tree.ts`, `board.ts`, `balls.ts`: internals.
