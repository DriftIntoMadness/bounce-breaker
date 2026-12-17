# Game design

Source of truth for what the game is. Exact numbers and acceptance criteria live in `docs/specs/phase2-core.md` and `docs/specs/phase2b-camera-summon-levels-sound.md` (camera, Summon button, levels, Bomb, sound); all tunable numbers live in `src/config/balance.ts`.

Changed 2026-12-17 after the owner's first playtest: rounds, ball HP and the flat upgrade shop were removed. You now buy balls and keep them forever; all upgrades live on one skill tree.

Changed 2026-12-17 after the owner's phase 2 playtest (phase 2b): each level starts zoomed in and zooms out as it breaks open; a Summon button replaces tap-to-aim; levels 0 (tutorial), 1 and 2 (the gift); a Bomb active skill; synthesized sound.

## Core idea

A pixel-art picture is a grid of square "pixels" (cells) inside a frame. One empty cell near the middle is the start cell. **The Summon button buys a new ball** with coins. The ball shoots out of the start cell toward the part of the picture with the most pixels left and then bounces forever: straight lines, constant speed, mirror bounces off the frame and off pixels. Balls never die. Each hit damages a pixel; broken pixels pay coins and open space, so the balls carve the picture apart from the middle outward. The camera starts zoomed in on the start cell, so you see only a few pixels around it, and zooms out as the hole grows; you can pinch out to see the whole picture.

The incremental loop: coins buy more balls (each one costs more than the last) and skill-tree upgrades that make every ball of a type stronger. Tree branches unlock new ball classes (heavy, explosive, bouncy, and more). The screen gets fuller and the ricochets get wilder the longer you play. The game also progresses if you only watch: the balls you own keep earning.

When the picture is completely destroyed, the level is cleared: you get a bonus, and the next level's picture is built (after the last level, the last picture again at a harder tier). Your balls, coins and upgrades stay.

## Physics ("literal corner physics")

- Physics runs in grid units (1 unit = 1 cell), never in screen pixels. Rendering converts to pixels. Resizing, rotating or zooming never changes the physics state.
- Fixed timestep at 120 Hz. Sub-steps so a ball never moves more than 0.25 cell per sub-step: no tunnelling at any speed.
- A ball moves in a straight line at a constant speed. No friction, no gravity, no slowdown, no random wobble.
- For collisions a ball is an axis-aligned square (half-size 0.25 cell for the basic ball). It is drawn as a circle. Because the walls are all horizontal or vertical, this makes every bounce an exact mirror: hitting a vertical wall flips the horizontal velocity, hitting a horizontal wall flips the vertical velocity. Angle in = angle out.
- Corners: if moving on both axes would collide but neither axis alone does (the ball hits a corner exactly), both velocity components flip and the ball goes straight back the way it came.
- Every solid cell that blocks a move is hit once by that contact. A ball is always pushed back out of contact, so one contact can never hit twice.
- Balls do not collide with each other. They pass through each other.
- The frame around the grid is indestructible and costs nothing to bounce off.

### Anti-stuck (deterministic)

Pure mirror physics with straight launches can loop forever on the frame. Two deterministic rules prevent that, with no randomness:

1. **Launch angle clamp**: a launch direction is never closer than 10° to horizontal or vertical. A direction that points closer gets snapped to exactly 10° from that axis. Because mirror bounces only flip signs, the angle from the axes stays the same for the ball's whole life.
2. **Stall nudge**: each ball counts its bounces since it last damaged a pixel. After 12 such bounces, the next bounce also turns the ball's angle (measured from horizontal, 10° to 80°) by +7°; if that passes 80°, it wraps around by subtracting 70°. The counter resets after a nudge and whenever the ball damages a pixel. This breaks repeating loops and helps balls find the last pixels.

### Regroup

When the balls must be placed again (a new level or tier is built, or the game is loaded), every ball moves to the centre of the start cell. Ball number i (0-based, in purchase order) gets the direction i × 137.508° (the "golden angle"), then the 10° clamp. Result: a fountain of balls bursting out evenly in all directions. Deterministic and the same every time.

## Camera

