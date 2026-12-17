# Game design

Source of truth for what the game is. Exact first-build numbers and acceptance criteria live in `docs/specs/phase2-core.md`; all tunable numbers live in `src/config/balance.ts`.

Changed 2026-12-17 after the owner's first playtest: rounds, ball HP and the flat upgrade shop were removed. You now buy balls with taps and keep them forever; all upgrades live on one skill tree.

## Core idea

A pixel-art picture fills the screen as a grid of square "pixels" (cells) inside a frame. One empty cell near the middle is the start cell. **Every tap buys a new ball** with coins. The ball shoots out of the start cell toward the point you tapped and then bounces forever: straight lines, constant speed, mirror bounces off the frame and off pixels. Balls never die. Each hit damages a pixel; broken pixels pay coins and open space, so the balls carve the picture apart from the middle outward.

The incremental loop: coins buy more balls (each one costs more than the last) and skill-tree upgrades that make every ball of a type stronger. Tree branches unlock new ball classes (heavy, explosive, bouncy, and more). The screen gets fuller and the ricochets get wilder the longer you play. The game also progresses if you only watch: the balls you own keep earning.

When the picture is completely destroyed, it is cleared: you get a bonus, and the next picture (or, while only one exists, the same picture at a harder tier) is built. Your balls stay.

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

1. **Launch angle clamp**: a launch direction is never closer than 10° to horizontal or vertical. A tap that points closer gets snapped to exactly 10° from that axis. Because mirror bounces only flip signs, the angle from the axes stays the same for the ball's whole life.
2. **Stall nudge**: each ball counts its bounces since it last damaged a pixel. After 12 such bounces, the next bounce also turns the ball's angle (measured from horizontal, 10° to 80°) by +7°; if that passes 80°, it wraps around by subtracting 70°. The counter resets after a nudge and whenever the ball damages a pixel. This breaks repeating loops and helps balls find the last pixels.

### Regroup

When the balls must be placed again (a picture tier is rebuilt, or the game is loaded), every ball moves to the centre of the start cell. Ball number i (0-based, in purchase order) gets the direction i × 137.508° (the "golden angle"), then the 10° clamp. Result: a fountain of balls bursting out evenly in all directions. Deterministic and the same every time.

## Pictures

- Each picture is a W × H grid defined in code: a palette (one character per colour, with a base HP) plus rows of characters. `.` = empty, `S` = the start cell (exactly one, always empty). Exact format: `docs/specs/phase2-core.md`.
- All art is original: simple generic subjects (heart, mushroom, potion, rocket, cat face, crown, planet, treasure chest). No copyrighted characters or logos.
- Cells are drawn at a whole-number pixel size that fits the screen, `imageSmoothingEnabled = false`, `devicePixelRatio` handled. Grids up to 40 × 48.
- Each palette colour has a base HP. Darker and outline colours are harder. The pixels right around the start cell should be soft (HP 1) so the first ball breaks things immediately.
- Pixel HP at a tier = base HP × tier^2.75 (tier 1 = ×1, tier 2 ≈ ×6.7, tier 3 ≈ ×20.5, tier 4 ≈ ×45.3, tier 8 ≈ ×304; not whole numbers, HP is never shown).

## Balls

- **Buying**: a tap on the play area buys one ball of the selected class if you can afford it. The ball spawns at the centre of the start cell and flies toward the tap point. The first basic ball is free.
- **Price**: each class has its own price curve: price = base × growth^(balls of that class owned), with the free first basic ball not counted. Ball discounts from the tree multiply in.
- **Can't afford**: the tap does nothing to the game but shows "Need <price>" where you tapped, so you learn what the next ball costs.
- **Maximum**: 300 balls in total (all classes together), for performance on phones. At the maximum the price shows "MAX". Later phases add ways to keep growing past it (stronger classes, merging).
- **"Stronger each"**: there are no individually levelled balls. All balls of one class share the same stats. Buying an upgrade instantly makes every ball of that class stronger, including the ones you already own and the ones you buy later. Trunk upgrades (Power, Speed, Coin Value) apply to all classes.
- **Damage**: a basic ball deals Power damage (Power starts at 1). Other classes multiply Power by their own factor.
- **Classes** (each unlocked on the skill tree; you choose which class a tap buys with a selector in the HUD):

| Class | Idea | Phase |
|---|---|---|
| Basic | White ball. Power damage, normal speed. | 2 (first build) |
| Heavy | Bigger, darker, 25% slower, 3× damage. **Plows through**: if its hit breaks the pixel, it keeps going straight instead of bouncing. Carves long straight tunnels. | 2 (first build) |
| Explosive | Every hit also deals 50% damage to the 8 neighbouring pixels. | later |
| Bouncy | Small and fast (1.6× speed). Each frame bounce stores +1 damage charge (up to 10); the next pixel hit spends all charges. Rewards open, late-picture space. | later |
| Splitter | 10% chance on a break to spawn a mini-ball that lives 5 seconds (does not count toward the max). Chain reactions. | later |
| Midas | Half damage, but 3× coins from everything it hits. The money ball. | later |
| Spark | Each hit zaps the nearest other pixel within 3 cells for 50% damage. | later |

