# Game design

## Core idea

A pixel-art picture fills the screen as a grid of square "pixels" (cells). One cell near the middle is empty: that's where the ball starts. The player taps the screen and the ball launches from the start cell toward the tap point. It bounces around inside the picture. Every time it hits a pixel, that pixel loses HP equal to the ball's damage, and the ball loses 1 of its own HP. When a pixel reaches 0 HP it breaks, drops coins and opens space, so the ball carves its way outward from the middle. When the ball's HP hits 0 it shatters. When no balls are left, the round ends and the player spends coins on upgrades, then plays again with a stronger ball. Destroy every pixel to finish the picture and unlock the next one.

## Grid and level

- Each level is a W x H grid defined in code as a palette plus rows of characters (easy to author, no image files needed). `.` = empty cell, `S` = start cell. All art must be original: simple generic subjects (heart, mushroom, sword, potion, cherry, rocket, cat face, crown, planet, treasure chest). No copyrighted characters or logos.
- An indestructible frame surrounds the grid. Hitting the frame bounces the ball and costs the ball 1 HP like any bounce, so rounds always end.
- Each palette color has a base HP (darker or "harder" colors have more). Pixel HP = base HP x level multiplier. Level 1 pixels should have 1 to 4 HP so a 1-damage ball can break some on the first run.
- Damage on pixels persists between rounds: broken pixels stay broken and damaged pixels keep their damage until the level is finished. Keep this as one config flag (`PERSIST_LEVEL_DAMAGE`) in case the user wants a reset-every-round mode later.
- Scale cells to fit the screen width with a margin, integer pixel sizes, `imageSmoothingEnabled = false`, handle `devicePixelRatio`.

## Ball and physics

- Starting stats: damage 1, ball HP 8 bounces, speed about 6 cells per second, 1 ball per round.
- Fixed timestep (120 Hz) with sub-steps so the ball never moves more than a quarter of a cell per sub-step; no tunneling through pixels at high speed.
- Ball is a circle (radius about 0.3 cell) colliding with axis-aligned cells. Reflect the velocity on the axis of contact; handle corner hits. One contact = one hit (short per-cell cooldown so a single bounce can't hit twice).
- Add a tiny random angle jitter (about +/-2 degrees) on each bounce and enforce a minimum angle from horizontal and vertical, so the ball never gets stuck in a perfectly straight loop.
- Launch: press shows an aim line from the start cell to the finger; releasing fires. A quick tap fires immediately toward the tap. If the player has several balls, each tap launches the next one; show remaining balls in the HUD.

## Coins and economy

- Coins for every point of damage dealt, plus a bonus when a pixel breaks (its max HP). Multiplied by the coin multiplier upgrade.
- Level-clear bonus that grows with level number.
- Upgrade costs grow exponentially: cost = base x growth^level. Show numbers with short suffixes (1.2K, 3.4M) once they get big.

Upgrades (starting values, tune with the simulator):

| Upgrade | Effect per level | Base cost | Growth |
|---|---|---|---|
| Damage | +1 (later +15% once flat gains get small) | 10 | 1.5 |
| Ball HP | +2 bounces | 8 | 1.45 |
| Speed | +8% (cap so physics stays stable) | 15 | 1.6 |
| Extra ball | +1 ball per round | 100 | 3.0 |
| Coin multiplier | +10% | 50 | 1.7 |
| Crit chance (unlocks at level 3) | +3% chance for 3x damage | 200 | 1.8 |
| Pierce (unlocks at level 5) | chance that a breaking hit passes through without bouncing or costing ball HP | 500 | 2.0 |

## Special pixels

- Ball pixel (about 3% of cells, marked with a small glowing white ring): when broken, spawns an extra ball at that spot with a random direction and the player's current stats, for this round only. This is the main scaling mechanic: chain reactions of multiplying balls should feel great.
- Gold pixel (rare, shimmering): 10x coins.
- Bomb pixel (from level 4): when broken, deals the ball's damage to all 8 neighbours.

## Pacing targets (the balance simulator must verify these)

- First run: 10 to 20 seconds, earns enough for 1 or 2 upgrades.
- Level 1: cleared in roughly 6 to 12 runs (about 5 minutes).
- Each later level takes a bit longer than the previous one, never more than about 15 runs without at least one affordable upgrade.
- Write `npm run sim`: a headless script that plays the game with a simple bot (random aim, buys the cheapest useful upgrade) and prints runs per level, coins per run and time per level. Use it to tune numbers, and report the table to the user in plain language.

## Feel and juice

- Hit: pixel flashes white for a frame, small particle puff in its color.
- Break: burst of 8 to 16 square particles in the pixel's color with a bit of gravity, small screen shake (capped, toggle in settings), short haptic tick, satisfying "pop" sound.
- Damage shown as darkening plus crack overlay stages; HP numbers drawn on cells only when cells are large enough to read (toggle in settings).
- Ball: glowing trail, slight squash on bounce, flash and shatter particles when it dies.
- Combo: breaks within 0.5 s of each other build a combo counter with a coin multiplier, rising sound pitch per step, popping text ("x5!").
- Floating "+coins" numbers that fly toward the coin counter.
- Level clear: fireworks in the picture's colors, the finished picture shown whole, big bonus counter ticking up.
- Shop: big thumb-friendly buttons, affordable upgrades glow and pulse, short purchase animation and sound.
- Progress bar at the top: percentage of the picture destroyed.
- All sounds synthesized with the Web Audio API (no audio files). Settings: sound, haptics, screen shake, HP numbers.
- Target 60 fps on a mid-range Android phone: draw the grid to an offscreen canvas and redraw only changed cells, cap particles at about 600, avoid allocations in the game loop.

## Save

- All progress is one JSON object (save version, last-modified time, lifetime stats such as total pixels destroyed and total coins earned, upgrades, level state, settings). Versioned with migrations, so updates never wipe progress.
- Read and write it only through a `SaveStore` interface. Phase 2 implements `LocalSaveStore` (local storage in the browser, Capacitor Preferences in the app). Phase 6 adds the Play Games cloud save behind the same interface without touching game code.
- Autosave at round end, on purchase and when the page or app goes to background.
- Settings screen has "Reset progress" behind a confirmation.
- Leave a clean hook for optional rewarded bonuses (for example "2x coins this round") in the round summary, disabled until phase 6 decides on monetization.

## Screens

Main game (HUD: coins, balls left, level, progress bar, pause button), round summary (pixels broken, coins earned, % done, "Upgrade" and "Play again" buttons), upgrade shop, level complete, settings, pause.
