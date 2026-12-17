# src/game – headless game logic (phase 2, 2b, 2c runs)

No DOM, no canvas, no real time. Everything runs in fixed steps of 1/120 game second and is unit-tested. All numbers come from `src/config/balance.ts`. Coordinates are grid units: x right, y down, cell (c, r) spans [c, c+1] × [r, r+1], the frame is everything outside the grid. Full API contract: `docs/specs/phase2c-api.md`.

## Setup

```ts
import { loadLevelPictures } from './game/levels'; // tutorial (p0) + every MAPS picture that exists
import { Game } from './game/game';

const game = new Game(loadLevelPictures());      // fresh first-launch state: tier 0 tutorial run in progress
// new Game(loadPicture(def)) = a one-picture game (tests): that picture is used for every tier
// each frame: for (let i = 0; i < clock.advance(dt, speed); i++) game.step();   (skip while paused)
```

## Runs (phase 2c)

- `runPhase`: `'playing' | 'won-banner' | 'fail-banner' | 'summary'`. Transitions happen inside `step()`: last pixel → `won-banner` (2.5 s) → `summary`; out of balls → `fail-banner` (1.5 s) → `summary`. The bank is credited when the summary starts (`events.runEnds`++, save then).
- `startRun()` (from the summary: Next tier / Try again; a fresh run on `tier`), `endRunNow()` (pause menu "End run": fail at once, no banner; no-op on tier 0).
- `tier` (0 = tutorial, no wear), `mapId` ('p0' on tier 0), `mapIndex` (−1 on tier 0), `budget` (total HP of the tier), `bank` (tree currency), `wallet` (run coins; `coins` is an alias getter/setter), `bestProgress` (0–100 on the current tier).
- `run` `{ earned, clearBonus, freeLeft, boughtBasic, boughtHeavy, won, endProgress, lastBombGrace (s or null), summonPulse }`.
- Fail check, each step while playing and not collapsing: no living balls, no free balls, wallet < cheapest next price, no bomb in flight. Bomb ready → 5 s grace (`run.lastBombGrace`), launching cancels it; Bomb locked/recharging → fail at once. A ball affordable with no living balls → `run.summonPulse`, no fail. A clear on the same step wins.
- Tiers and maps: `tiers.ts` `budget(T)`, `mapIndexForTier(T)`, `mapIdForTier(T, has)` (missing maps skipped; none → Gift). Pixel max HP = base HP × budget(T) / picture total base HP (tier 0: base HP).

## Game (`game.ts`)

Input
- `summon(): 'bought' | 'too-poor' | 'max' | 'locked'` – counts `stats.taps`, buys one ball of `selected` (free basic balls first, then per-run prices), launched toward the fullest direction sector (`lastSummonAngleDeg`). `'locked'` also on the summary. `nextPrice(cls)`: 0 = FREE, −1 at 300 living balls, `null` if locked. `buyBall(cls)` = the same without counting a tap.
- `launchBomb()`, `bombState`, `bomb` – as in phase 2b; the Bomb is ready at every run start.
- `select('basic' | 'heavy')`.
- `buyNode(id): boolean` – only on the summary, paid from the bank; effects apply to the next run. Node ids: `power, toughness, speed, coinValue, bulk, extraBall, bombUnlock, blastPower, blastRadius, recharge, heavyUnlock, heavyImpact`.
- `markHint('wear' | '90')`, `hintWearDone`, `hint90Done` (saved); `hintDone` = "Tap Summon!" done for this run.
- `addBank(n)` – test button, any phase.
- `reset()` – fresh state (Reset progress; keeps `settings`).
- Debug: `setTier(n)` (`?tier=N`, fresh run there), `setBank(n)` (`?bank=N`), `coins = n` (`?coins=N`, wallet), `setBallCounts(basic, heavy)` (`?balls=N`, full ball HP, regrouped), `setWear(false)` (`?wear=0`).

State to show
- `ballsAlive {basic, heavy}`, `owned[0|1]`, `totalBalls` (living balls), `balls.hp[i]` (ball HP left), `derived.ballHp`.
- `ballBreakFx { head, x, y, cls, time }` – ring buffer of 64 ball breaks (slot `k % 64` for k in the last 64 heads).
- `pixelsTotal`, `pixelsLeft`, `progress`, `collapsing`, `bannerVisible`, `bannerBonus` (= `run.clearBonus`), `bannerTier`.
- `derived` `{ power, damage, damageBasic, damageHeavy, ballHp, freeBalls, speedBasic, speedHeavy, coinMult, priceMult, heavyUnlocked, bombUnlocked, bombDamage, bombRadius, bombCooldown }` (floats, never floored).
- tree: `nodeLevel`, `nodeCost` (−1 = maxed), `nodeState` and `anyNodeAffordable()` against the bank.
- `stats` (saved: + `ballsBroken`, `runs`, `runsFailed`), `events` `{ purchases, clears, rebuilds, rescues, hits, heavyHits, breaks, explosions, ballsBroken, runEnds }`. `rebuilds` goes up at every run start (camera intro, save).

Rendering data (allocation-free reads)
- `game.board` (changes object when the map changes: compare references): `width`, `height`, `openMin/MaxCol/Row`, `sector`/`sectorCount`, `startX/startY`, `hp`, `maxHp`, `lastHit`, `picture.colorIndex` / `picture.colorsRgb`; dirty list + `version` as before.
- `game.balls` (`BallPool`, typed arrays, living balls in purchase order; broken balls are removed at the end of the step): `count`, `cls`, `x/y`, `prevX/prevY`, `hp`.

## Other modules

- `save.ts`: save v3 (bank, tier, best, tree, run in progress or null, hints, stats, settings). A run saved during its banner is saved as finished. v1/v2 migrate to v3: tree kept (clamped), bank 0, tier 0, no run. `saveToJson(game, Date.now())`; `await loadGame(store, game)` never throws. A loaded save with no run lands on the summary (tier ≥ 1) or a fresh tutorial run (tier 0).
- `tiers.ts`: budget and map lookup. `levels.ts`: `loadLevelPictures()`.
- `bot.ts`: `runBotTurn` (every 0.5 game s: Bomb if ready, then ≤ 10 summons, cheaper class first), `treeBot` / `cheapestNode` (cheapest affordable node until none), `botTurn` (both: on the summary buys and starts the next run). Same policy as `npm run sim`.
- `bomb.ts`, `autosave.ts`, `format.ts`, `direction.ts`, `physics.ts` (now with ball wear: 1 per blocked sub-step, `ClassStats.wear`), `economy.ts` (`ballPrice(cls, boughtThisRun, priceMult)`), `tree.ts`, `board.ts`, `balls.ts`: internals.
