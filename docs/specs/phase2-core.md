# Spec: Phase 2 – playable core (first build of the new design)

Source of truth: `GAME_DESIGN.md`. This spec covers only the first build. Anything not listed here (juice, sounds, particles, special pixels, more pictures, more classes, offline earnings) is out of scope.

## Goal

Replace the phase 1 placeholder with the real core loop: one original pixel-art picture in a frame; every tap buys a ball that shoots from the start cell toward the tap and bounces forever with exact mirror physics; hits break pixels and pay coins; coins buy more balls and skill-tree upgrades; one extra ball class (Heavy) unlocks on the tree; clearing the picture rebuilds it one tier harder so the loop never ends; progress is saved. Visuals are crisp and simple, with a hit flash so every hit is visible. The owner should be able to play a 5-minute session on his phone and see: the first ball instantly, about 10 balls ricocheting within 1–2 minutes, Heavy Balls unlocked around minute 4 and the first heavy ball drilling tunnels around minute 4–5, and a picture clear with a "fountain" of balls around minute 4–5.

## Player-facing behaviour

### First launch
- The picture (tier 1, all pixels intact) fills the middle of the screen inside a frame. Coins 0, no balls. The hint "Tap to launch a ball" shows above the bottom bar. The basic ball chip shows price "FREE".
- The first tap anywhere in the play area launches the free ball. The hint disappears for good after the first ball.

