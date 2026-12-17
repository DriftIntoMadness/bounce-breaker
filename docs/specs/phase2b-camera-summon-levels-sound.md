# Spec: Phase 2b – camera zoom, Summon button, levels, Bomb skill, sound

Source of truth: `GAME_DESIGN.md`. This spec changes the phase 2 build (`docs/specs/phase2-core.md`). Everything in phase 2 stays as it is unless this spec says otherwise. Phase 3 juice (particles, shake, combos, trails, floating numbers) is **not** part of this; only sound is.

## Goal

The owner's phase 2 playtest asked for five changes. Each level starts zoomed in on the start cell and zooms out by itself as the picture breaks open, and the player can pinch out to see the whole picture. Balls are bought with a big **Summon** button that launches them toward the part of the picture that has the most pixels left; tapping the picture no longer buys anything. The game gets a sequence of levels: a tiny tutorial (level 0) that a new player clears in under a minute, a medium picture (level 1), then the gift box (level 2), which repeats at higher tiers as it does today. An active **Bomb** skill unlocks on the skill tree: a button launches one explosive dot that blows up a patch of pixels on its first contact, then recharges. Everything gets synthesized sound. A 5-minute bus session should now contain: the first ball within 2 seconds, a level clear within the first minute, a second level clear and the first bomb around minutes 2–3, and Heavy balls drilling the gift around minutes 4–5.

## 1. Camera and zoom

### State and units
- The camera lives in the browser layer (`src/ui/camera.ts`). Its maths are pure functions with unit tests (no DOM). The game logic never reads the camera: the game runs exactly the same at any zoom.
- Camera state: `cx, cy` (view centre, grid units, floats), `z` (zoom as a float number of **device pixels per cell**), `mode` (`'intro' | 'auto' | 'manual'`), `manualCellPx`.
- Drawn cell size `cellPx = round(z)`, always a whole number ≥ 1. The board is drawn from the 1-pixel-per-cell offscreen canvas with `drawImage` scaled by exactly `cellPx`, and the grid origin in device pixels is rounded to a whole number every frame. So every cell is always a whole number of device pixels and pixel art stays crisp at every zoom level. "Quantised zoom" means exactly this: the only zoom levels that exist are whole-number cell sizes.
- Play area = everything between the top bar and the bottom bar (see "Layout"). `playW`, `playH` = its size in device pixels.

### Three cell sizes
- `fitCellPx` = the phase 2 formula: largest whole number such that (W + 2) cells fit the play-area width minus 8 CSS px per side and (H + 2) cells fit its height minus 8 CSS px top and bottom; minimum 1. At this size the whole picture plus frame is visible.
- `boxCellPx(box)` for a box of `bw × bh` cells = `floor(min(playW / bw, playH / bh))`, minimum 1.
- **Opened box**: the smallest cell rectangle containing the start cell S and every pixel cell broken since this picture was built (at this tier), grown by `CAMERA_MARGIN_CELLS` (3) on every side. On an untouched picture it is 7 × 7 cells centred on S.
- `autoCellPx = max(fitCellPx, boxCellPx(opened box))`.
- `startCellPx` = `autoCellPx` of an untouched picture = `max(fitCellPx, floor(min(playW, playH) / 7))`. On a portrait phone this shows exactly 7 whole cells across the play-area width: S plus 3 cells on each side.

The game logic tracks the broken-cell bounds (`openMinCol, openMaxCol, openMinRow, openMaxRow`), updated in O(1) on every break and recomputed from the HP array on rebuild, load and level change. The camera reads them.

### Automatic zoom ("follow")
- In `auto` mode the target zoom is `autoCellPx`. The opened box only grows during one picture, so the target zoom **only gets smaller** (zooms out) during a picture. It never zooms back in by itself, except when a new picture starts (level change or tier rebuild), which plays the intro.
- When everything is broken the opened box (with its 3-cell margin) is larger than the grid plus frame, so the camera ends at `fitCellPx`: the player sees the whole frame at every clear.
- Target centre: the centre of the opened box. Then, per axis: if the visible span (`playW / cellPx` cells across, `playH / cellPx` cells down) is at least the grid plus frame (W + 2 or H + 2 cells), centre on the grid centre on that axis; otherwise clamp the centre so the view never shows past the outer edge of the frame (centre x in [−1 + span/2, W + 1 − span/2], same for y).
- Easing (real time, so it still looks smooth when the game is sped up or paused): each frame `z += (targetZ − z) × (1 − exp(−dt / CAMERA_EASE_S))`; if `|targetZ − z| < 0.5`, `z = targetZ`. The centre eases with the same factor in grid units and snaps when within 0.01 cell. With `CAMERA_EASE_S` = 0.3 the biggest jump (start to fit) takes under 2 s.
- No manual panning. The view always centres by the rule above. (Simplest thing; the action is where the opened area is.)

### Level-start intro (the "dive in")
- When a new picture starts (fresh game, level change, tier rebuild, Reset progress), the camera snaps to `fitCellPx` and the grid centre (mode `intro`), holds there for `CAMERA_INTRO_HOLD_S` (1.0 s real time) so the player sees the whole picture they are about to break, then switches to `auto` and eases into `startCellPx` around S.
- After a clear the camera is already at `fitCellPx`, so the rebuild looks like: whole picture appears, holds 1 s, dives in on the fountain of balls.
- The game does not wait for the intro: balls fly and Summon works during it.
- Any manual zoom input (pinch, wheel, zoom button) ends the intro at once and is handled as below.
- Loading a save mid-picture has **no** intro: the camera snaps directly to the auto target. `CAMERA_INTRO_HOLD_S` = 0 turns the intro off (tuning knob if the owner dislikes it).

