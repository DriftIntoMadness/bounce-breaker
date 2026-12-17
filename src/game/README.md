# src/game – headless game logic (phase 2 + 2b)

No DOM, no canvas, no real time. Everything runs in fixed steps of 1/120 game second and is unit-tested. All numbers come from `src/config/balance.ts`. Coordinates are grid units: x right, y down, cell (c, r) spans [c, c+1] × [r, r+1], the frame is everything outside the grid.

## Setup

```ts
import { loadLevelPictures } from './game/levels'; // every level's picture, in LEVELS (balance.ts) order
import { Game } from './game/game';

const game = new Game(loadLevelPictures());      // fresh first-launch state at level 0
// new Game(loadPicture(def)) = a one-level game (tests): that picture repeats at tier + 1
// each frame: for (let i = 0; i < clock.advance(dt, speed); i++) game.step();   (skip while paused)
```

## Game (`game.ts`)

Input
- `summon(): 'bought' | 'too-poor' | 'max' | 'locked'` – one Summon attempt (button press, hold repeat, bot). Counts `stats.taps`, buys one ball of `selected`, launched from the start-cell centre toward the fullest direction sector (spec phase 2b "Direction rule"; `lastSummonAngleDeg`). For "Need <price>" use `nextPrice(selected)`. `buyBall(cls)` = the same without counting a tap.
- `launchBomb(): 'launched' | 'locked' | 'flying' | 'cooling' | 'blocked'` – Bomb button. `bombState` = `'locked' | 'ready' | 'flying' | 'cooling' | 'blocked'`; `bomb` (`Bomb`, bomb.ts): `x/y/prevX/prevY`, `cooldown`, `cooldownTotal`, counters `launched/exploded/fizzled`, `lastExplosionCells`, last ring `ringX/ringY/ringRadius/ringTime`.
- `select('basic' | 'heavy'): boolean` – chip tap. Selecting heavy sets `seenHeavy` (removes "NEW").
- `buyNode(id): 'bought' | 'too-poor' | 'max' | 'locked'` – tree node ids: `power, heavyUnlock, heavyImpact, speed, coinValue, bulk` (`root` is never buyable).
- `reset()` – fresh state at level 0 (Reset progress; keeps `settings`). `setBallCounts(basic, heavy)` (clamped to 300 total, regroups) for `?balls=N`; `setLevel(n)` for `?level=N` (clamped, tier 1); `setTier(n)` for `?tier=N`; `coins` is a plain field for `?coins=N`.

State to show
- `coins`, `selected`, `seenHeavy`, `hintDone`, `heavyUnlocked`, `owned[0|1]` (basic/heavy counts), `totalBalls`
- `nextPrice(cls)`: number (0 = FREE), `-1` at 300 balls (MAX), `null` if locked
- `level`, `levelCount`, `levelId`, `onLastLevel`, `tier`, `pixelsTotal`, `pixelsLeft`, `progress` (0–100 float), `collapsing`, `bannerVisible`, `bannerBonus`, `bannerLevel`, `bannerTier`
- `settings` `{ sound }` (saved, kept by reset)
- `derived` `{ power, damageBasic, damageHeavy, speedBasic, speedHeavy, coinMult, priceMult, heavyUnlocked, bombUnlocked, bombDamage, bombRadius, bombCooldown }` (updated in place)
- tree: `nodeLevel(id)`, `nodeCost(id)` (−1 = maxed), `nodeState(id)` (`'owned-root' | 'locked' | 'maxed' | 'unaffordable' | 'affordable'`), `anyNodeAffordable()` (tree button dot). Parents/max levels: `TREE_NODES` in balance.ts.
- `stats` (saved lifetime stats, incl. `bombsLaunched`), `steps`, `gameTime`, `events` `{ purchases, clears, rebuilds, rescues, hits, heavyHits, breaks, explosions }` – counters that only go up; compare with last frame's value to react (save + camera intro after a rebuild, sounds).
- After a clear and the 2.5 s banner, `startNextPicture()` runs by itself: next level at tier 1, or the last level again at tier + 1.
- `pixelHp(col, row)`, `ballsSnapshot()` (allocates; tests only).

Rendering data (allocation-free reads)
- `game.board` (changes object on a level change: compare references): `width`, `height`, `openMinCol/openMaxCol/openMinRow/openMaxRow` (start cell + every broken cell, for the camera), `sector`/`sectorCount` (summon direction), `startCol/startRow` (via `picture`), `startX/startY`, `hp`, `maxHp`, `lastHit` (game time of last ball hit per cell), `picture.colorIndex` / `picture.colorsRgb`.
- Dirty cells: `board.dirtyList[0 .. board.dirtyCount)` = cells whose HP changed; call `board.clearDirty()` after redrawing them. `board.version` changes when every cell changed (rebuild, load, reset): redraw all. Hit-flash expiry (0.06 s) and collapse blinking are time-based, so keep your own list of recently flashed cells and redraw all remaining cells while `collapsing`.
- `cellColor(rgb, hp, maxHp, lastHit, gameTime, collapsing)` (`cellColor.ts`) → 0xRRGGBB or −1 (empty): flash white, damage darkening, collapse blink.
- `game.balls` (`BallPool`, typed arrays, index = purchase order): `count`, `cls[i]` (0 basic, 1 heavy), `x/y`, `prevX/prevY` (start of last step; draw at `prev + (cur − prev) × clock.alpha`).

## Other modules

- `save.ts`: `SaveStore` (`load/save/clear/backup`), `LocalSaveStore(storage?)` (key `bounce-breaker:save`, backups `bounce-breaker:save-corrupt` / `-backup-v<v>`), `MemorySaveStore` (for `?nosave=1`). Format v2 (level, bomb cooldown, settings.sound); v1 saves migrate to the gift level. `saveToJson(game, Date.now())`; `await loadGame(store, game)` applies every loading rule, never throws, returns `'missing' | 'ok' | 'corrupt' | 'too-new'`. A cleared save moves on to the next picture on load (bumps `events.rebuilds`).
- `levels.ts`: `loadLevelPictures()`.
- `bomb.ts`: `Bomb`, `stepBomb` (flight, frame bounces, explode on first live-pixel contact, fizzle), `explode` (blast in row-major order, each cell once).
- `autosave.ts`: `AutosaveScheduler` – call `request()` on purchase/rebuild, `due(nowMs)` each frame, `noteSaved(nowMs)` after writing. Page-hide saves are the app's call.
- `bot.ts`: `botTurn(game, action)` every 0.5 game s (`AUTOPLAY_TAP_INTERVAL_S × 120` steps) – Bomb when ready, then the cheapest affordable thing (ball via `select` + `summon()`); same policy as `npm run sim`. `chooseBotAction` is the pure policy.
- `format.ts`: `formatNumber(n)` – 9876, 12.3K, 1.23M, 1.23e15.
- `direction.ts` (10° clamp, regroup, sectors and the summon direction), `physics.ts`, `economy.ts`, `tree.ts`, `board.ts`, `balls.ts`: internals (launch clamp, sub-step box collision, prices/hits, tree costs/derived stats, pixel state, ball storage).