### Tapping (buying balls)
- The play area is everything between the top bar and the bottom bar. Taps on the bars or on any button never buy a ball.
- Each `pointerdown` in the play area is one tap (two fingers at once = two taps). One tap buys at most one ball.
- If coins ≥ price of the selected class and fewer than 300 balls exist: coins drop by the price, the ball appears at the centre of the start cell in the same frame and moves toward the tap point. Ball count and next price in the HUD update in the same frame.
- If coins < price: nothing changes in the game; the text "Need <price>" appears at the tap point for 1.0 s. If balls = 300: "Max balls" appears at the tap point for 1.0 s instead.
- Direction: from the start-cell centre to the tap point, both in grid units (the tap point can be outside the grid; that's fine). Then the angle clamp: if the direction is closer than 10° to horizontal or vertical, it becomes exactly 10° from that axis (same quadrant). A zero component counts as positive for x and negative for y (so an exactly horizontal tap to the right goes right and slightly up). A tap closer than 0.5 cell to the start-cell centre uses the default direction: 60° above horizontal, to the right.
- Coordinates: x grows to the right, y grows downward, 1 unit = 1 cell. The grid's top-left corner is (0, 0); cell (c, r) spans [c, c+1] × [r, r+1].

### Ball selector
- Bottom bar, left: one chip per unlocked class showing a colour dot, the number owned and the next price ("FREE", a number, or "MAX"). Before Heavy is unlocked there is only the Basic chip.
- Tapping a chip selects that class (highlighted border); it does not buy anything. Taps in the play area buy the selected class. The selection is saved. Default: Basic.
- When Heavy is unlocked, the Heavy chip appears with a "NEW" label, which disappears the first time it is selected. The selection does not change by itself.

### Ball movement
Exactly as in GAME_DESIGN.md "Physics", with these numbers:
- Speed: basic 6 cells/s × (1 + 0.06 × Speed level); heavy × 0.75 of that.
- Collision box half-size: basic 0.25, heavy 0.35 (drawn as circles of diameter 0.5 and 0.7 cells).
- Each fixed step (1/120 s) is split into sub-steps so no sub-step moves more than 0.25 cell.
- Per sub-step: try the full move. If the box would overlap a solid cell (a pixel with HP > 0, or anything outside the grid = frame), test the x-only move and the y-only move. Blocked on x → hit the cells that block x and flip vx. Blocked on y → hit the cells that block y and flip vy. Neither alone blocked (exact corner) → hit the diagonal cell and flip both. The ball does not move along a flipped axis in that sub-step (it is never inside a solid cell; a visible gap of up to 0.1 cell at contact is acceptable).
- Heavy plow: if every pixel hit on an axis broke from that hit, the heavy ball does not flip that axis and completes its move. The frame never breaks.
- Stall nudge and regroup exactly as in GAME_DESIGN.md (12 bounces without damage → +7°, wrap 80° → 10° side by subtracting 70°; regroup = start-cell centre, ball i at i × 137.508° then clamped). "Bounce" = any sub-step where at least one axis flipped. "Damage" = at least 0.000001 HP removed from a pixel by this ball.
- Safety: if a ball is ever found overlapping a solid cell at the start of a step (float error), it is moved to the start-cell centre keeping its velocity. This should never happen; count it in `__game.rescues`.
- Balls pass through each other.

### Hits, damage and coins
- Damage per hit: basic = Power = 1 + Power level. Heavy = floor(Power × 3 × (1 + 0.1 × Heavy Impact level)).
- A hit removes min(damage, HP left). Coins += removed × coin multiplier. If the pixel reaches 0 (≤ 0.000001): it breaks, coins += its max HP × coin multiplier, it becomes empty.
- Coin multiplier = 1 + 0.10 × Coin Value level.
- Coins are a float; the HUD shows them rounded down.

### Picture, tiers, collapse, clear
- Pixel max HP = base HP × tier^2.75 (not a whole number from tier 2 on; HP is never shown). On a fresh game tier = 1.
- Progress = broken pixels ÷ total pixels (by count, not HP). Progress bar shows floor(progress × 100) "%" and "Tier N".
- Collapse: while 0 < pixels left ≤ ceil(0.1 × total pixels), every remaining pixel loses 0.25 × its max HP per game second (applied every fixed step), with coins and break bonus as normal. Collapsing pixels blink: drawn white-tinted at 50% on odd eighths of a game second (floor(gameTime × 8) odd).
- Clear: the moment the last pixel breaks, coins += 0.5 × (sum of all pixels' max HP at this tier) × coin multiplier, once. The banner "Picture cleared!" with "+<bonus>" shows centred for 2.5 s of game time. Balls keep bouncing and taps keep buying during the banner. After 2.5 s: tier + 1, every pixel restored to full HP for the new tier, all balls regroup (fountain), the game saves.

### Skill tree screen
- Opened from the tree button (bottom bar, right). The tree button shows a dot when at least one node is available, not maxed and affordable.
- Full-screen. Top: live coin display and a close button. The game keeps running underneath (coins keep rising).
- Layout (first build fits on one screen, but the container must be scrollable for later): root "Ball" at the bottom centre. Row 1: Power (left column), Speed (middle), Coin Value (right). Row 2: Heavy Balls above Power, Bulk Discount above Coin Value. Row 3: Heavy Impact above Heavy Balls. A line connects each node to its parent.
- Each node (at least 64 × 64 CSS px) shows its short name, "Lv N" (or "MAX") and the next cost. States: locked (40% opacity, lock mark, "Needs <parent>"), available but unaffordable, affordable (3 px bright border), maxed ("MAX", no cost).
- Tapping a node opens a panel at the bottom: name, effect line "now → next", cost, Buy button (at least 120 × 48 CSS px). Buy is disabled when locked, unaffordable or maxed. After buying, the panel stays open so Buy can be pressed again. Effect lines:
  - Power: "Damage 3 → 4" (basic damage; add "Heavy 10 → 14" once Heavy is unlocked, example with Heavy Impact level 2)
  - Speed: "Speed +12% → +18%"
  - Coin Value: "Coins ×1.3 → ×1.4"
  - Bulk Discount: "Ball prices ×0.90 → ×0.86" (2 decimals)
  - Heavy Balls: "Unlocks Heavy balls: 3× damage, plows through"
  - Heavy Impact: "Heavy damage 10 → 11" (example: Power 3, Heavy Impact level 2 → 3)
- Effects apply immediately to every ball of the class (e.g. all balls speed up the moment Speed is bought; prices in the chips update immediately after Bulk Discount).

### Pause and settings
- Pause button (top bar, right) opens an overlay: "Paused", Resume, Settings, and the build time line from phase 1. Game time stops: no movement, no coins, no collapse, banner timer frozen. Taps on the overlay never buy balls.
- Settings: "Reset progress" button, and Back. Reset opens a confirmation: "Delete all progress? This cannot be undone." with Cancel and Delete. Delete = wipe the save and return to the fresh first-launch state on the game screen (unpaused). Cancel = back to Settings, nothing changed.
- When the page is hidden the game saves and stops (no catch-up, no offline earnings); when visible again it continues where it was. It does not open the pause overlay by itself.

### Visuals (simple and crisp; juice is phase 3)
- Background `#14101f`. Frame 1 cell thick around the grid, colour `#3b3156`. Cell size: the largest whole number of device pixels such that (W + 2) cells fit the play-area width minus 8 CSS px margin per side and (H + 2) cells fit the play-area height minus 8 CSS px margin top and bottom; minimum 1. Grid + frame centred in the play area.
- Pixel colour × brightness factor (0.55 + 0.45 × HP left ÷ max HP): damaged pixels get darker.
- Hit flash: a pixel hit in the last 0.06 s of game time is drawn pure white.
- Basic ball: white circle, diameter 0.5 cell. Heavy ball: `#5a5f6e` circle with a 1-device-pixel `#c9cfdb` rim, diameter 0.7 cell. Drawn at the interpolated position (clock alpha), from pre-rendered sprites.
- `imageSmoothingEnabled = false` for all pixel-art drawing; whole-number cell sizes.
- All player-facing strings in `src/text/strings.ts` (placeholders from this spec; the writer polishes them later).

## Exact numbers (copy into `src/config/balance.ts`)

| Name | Value | Meaning |
|---|---|---|
| `STEP_HZ` | 120 | Fixed physics steps per game second (already in `src/core/loop.ts`) |
| `MAX_SUBSTEP_CELLS` | 0.25 | Max distance a ball moves per sub-step |
| `BALL_SPEED` | 6 | Basic ball speed, cells per second, before upgrades |
| `BASIC_HALF_SIZE` | 0.25 | Basic collision box half-size, cells (drawn diameter 0.5) |
| `HEAVY_HALF_SIZE` | 0.35 | Heavy collision box half-size, cells (drawn diameter 0.7) |
| `HEAVY_SPEED_MULT` | 0.75 | Heavy speed relative to basic |
| `HEAVY_DAMAGE_MULT` | 3 | Heavy damage = floor(Power × 3 × (1 + 0.1 × Heavy Impact level)) |
| `MIN_AXIS_ANGLE_DEG` | 10 | Launch directions stay at least this far from both axes |
| `DEFAULT_LAUNCH_ANGLE_DEG` | 60 | Above horizontal, to the right; used when the tap is within 0.5 cell of the start-cell centre |
| `DEAD_ZONE_CELLS` | 0.5 | Radius around the start-cell centre that uses the default direction |
| `STALL_BOUNCES` | 12 | Bounces without damage before a nudge |
| `STALL_NUDGE_DEG` | 7 | Nudge size; above 80° subtract 70° |
| `REGROUP_ANGLE_STEP_DEG` | 137.508 | Golden angle for the regroup fountain |
| `MAX_BALLS` | 300 | All classes together |
| `BASIC_FREE_BALLS` | 1 | The first basic ball costs 0 |
| `BASIC_BALL_BASE` | 50 | Basic price = round(50 × 1.24^(basicOwned − 1) × discount) once basicOwned ≥ 1 |
| `BASIC_BALL_GROWTH` | 1.24 | |
| `HEAVY_BALL_BASE` | 1050 | Heavy price = round(1050 × 1.35^heavyOwned × discount) |
| `HEAVY_BALL_GROWTH` | 1.35 | |
| `COINS_PER_DAMAGE` | 1 | Coins per HP removed (before multiplier) |
| `BREAK_BONUS_MULT` | 1 | Break bonus = max HP × this (before multiplier) |
| `CLEAR_BONUS_FRACTION` | 0.5 | Clear bonus = this × total max HP of the picture at that tier (before multiplier) |
| `TIER_HP_EXPONENT` | 2.75 | Pixel max HP = base HP × tier^2.75 (not a whole number from tier 2; never shown) |
| `COLLAPSE_THRESHOLD` | 0.1 | Collapse when pixels left ≤ ceil(this × total) |
| `COLLAPSE_RATE` | 0.25 | Fraction of max HP lost per game second while collapsing |
| `CLEAR_BANNER_S` | 2.5 | Game seconds between clear and rebuild |
| `HIT_FLASH_S` | 0.06 | Game seconds a hit pixel stays white |
| `DAMAGE_MIN_BRIGHTNESS` | 0.55 | Brightness of a pixel at ~0 HP |
| `TAP_MESSAGE_S` | 1.0 | "Need …" / "Max balls" display time (real seconds) |
| `AUTOSAVE_INTERVAL_S` | 10 | Real seconds between autosaves while visible |
| `SAVE_AFTER_PURCHASE_S` | 1 | A purchase guarantees a save within this many real seconds; at most one write per second |
| `AUTOPLAY_TAP_INTERVAL_S` | 0.5 | Game seconds between bot taps |

Skill tree nodes (cost of next level = round(base × growth^level)):

| id | Name | Effect per level | Base | Growth | Max | Needs |
|---|---|---|---|---|---|---|
| `root` | Ball | none (always owned, level 1, not buyable) | – | – | – | – |
| `power` | Power | Power +1 | 175 | 1.75 | 100 | `root` |
| `heavyUnlock` | Heavy Balls | Unlocks Heavy class | 1000 | – | 1 | `power` ≥ 1 |
| `heavyImpact` | Heavy Impact | Heavy damage factor +0.1 (`HEAVY_IMPACT_PER_LEVEL`) | 1600 | 1.85 | 100 | `heavyUnlock` ≥ 1 |
| `speed` | Speed | Speed +6% (additive: 1 + 0.06 × level) | 200 | 1.8 | 15 | `root` |
| `coinValue` | Coin Value | Coin multiplier +0.10 (additive) | 300 | 1.7 | 100 | `root` |
| `bulk` | Bulk Discount | Ball prices × 0.95 per level (discount = 0.95^level) | 1200 | 2.5 | 10 | `coinValue` ≥ 1 |

Rounding: `Math.round`; any price or cost is at least 1 (except the free first ball). Example values: basic prices for owning 1–5 basic balls: 50, 62, 77, 95, 118. Power costs for levels 0, 1, 3: 175, 306, 938. Heavy prices for owning 0–2 heavy balls: 1050, 1418, 1914 (avoid testing exact .5 cases; floating point decides those).

Number display (changed 2026-12-18, owner): below 1,000 → whole number ("999"). From 1,000 → 3 significant digits, rounded down, with a letter A..Z where 1A = 1,000 and each letter is 1,000 of the one before ("1.23A", "123A", "1.00B" = 1,000,000). From 1,000Z (1e81) → "1.00e81" (safety only).

These numbers were checked with a rough prototype simulator (see GAME_DESIGN.md "Pacing targets"); the real `npm run sim` must confirm them and the game designer will retune `balance.ts` if needed.

## Picture data format (for the pixel artist)

File: `src/levels/picture1.ts` (pixel artist owns `src/levels/`). Shape:

```ts
export interface PictureDef {
  id: string;                 // stable id stored in saves; never rename after release, e.g. 'p1'
  name: string;               // e.g. 'Mushroom' (not shown in the first build)
  palette: Record<string, { color: string; hp: number }>;
  rows: string[];             // H strings, each exactly W characters
  specials?: string[];        // optional, phase 4; first build must not use it
}
```

- `rows`: `.` = empty cell, `S` = start cell (exactly one; it is empty), any other character = a pixel of that palette entry.
- `palette` keys: one character each, a letter or digit, never `.` or `S`. `color`: `#rrggbb`. `hp`: base HP, positive whole number.
- `specials` (phase 4): same W × H as `rows`. `.` = nothing, `B` = ball pixel, `G` = gold pixel, `X` = bomb pixel. Only allowed on pixel cells. In the first build the loader validates it if present but ignores it.
- The loader validates and throws a clear error naming the problem (ragged rows, zero or several `S`, unknown character, bad hp or colour, bad palette key, `specials` size mismatch or special on a non-pixel cell). Unit-tested.

Requirements for picture 1 (the balance numbers depend on them):
- Exactly 28 wide × 36 tall.
- 750–850 pixel cells; total base HP 5,000–6,000.
- Base HP values used: 1, 3, 6, 9, 12. HP 12 for the outline. 30–50 HP-1 cells, all within 3 cells (including diagonals) of `S`, and all 8 neighbours of `S` are HP-1 pixels. The soft area needs its own palette entry: a slightly lighter shade of the colour around it so it doesn't read as a separate object.
- `S` within 2 cells of the grid centre.
- 4–8 palette entries, original generic subject, readable on a phone.
- Render a preview to `qa/art/` as usual.

## Screens and HUD layout (CSS px; multiply by devicePixelRatio for the canvas)

- Top bar: 56 tall, starting below `--safe-top`, inset by `--safe-left` / `--safe-right`. Left: coin amount (bold, at least 20 px font). Middle: progress bar (at least 8 px tall) with "37% · Tier 2". Right: pause button 44 × 44.
- Bottom bar: 72 tall, ending above `--safe-bottom`, inset left/right. Left: ball chips (each at least 120 × 56). Right: tree button 56 × 56.
- Play area: everything between the bars.
- Every touch target is at least 44 × 44.
- Safe areas: `src/style.css` defines `--safe-top`, `--safe-right`, `--safe-bottom`, `--safe-left` from `env(safe-area-inset-*)`, and the game reads those CSS variables (on start and on resize), so a test can override them.
- Screens: game, tree, pause, settings, reset confirmation. The engineer may build the HUD on the canvas or as HTML on top of it (HTML recommended for the tree, settings and dialogs: easier text, scrolling and testing), as long as `__game.layout` reports the rectangles.

## Save

- Through a `SaveStore` interface: `load(): Promise<string | null>`, `save(json: string): Promise<void>`, `clear(): Promise<void>`. Phase 2 implements `LocalSaveStore` on `localStorage` key `bounce-breaker:save`. Game code never touches `localStorage` directly.
- Data (version 1):

```json
{
  "v": 1,
  "savedAt": 1766000000000,
  "coins": 1234.5,
  "picture": { "id": "p1", "tier": 2, "hp": [0, 0, 48, 24.5, "... W×H numbers, row-major; 0 = empty or broken"] },
  "balls": { "basic": 17, "heavy": 2 },
  "selected": "basic",
  "seenHeavy": true,
  "hintDone": true,
  "tree": { "power": 4, "heavyUnlock": 1, "heavyImpact": 0, "speed": 3, "coinValue": 2, "bulk": 0 },
  "stats": { "pixelsBroken": 1520, "coinsEarned": 25000.2, "picturesCleared": 1, "ballsBought": 18, "taps": 40, "playSeconds": 312.4 },
  "settings": {}
}
```

- Balls are stored as counts only. On load, balls regroup (fountain). Collapse state and the clear banner are not saved: if the save has 0 pixels left, the rebuild happens immediately on load.
- When to save: within 1 s after any purchase (ball or node; at most one write per second), every 10 s while visible, right after a picture rebuild, on `visibilitychange` → hidden and on `pagehide`.
- Loading rules (unit-tested):
  - Missing key → fresh game.
  - Not valid JSON, or not an object with a number `v` → copy the raw string to `bounce-breaker:save-corrupt`, start fresh, no error shown, no exception.
  - `v` higher than the game knows → copy raw to `bounce-breaker:save-backup-v<v>`, start fresh.
  - `picture.id` unknown or `hp` length ≠ W × H → keep everything else, rebuild the picture at the saved tier with full HP.
  - Unknown tree ids ignored; missing fields take fresh defaults; levels clamped to 0..max; ball counts clamped to 0..300 total; negative or non-finite coins → 0.
- Web and the future Android app have separate saves (different origins); phase 6 cloud save bridges them. No export/import in this build.

## Debug URL parameters

Existing (keep): `seed` (Rng seed), `speed` (1–16 game-time multiplier), `autoplay=1`. New:

- `autoplay=1` now runs the bot: every 0.5 s of game time it picks a seeded random point inside the grid rectangle and buys the cheapest affordable option (next ball of any unlocked class, aimed at that point, or the next level of any available node). Nothing affordable → nothing happens. Same policy as `npm run sim`.
- `coins=N` – start with N coins (applied after loading the save).
- `balls=N` – set the basic ball count to N (capped so the total is ≤ 300), then regroup. For performance tests.
- `tier=N` – start the picture at tier N with full HP.
- `nosave=1` – do not load or write any save.

## `window.__game` (for e2e tests)

Updated every frame, no per-frame allocations (reuse objects):

- `fps`, `frames`, `taps`, `seed` (as in phase 1; `taps` counts play-area taps including bot taps)
- `gameTime` (game seconds), `steps` (fixed steps run), `paused` (boolean)
- `screen`: `'game' | 'tree' | 'pause' | 'settings' | 'confirm-reset'`
- `coins`, `balls` (total), `ballsByClass` `{ basic, heavy }`, `selected`, `nextPrice` `{ basic, heavy }` (number; `null` if locked; `-1` if at max)
- `tier`, `picturesCleared`, `pixelsTotal`, `pixelsLeft`, `progress` (0–100), `collapsing`, `bannerVisible`
- `tree` `{ power, heavyUnlock, heavyImpact, speed, coinValue, bulk }`
- `derived` `{ damageBasic, damageHeavy, speedBasic, speedHeavy, coinMult, priceMult }`
- `lastTapResult`: `'bought' | 'too-poor' | 'max' | null`; `messageText` (text of the visible tap message or `''`)
- `saves` (number of saves written this session), `lastSaveAt` (ms timestamp), `rescues`
- `frameMs`: average time spent in update + render per frame over the last 60 frames
- `layout`: `{ cssWidth, cssHeight, dpr, cellPx, grid: rect, startCell: {col, row}, topBar: rect, bottomBar: rect, buttons: { pause, tree, chipBasic, chipHeavy, ... } }`, all rects `{x, y, w, h}` in CSS px relative to the viewport (`chipHeavy` null until unlocked)
- `ballsSnapshot()`: returns a new array `{ cls, x, y, vx, vy, nudges }` per ball, in grid units (test-only; allocating is fine here)
- `pixelHp(col, row)`: current HP of one cell (0 if empty)

## `npm run sim`

A headless script using the same game-logic modules and `balance.ts` as the game (no copied rules) and the real picture 1. Runs the bot above for seeds 1–5, 60 minutes of game time each, and prints per seed and overall: time of the second ball, balls at 3:00, Heavy unlock time, time per tier (and how long the last 5% took), the longest waits with nothing affordable in minutes 0–10 and 10–30, and PASS/FAIL for P1–P7 from GAME_DESIGN.md. Exits with code 1 if any target fails. Finishes in under 2 minutes on a normal PC.

## Edge cases

- Tap exactly on the start cell, exactly horizontal/vertical, or outside the grid: covered by the direction rules above.
- Many taps in one frame (fast double tap, multi-touch): each buys at most one ball, in order, while affordable; coins never go negative.
- Coins exactly equal to the price: the purchase succeeds and coins become 0.
- Tap during the clear banner: the ball is bought and launches; it regroups with the others at rebuild.
- Collapse finishing the picture counts as a normal clear.
- Resize, rotation, browser zoom: the picture re-fits; ball and pixel state in grid units is unchanged.
- Very slow device: slow motion rather than skipping (existing decision in `docs/decisions.md`).
- Huge numbers: all formulas stay finite up to 1e300; display switches to e-notation from 1e15.
- Reset progress while hundreds of balls fly: all removed, fresh state.
- Save with a picture of a different size (artist changed the art in an update): picture rebuilt at the saved tier, everything else kept.

## Known issues from phase 1 handled here

- Physics in grid units, not pixels (criterion 14).
- HUD respects safe areas on all four sides (criterion 32).
- Save key namespaced `bounce-breaker:save` (criterion 26).
- Web vs app saves: decided separate (see Save).

## Acceptance criteria

Build and performance
1. `npm run check` passes (typecheck, lint, unit tests, build). `npm run e2e` passes in the Pixel 7 portrait viewport, saves screenshots of the game screen, tree screen, pause and settings to `qa/screenshots/`, and logs average FPS. No console errors or page errors in any e2e run.
2. With `?seed=1&balls=300&nosave=1`, after 2 s of warm-up, `__game.frameMs` averages at most 8 ms over 5 s and average FPS is above 30 in the e2e run (headless CI renders in software; 60 FPS on a real phone is checked at the owner playtest).

First launch and buying
3. Fresh start (empty storage): `coins` 0, `balls` 0, `tier` 1, `progress` 0, `nextPrice.basic` 0, the basic chip shows "FREE", the hint text is visible, no Heavy chip.
4. The first play-area tap: within one frame `balls` = 1, `coins` still 0, `lastTapResult` = 'bought', the ball (from `ballsSnapshot()`) starts at the start-cell centre, and the hint is gone (also after reload).
5. The launch direction matches the start-centre → tap vector within 0.5°, except: a vector within 10° of an axis gives exactly 10° from that axis (±0.01°); a tap within 0.5 cell of the start-cell centre gives 60° above horizontal to the right (±0.01°). Unit-tested for all four quadrants, both axes and the dead zone.
6. Basic prices with 1, 2, 3, 4, 5 basic balls owned and Bulk Discount 0 are 50, 62, 77, 95, 118; with Bulk Discount 2 and 1 ball owned, the price is 45. Buying deducts exactly the shown price.
7. A play-area tap with coins below the price changes neither `coins` nor `balls`, sets `lastTapResult` = 'too-poor', and shows "Need <price>" at the tap point for 1.0 s (±0.15 s).
8. With 300 balls (`?balls=300`), a tap adds no ball, sets `lastTapResult` = 'max', shows "Max balls", and the chip shows "MAX".
9. Taps on the pause button, tree button, chips, top bar and bottom bar never change `balls`.
10. 10 taps fired within 100 ms with enough coins for exactly 4 balls buy exactly 4 balls and coins never go below 0.

Physics
11. Over 20 s of game time with `?seed=3&balls=50`, every ball's speed stays equal to its class speed (`derived.speedBasic` / `speedHeavy`) within 1e-6, and each ball's |vx| and |vy| change only when its `nudges` count increases.
12. Unit test: running the core with 300 balls at speed level 15 for 100,000 fixed steps on picture 1, no ball box ever overlaps a solid cell or leaves the frame, and `rescues` stays 0.
13. Unit tests: a ball hitting a vertical wall flips only vx; a horizontal wall flips only vy; an exact corner hit (diagonal cell only) flips both and the ball returns along its incoming line; a heavy ball that breaks the pixel it hits does not change direction, and one whose pixel survives bounces normally; a heavy ball always bounces off the frame.
14. Unit test: in an empty 28 × 36 frame with no pixels, a ball launched at 45° gets angle 52° after its 12th bounce, then 59° after 12 more, and a ball at 78° goes to 15°. In the browser, resizing the viewport 412×915 → 360×740 → 412×915 while paused leaves every value in `ballsSnapshot()` unchanged, and the cell size is a whole number each time.

Damage, coins, progress
15. Unit test: a hit of damage 3 on a pixel with 2 HP left (max 6, coin multiplier 1.2) gives 2 × 1.2 + 6 × 1.2 = 9.6 coins and breaks it; a hit of 3 on a pixel with 5 left gives 3.6 coins and leaves 2.
16. Damage formula: with Power level 4 and Heavy Impact level 2, `derived.damageBasic` = 5 and `derived.damageHeavy` = 18.
17. `progress` equals 100 × (pixelsTotal − pixelsLeft) ÷ pixelsTotal, and the bar's text shows floor of that with "%" and "Tier N".
18. A hit pixel is drawn pure white for 0.06 s of game time (unit test on the cell-colour function: white at 0.05 s, normal at 0.07 s); a pixel at 50% HP is drawn at brightness 0.775 of its colour.

Collapse, clear, tiers
19. Unit test: with no balls and the picture set to exactly the collapse threshold (ceil(10% of pixels) left at full HP), all remaining pixels break within 4.05 s of game time and `collapsing` is true during that time.
20. When the last pixel breaks, coins increase by exactly 0.5 × total max HP × coin multiplier once; `bannerVisible` is true for 2.5 s of game time (±1 step); then `tier` + 1, `pixelsLeft` = `pixelsTotal`, each pixel's HP = base HP × tier^2.75, every ball is at the start-cell centre with ball i at i × 137.508° (clamped), `picturesCleared` + 1, and `saves` increases.
21. `?autoplay=1&speed=16&seed=1&nosave=1` reaches `tier` 2 within 60 s of real time in the e2e run, with no console errors.

Skill tree
22. The tree screen shows 7 nodes with connecting lines in the layout above. Initially: Power, Speed and Coin Value available; Heavy Balls, Heavy Impact and Bulk Discount locked with "Needs …". Each node shows "Lv N" and its cost (or MAX).
23. Buying a node deducts exactly its cost (Power: 175, 306, 938 for levels 0, 1, 3), raises its level by 1, updates `derived` in the same frame, and applies to existing balls (after buying Speed, every basic ball's speed = 6 × 1.06). Buy is disabled when unaffordable, locked or maxed; Speed stops at level 15 and Bulk Discount at 10, Heavy Balls at 1.
24. The tree button dot is visible exactly when some available, non-maxed node is affordable. Coins keep increasing while the tree is open (with balls on screen and pixels left).
25. After Heavy Balls is bought: the Heavy chip appears with "NEW"; selecting it removes "NEW" and makes play-area taps buy heavy balls at round(1050 × 1.35^heavyOwned × discount); heavy balls are drawn at 0.7 cell diameter in the heavy colours; `ballsByClass.heavy` counts them and they count toward the 300 maximum.

Save
26. `localStorage` holds the save only under `bounce-breaker:save` (plus the backup keys below when they apply); its JSON has `v` = 1 and every field listed in "Save".
27. After buying something and reloading: coins (within what was earned after the last save), ball counts per class, selected class, tree levels, tier, `picturesCleared`, and every pixel's HP (`pixelHp`) match their values at the last save; balls start at the start-cell centre in the fountain pattern.
28. A save is written within 1 s of a purchase, every 10 s (±1 s) while visible, after a rebuild, and on `visibilitychange` to hidden; never more than one write per second (`saves` and `lastSaveAt` show it).
29. A save containing `not json` starts a fresh game with no error and copies the raw text to `bounce-breaker:save-corrupt`; a save with `v` = 99 starts fresh and copies to `bounce-breaker:save-backup-v99`; a save with a wrong-length `hp` array keeps coins, balls and tree and rebuilds the picture at the saved tier. All unit-tested.
30. Settings → Reset progress → Delete returns to the exact fresh state of criterion 3 and writes it; Cancel changes nothing.

Screens and layout
31. Pause stops `gameTime` (unchanged over 2 s while paused) and Resume continues it; taps on the pause overlay never buy balls.
32. With `--safe-top`, `--safe-right`, `--safe-bottom` and `--safe-left` each overridden to 40px, no HUD element's rectangle in `__game.layout` lies within 40 CSS px of that screen edge, and the grid + frame stay fully visible.
33. At 360×640 and 412×915 the whole grid and frame are visible inside the play area, the cell size is a whole number of device pixels, and every button in `__game.layout.buttons` is at least 44 × 44 CSS px.

Simulator
34. `npm run sim` runs on picture 1, prints the table described above for seeds 1–5, and finishes in under 2 minutes. (The game designer then tunes `balance.ts` until P1–P7 pass; the build may ship to the owner with a failing sim target only if the lead accepts it.)

## Decisions to record in docs/decisions.md (lead)

- First basic ball is free; tapping when you can't afford shows the price instead of doing nothing silently.
- Ball maximum 300 (performance), shared by all classes.
- Collision box instead of circle for exact mirror bounces; balls don't collide with each other.
- Deterministic anti-stuck: 10° launch clamp + 12-bounce stall nudge of 7°. No random jitter.
- Collapse of the last 10% of pixels (25% max HP per second) to avoid endless hunting for the last pixels.
- With one picture, clearing rebuilds it at tier + 1 (HP × tier^2.75); balls regroup in a fountain.
- Ball positions not saved; balls regroup on load.
- Upgrades are per class and apply to all owned balls; no per-ball levels.
- No offline earnings in the first build.
- Web and app saves are separate until cloud save.