Why Heavy first: one small rule (skip the bounce when the hit breaks the pixel), readable without any particles or sound (you can see straight tunnels through the art), and it gives an early "wow" moment: at tier 1 a heavy ball breaks every pixel in one hit and drills straight lines through the whole picture. The owner named it first. Explosive needs particles and sound to feel good (phase 3) and overlaps with bomb pixels.

## Skill tree

All upgrades live on one tree. It replaces the shop.

- **Nodes**: each node has a level (0 = not bought), a maximum level (1 for unlocks), a base cost and a growth. The cost of the next level = base × growth^(current level), rounded.
- **Prerequisites**: a node can be bought once its parent node has level 1 or more. Locked nodes are visible but greyed out, with the requirement shown.
- **Root**: the "Ball" node at the bottom is always owned and free. Three branches grow up from it.
- Effects apply instantly to all matching balls.

First build (phase 2), 6 buyable nodes plus the root. Numbers are starting values in `src/config/balance.ts`:

| Node | Branch | Effect per level | Base cost | Growth | Max level | Needs |
|---|---|---|---|---|---|---|
| Ball (root) | – | – | owned | – | – | – |
| Power | Power | +1 damage (Power) for all balls | 175 | 1.75 | 100 | Ball |
| Heavy Balls | Power | Unlocks the Heavy class | 1,000 | – | 1 | Power 1 |
| Heavy Impact | Power | +10% Heavy damage | 1,600 | 1.85 | 100 | Heavy Balls |
| Speed | Speed | +6% speed for all balls | 200 | 1.8 | 15 | Ball |
| Coin Value | Coins | +10% coins from everything | 300 | 1.7 | 100 | Ball |
| Bulk Discount | Coins | All ball prices ×0.95 | 1,200 | 2.5 | 10 | Coin Value 1 |

Full intended tree for later phases (names are placeholders for the writer):

- **Power branch**: Power → Heavy Balls → Heavy Impact, Wide Load (Heavy size +), Momentum (Heavy keeps plowing through up to N surviving hits). Power → Crit (chance for 3× damage, any class) → Explosive Balls → Blast Power, Blast Radius (3×3 → 5×5).
- **Speed branch**: Speed → Bouncy Balls → Rubber (+max charges), Spring (+Bouncy speed). Speed → Splitter Balls → Split Chance, Mini Lifetime.
- **Coins branch**: Coin Value → Bulk Discount → Midas Balls → Midas Touch. Coin Value → Lucky (more gold pixels) → Spark Balls → Chain Length.
- **Later meta nodes**: Auto-buyer (buys the cheapest ball every N seconds), Offline Earnings, Clear Bonus +, Start Burst (pictures start with one pixel ring pre-broken).

Rule for future classes: every class gets one unlock node and 1–3 nodes that make only that class stronger, and the unlock is placed deep enough that it arrives roughly every 10–20 minutes of play.

## Coins and economy

- A hit removes min(damage, HP left) from the pixel. You get 1 coin per HP removed (no coins for overkill), plus a break bonus equal to the pixel's max HP when it breaks. Everything is multiplied by the Coin Value multiplier.
- Picture clear bonus: 50% of the picture's total max HP at that tier, × Coin Value.
- Collapse: once 10% or fewer of a picture's pixels are left, every remaining pixel loses 25% of its max HP per second (paying coins as normal) and blinks. The last pixels can never take forever to find. This is not a physics change; the balls still move by pure mirror rules.
- Costs grow exponentially. Numbers show with short suffixes once they get big (12.3K, 4.56M, 7.89B, 1.23T, then 1.23e15).
- No offline earnings in the first build: the game simply stops while closed and continues where it was. Offline earnings are a later tree node.

## Picture clear and tiers

- When the last pixel breaks: the clear bonus is paid, a "Picture cleared!" banner shows for 2.5 seconds while the balls keep bouncing in the empty frame, then the picture is rebuilt one tier higher and all balls regroup at the start cell (the fountain). You keep all balls, coins and upgrades.
- While only one picture exists (phase 2), it repeats forever at tier 2, 3, 4, … so the loop never dead-ends. From phase 4 there are 10 pictures: clearing picture N at tier T moves to picture N+1; after the last picture, it loops back to picture 1 at the next tier.

## Special pixels (phase 4)

