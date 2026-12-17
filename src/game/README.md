# src/game – headless game logic (phase 2)

No DOM, no canvas, no real time. Everything runs in fixed steps of 1/120 game second and is unit-tested. All numbers come from `src/config/balance.ts`. Coordinates are grid units: x right, y down, cell (c, r) spans [c, c+1] × [r, r+1], the frame is everything outside the grid.

## Setup

```ts
import { picture1 } from '../levels/picture1';
import { loadPicture } from './game/picture';   // validates, throws a clear Error on bad data
import { Game } from './game/game';

const game = new Game(loadPicture(picture1));    // fresh first-launch state
// each frame: for (let i = 0; i < clock.advance(dt, speed); i++) game.step();   (skip while paused)
```

## Game (`game.ts`)

Input
- `tapBuy(gx, gy): 'bought' | 'too-poor' | 'max' | 'locked'` – a play-area tap at grid point (gx, gy) (may be outside the grid). Counts `stats.taps`, buys one ball of `selected`. For "Need <price>" use `nextPrice(selected)`.
- `select('basic' | 'heavy'): boolean` – chip tap. Selecting heavy sets `seenHeavy` (removes "NEW").
- `buyNode(id): 'bought' | 'too-poor' | 'max' | 'locked'` – tree node ids: `power, heavyUnlock, heavyImpact, speed, coinValue, bulk` (`root` is never buyable).
- `reset()` – fresh state (Reset progress). `setBallCounts(basic, heavy)` (clamped to 300 total, regroups) for `?balls=N`; `setTier(n)` for `?tier=N`; `coins` is a plain field for `?coins=N`.

State to show
- `coins`, `selected`, `seenHeavy`, `hintDone`, `heavyUnlocked`, `owned[0|1]` (basic/heavy counts), `totalBalls`
- `nextPrice(cls)`: number (0 = FREE), `-1` at 300 balls (MAX), `null` if locked
- `tier`, `pixelsTotal`, `pixelsLeft`, `progress` (0–100 float), `collapsing`, `bannerVisible`, `bannerBonus`
- `derived` `{ power, damageBasic, damageHeavy, speedBasic, speedHeavy, coinMult, priceMult, heavyUnlocked }` (updated in place)
- tree: `nodeLevel(id)`, `nodeCost(id)` (−1 = maxed), `nodeState(id)` (`'owned-root' | 'locked' | 'maxed' | 'unaffordable' | 'affordable'`), `anyNodeAffordable()` (tree button dot). Parents/max levels: `TREE_NODES` in balance.ts.
- `stats` (saved lifetime stats), `steps`, `gameTime`, `events` `{ purchases, clears, rebuilds, rescues }` – counters that only go up; compare with last frame's value to react (save after a purchase or rebuild, `__game.rescues`).
- `pixelHp(col, row)`, `ballsSnapshot()` (allocates; tests only).

Rendering data (allocation-free reads)
- `game.board`: `width`, `height`, `startCol/startRow` (via `picture`), `startX/startY`, `hp`, `maxHp`, `lastHit` (game time of last ball hit per cell), `picture.colorIndex` / `picture.colorsRgb`.
- Dirty cells: `board.dirtyList[0 .. board.dirtyCount)` = cells whose HP changed; call `board.clearDirty()` after redrawing them. `board.version` changes when every cell changed (rebuild, load, reset): redraw all. Hit-flash expiry (0.06 s) and collapse blinking are time-based, so keep your own list of recently flashed cells and redraw all remaining cells while `collapsing`.
- `cellColor(rgb, hp, maxHp, lastHit, gameTime, collapsing)` (`cellColor.ts`) → 0xRRGGBB or −1 (empty): flash white, damage darkening, collapse blink.
- `game.balls` (`BallPool`, typed arrays, index = purchase order): `count`, `cls[i]` (0 basic, 1 heavy), `x/y`, `prevX/prevY` (start of last step; draw at `prev + (cur − prev) × clock.alpha`).

## Other modules

- `save.ts`: `SaveStore` (`load/save/clear/backup`), `LocalSaveStore(storage?)` (key `bounce-breaker:save`, backups `bounce-breaker:save-corrupt` / `-backup-v<v>`), `MemorySaveStore` (for `?nosave=1`). `saveToJson(game, Date.now())`; `await loadGame(store, game)` applies every loading rule, never throws, returns `'missing' | 'ok' | 'corrupt' | 'too-new'`. A cleared save is rebuilt on load (bumps `events.rebuilds`).
- `autosave.ts`: `AutosaveScheduler` – call `request()` on purchase/rebuild, `due(nowMs)` each frame, `noteSaved(nowMs)` after writing. Page-hide saves are the app's call.
- `bot.ts`: `botTap(game, rng, action)` every 0.5 game s (`AUTOPLAY_TAP_INTERVAL_S × 120` steps) – same policy as `npm run sim`. `chooseBotAction` is the pure policy.
- `format.ts`: `formatNumber(n)` – 9876, 12.3K, 1.23M, 1.23e15.
- `direction.ts`, `physics.ts`, `economy.ts`, `tree.ts`, `board.ts`, `balls.ts`: internals (launch clamp, sub-step box collision, prices/hits, tree costs/derived stats, pixel state, ball storage).