### Manual zoom
- **Pinch** (two touch pointers that both started inside the play area): at pinch start remember `z0` and the finger distance `d0`. While pinching, `manualCellPx = clamp(round(z0 × d / d0), fitCellPx, autoCellPx)` and `z = manualCellPx` immediately (no easing while fingers move). The centre follows the normal rule. With more than two fingers in the play area, only the first two count.
- **Mouse wheel** (desktop): each wheel event with `deltaY > 0` sets `manualCellPx = clamp(round(z / ZOOM_WHEEL_STEP), fitCellPx, autoCellPx)`; `deltaY < 0` multiplies by `ZOOM_WHEEL_STEP` instead. Eased like auto.
- **The player can zoom out from the auto view and back in to it, but never closer than the auto view.** This keeps one simple rule: `mode = 'manual'` exactly while `manualCellPx < autoCellPx`. Pinching back in to the auto level, or the auto target zooming out to or past the player's level as more breaks, returns to `auto` without any jump.
- **Zoom button**: in the play area's top-right corner, 8 CSS px below the top bar and inside the right safe area, at least 44 × 44 CSS px (wide enough for its label). Labels (strings from `src/text/strings.ts`):
  - mode `auto` or `intro` and `autoCellPx > fitCellPx`: "Show all". Tap: `mode = 'manual'`, `manualCellPx = fitCellPx` (eased).
  - mode `manual`: "Follow". Tap: `mode = 'auto'` (eased back to the auto target).
  - mode `auto` and `autoCellPx == fitCellPx` (everything already visible): the button is hidden and `layout.buttons.zoom` is `null`.
- Resize, rotation, browser zoom: recompute all cell sizes, `mode = 'auto'` (or keep `intro` if running), snap (no easing). Game state is unchanged.

### Taps, drawing, performance
- **A tap on the play area does nothing** to the game: no ball, no message, no coins. (So a pinch can never buy by accident.) It still unlocks audio (section 5).
- Balls and the bomb outside the view keep simulating normally. Anything outside the view is not drawn (cull balls whose sprite is fully outside the play area).
- Ball sprites are re-rendered when `cellPx` changes, into the same reusable offscreen canvases (no new canvas per frame). The board offscreen canvas is re-created only when the picture changes (level change), not per frame.
- Cells outside the grid inside the frame ring are drawn in the frame colour; beyond the frame, the background colour.

## 2. Summon button

### Layout
- The bottom bar grows to 136 CSS px tall (ends above `--safe-bottom`, inset by left/right safe areas), in two rows:
  - Row A (top, 56 tall): ball chips on the left (each at least 120 × 56, as in phase 2), tree button 56 × 56 on the right.
  - Row B (bottom, 64 tall, 8 px gap above, 8 px margin below and on both sides): the **Summon** button. Before Bomb is unlocked it spans the full row width. After Bomb is unlocked, Summon takes the left part and the Bomb button (section 4) takes the right 35% of the row, with an 8 px gap; both stay at least 96 × 64 CSS px at 360 px viewport width.
- Summon shows, on two lines: "Summon" (bold, at least 20 px font) and a colour dot of the selected class plus its next price ("FREE", a number, or "MAX"). When the price is not affordable the button is drawn at 60% opacity but stays tappable.
- First launch hint: "Tap Summon!" with an arrow pointing down at the button, shown just above it until the first ball is summoned (replaces "Tap to launch a ball"; the `hintDone` flag is reused).

### Buying
- `pointerdown` on Summon = one summon attempt: `game.summon()` buys one ball of the selected class, exactly like phase 2's tap rules (price, coins, 300 max, free first ball), except that the direction comes from the rule below.
- Results: `'bought' | 'too-poor' | 'max' | 'locked'`. On `'too-poor'`: "Need <price>" appears centred above the Summon button (bottom edge 8 CSS px above its top) for `TAP_MESSAGE_S` (1.0 s), plus the denied sound. On `'max'`: "Max balls" the same way.
- Chips still only select the class; Summon buys the selected class.
- **Hold to repeat**: if the same pointer is still down on Summon `HOLD_REPEAT_DELAY_S` (0.4 s, real time) after the press, another attempt happens, then one every `HOLD_REPEAT_INTERVAL_S` (0.15 s) while held. Failed attempts while holding keep the message visible and retry at the same interval (so a held button buys the moment the next ball becomes affordable). Repeating stops on `pointerup`, `pointercancel`, or the pointer leaving the button. Two fingers on Summon at once count as one hold.
- `stats.taps` (save field name kept) now counts summon attempts, including hold repeats and bot summons. `__game.taps` the same.

### Direction rule ("toward where most of the picture is")
Deterministic, O(1) per summon:

1. **Sectors.** When a picture is loaded or rebuilt, every pixel cell (c, r) gets a sector index: `dx = (c + 0.5) − sx`, `dy = sy − (r + 0.5)` where (sx, sy) is the start-cell centre (note: dy is flipped so angles are counter-clockwise from "right" as on a maths plot); `a = atan2(dy, dx)` in degrees normalised to [0, 360); `sector = floor(a / (360 / SUMMON_SECTORS))`, with 16 sectors of 22.5°. Stored once per picture in a typed array.
2. **Counts.** `sectorCount[16]` = number of pixel cells with HP > 0 in each sector. Decrement on every break; recompute on rebuild, load, level change.
3. **Eligible sectors.** Sectors with `count > 0` and `count ≥ SUMMON_ELIGIBLE_SHARE` (0.5) × the largest count, sorted by count descending, ties by lower sector index; keep at most `SUMMON_TOP_N` (3).
4. **Pick.** `n` = `stats.ballsBought` before this purchase (for the bomb: `stats.bombsLaunched`). Sector = `eligible[n mod eligibleCount]`. So consecutive summons fan out over the up-to-3 fullest sectors instead of flying the same line.
5. **Angle.** `base = (sector + 0.5) × 22.5°`. `offset = (frac(n × 0.618034) − 0.5) × 2 × SUMMON_SPREAD_DEG`, i.e. a golden-ratio sequence in [−9°, +9°). `angle = base + offset`, then the existing 10° axis clamp (same quadrant). Direction vector in grid coordinates = (cos angle, −sin angle) (y grows downward). The offsets give every ball a different angle from the axes; mirror bounces keep that angle forever, so balls spread over many different paths.
6. **Nothing left** (all counts 0, e.g. during the clear banner): `angle = n × REGROUP_ANGLE_STEP_DEG` (golden angle), then the clamp.