- **Ball pixel** (3–5 per picture, small white ring): breaking it gives you one free ball of the basic class for keeps. It counts toward the maximum and raises the next ball price like a bought one.
- **Gold pixel** (rare, shimmering): 10× coins.
- **Bomb pixel** (from picture 4): when broken, deals the breaking ball's damage to all 8 neighbours.

They are marked in an optional `specials` layer of the picture data (format in the phase 2 spec). The first build does not use them.

## Pacing targets (`npm run sim` must verify these)

`npm run sim` plays the real game logic headless with a bot, for seeds 1 to 5, and prints a table with one PASS/FAIL per target. The bot taps every 0.5 seconds of game time at a random point inside the picture rectangle; on each tap it buys the single cheapest affordable thing (next ball of any unlocked class, or the next level of any available tree node). It does nothing on a tap when nothing is affordable.

| # | Target | `npm run sim`, picture 1, seeds 1–5 (2026-12-17) |
|---|---|---|
| P1 | Second ball bought within 10 s of the first tap | 5–8 s |
| P2 | At least 10 balls owned at 3:00 | 13–15 |
| P3 | Heavy Balls unlocked between 2:00 and 5:00 | 3:45–4:06 (first heavy ball bought 4:10–4:45) |
| P4 | Picture 1, tier 1 cleared in 4 to 7 minutes | 4:11–4:45 |
| P5 | Longest wait with nothing affordable: at most 45 s in minutes 0–10, at most 120 s in minutes 10–30 | 22–33 s / 74–102 s |
| P6 | The last 5% of pixels take at most 15% of that tier's time (tiers 1–5) | 0–1% (collapse starts at 10% left) |
| P7 | Tier 2 takes at least 90 s; tiers 3–8 each take 0.7× to 1.6× the previous tier; no tier up to 8 takes more than 10 minutes | T2 2:08–2:37, steps 1.04–1.57×, T8 7:44–8:05 |

The results come from the real `npm run sim` with picture 1 (gift box, 811 pixels, 5,308 base HP). The same numbers also pass every target on seeds 6–45. A 5-minute bus session should contain: the first ball within a second, about 10 balls ricocheting by minute 1–2, Heavy Balls unlocked around minute 4 and the first heavy ball drilling tunnels around minute 4–5 (it breaks every tier-1 pixel in one hit; from tier 3 on it only drills the softest pixels), and the first picture clear with its fountain around minute 4–5.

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
- Optional quality-of-life: hold a finger down to keep buying balls (one every 0.2 s) toward the finger.
- All sounds synthesized with the Web Audio API (no audio files), with a cap on simultaneous sounds (hundreds of balls hit at once). Settings: sound, haptics, screen shake.
- 60 fps on a mid-range Android phone with 300 balls: draw the grid to an offscreen canvas and redraw only changed cells, draw balls from pre-rendered sprites, cap particles at about 600, no allocations in the game loop.

## Save

- All progress is one JSON object: save version, saved-at time, coins, picture id + tier + every pixel's HP, ball counts per class, selected class, tree levels, lifetime stats (pixels broken, coins earned, pictures cleared, balls bought, play time, taps), settings. Versioned with migrations, so updates never wipe progress. Ball positions are not saved: on load the balls regroup (the fountain).
- Read and write it only through a `SaveStore` interface. Phase 2: `LocalSaveStore` on `localStorage`, key `bounce-breaker:save` (namespaced, because all of the account's GitHub Pages sites share one origin). Phase 5: Capacitor Preferences behind the same interface. Phase 6: Play Games cloud save behind the same interface.
- The web version and the Android app are different origins, so their saves are separate. Cloud save (phase 6) is the bridge; no manual export in the first build.
- Autosave: within 1 second after any purchase, every 10 seconds, on picture clear, and when the page or app goes to the background.
- A broken or too-new save is never silently destroyed: it is copied to a backup key first, then the game starts fresh.
- Settings has "Reset progress" behind a confirmation.

## Screens

- **Game**: picture with frame in the middle. Top bar: coins, progress bar with % and tier, pause button. Bottom bar: ball selector chips (class, count, next price), skill tree button (with a dot when something is affordable). Hint "Tap to launch a ball" until the first ball. The game keeps running while the tree is open.
- **Skill tree**: full-screen, scrollable, nodes with lines between them; tapping a node opens a panel with name, effect now → next, cost and a Buy button.
- **Pause**: Resume, Settings. Game time stops.
- **Settings**: Reset progress (with confirmation), build info. Later: sound, haptics, screen shake.
- Picture clear is a banner on the game screen, not a separate screen.
- The HUD stays inside the safe areas on all four sides (notches, rounded corners, gesture bar).

## Not in the first build (later ideas)

Offline earnings, auto-buyer, hold-to-buy, more pictures and classes, special pixels, juice, prestige, stats screen, gallery of finished pictures, daily bonus. Monetization is decided in phase 6 and must keep the game fully playable without paying.