- Cells are always drawn at a whole number of device pixels, so zoom levels are whole-number cell sizes and the pixel art stays crisp. The game logic never depends on the camera; balls outside the view keep playing.
- **Level start**: the whole new picture shows for 1 second, then the camera dives in so that 7 cells fit across the screen: the start cell plus 3 cells on each side.
- **Auto zoom-out**: the view fits the rectangle around everything broken so far (plus 3 cells of margin), eased over about a second. It only zooms out during a level, never back in by itself, and stops when the whole picture with its frame fits. At every clear you see the whole frame.
- **Manual zoom**: pinch (or mouse wheel) to zoom out from the auto view and back in to it, never closer. A "Show all" button jumps to the whole picture; it then reads "Follow" and returns to the auto view. When the auto view zooms out past the player's own zoom, auto takes over again by itself. No panning: the view centres on the broken area.
- Tapping the picture does nothing (so pinching can never buy by accident).

## Levels

- Levels in order: **level 0** = a tiny tutorial picture (about 10 × 12, HP 1–2, cleared in under a minute), **level 1** = a medium picture (about 20 × 26), **level 2** = the gift box (28 × 36). Clearing a level loads the next one at tier 1; balls regroup at the new start cell.
- After the last level, its picture repeats at tier 2, 3, 4, … so the loop never dead-ends. Later phases add more levels (about 10 pictures in phase 4); the repeat rule always applies to the last one.
- The HUD shows "Level N" (and the tier only on the last level).

## Pictures

- Each picture is a W × H grid defined in code: a palette (one character per colour, with a base HP) plus rows of characters. `.` = empty, `S` = the start cell (exactly one, always empty). Exact format: `docs/specs/phase2-core.md`.
- All art is original: simple generic subjects (heart, mushroom, potion, rocket, cat face, crown, planet, treasure chest). No copyrighted characters or logos.
- Cells are drawn at a whole-number pixel size chosen by the camera, `imageSmoothingEnabled = false`, `devicePixelRatio` handled. Grids up to 40 × 48.
- Each palette colour has a base HP. Darker and outline colours are harder. The pixels right around the start cell (the 7 × 7 start view) should be soft (HP 1) so the first ball breaks things immediately and the zoom-out starts at once.
- Pixel HP at a tier = base HP × tier^2.75 (tier 1 = ×1, tier 2 ≈ ×6.7, tier 3 ≈ ×20.5, tier 4 ≈ ×45.3, tier 8 ≈ ×304; not whole numbers, HP is never shown).

## Balls

- **Buying**: the big **Summon** button at the bottom buys one ball of the selected class if you can afford it; holding it repeats (after 0.4 s, every 0.15 s). The ball spawns at the centre of the start cell. The first basic ball is free.
- **Summon direction**: toward where most of the unbroken picture is. The area around the start cell is split into 16 direction sectors; summons cycle through the (up to 3) fullest sectors, each with a small golden-ratio offset, then the 10° clamp. So balls fan out toward the remaining picture and every ball gets a slightly different angle. Deterministic, no randomness.
- **Price**: each class has its own price curve: price = base × growth^(balls of that class owned), with the free first basic ball not counted. Ball discounts from the tree multiply in.
- **Can't afford**: Summon does nothing to the game but shows "Need <price>" above the button, so you learn what the next ball costs.
- **Maximum**: 300 balls in total (all classes together), for performance on phones. At the maximum the price shows "MAX". Later phases add ways to keep growing past it (stronger classes, merging).
- **"Stronger each"**: there are no individually levelled balls. All balls of one class share the same stats. Buying an upgrade instantly makes every ball of that class stronger, including the ones you already own and the ones you buy later. Trunk upgrades (Power, Speed, Coin Value) apply to all classes.
- **Damage**: a basic ball deals Power damage (Power starts at 1). Other classes multiply Power by their own factor.
- **Classes** (each unlocked on the skill tree; you choose which class Summon buys with the chips in the HUD):