`DEFAULT_LAUNCH_ANGLE_DEG`, `DEAD_ZONE_CELLS` and `tapBuy` are no longer used by the game and are removed (unit tests that used `tapBuy` move to `summon`).

### Bot and simulator
- The bot (`?autoplay=1` and `npm run sim`) every `AUTOPLAY_TAP_INTERVAL_S` (0.5 s game time): first, if the Bomb is ready and pixels are left, it launches the Bomb. Then it picks the cheapest affordable thing as before (next ball of any unlocked class, or the next level of any available tree node, now including the Bomb nodes); for a ball it selects that class and calls `summon()`. The bot no longer needs random tap points; it still uses the seeded `Rng` wherever the old policy did (tie-breaks), so runs stay reproducible.
- The simulator additionally runs a **lazy scenario** (seeds 1–5): one summon at t = 0 (the free ball), then nothing at all, until level 0 is cleared. Used for P1.

## 3. Levels

### Order and progression
- `LEVELS` in `balance.ts` lists the levels in order: level 0 = `'p0'` (tutorial), level 1 = `'p2'` (medium picture), level 2 = `'p1'` (gift box; keeps its id for save compatibility). Pictures are looked up by id from `src/levels/` (`index.ts`).
- A fresh game starts at level 0, tier 1.
- Levels 0 and 1 are always played at tier 1. Clearing level i (not the last) moves to level i + 1 at tier 1.
- Clearing the last level rebuilds it at tier + 1, exactly as phase 2 does today. (When more levels exist, this rule moves to the new last level; phase 4 decides the order.)
- Coins, owned balls (all classes), selected class, tree levels, Bomb cooldown and stats carry over between levels.
- Collapse, Heavy, prices and everything else are unchanged.

### Level-clear flow
1. The last pixel breaks (by ball, bomb or collapse): the clear bonus is paid once = `LEVELS[i].clearBonusFraction` × (sum of all pixels' max HP at this tier) × coin multiplier. The clear sound plays. `stats.picturesCleared` + 1.
2. Banner for `CLEAR_BANNER_S` (2.5 s game time): "Level N cleared!" and "+<bonus>" (on the last level: "Level N · Tier T cleared!"). Balls keep bouncing; Summon works; the camera eases out to `fitCellPx` (it already is there or nearly).
3. After the banner: the next picture (or the same one at tier + 1) is built with full HP; all balls regroup at the new S (fountain, phase 2 rule); a bomb in flight is removed (its cooldown starts); sector counts and opened bounds are recomputed; the camera plays the intro (whole picture 1 s, then dive to `startCellPx`); the game saves.

### HUD
- The progress bar text becomes "37% · Level 1". On the last level it shows the tier too: "37% · Level 2 · Tier 3" (also at tier 1).
- Level numbers are shown as the owner named them: "Level 0", "Level 1", "Level 2" (0-based). (Open taste question in the report.)

### Save v2
```json
{
  "v": 2,
  "savedAt": 1766000000000,
  "coins": 1234.5,
  "level": 1,
  "picture": { "id": "p2", "tier": 1, "hp": [0, 0, 3, "... W×H numbers"] },
  "balls": { "basic": 17, "heavy": 0 },
  "selected": "basic",
  "seenHeavy": false,
  "hintDone": true,
  "tree": { "power": 2, "heavyUnlock": 0, "heavyImpact": 0, "speed": 1, "coinValue": 1, "bulk": 0,
            "bombUnlock": 1, "blastPower": 1, "blastRadius": 0, "recharge": 0 },
  "bomb": { "cooldown": 12.4 },
  "stats": { "pixelsBroken": 520, "coinsEarned": 4000.2, "picturesCleared": 1, "ballsBought": 18,
             "bombsLaunched": 3, "taps": 40, "playSeconds": 182.4 },
  "settings": { "sound": true }
}
```
- `level`: index into `LEVELS`. `picture` is the current level's picture state. Completed levels need no state (they are done; there is no replay in this build).
- `bomb.cooldown`: game seconds left until the Bomb is ready (0 = ready). A bomb in flight is not saved: on load the Bomb is ready (the player loses nothing).
- Loading rules (in addition to phase 2's, all unit-tested):
  - `level` missing, not an integer or out of range → clamped into 0..last.
  - `picture.id` ≠ `LEVELS[level].id`, unknown, or wrong `hp` length → keep everything else, rebuild the level's picture with full HP at the saved tier (tier forced to 1 if this is not the last level).
  - Missing `bomb`, new tree ids, `bombsLaunched` or `settings.sound` → fresh defaults (cooldown 0, level 0, 0, sound `true`).
- **Migration v1 → v2** (a v1 save is always on the gift): `level` = index of `'p1'` in `LEVELS` (2); picture id, tier and every HP kept; coins, balls, selection, tree, stats kept; new fields get defaults; `hintDone` kept. Levels 0 and 1 count as done (the player is not sent back to the tutorial). The next write is v2. A v1 save with 0 pixels left rebuilds the gift at tier + 1 on load (phase 2 rule).
- **Reset progress** → fresh state at level 0, tier 1, with the intro; `settings` (Sound) is kept, everything else wiped.

### Debug URL parameters
- New: `level=N` – start at level N (clamped) with full HP at tier 1 (applied after loading the save). Existing `tier=N` sets the tier of the current level (debug only, allowed on any level). `coins`, `balls`, `nosave`, `seed`, `speed`, `autoplay` unchanged.
- New: `bomb=1` – unlock the Bomb (sets `bombUnlock` to 1) for testing.

## 4. Bomb (active skill)

The owner asked for "an explosive dot that explodes on impact with pixels (but bounces off walls if it skips any pixels)" and then "explosive should not respawn, it should be more like a skill". So it is not a ball class: it is a button with a cooldown.

### Behaviour
- Unlocked by the tree node **Bomb** (`bombUnlock`). Until then the Bomb button does not exist. At unlock the Bomb is ready immediately.
- **Bomb button**: row B of the bottom bar, right of Summon (see Layout). Label "Bomb". States:
  - ready: bright, tappable;
  - in flight: dimmed, label "Bomb" with "…";
  - recharging: dimmed, a fill bar along the bottom of the button growing from 0 to full width as the cooldown runs, and the seconds left `ceil(cooldownLeft)` + "s" (e.g. "12s");
  - no pixels left (clear banner): dimmed, not usable.
- Tapping when not ready: no effect except the denied sound and a message above the button for 1.0 s: "Ready in 12s" (recharging), or nothing extra when in flight / no pixels.
- **Launch** (tap when ready and pixels left > 0): one bomb appears at the start-cell centre and flies in the Summon direction rule's direction (with `n = stats.bombsLaunched`, then `bombsLaunched` + 1). Not bought with coins, not a ball: does not count toward the 300 maximum, never shows in the chips or ball counts. Only one bomb exists at a time; no charges.
- **Movement**: same sub-step box physics as balls. Speed = basic ball speed (including Speed upgrades) × `BOMB_SPEED_MULT` (1.0). Collision half-size `BOMB_HALF_SIZE` (0.3).
- **Frame**: bounces off the frame with exact mirror rules (and stall-nudge counting like a ball).
- **Explosion**: in the sub-step where the bomb's move is blocked by at least one live pixel (HP > 0) on any axis or by the corner rule, it explodes instead of bouncing. Explosion centre = the bomb's centre at the start of that sub-step (it is never inside a cell). Then, once, in that sub-step:
  - every pixel cell with HP > 0 whose **centre** is within `bombRadius` (Euclidean, grid units) of the explosion centre takes `bombDamage`; the pixel cell(s) that blocked the move always take it too, even if their centre lies just outside the radius;
  - each cell is damaged at most once per explosion; the frame is never affected; empty and already-broken cells are ignored;
  - coins as for a normal hit: min(damage, HP left) + break bonus on break, × coin multiplier; counts as damage (`lastHit` flash, stats, sector counts, opened bounds);
  - the bomb is then removed for good and the cooldown starts.
- Cells are processed in row-major order inside the radius's bounding box (at most 9 × 9 = 81 cells at the maximum radius 3.6), so results are deterministic.
- If the explosion breaks the last pixel, the level clears normally. Explosions during collapse work normally; collapse damage and explosion damage on the same step simply add up (each pays coins for the HP it removes).
- **Fizzle**: a bomb that has not touched a live pixel within `BOMB_FIZZLE_S` (8 s game time) after launch is removed without exploding, and the cooldown starts. A bomb in flight when a picture is rebuilt (level change or tier rebuild) is removed and the cooldown starts.
- **Cooldown**: starts when the bomb explodes, fizzles or is removed. Length = `BOMB_COOLDOWN_S` (25 s game time) × `RECHARGE_PER_LEVEL` (0.9) ^ Recharge level. Runs in game time (stops while paused, runs while the tree screen is open, keeps running across level changes).
- Performance: only one bomb can exist, so at most one explosion per step (at most 81 cell checks). No cap needed beyond that.
- **Visuals (placeholder, phase 3 polishes)**: bomb = orange `#ff8a2a` circle of diameter 0.6 cell with a 1-device-pixel `#5a1e00` rim, from a pre-rendered sprite. Explosion = one ring (circle outline) centred on the explosion, radius growing linearly from 0 to `bombRadius` over 0.25 s game time, colour `#ffd07a`, alpha 1 → 0, line width `max(1, round(cellPx / 8))` device pixels. Hit cells flash white as normal hits do.
- **Damage**: `bombDamage = floor(Power × BOMB_DAMAGE_MULT × (1 + BLAST_POWER_PER_LEVEL × Blast Power level))`. With Power 2 and Blast Power 0: 10, which breaks every tier-1 pixel of level 1. **Radius**: `bombRadius = BOMB_RADIUS_BASE + BLAST_RADIUS_PER_LEVEL × Blast Radius level` (1.6 → 3.6 cells; about 8 cells at level 0 and about 40 at max).

### Tree nodes (new)
| id | Name | Effect per level | Base | Growth | Max | Needs |
|---|---|---|---|---|---|---|
| `bombUnlock` | Bomb | Unlocks the Bomb skill | 400 | – | 1 | `power` ≥ 1 |
| `blastPower` | Blast Power | Bomb damage factor +0.25 | 700 | 1.8 | 100 | `bombUnlock` ≥ 1 |
| `blastRadius` | Blast Radius | Bomb radius +0.4 cells | 1500 | 2.6 | 5 | `blastPower` ≥ 1 |
| `recharge` | Recharge | Bomb cooldown ×0.9 | 1000 | 2.2 | 10 | `bombUnlock` ≥ 1 |

Effect lines in the node panel: Bomb "Unlocks the Bomb: blows up pixels around its first hit"; Blast Power "Bomb damage 10 → 12"; Blast Radius "Blast radius 1.6 → 2.0"; Recharge "Recharge 25.0s → 22.5s" (1 decimal).

Tree layout (4 columns, root "Ball" at the bottom centre; a line from each node to its parent):
- Row 1: Power (col 1), Speed (col 3), Coin Value (col 4)
- Row 2: Heavy Balls (col 1), Bomb (col 2), Bulk Discount (col 4)
- Row 3: Heavy Impact (col 1), Blast Power (col 2), Recharge (col 3)
- Row 4: Blast Radius (col 2)

Nodes stay at least 64 × 64 CSS px; the tree container scrolls vertically if it does not fit.

## 5. Sound

All sounds are synthesized with the Web Audio API; no audio files.

### Engine
- One `AudioContext`, created and `resume()`d on the first `pointerdown` or `keydown` anywhere in the page (mobile autoplay rules). Before that the state is `'locked'` and nothing plays.
- If `AudioContext` (and `webkitAudioContext`) does not exist or throws, state = `'unsupported'`: the game works silently with no console error or exception.
- At unlock, each recipe below is rendered once into an `AudioBuffer` with an `OfflineAudioContext` (or built directly into a buffer). Playing a sound = one `AudioBufferSourceNode` with `playbackRate` for pitch changes, into the master chain. That node is the only allocation per sound, and the limits below keep it to a few dozen per second.
- Master chain: master gain `SOUND_MASTER_GAIN` (0.7) → `DynamicsCompressorNode` (threshold −18 dB, ratio 4) → destination.
- Pitch jitter without randomness: for hit and break sounds, `playbackRate × (1 + 0.06 × (frac(k × 0.618034) − 0.5))` (±3%), where k counts plays of that sound. (No `Math.random`, no game `Rng`, so game runs stay reproducible.)
- The game logic exposes event counters that only go up (`events.hits`, `events.heavyHits`, `events.breaks`, `events.explosions`, `events.clears`, plus the existing `purchases`); the audio module compares them with last frame's values. At most one sound of each type starts per frame.

### Limits
- Hit and break sounds together: at most `SOUND_MAX_VOICES` (12) playing at once; a hit or break that would exceed it is dropped (counted in `audio.dropped`).
- Per-sound minimum gap (real time) between starts: see the table. A sound inside its gap is dropped.
- Other sounds (summon, bomb, purchase, clear, click, denied) always play within their gap; they are rare by nature.

### Sounds (recipes live as one data table in `src/ui/sound.ts`; the limits go in `balance.ts`)
| Sound | Trigger | Recipe | Peak gain | Min gap |
|---|---|---|---|---|
| hit | a ball damages a pixel without breaking it | triangle 1,100 Hz (heavy hit: 550 Hz via playbackRate 0.5), attack 2 ms, exponential decay to silence by 45 ms | 0.07 | 50 ms |
| break | a pixel breaks (ball, bomb or collapse) | sine sweeping 900 → 260 Hz over 70 ms, attack 1 ms, decay 90 ms; plus 25 ms white noise through a band-pass at 2,500 Hz (Q 1) at gain 0.05 | 0.16 | 35 ms |
| summon | a ball is bought | square through a 2,000 Hz low-pass, sweeping 320 → 960 Hz over 90 ms, decay 120 ms; pitch × 2^(k/12) where k = number of earlier summons in the current streak (each within 0.5 s of the previous), capped at 12 | 0.10 | 60 ms |
| bomb launch | Bomb launched | the summon sound at playbackRate 0.7 | 0.10 | 60 ms |
| explosion | a bomb explodes | 350 ms white noise through a low-pass sweeping 1,800 → 200 Hz, plus a sine thump 90 → 40 Hz over 250 ms; attack 2 ms | 0.30 | none (one bomb at a time) |
| purchase | a tree node is bought | sine 660 Hz for 70 ms, then sine 990 Hz for 140 ms starting at 70 ms; each attack 3 ms, exponential decay | 0.14 | 80 ms |
| clear | a level or tier is cleared | triangle arpeggio 523, 659, 784, 1,047 Hz, notes 90 ms apart, each 150 ms long, the last 450 ms | 0.18 | none |
| click | any HUD or menu button except Summon, Bomb and the tree Buy button: chips, tree button, tree nodes, close, pause, resume, settings, back, zoom button, sound toggle, reset dialog buttons | sine 1,400 Hz, attack 1 ms, decay 30 ms | 0.06 | 40 ms |
| denied | Summon, Bomb or tree Buy that fails | square through a 1,000 Hz low-pass, 200 → 150 Hz over 120 ms, decay 140 ms | 0.08 | 250 ms |

### Settings, pause, hidden
- Settings gets a "Sound: On / Off" toggle (button at least 44 CSS px tall), saved in `settings.sound`, default on. Off: the context is suspended and no sounds start (state `'off'`). On: resumes immediately (if unlocked).
- Pause overlay open or page hidden: context suspended (state `'suspended'`); resumes on Resume / page visible if Sound is on. The tree screen does not mute (the game keeps running there).

## Exact numbers (add to `src/config/balance.ts`; remove `DEFAULT_LAUNCH_ANGLE_DEG` and `DEAD_ZONE_CELLS`)

| Name | Value | Meaning |
|---|---|---|
| `LEVELS` | `[{ id: 'p0', clearBonusFraction: 0.5 }, { id: 'p2', clearBonusFraction: 0.5 }, { id: 'p1', clearBonusFraction: 0.5 }]` | Level order; the last one repeats at tier + 1. Replaces `CLEAR_BONUS_FRACTION` (which may stay as the shared default) |
| `CAMERA_MARGIN_CELLS` | 3 | Cells added on every side of the opened box; untouched picture = 7 × 7 view |
| `CAMERA_EASE_S` | 0.3 | Time constant (real s) of the zoom and centre easing |
| `CAMERA_INTRO_HOLD_S` | 1.0 | Real seconds the whole picture is shown before diving in (0 = no intro) |
| `CAMERA_FIT_MARGIN_CSS` | 8 | CSS px margin around grid + frame at `fitCellPx` (phase 2 value) |
| `ZOOM_WHEEL_STEP` | 1.15 | Zoom factor per mouse-wheel event |
| `SUMMON_SECTORS` | 16 | Direction sectors around S (22.5° each) |
| `SUMMON_ELIGIBLE_SHARE` | 0.5 | A sector is eligible if its live pixels ≥ this × the fullest sector's |
| `SUMMON_TOP_N` | 3 | At most this many eligible sectors are cycled |
| `SUMMON_SPREAD_DEG` | 9 | Golden-ratio offset range ± around the sector centre |
| `SUMMON_OFFSET_STEP` | 0.618034 | Golden ratio fraction for the offset sequence |
| `HOLD_REPEAT_DELAY_S` | 0.4 | Real seconds holding Summon before repeating |
| `HOLD_REPEAT_INTERVAL_S` | 0.15 | Real seconds between repeats while held |
| `BOMB_SPEED_MULT` | 1.0 | Bomb speed relative to the basic ball speed (with Speed upgrades) |
| `BOMB_HALF_SIZE` | 0.3 | Bomb collision box half-size, cells (drawn diameter 0.6) |
| `BOMB_DAMAGE_MULT` | 5 | bombDamage = floor(Power × 5 × (1 + 0.25 × Blast Power level)) |
| `BLAST_POWER_PER_LEVEL` | 0.25 | Additive damage factor per Blast Power level |
| `BOMB_RADIUS_BASE` | 1.6 | Explosion radius in cells (cell centres within it are hit) |
| `BLAST_RADIUS_PER_LEVEL` | 0.4 | Radius gained per Blast Radius level (max 5 → 3.6) |
| `BOMB_COOLDOWN_S` | 25 | Game seconds of recharge after an explosion or fizzle |
| `RECHARGE_PER_LEVEL` | 0.9 | Cooldown multiplier per Recharge level (multiplicative) |
| `BOMB_FIZZLE_S` | 8 | Game seconds a bomb may fly without touching a pixel |
| `BOMB_RING_S` | 0.25 | Game seconds of the explosion ring |
| `SOUND_MASTER_GAIN` | 0.7 | Master volume |
| `SOUND_MAX_VOICES` | 12 | Max hit + break sounds playing at once |
| `SOUND_GAP_MS` | `{ hit: 50, break: 35, summon: 60, bomb: 60, purchase: 80, click: 40, denied: 250 }` | Minimum real ms between starts of the same sound |
| `SUMMON_STREAK_S` | 0.5 | Summons within this many seconds raise the summon pitch |
| `SUMMON_STREAK_MAX` | 12 | Max semitones of the streak |

Tree nodes: add the four Bomb nodes from section 4 to `TREE_NODES` (ids `bombUnlock`, `blastPower`, `blastRadius`, `recharge`).

These are starting values. After the build, the game designer runs `npm run sim` and retunes `balance.ts` until P1–P7 pass.

## Requirements for the new pictures (pixel artist)

Already sent by the lead; restated with two additions (total HP and the start view):
- **p0** (tutorial, `src/levels/picture0.ts`): about 10 × 12 cells, 50–70 pixel cells, base HP 1 or 2 only, **total base HP 70–100**, `S` within 1 cell of the grid centre, all 8 neighbours of `S` HP 1, and every cell within 3 cells of `S` (the 7 × 7 start view) is a pixel except `S` (no empty holes in the first view). Simple, readable subject.
- **p2** (level 1, `src/levels/picture2.ts`): about 20 × 26, 300–420 pixel cells, base HP 1–9, **total base HP 1,400–2,000**, `S` within 2 cells of the grid centre, all cells within 3 cells of `S` HP 1 (soft area, own slightly lighter palette entry), all 8 neighbours of `S` pixels.

## `window.__game` changes

- New: `level`, `levelCount`, `levelId`.
- `camera`: `{ cellPx, z, cx, cy, mode, fitCellPx, startCellPx, autoCellPx, manualCellPx, visibleCols, visibleRows, originX, originY }` (`visibleCols = playW / cellPx` as a float; `originX/Y` = device-pixel position of grid cell (0, 0)'s top-left, always whole numbers).
- `open`: `{ minCol, maxCol, minRow, maxRow }` (broken-cell bounds incl. S), `sectorCounts` (16 numbers, reuse one array).
- `lastSummonResult` replaces `lastTapResult`; `lastSummonAngleDeg` (degrees, counter-clockwise from right, after the clamp).
- `bomb`: `{ unlocked, state: 'locked' | 'ready' | 'flying' | 'cooling' | 'blocked', cooldownLeft, cooldownTotal, x, y, launched, exploded, fizzled, lastExplosionCells }` (`lastExplosionCells` = how many cells the last explosion damaged).
- `derived` adds `bombDamage`, `bombRadius`, `bombCooldown`.
- `tree` adds `bombUnlock, blastPower, blastRadius, recharge`.
- `audio`: `{ state: 'locked' | 'running' | 'suspended' | 'off' | 'unsupported', voices, dropped, played: { hit, break, summon, bomb, explosion, purchase, clear, click, denied } }` (`played` counts sounds actually started).
- `layout.buttons` adds `summon`, `bomb` (null until unlocked), `zoom` (null when hidden); `layout.messageRect` for the Summon/Bomb message.
- `debugPinch(factor)`: test helper that applies a pinch with distance ratio `factor` through the same code path as touch input (e2e can also dispatch real `pointerdown/move/up` with two `pointerId`s and `pointerType: 'touch'`).

## `npm run sim`

Same as phase 2 (seeds 1–5, 60 game minutes each, under 2 minutes total), but starting at level 0 with the summon-based bot (which uses the Bomb when ready), plus the lazy scenario. Prints per seed: second-ball time, level 0 clear time, lazy level 0 clear time, Bomb unlock time, level 1 duration, balls at 3:00, Heavy unlock time, gift tier 1 duration and total time of the first gift clear, gift tier times up to tier 8, last-5% share per level/tier, longest waits, and PASS/FAIL for P1–P7 (GAME_DESIGN.md). Exit code 1 if any target fails.

## Edge cases

- Summon when every sector is empty (clear banner): golden-angle fallback; the ball regroups at the new S at rebuild.
- Ties between sector counts: lower sector index first. A sector with 0 live pixels is never eligible.
- `S` near the picture edge: empty sectors are simply never chosen; the camera centre clamp keeps the view inside the frame.
- Tiny picture or huge screen where `fitCellPx` ≥ the 7-cell size: `startCellPx = fitCellPx`, no zoom happens, the zoom button is hidden.
- Pinch with one finger on Summon and one on the play area: not a pinch (both must start in the play area); the Summon hold works on its own.
- Pinch or wheel during the intro: the intro ends; manual rules apply. Pinch while paused: not possible (overlay covers the screen).
- Holding Summon while the 300 maximum is reached: "Max balls" stays visible; the denied sound plays at most every 250 ms.
- Holding Summon through a level change: balls keep being bought; they launch from the old S and regroup at the new S at rebuild if bought during the banner.
- Level clear while the tree screen is open: banner, rebuild and save happen underneath; closing the tree shows the new level (camera intro may already be over).
- Bomb bouncing in an empty frame (all reachable pixels gone, or during the banner): fizzles after 8 s; launching is not allowed when no pixels are left.
- Bomb launched into a pocket where it immediately touches a pixel next to S: explodes on the first sub-step; that is fine (the soft area around S takes the blast).
- Bomb and collapse on the same step: both apply; coins never double-count HP (each removes what is left).
- Bomb cooldown at save: saved; in-flight bomb on save → ready on load.
- v1 save loaded, then Reset: fresh level 0 with intro; Sound setting kept.
- Save with `level` 0 but the gift picture (`p1`) in `picture`: the level wins; level 0's picture is built fresh at tier 1.
- Audio context missing, blocked or closed by the browser: state `'unsupported'` or stays `'locked'`; no errors; everything else works.
- Speed parameter 16: the sound limits keep the number of sounds bounded; the camera eases in real time (it may lag a bit; fine).
- Resize during a pinch: the pinch ends; mode returns to auto.

## Acceptance criteria

Build and performance
1. `npm run check` passes. `npm run e2e` passes in the Pixel 7 portrait viewport with no console or page errors, and saves screenshots to `qa/screenshots/` of: the fresh start after the intro (zoomed in), mid level 1, "Show all" view, a level-clear banner, the tree with Bomb nodes, the Bomb recharging, and Settings with the Sound toggle.
2. With `?seed=1&balls=300&nosave=1`, `frameMs` averages ≤ 8 ms over 5 s both at the start zoom and after pressing "Show all"; average FPS > 30 in the e2e run.

Camera
3. Fresh start (`?seed=1&nosave=1`) at 412 × 915 and at 360 × 640: within 0.2 s of load `camera.cellPx` = `fitCellPx` and `mode` = 'intro'; it is still `fitCellPx` at 0.9 s; by 3.2 s (no summon) `cellPx` = `startCellPx` = max(fitCellPx, floor(min(playW, playH) / 7)), `floor(visibleCols)` = 7, `mode` = 'auto', and the start-cell centre is drawn within 1 cell of the play-area centre.
4. Every frame of every e2e run: `camera.cellPx`, `originX` and `originY` are whole numbers, and `cellPx` ≥ `fitCellPx`.
5. Unit tests for the camera functions: `autoCellPx` for given bounds, play size and margin matches the formula (at least 4 cases including the clamp to `fitCellPx`); the centre clamp keeps the view inside the frame; with a picture fully broken the target is `fitCellPx` and the grid centre.
6. In `?autoplay=1&speed=4&seed=1&nosave=1` for 60 s real time, sampled every frame: within one picture, `autoCellPx` never increases; after any change of the target, `cellPx` equals it within 2.0 s real time unless the target changed again; at every clear banner `cellPx` reaches `fitCellPx` within 2.0 s.
7. Pinch out (`debugPinch(0.5)` and a real two-pointer touch gesture): `cellPx` = clamp(round(z × 0.5), fitCellPx, autoCellPx) ± 1 and `mode` = 'manual'; pinching in with factor 4 afterwards gives `cellPx` = `autoCellPx` and `mode` = 'auto' (never above `autoCellPx`). Wheel events change `manualCellPx` by the factor 1.15 with the same clamps.
8. Zoom button: label "Show all" in auto mode while `autoCellPx > fitCellPx`; tapping it reaches `cellPx` = `fitCellPx` within 2.0 s with `mode` = 'manual' and label "Follow"; tapping "Follow" returns to `autoCellPx` and `mode` = 'auto'. When the auto target itself reaches the manual level, `mode` becomes 'auto' without the player doing anything. When `autoCellPx` = `fitCellPx` in auto mode, `layout.buttons.zoom` is null.
9. 20 single taps at random points of the play area change neither `balls`, `coins` nor `taps` and show no message.
10. Camera independence: running `?seed=2&nosave=1` with the same scripted summons for 30 s game time, once in follow mode and once after "Show all", gives identical `coins`, `pixelsLeft` and `ballsSnapshot()`.

Summon
11. `layout.buttons.summon` is at least 200 × 56 CSS px at 360 px width, lies inside the bottom bar and above `--safe-bottom`, and shows "Summon" plus "FREE" on a fresh start, then the number price, then "MAX" at 300 balls. The hint "Tap Summon!" is visible on a fresh start and gone (also after reload) after the first summon.
12. Pressing Summon with enough coins: in the same frame `balls` + 1, `coins` − the shown price, `lastSummonResult` = 'bought', and the new ball is at the start-cell centre.
13. Unit tests of the direction rule: on a board whose only live pixels lie in sector j, the launch angle is within ±9° of j × 22.5° + 11.25° (then clamped); with three equal sectors a, b, c (a < b < c), summons n = 0, 1, 2, 3 go to a, b, c, a; a sector with less than half the fullest count is never chosen; the offset for n equals (frac(n × 0.618034) − 0.5) × 18° within 0.01° before the clamp; with no live pixels the angle is n × 137.508° clamped; the result never lies closer than 10° to an axis.
14. Too poor: coins and balls unchanged, `lastSummonResult` = 'too-poor', "Need <price>" shown in `layout.messageRect` above the button for 1.0 s (± 0.15 s), `audio.played.denied` + 1. At 300 balls: 'max' and "Max balls".
15. Holding Summon for 2.0 s with enough coins for 50 balls buys 11–13 balls (press + repeats at 0.4 s, then every 0.15 s); after release no more are bought; sliding the pointer off the button stops the repeats.
16. Selecting the Heavy chip, then Summon, buys a heavy ball at the heavy price; chips never buy anything.

Levels and save
17. Fresh start: `level` 0, `levelId` 'p0', `tier` 1, the bar shows "0% · Level 0" (no tier text).
18. Clearing level 0 (e.g. `?level=0&balls=40&nosave=1`): coins + exactly 0.5 × total max HP × coin multiplier once; banner "Level 0 cleared!" for 2.5 s game time (± 1 step); then `level` 1, `levelId` 'p2', `tier` 1, `pixelsLeft` = `pixelsTotal`, ball counts, coins (apart from earnings) and tree unchanged, every ball at the new start-cell centre with ball i at i × 137.508° (clamped), `camera.mode` = 'intro', `saves` + 1.
19. Clearing level 1 leads to level 2 (`p1`) at tier 1; clearing level 2 rebuilds `p1` at tier 2 and the bar shows "… · Level 2 · Tier 2".
20. After a reload mid level 1: `level`, `tier`, every `pixelHp`, coins, balls, tree, bomb cooldown and `settings.sound` match the last save, the saved JSON has `v` = 2 with every field listed in "Save v2", and the camera starts in `auto` at the auto target with no intro.
21. Unit tests: a v1 save on `p1` tier 3 loads as level 2, tier 3, same HP array, coins, balls, tree and stats, Sound on, bomb cooldown 0; a v1 save with 0 pixels left loads as level 2 at tier 4; a v2 save with `level` 7 is clamped to 2; a v2 save whose picture id does not match its level rebuilds that level's picture at tier 1 (levels 0–1); a v2 save with `v` = 99 is backed up as before.
22. Settings → Reset progress → Delete gives the fresh state of criterion 17 with the intro, and keeps the Sound setting.
23. `?level=2&tier=3` starts on the gift at tier 3 with full HP.

Bomb
24. Before `bombUnlock` there is no Bomb button (`layout.buttons.bomb` null) and the tree shows Bomb locked with "Needs Power"; after buying it (cost 400) the button appears in row B right of Summon, both at least 96 × 64 CSS px at 360 px width, and `bomb.state` = 'ready'. Buying the Bomb nodes deducts exactly their costs (Blast Power 700, 1260; Recharge 1000, 2200; Blast Radius 1500, 3900) and updates `derived` in the same frame.
25. Tapping Bomb when ready: `bomb.state` = 'flying', `bomb.launched` + 1, the bomb starts at the start-cell centre with the Summon direction for n = previous `bombsLaunched`; `balls` does not change and coins do not drop.
26. Unit tests of the explosion: a bomb meeting a live pixel explodes in that sub-step and is removed; exactly the live pixel cells whose centres lie within `bombRadius` of the explosion centre, plus the blocking cell(s), lose min(bombDamage, HP) once each; coins = sum of removed HP + break bonuses, × coin multiplier; the frame and empty cells are untouched; a bomb in an empty frame bounces with mirror rules and fizzles after 8.0 s game time (± 1 step); an explosion that breaks the last pixel triggers the normal clear.
27. With Power 2 and Blast Power 0, `derived.bombDamage` = 10 and `derived.bombRadius` = 1.6; with Blast Power 2 and Blast Radius 3, 15 and 2.8; with Recharge 2, `derived.bombCooldown` = 20.25 s.
28. After an explosion `bomb.state` = 'cooling'; the button shows the fill bar and `ceil(cooldownLeft)` + "s"; tapping it then changes nothing in the game and plays the denied sound with "Ready in Ns"; after 25 s game time (± 1 step) `bomb.state` = 'ready'. While paused the cooldown does not change; while the tree is open it keeps running. The explosion ring is visible for 0.25 s game time.
29. `?autoplay=1&speed=16&seed=1&nosave=1&bomb=1` launches a bomb every time it becomes ready while pixels are left (`bomb.launched` keeps increasing, no console errors) and reaches level 2 within 90 s real time.

Sound
30. Before any input `audio.state` = 'locked'; after the first tap anywhere it is 'running'. With `window.AudioContext` and `webkitAudioContext` deleted before load, `audio.state` = 'unsupported' and criteria 12 and 18 still pass with no console errors.
31. Each trigger increases its `audio.played` counter: summon, bomb launch, explosion, tree purchase, level clear, chip tap (click), failed Summon (denied), a ball hit and a pixel break.
32. With `?seed=1&balls=300&speed=4&nosave=1` for 5 s real time: `audio.voices` never exceeds 12 (sampled every frame), hit sounds start at most 21 times per second and break sounds at most 29 per second (from the `played` counters), and `audio.dropped` > 0.
33. Settings → Sound Off: `audio.state` = 'off' and no `played` counter increases for 5 s of play; the setting is saved and still Off after reload; On resumes sounds. While paused or with the page hidden `audio.state` = 'suspended'; after Resume / visible it is 'running' again.

Simulator
34. `npm run sim` starts at level 0, runs the summon bot (with Bomb) and the lazy scenario, prints the metrics listed above and PASS/FAIL for P1–P7 from GAME_DESIGN.md, and finishes in under 2 minutes. (The game designer then tunes `balance.ts` until all pass.)

## Decisions to record in docs/decisions.md (lead)

- Camera zoom is quantised to whole-number cell sizes; no manual panning; the player can zoom out from the auto view but not in past it.
- A 1-second whole-picture intro before each dive-in (can be turned off with one number).
- Play-area taps do nothing; Summon aims at the fullest of up to 3 direction sectors with a golden-ratio spread.
- Hold-to-repeat on Summon now (0.4 s, then every 0.15 s), pulled forward from phase 3.
- Level order p0 → p2 → p1; v1 saves land on the gift; Reset keeps the Sound setting.
- Bomb is an active skill with a cooldown (not a ball, not bought per use, no respawn), one in flight at a time.
- Sound: synthesized, pre-rendered buffers, hit/break voice cap 12, no randomness from the game Rng.