| Class | Idea | Phase |
|---|---|---|
| Basic | White ball. Power damage, normal speed. | 2 (first build) |
| Heavy | Bigger, darker, 25% slower, 3× damage. **Plows through**: if its hit breaks the pixel, it keeps going straight instead of bouncing. Carves long straight tunnels. | 2 (first build) |
| Explosive | Every hit also deals 50% damage to the 8 neighbouring pixels. (The owner's "explosive dot" became the Bomb skill below instead; this ball class may never be needed.) | later, maybe |
| Bouncy | Small and fast (1.6× speed). Each frame bounce stores +1 damage charge (up to 10); the next pixel hit spends all charges. Rewards open, late-picture space. | later |
| Splitter | 10% chance on a break to spawn a mini-ball that lives 5 seconds (does not count toward the max). Chain reactions. | later |
| Midas | Half damage, but 3× coins from everything it hits. The money ball. | later |
| Spark | Each hit zaps the nearest other pixel within 3 cells for 50% damage. | later |

Why Heavy first: one small rule (skip the bounce when the hit breaks the pixel), readable without any particles or sound (you can see straight tunnels through the art), and it gives an early "wow" moment: at tier 1 a heavy ball breaks every pixel in one hit and drills straight lines through the whole picture. The owner named it first.

## Bomb (active skill, phase 2b)

- Unlocked on the tree (Bomb node, after Power 1). A **Bomb** button appears next to Summon. It is not a ball: it costs nothing per use and does not count toward the 300 maximum.
- Tap it when ready: one orange explosive dot flies from the start cell in the Summon direction. It bounces off the frame like a ball, and on its first contact with any pixel it explodes: every pixel whose centre is within the blast radius (1.6 cells at first) takes bomb damage (Power × 5, more with Blast Power), coins as normal. The dot is then gone for good.
- The button then recharges: 25 s of game time at first (shown as a fill bar and seconds left). One bomb at a time. A bomb that touches no pixel within 8 s fizzles and the recharge starts.
- Upgrades: Blast Power (+25% bomb damage), Blast Radius (+0.4 cells, up to 3.6), Recharge (×0.9 cooldown).
- Why: an active "press it when ready" moment between summons, a big visible chunk blown out of the picture (a wow every 25 s), and something to come back to on a short session. It arrives during level 1, before Heavy.

## Skill tree

All upgrades live on one tree. It replaces the shop.

- **Nodes**: each node has a level (0 = not bought), a maximum level (1 for unlocks), a base cost and a growth. The cost of the next level = base × growth^(current level), rounded.
- **Prerequisites**: a node can be bought once its parent node has level 1 or more. Locked nodes are visible but greyed out, with the requirement shown.
- **Root**: the "Ball" node at the bottom is always owned and free. Three branches grow up from it.
- Effects apply instantly to all matching balls.

Phase 2 built 6 buyable nodes plus the root; phase 2b adds the 4 Bomb nodes. Numbers are starting values in `src/config/balance.ts`:

| Node | Branch | Effect per level | Base cost | Growth | Max level | Needs |
|---|---|---|---|---|---|---|
| Ball (root) | – | – | owned | – | – | – |
| Power | Power | +1 damage (Power) for all balls | 175 | 1.75 | 100 | Ball |
| Heavy Balls | Power | Unlocks the Heavy class | 1,000 | – | 1 | Power 1 |
| Heavy Impact | Power | +10% Heavy damage | 1,600 | 1.85 | 100 | Heavy Balls |
| Speed | Speed | +6% speed for all balls | 200 | 1.8 | 15 | Ball |
| Coin Value | Coins | +10% coins from everything | 300 | 1.7 | 100 | Ball |
| Bulk Discount | Coins | All ball prices ×0.95 | 1,200 | 2.5 | 10 | Coin Value 1 |
| Bomb | Power | Unlocks the Bomb skill | 400 | – | 1 | Power 1 |
| Blast Power | Power | +25% bomb damage | 700 | 1.8 | 100 | Bomb |
| Blast Radius | Power | +0.4 cells blast radius | 1,500 | 2.6 | 5 | Blast Power 1 |
| Recharge | Power | Bomb recharge ×0.9 | 1,000 | 2.2 | 10 | Bomb |

Full intended tree for later phases (names are placeholders for the writer):

- **Power branch**: Power → Heavy Balls → Heavy Impact, Wide Load (Heavy size +), Momentum (Heavy keeps plowing through up to N surviving hits). Power → Bomb → Blast Power → Blast Radius; Bomb → Recharge. Power → Crit (chance for 3× damage, any class).
- **Speed branch**: Speed → Bouncy Balls → Rubber (+max charges), Spring (+Bouncy speed). Speed → Splitter Balls → Split Chance, Mini Lifetime.
- **Coins branch**: Coin Value → Bulk Discount → Midas Balls → Midas Touch. Coin Value → Lucky (more gold pixels) → Spark Balls → Chain Length.
- **Later meta nodes**: Auto-buyer (buys the cheapest ball every N seconds), Offline Earnings, Clear Bonus +, Start Burst (pictures start with one pixel ring pre-broken).

Rule for future classes: every class gets one unlock node and 1–3 nodes that make only that class stronger, and the unlock is placed deep enough that it arrives roughly every 10–20 minutes of play.

## Coins and economy

- A hit removes min(damage, HP left) from the pixel. You get 1 coin per HP removed (no coins for overkill), plus a break bonus equal to the pixel's max HP when it breaks. Everything is multiplied by the Coin Value multiplier.
- Level clear bonus: 50% of the picture's total max HP at that tier, × Coin Value (the fraction is set per level in `balance.ts`).
- Collapse: once 10% or fewer of a picture's pixels are left, every remaining pixel loses 25% of its max HP per second (paying coins as normal) and blinks. The last pixels can never take forever to find. This is not a physics change; the balls still move by pure mirror rules.
- Costs grow exponentially. Numbers show with short suffixes once they get big (12.3K, 4.56M, 7.89B, 1.23T, then 1.23e15).
- No offline earnings in the first build: the game simply stops while closed and continues where it was. Offline earnings are a later tree node.

## Level clear and tiers

- When the last pixel breaks: the clear bonus is paid, a "Level N cleared!" banner shows for 2.5 seconds while the balls keep bouncing in the empty frame (the camera is zoomed out to the whole frame), then the next level's picture is built (or, on the last level, the same picture one tier higher), all balls regroup at its start cell (the fountain) and the camera plays the intro: whole picture for 1 s, then the dive in. You keep all balls, coins, upgrades and the Bomb recharge.
- Levels 0 and 1 are always tier 1. The last level repeats at tier 2, 3, 4, … How more levels slot in (phase 4) is decided then.

## Special pixels (phase 4)

- **Ball pixel** (3–5 per picture, small white ring): breaking it gives you one free ball of the basic class for keeps. It counts toward the maximum and raises the next ball price like a bought one.
- **Gold pixel** (rare, shimmering): 10× coins.
- **Bomb pixel** (from picture 4): when broken, deals the breaking ball's damage to all 8 neighbours.

They are marked in an optional `specials` layer of the picture data (format in the phase 2 spec). The first build does not use them.

## Pacing targets (`npm run sim` must verify these)

`npm run sim` plays the real game logic headless with a bot, for seeds 1 to 5, starting at level 0, and prints a table with one PASS/FAIL per target. Every 0.5 seconds of game time the bot first launches the Bomb if it is ready, then buys the single cheapest affordable thing (next ball of any unlocked class via Summon, or the next level of any available tree node). It does nothing else when nothing is affordable. The sim also runs a **lazy** scenario: one summon (the free ball) and nothing else. All times are game time from a fresh start.

Targets from phase 2b (levels). Not yet measured: the 2026-12-17 phase 2 results (single picture) are kept below for reference until the build exists and the designer retunes.

| # | Target |
|---|---|
| P1 | Level 0 (tutorial): second ball bought by 0:15; level 0 cleared between 0:25 and 0:55; lazy run (free ball only) clears level 0 by 1:30 |
| P2 | Level 1 takes 1:30 to 3:00 from its start to its clear; at least 10 balls owned at 3:00 |
| P3 | Bomb unlocked between 1:00 and 3:00; Heavy Balls unlocked between 2:30 and 5:30 |
| P4 | Level 2 (gift, tier 1) takes 2:00 to 4:00; the first gift clear happens between 4:00 and 7:00 |
| P5 | Longest wait with nothing affordable: at most 20 s during level 0, at most 45 s in minutes 0–10, at most 120 s in minutes 10–30 |
| P6 | The last 5% of pixels take at most 15% of that level's or tier's time (levels 0 and 1, gift tiers 1–5) |
| P7 | Gift tier 2 takes at least 90 s; tiers 3–8 each take 0.7× to 1.6× the previous tier; no tier up to 8 takes more than 10 minutes |

Phase 2 reference (gift only, from a fresh start, seeds 1–5): second ball 5–8 s, 13–15 balls at 3:00, Heavy at 3:45–4:06, tier 1 cleared 4:11–4:45, waits 22–33 s / 74–102 s, last 5% 0–1%, tier 2 2:08–2:37, steps 1.04–1.57×, tier 8 7:44–8:05.

A 5-minute bus session should contain: the first ball within 2 seconds of the dive-in, the tutorial cleared with its fountain before the minute is up, about 10 balls ricocheting through level 1 by minute 2–3, the first Bomb blowing a hole around minute 2, level 1 cleared around minute 3–4, and Heavy balls drilling tunnels through the gift around minute 4–5 (a heavy ball breaks every tier-1 pixel in one hit; from tier 3 on it only drills the softest pixels).

## Feel and juice (phase 3)

- Hit: pixel flashes white (phase 2 already has this), small particle puff in its colour.
- Break: burst of 8 to 16 square particles in the pixel's colour with a bit of gravity, small screen shake (capped, toggle in settings), short haptic tick, "pop" sound.
- Damage shown as darkening (phase 2 has simple darkening) plus crack overlay stages.
- Ball: short glowing trail, slight squash on bounce. Heavy: dust when it plows.
- Buying a ball: spawn flash at the start cell, coin counter ticks down, rising "plink" pitch on quick repeated buys.
- Combo: breaks within 0.5 s of each other build a combo counter with a small coin bonus, rising sound pitch, popping text ("x5!").
- Floating "+coins" numbers that fly toward the coin counter (capped and merged when hundreds of balls are hitting).
- Picture clear: fireworks in the picture's colours, the finished picture shown whole, bonus counter ticking up, then the fountain.
- Tree: affordable nodes glow and pulse, short purchase animation and sound.
- Hold-to-buy on Summon and the basic sounds are already in phase 2b (see "Sound"). Phase 3 adds haptics and screen-shake settings and richer sounds for the effects above.
- 60 fps on a mid-range Android phone with 300 balls: draw the grid to an offscreen canvas and redraw only changed cells, draw balls from pre-rendered sprites, cap particles at about 600, no allocations in the game loop.

## Sound (phase 2b)

- All sounds synthesized with the Web Audio API (no audio files), pre-rendered once into buffers. Audio starts on the first touch (mobile autoplay rules); if the browser has no Web Audio the game runs silently.
- Sounds: hit tick, pixel break pop, summon (pitch rises on quick repeated summons), bomb launch, explosion boom, tree purchase chime, level clear arpeggio, UI click, denied buzz. Recipes and limits: phase 2b spec.
- Hundreds of balls must not become noise: at most 12 hit/break sounds at once, and a minimum gap per sound (hits at most about 20 per second, breaks about 28 per second). Slight pitch variation comes from a fixed golden-ratio sequence, not from randomness.
- Settings: Sound On/Off, saved, default On. Pause and a hidden page mute everything.

## Save

- All progress is one JSON object (version 2 since phase 2b): save version, saved-at time, coins, current level, picture id + tier + every pixel's HP, ball counts per class, selected class, tree levels, Bomb recharge left, lifetime stats (pixels broken, coins earned, pictures cleared, balls bought, bombs launched, play time, taps), settings (sound). Versioned with migrations, so updates never wipe progress: a version 1 save (always on the gift) becomes level 2 with everything kept. Ball positions and a bomb in flight are not saved: on load the balls regroup (the fountain) and the Bomb is ready.
- Read and write it only through a `SaveStore` interface. Phase 2: `LocalSaveStore` on `localStorage`, key `bounce-breaker:save` (namespaced, because all of the account's GitHub Pages sites share one origin). Phase 5: Capacitor Preferences behind the same interface. Phase 6: Play Games cloud save behind the same interface.
- The web version and the Android app are different origins, so their saves are separate. Cloud save (phase 6) is the bridge; no manual export in the first build.
- Autosave: within 1 second after any purchase, every 10 seconds, on picture clear, and when the page or app goes to the background.
- A broken or too-new save is never silently destroyed: it is copied to a backup key first, then the game starts fresh.
- Settings has "Reset progress" behind a confirmation. Reset starts again at level 0 and keeps the Sound setting.

## Screens

- **Game**: picture with frame in the play area, zoomed by the camera; "Show all" / "Follow" zoom button in the play area's top-right corner. Top bar: coins, progress bar with % and "Level N" (plus tier on the last level), pause button. Bottom bar, two rows: ball selector chips (class, count, next price) and the skill tree button (with a dot when something is affordable); below them the big Summon button (with the selected class's price) and, once unlocked, the Bomb button with its recharge bar. Hint "Tap Summon!" until the first ball. The game keeps running while the tree is open.
- **Skill tree**: full-screen, scrollable, nodes with lines between them; tapping a node opens a panel with name, effect now → next, cost and a Buy button.
- **Pause**: Resume, Settings. Game time stops.
- **Settings**: Sound On/Off, Reset progress (with confirmation), build info. Later: haptics, screen shake.
- Picture clear is a banner on the game screen, not a separate screen.
- The HUD stays inside the safe areas on all four sides (notches, rounded corners, gesture bar).

## Not in the first build (later ideas)

Offline earnings, auto-buyer, more pictures (beyond levels 0–2) and classes, special pixels, juice, prestige, stats screen, gallery of finished pictures, daily bonus. Monetization is decided in phase 6 and must keep the game fully playable without paying.
