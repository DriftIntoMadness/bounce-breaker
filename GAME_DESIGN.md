# Game design

Source of truth for what the game is. Exact numbers and acceptance criteria live in `docs/specs/phase2-core.md`, `docs/specs/phase2b-camera-summon-levels-sound.md` (camera, Summon button, Bomb, sound) and `docs/specs/phase2c-runs-economy.md` (runs, ball wear, tiers, maps), `docs/specs/phase3b-skill-points.md` (per-run coins, skill points, save v5); all tunable numbers live in `src/config/balance.ts`.

Changed 2026-12-17 after the owner's first playtest: rounds, ball HP and the flat upgrade shop were removed. You now buy balls and keep them forever; all upgrades live on one skill tree.

Changed 2026-12-17 after the owner's phase 2 playtest (phase 2b): each level starts zoomed in and zooms out as it breaks open; a Summon button replaces tap-to-aim; levels 0 (tutorial), 1 and 2 (the gift); a Bomb active skill; synthesized sound.

Changed 2026-12-17 after the owner's phase 2b playtest (phase 2c): progress was too steep and too slow and nothing could fail. The game is now a series of **runs**: every run starts at 0 coins, balls wear out with every bounce, a run fails when you are out of balls and coins, and all coins earned go to a bank that pays for the permanent skill tree between runs. One global tier number climbs through 16 maps (2 tiers each), then the maps loop.

Changed 2026-12-18 (phase 4b, `docs/specs/phase4b-feel.md`, owner: "before the first pixel breaks, the first ball is just weaker", "Level 1 gift tier 1 takes way too long", "the bomb countdown should not start with a bomb ready"): **weaker opening** (owner, same day: "make the opening bounce last longer, about 2.5 seconds": for 2.5 s of real time from the run's first ball nothing breaks, pixels only crack; the new **First Break** node brings it down to 0 s = instant breaks), **faster start** (cheaper ball ladder: Gift tier 1 in about 40 s for the bot, 45–60 s for a player; tiers 2–9 get faster as upgrades come in), the last 10% crumbles in 2 s instead of 4, and the **Bomb starts every run on a full recharge** that counts from the first ball.

Changed 2026-12-18 (phase 3b, `docs/specs/phase3b-skill-points.md`, owner: "The skill tree should have its own points which are earned every time you play a round"): **coins are per run** (every run starts at 0, they only buy balls) and the tree is paid with **skill points**, earned once at the end of every run (more for more of the picture broken, a higher tier and a clear; at least 1). This overrides phase 2d's one coin balance. Save v5.

Changed 2026-12-18 after the owner's run-loop playtest (phase 2d, `docs/specs/phase2d-feedback.md`): **one coin balance** that is never reset (it pays for balls and the tree; money you don't spend stays), the tutorial ball wears out fast to teach wear, "+X" coin pop-ups on broken pixels, auto speed-up ×3 after 60 s and ×5 after 120 s of a run, 3 tiers per map named "Level L - Map - Tier t", Bomb recharge 20 s → 5 s, and a full economy retune (below).

## Core idea

A pixel-art picture is a grid of square "pixels" (cells) inside a frame. One empty cell near the middle is the start cell. **The Summon button buys a ball** with coins. The ball shoots out of the start cell toward the part of the picture with the most pixels left and bounces: straight lines, constant speed, mirror bounces off the frame and off pixels. Each hit damages a pixel; broken pixels pay coins and open space, so the balls carve the picture apart from the middle outward. **Every bounce wears the ball down; after 60 bounces (more with upgrades) it breaks.** The camera starts zoomed in on the start cell and zooms out as the hole grows; you can pinch out to see the whole picture.

The loop is a series of **runs**. A run = one attempt at the current tier: 0 coins, one free ball, full picture, ball prices back to the start of their curve. Balls earn coins and coins buy more balls (each costs more than the last within the run); coins are only for this run, so spend them. At the end of every run (win or fail) you get **skill points**, and between runs you spend them on the permanent **skill tree** (Power, Toughness, Coin Value, Cheaper Balls, Bomb, Heavy, …). Points you don't spend stay. Break 90% of the picture and the rest crumbles: you win and the next tier unlocks. Run out of balls with too few coins for the next one and the run fails. After 60 s of a run everything plays 3× faster, after 120 s 5× faster, so no run drags. Measured with the sim bot (phase 2d tuning): tiers 1–26 are won in one run, the first failures come at tiers 26–30, and after 30 each tier needs many runs and upgrades (see Pacing targets for the gap to the owner's wish of first failures at 12–13).

## Physics ("literal corner physics")

- Physics runs in grid units (1 unit = 1 cell), never in screen pixels. Rendering converts to pixels. Resizing, rotating or zooming never changes the physics state.
- Fixed timestep at 120 Hz. Sub-steps so a ball never moves more than 0.25 cell per sub-step: no tunnelling at any speed.
- A ball moves in a straight line at a constant speed: 9.6 cells/s for Basic before upgrades (phase 3: +20% for every class, owner), Heavy 0.75× that. No friction, no gravity, no slowdown, no random wobble.
- For collisions a ball is an axis-aligned square (half-size 0.25 cell for the basic ball). It is drawn as a circle. Because the walls are all horizontal or vertical, this makes every bounce an exact mirror: hitting a vertical wall flips the horizontal velocity, hitting a horizontal wall flips the vertical velocity. Angle in = angle out.
- Corners: if moving on both axes would collide but neither axis alone does (the ball hits a corner exactly), both velocity components flip and the ball goes straight back the way it came.
- Every solid cell that blocks a move is hit once by that contact. A ball is always pushed back out of contact, so one contact can never hit twice.
- Balls do not collide with each other. They pass through each other.
- The frame around the grid is indestructible and costs nothing to bounce off.

### Anti-stuck (deterministic)

Pure mirror physics with straight launches can loop forever on the frame. Two deterministic rules prevent that, with no randomness (and since every bounce wears a ball, no ball can loop forever anyway):

1. **Launch angle clamp**: a launch direction is never closer than 10° to horizontal or vertical. A direction that points closer gets snapped to exactly 10° from that axis. Because mirror bounces only flip signs, the angle from the axes stays the same for the ball's whole life.
2. **Stall nudge**: each ball counts its bounces since it last damaged a pixel. After 12 such bounces, the next bounce also turns the ball's angle (measured from horizontal, 10° to 80°) by +7°; if that passes 80°, it wraps around by subtracting 70°. The counter resets after a nudge and whenever the ball damages a pixel. This breaks repeating loops and helps balls find the last pixels.

### Regroup

When the balls must be placed again (a run in progress is loaded), every ball moves to the centre of the start cell. Ball number i (0-based, in purchase order) gets the direction i × 137.508° (the "golden angle"), then the 10° clamp. Result: a fountain of balls bursting out evenly in all directions. Deterministic and the same every time.

## Camera

- Cells are always drawn at a whole number of device pixels, so zoom levels are whole-number cell sizes and the pixel art stays crisp. The game logic never depends on the camera; balls outside the view keep playing.
- **Run start**: the whole new picture shows for 1 second, then the camera dives in so that 7 cells fit across the screen: the start cell plus 3 cells on each side.
- **Auto zoom-out**: the view fits the rectangle around everything broken so far (plus 3 cells of margin), eased over about a second. It only zooms out during a run, never back in by itself, and stops when the whole picture with its frame fits. At every clear you see the whole frame.
- **Manual zoom**: pinch (or mouse wheel) to zoom out from the auto view and back in to it, never closer. A "Show all" button jumps to the whole picture; it then reads "Follow" and returns to the auto view. When the auto view zooms out past the player's own zoom, auto takes over again by itself. No panning: the view centres on the broken area.
- Tapping the picture does nothing (so pinching can never buy by accident).

## Tiers and maps

- **Tier** is one global number: tier 0 = the heart tutorial (`p0`), then tiers 1, 2, 3, … Each map owns 3 consecutive tiers and is one **Level**: Level 1 = Gift (tiers 1–3), Level 2 = Flower (4–6), then Panda, Car, Picture, Snowglobe, Monitor, Strawberry, Duck, Dinosaur, Sunflower, Burger & fries, Mouth, Skull, Penguin, Guitar (Level 16 = tiers 46–48). Shown as "Level 1 - Gift - Tier 2" (tutorial: "Tutorial"). After tier 48 the maps loop and the Level number keeps counting (Level 17 - Gift - Tier 1) with ever higher HP. The potion is no longer played.
- You always play your highest unlocked tier; there is no map choice (a failed run on your tier always pays at least as well as replaying an easier one).
- **Tier HP**: every map gets the same total HP at the same tier, so difficulty does not depend on how big the art is. Total HP = 900 × 2.1^(T−1) up to tier 30 (phase 4b: was 2.0), then ×1.75 per tier, and Tier 3 of each level is a **boss**: from Level 4 on its HP is multiplied by 1 + 1.5 × 0.7^(L − 4) (×2.5 at tier 12, ×2.05 at 15, … ×1.15 at 30, fading toward ×1; phase 4b: decay 0.75 → 0.7; phase 3b: lowered from a ×4 peak so the tier after a boss is not a 15-s victory lap); before Level 4 there is no boss extra. The player's lead over the tier HP shrinks as tiers climb, so a shrinking boss extra keeps each boss at about one or two failed runs, with the first real wall at tier 12 (Level 4 boss). Tiers above 1000 are clamped (keeps HP a finite number). Each pixel gets a share in proportion to its palette HP. Tier 0 uses plain palette HP. HP is never shown.
- The tutorial (tier 0) cannot be lost: its balls wear out after only 20 bounces (the lesson; phase 4b: 12 → 20; balls do not wear during the opening), and when you would be out of balls and coins you get a free ball. It is cleared in about 5 s by the bot (36 s with the free ball only) and pays 40 skill points (phase 4b: 25, 4c: 32, preview 3: 40) for the first tree upgrades.

## Weaker opening and First Break (phase 4b)

- Every run (tutorial included) starts with an **opening** of **2.5 s** of real time (`OPENING_S`), counted from the run's first ball (the auto speed-up does not shorten it). During the opening every damaging hit (any ball, crits, Explosive splash, burn ticks, the Bomb, bomb pixels) still chips pixels, but no pixel can drop below 10% of its max HP (`OPENING_HP_FLOOR_FRAC`), so nothing breaks: the first balls rattle around and the pixels around them crack until they look almost broken. Balls do not wear during the opening (the tutorial ball survives it), and the collapse cannot start. When the timer ends the run is opened and play is normal: the next hit can break. Smaller hits are not raised.
- **First Break** node (Ball branch, needs Power 1, 5 levels, 20 × 1.6^level points): opening 2.5 → 2 → 1.5 → 1 → 0.5 → 0 s. At max the run starts opened (immediate breaks, the pre-4b feel).
- Saved with the run in progress; a save from before phase 4b loads as opened (a reload never re-weakens a running game).
- HUD: "37% · Level 2 - Flower - Tier 1" (tutorial: "37% · Tutorial"), with a marker at 90% on the progress bar (the collapse point).

## Pictures

- Maps grow from about 26 × 32 (550–750 pixels) to about 38 × 48 (up to 1,600 pixels), base HP palette {1, 2, 3, 6, 9, 12}, later maps with more 9 and 12. Each has a 7 × 7 area of HP-1 pixels around S.
- Each picture is a W × H grid defined in code: a palette (one character per colour, with a base HP) plus rows of characters. `.` = empty, `S` = the start cell (exactly one, always empty). Exact format: `docs/specs/phase2-core.md`.
- All art is original: simple generic subjects (heart, mushroom, potion, rocket, cat face, crown, planet, treasure chest). No copyrighted characters or logos.
- Cells are drawn at a whole-number pixel size chosen by the camera, `imageSmoothingEnabled = false`, `devicePixelRatio` handled. Grids up to 40 × 48.
- Each palette colour has a base HP. Darker and outline colours are harder. The pixels right around the start cell (the 7 × 7 start view) should be soft (HP 1) so the first ball breaks things immediately and the zoom-out starts at once.

## Balls

- **Buying** (phase 4c, `docs/specs/phase4c-random-spawns.md`): the big **Summon** button buys one ball with coins and **rolls its class** from the spawn odds below (the game's seeded random numbers, so a run is reproducible); holding it repeats (after 0.4 s, every 0.15 s). There is no class picker. The ball spawns at the centre of the start cell. Every run starts with 1 free ball (more with Extra Ball); free balls are always Basic.
- **Summon direction**: toward where most of the unbroken picture is. The area around the start cell is split into 16 direction sectors; summons cycle through the (up to 3) fullest sectors, each with a small golden-ratio offset, then the 10° clamp. Deterministic, no randomness.
- **Price** (per run, phase 4c: one price per summon, whatever it rolls): the next paid summon costs 4 × 1.11^(paid summons this run) × Cheaper Balls discount × the tier factor (total HP of tier T / total HP of tier 1)^0.6 (bosses included), rounded, at least 1. Free balls, minis and ball-pixel balls don't climb the ladder. Prices reset every run.
- **Wear (ball HP)**: every bounce costs 1 ball HP (a Heavy loses 2, `HEAVY_WEAR_MULT`): off the frame or off pixels (a contact counts once however many cells it hits; a Heavy plowing through a pixel also counts). Ball HP = 60 bounces, +5% per Toughness level (max 90). At 0 the ball breaks (shrinking ring, crack sound). Balls look more worn in 4 stages (darker, then a red rim at 25% or less). Why every bounce: it is the simplest rule to see, and a ball bouncing in empty space would otherwise keep a lost run alive forever.
- **Can't afford**: Summon shows "Need <price>" above the button.
- **Maximum**: 300 living balls, for performance on phones.
- **"Stronger each"**: all balls of one class share the same stats, set by the tree when the run starts.
- **Damage**: a basic ball deals damage = 1.18^(Power level) (a decimal number). Other classes multiply it by their own factor.
- **Classes** (each unlocked on the skill tree; Summon rolls which one you get):

Phase 4 (`docs/specs/phase4-content.md`) gave every class its own tree branch (Unlock, gated by "Reach Level N", + 2 upgrades); phase 4c (owner, 2026-12-18) replaced choosing with **random spawns by rarity**: the rarer the class, the stronger it is and the later it unlocks. Each special class also gets a **Chance** node that raises its own spawn chance; Basic gets the rest (never below 20%).

| Class | Rarity | Unlock | Spawn chance (Chance node 0 → max) | Worth (× Basic, sim) | Mechanic (numbers: level 0 → upgrade max) | Upgrades |
|---|---|---|---|---|---|---|
| Basic | common | – | the rest (100% → 23% with everything maxed) | 1 | White ball, Power damage. | (Power, Speed, Toughness) |
| Bouncy | uncommon | Level 2 | 8% → 15% (+1% × 7) | ~1.8 | 0.85× damage (+0.1/level); frame bounces don't wear it; +8% speed per bounce up to 1.8× → 2.5×. | Top Speed, Bouncy Damage, Bouncy Chance |
| Burning | uncommon | Level 3 | 8% → 15% | ~1.6 | Ball HP × 0.4 → 0.8; every hit pixel burns 5 ticks (one per 0.5 s), each 0.5 → 1.5 × the hit. | Burn Damage, Burning Toughness, Burning Chance |
| Drill | uncommon | Level 4 | 8% → 15% | ~1.6 | After each frame bounce passes through 4 → 12 pixels without bouncing; HP × 1.0 → 1.5. | Drill Depth, Drill Toughness, Drill Chance |
| Splitter | rare | Level 5 | 4% → 8% (+1% × 4) | ~2.3 | 1.6× damage; every 3rd → every break spawns a free mini ball (0.75× damage, 20 → 50 bounces, at most 100 minis alive). | Split Rate, Mini Lifespan, Splitter Chance |
| Seeker | rare | Level 6 | 4% → 8% | ~2.4 | 1.75× damage (+0.1/level); steers to the nearest pixels (30 → 120 °/s). | Seeker Turning, Seeker Damage, Seeker Chance |
| Midas | rare | Level 7 | 4% → 8% | 2.5 → 7 in coins | 0.5× damage (+0.05/level), × 5 → × 7 coins from its direct hits: the money ball. | Midas Touch, Midas Damage, Midas Chance |
| Explosive | epic | Level 8 | 2% → 5% (+0.5% × 6) | ~4 → ~9 | 2× damage; each hit splashes 0.5 → 0.7 × the hit to the 8 neighbours (radius 2 at Explosive Size); 0.8× speed, wears 1.5×. | Explosive Power, Explosive Size, Explosive Chance |
| Heavy | legendary | Level 9 + Power 3 | 1% → 3% (+0.5% × 4) | ~10 | 16× damage (+2.5% per Heavy Impact level), 0.75× speed, wears 2×, plows through pixels it breaks. | Heavy Impact, Heavy Chance |

"Worth" is measured with the sim's tree at the tiers where the class appears: the same number of balls of that class against Basic, on a fresh picture and over a whole clear at a fixed summon rate (`docs/specs/phase4c-random-spawns.md`, Designer notes). Every special is worth more than Basic, so a roll never feels like a loss. Old saves that already own an unlock (e.g. Heavy from phase 2–4) keep it; the Level only gates buying.

Why Heavy last now: it was the first class (one small rule, straight tunnels through the art), but as a 1–3% legendary it is the big "wow" roll of the late game: a grey ball that plows straight lines through a boss picture. The early lift it used to give now comes from cheaper Toughness / Speed / Cheaper Balls and more early skill points.

## Bomb (active skill, phase 2b)

- Unlocked on the tree (Bomb node, after Power 1). A **Bomb** button appears next to Summon. It is not a ball: it costs nothing per use, never wears out and does not count toward the 300 maximum.
- It fires by itself every time it is ready (phase 3, owner 2026-12-18), once the run's first ball is out: one orange explosive dot flies from the start cell in the Summon direction. It bounces off the frame like a ball, and on its first contact with any pixel it explodes: every pixel whose centre is within the blast radius (1.6 cells at first) takes bomb damage (basic damage × 5, more with Blast Power), coins as normal. The dot is then gone for good.
- The button then recharges: 20 s of game time at first, down to 5 s at Recharge max (linear), (shown as a fill bar and seconds left). One bomb at a time. A bomb that touches no pixel within 8 s fizzles and the recharge starts.
- Upgrades: Blast Power (+25% bomb damage), Blast Radius (+0.4 cells, up to 3.6), Recharge (20 s → 5 s over its 8 levels).
- Phase 4b (owner): every run starts with the Bomb on a **full recharge** (the current Recharge time, e.g. 20 s at Recharge 0); the recharge counts down only once the run's first ball is out, then the Bomb fires by itself when ready (still only with a ball in play). A reloaded run whose first ball never launched also starts full; a mid-run save keeps the recharge left. It is also a last chance: if you run out of balls and coins while the Bomb is ready, it fires at once (no "Last bomb!" grace any more); the run fails only when no bomb is flying and it is recharging. Its coins may buy another ball.
- Why: an active "press it when ready" moment between summons, a big visible chunk blown out of the picture (a wow every 20 s, every 5 s late), and something to come back to on a short session. It is usually one of the first purchases after the tutorial.

## Auto Summon (phase 4c preview 4)

- Owner: an option "somewhere in the middle of the skill tree, after ~30–45 minutes of play" to spawn balls automatically; first a 5-second skill, permanent after 10 levels, and slow to get so the player stays involved.
- Tree node **Auto Summon** (Coins branch, needs Cheaper Balls 1 and Reach Level 9; 10 levels, costs 100,000 × 1.65^level, about 22.7 million points for all ten).
- **Levels 1–9**: an **Auto** button appears in the bottom bar between "%" and Bomb. Tapping it (it never fires by itself) makes the game summon by itself at the hold-to-repeat rate (one try every 0.15 s) for 5 s at level 1 up to 25 s at level 9, with the same rules as Summon (paid, class rolled, free balls first, 300 balls max, only while playing). Then it recharges: 45 s at level 1 down to 25 s at level 9. Times are game time, like the Bomb's recharge (the ×3 / ×5 speed-up shortens them). It is ready at every run start. The button shows "Tap" when ready, the seconds left with a draining bar while active, and the recharge seconds with a refilling bar while cooling.
- **Level 10**: permanent. The button becomes an On/Off toggle; while On, the game summons whenever a ball is affordable, all run long. The toggle is saved; buying level 10 turns it On.
- Why: less tapping late in the game (hundreds of balls per run), earned slowly: the sim's tree bot buys level 1 around 36–44 min, level 5 around 82–95 min, and is at level 7–8 after 150 min (a player who saves points for it gets there sooner).

## Skill tree

All upgrades live on one permanent tree, paid with **skill points** (phase 3b; coins never pay the tree). It is open only **between runs** (from the run summary's Upgrade button); its Play button starts the next run.

- **Nodes**: each node has a level (0 = not bought), a maximum level (1 for unlocks), a base cost and a growth. The cost of the next level = base × growth^(current level), rounded.
- **Prerequisites**: a node can be bought once its parent node has the required level. Locked nodes are visible but greyed out, with the requirement shown.
- **Root**: the "Ball" node at the bottom is always owned and free.
- Effects apply from the next run.

Values (phase 3b, costs in skill points; tuned in `src/config/balance.ts`). Skill points per run grow ×1.39 per tier (tier HP^0.48; phase 4: was ^0.5), so the growths are about the old coin growths^0.44: the same number of levels per tier as before.

| Node | Effect per level | Base cost | Growth | Max level | Needs |
|---|---|---|---|---|---|
| Ball (root) | – | owned | – | – | – |
| Power | damage ×1.18 | 8 | 1.125 | 200 | Ball |
| Toughness | ball HP +5% (+3 bounces) | 4 | 1.45 | 10 | Ball |
| Speed | ball speed +10% | 5 | 1.45 | 10 | Ball |
| Coin Value | coins ×1.08 (run coins only, not points) | 6 | 1.3 | 200 | Ball |
| Cheaper Balls | ball prices ×0.9 | 8 | 1.35 | 15 | Coin Value 1 |
| Extra Ball | +1 free ball per run | 30 | 2.5 | 4 | Cheaper Balls 1 |
| Bomb | unlocks the Bomb | 12 | – | 1 | Power 1 |
| Blast Power | bomb damage +25% | 16 | 1.41 | 20 | Bomb |
| Blast Radius | blast radius +0.4 cells | 60 | 2.03 | 5 | Blast Power 1 |
| Recharge | bomb recharge 20 s → 5 s (linear) | 40 | 1.84 | 8 | Bomb |
| Heavy Balls | unlocks the Heavy class (legendary) | 260 | – | 1 | Power 3 + Reach Level 9 |
| Heavy Impact | Heavy damage +2.5% | 120 | 1.23 | 20 | Heavy Balls |
| Crit Chance | crit 0.1% → 1% | 25 | 1.5 | 10 | Power 1 |
| Crit Damage | crit 1.5× → 4× | 30 | 1.45 | 10 | Crit Chance 1 |
| First Break | opening 2.5 → 2 → 1.5 → 1 → 0.5 → 0 s (0 = pixels break at once, as before phase 4b) | 20 | 1.6 | 5 | Power 1 |
| Bouncy / Burning / Drill / Seeker / Explosive Unlock | unlocks the class | 40 / 80 / 120 / 160 / 220 | – | 1 | Power 1 + Reach Level 2 / 3 / 4 / 6 / 8 |
| Splitter / Midas Unlock | unlocks the class | 100 / 200 | – | 1 | Coin Value 1 + Reach Level 5 / 7 |
| Class upgrades (2 per class) | see the class table | 30–250 | 1–1.8 | 1–10 | its Unlock |
| Bouncy / Burning / Drill / Splitter / Seeker / Midas / Explosive / Heavy Chance (phase 4c) | that class's spawn chance +1% (uncommon, rare) or +0.5% (epic, legendary) | 30 / 60 / 90 / 120 / 150 / 180 / 240 / 300 | 1.6 | 7 / 7 / 7 / 4 / 4 / 4 / 6 / 4 | its Unlock |
| Gold Pixels (phase 4c preview 3) | gold pixels appear: 0.3% of every picture | 20 | – | 1 | Coin Value 1 + Reach Level 1 |
| More Gold | gold pixels 0.3% → 0.8% of the picture (+0.1% per level) | 60 | 1.6 | 5 | Gold Pixels |
| Ball Pixels | ball pixels appear: 0.15% of every picture | 50 | – | 1 | Extra Ball 1 + Reach Level 2 |
| More Balls | ball pixels 0.15% → 0.4% (+0.05% per level) | 100 | 1.6 | 5 | Ball Pixels |
| Bomb Pixels | bomb pixels appear: 0.5% of every picture | 100 | – | 1 | Bomb 1 + Reach Level 3 |
| More Bombs | bomb pixels 0.5% → 1.5% (+0.2% per level) | 150 | 1.6 | 5 | Bomb Pixels |
| Auto Summon (phase 4c preview 4) | levels 1–9: tap Auto to summon by itself for 5 s → 25 s, recharge 45 s → 25 s; level 10: always on (On/Off toggle) | 100,000 | 1.65 | 10 | Cheaper Balls 1 + Reach Level 9 |

Why multiplicative Power and Coin Value: tier HP grows exponentially, so the upgrades that carry you must too; many small, cheap steps (+18% damage for a cost ×1.3) keep the next upgrade close after almost every run. Toughness, Speed, Extra Ball, Blast Radius, Recharge and Heavy Impact are capped and get steep (growth 3.2–8) so their boosts are spread over tiers 1–30; when they run out around tier 30, the tree's growth drops below the tier HP growth and the walls begin. Phase 4c: Heavy is a Level 9 legendary now, so Toughness, Speed and Cheaper Balls got cheaper growths (1.45 / 1.45 / 1.35) and arrive by tiers 5–10 instead; that keeps tiers 4–9 getting faster without Heavy.

Full intended tree for later phases (names are placeholders for the writer):

- **Power branch**: Power → Heavy Balls → Heavy Impact, Wide Load (Heavy size +), Momentum (Heavy keeps plowing through up to N surviving hits). Power → Bomb → Blast Power → Blast Radius; Bomb → Recharge. Power → Crit (chance for 3× damage, any class).
- **Speed branch**: Speed → Bouncy Balls → Rubber (+max charges), Spring (+Bouncy speed). Speed → Splitter Balls → Split Chance, Mini Lifetime.
- **Coins branch**: Coin Value → Bulk Discount → Midas Balls → Midas Touch. Coin Value → Lucky (more gold pixels) → Spark Balls → Chain Length.
- **Later meta nodes**: Clear Bonus + (Auto-buyer: built as Auto Summon in phase 4c), Start Burst (runs start with one pixel ring pre-broken), Starting Coins.

Rule for future classes: every class gets one unlock node and 1–3 nodes that make only that class stronger, and the unlock is placed deep enough that it arrives roughly every 10–20 minutes of play.

## Coins and runs

- A hit removes min(damage, HP left) from the pixel. You get 1 coin per HP removed (no coins for overkill), plus a break bonus equal to the pixel's max HP when it breaks. Everything is multiplied by the Coin Value multiplier. Bomb and collapse damage pay the same way. Each pixel broken by a ball or the Bomb shows a gold "+X" pop-up with the coins it paid in total.
- **Coins are per run** (phase 3b): every run starts with 0 coins (`RUN_START_COINS`); coins earned go in at once and only buy balls. A run in progress is saved with its coins.
- **Skill points** (phase 3b): saved, never reset (only Reset progress). Paid once at the end of every run (win, fail or End run), shown on the run summary:
  - Tier T ≥ 1: max(1, round(120 × (HP(T) / boss(T) / 900)^0.46 × (p / 100)^1.5 × (1.5 if cleared))), p = % of pixels broken, boss(T) = the boss HP multiplier (a boss pays like a normal tier of its number, so its extra HP is not extra pay). That is ×1.41 per tier; a fail at 50% pays 35% of a 100% run, a clear 1.5×. Examples (phase 4c): tier 1 clear 180, tier 10 clear 3,884, tier 12 boss fails 2.4k–3.4k, tier 20 clear 118k, tier 30 clear 3.6M. (Phase 4c raised the base 82 → 120 and lowered the exponent 0.48 → 0.46: more points early, about the same late.)
  - Tutorial clear: 40 points (`TUTORIAL_POINTS`; the first few nodes cost 4–8, Coin Value 1 + Gold Pixels 26).
  - No farming: a lower tier always pays less than the same result one tier up (and the next run is always the highest unlocked tier).
- **Win**: when the last pixel breaks (no coin clear bonus since phase 3b: coins reset at the next run, so the clear pays skill points ×1.5 instead), the banner "Tier T cleared!" shows for 2.5 s, then the run summary; the next tier unlocks.
- **Fail**: the run fails when no ball is alive, no free ball is left, your coins cannot pay for the next ball, and no bomb is flying (a ready Bomb fires at once instead). Never during collapse or a clear banner. Banner "Out of balls!" for 1.5 s, then the run summary. The tier stays. The tutorial cannot fail (free ball instead).
- **Auto speed-up**: 60 real seconds after the run's first ball the game runs 3× faster, after 120 s 5× (HUD badge "×3"/"×5"); back to 1× at the next run.
- **End run**: in the pause menu (with a confirmation), ends the run as a fail; it pays skill points for the progress so far.
- **Run summary**: "Level L - Map - Tier t", "Broken a / b (p%)", your best % on this tier (on a fail), coins earned this run, skill points earned (big) and the point total, and two buttons: Upgrade (tree) and Next tier / Try again.
- Collapse: once 10% or fewer of a picture's pixels are left, every remaining pixel loses 25% of its max HP per second (paying coins as normal) and blinks. So breaking 90% always wins. This is not a physics change.
- Costs grow exponentially. Numbers show with alphabet units once they reach 1,000 (owner, 2026-12-18): 1A = 1,000, and every next letter is 1,000 of the one before (1B = 1,000A, 1C = 1,000B, ... up to Z). Examples: 1.23A, 45.6B, 789C. Picture HP is ~2D at tier 30, ~200I at tier 100 and only reaches 1Z around tier 300, so nobody should see 1000Z (if they ever do, it falls back to "1.00e81").
- No offline earnings: the game simply stops while closed and continues where it was (a run in progress is saved).
- Temporary "+100T (test)" button at the top adds 100 trillion coins to the run and a large number of skill points (removed before release).

## Special pixels (phase 4; unlocked in the tree since phase 4c preview 3)

Owner (2026-12-18): every special pixel kind is unlocked and scaled through the skill tree, with low shares ("it should not overwhelm the whole map"). **No special pixels on any map, the tutorial included, until that kind's Unlock node is bought.** Each kind has an Unlock node and a "more of them" node (5 levels) that raises the share of a picture's pixels of that kind. An unlocked kind always gets at least 1 pixel per picture: count = max(1, round(share × pixels)). All three at max ≈ 2.7% of a picture.

Placed by a hash of (map, tier) on solid pixels off the outer ring and at least 3 cells (Chebyshev > 2) from the start; the counts come from the tree. Recomputed at every run start and after a reload (not saved; the tree only changes between runs, so a reload gives the same cells). Never the game Rng.

| Kind | Effect | Unlock (parent, Level, cost) | Share at Unlock → max | "More" node (cost 1.6^level) |
|---|---|---|---|---|
| **Gold pixel** | 10× coins | Gold Pixels (Coin Value 1, Level 1, 20) | 0.3% → 0.8% | More Gold (60) |
| **Ball pixel** | breaking it spawns one free Basic ball there; counts toward the 300 maximum, not toward the price | Ball Pixels (Extra Ball 1, Level 2, 50) | 0.15% → 0.4% | More Balls (100) |
| **Bomb pixel** | when broken, deals the breaking hit's damage to its 8 neighbours (chains into other bomb pixels) | Bomb Pixels (Bomb 1, Level 3, 100) | 0.5% → 1.5% | More Bombs (150) |

In the sim (tree bot, cheapest first) Gold Pixels is bought after tier 2 (~1:30), Ball Pixels after tier 5 (~3:00), Bomb Pixels after tier 8 (~5:00); every "More" node is maxed by tiers 12–13 (11–18 min). Gold pixels then pay 6–7.5% of run coins (tiers 10–30): a surprise, never the main income. Ball pixels drop 0.3 free balls per run around tier 5, ~1.7 around tier 10 and ~4 from tier 20. Old saves start with all three locked (nothing granted). Debug: `?specials=1` owns the three Unlocks.

## Critical hits (phase 4)

Every direct ball hit rolls a crit: Crit Chance 0.1% at level 1 → 1% at level 10 (cost 25 × 1.5^level), Crit Damage 1.5× → 4× (30 × 1.45^level, needs Crit Chance 1). Owner-fixed endpoints. At max it adds at most 1% × 3 = +3% damage: a "CRIT!" spice, not a build. Bomb and burn ticks never crit.

## Pacing targets (`npm run sim` must verify these)

`npm run sim` plays the real game logic headless for seeds 1 to 5 from a fresh save, until 150 real minutes or tier 41. All times are **real** time: each game step counts 1/autoSpeed (the ×3/×5 speed-up), plus 4 s per run for the summary and tree.

**Run bot** (phase 3b, `src/game/bot.ts`), every 0.5 s of game time: tap Summon while affordable (free balls first; phase 4c: each paid summon rolls its class like a player's), at most 10 per tick; then launch the Bomb if ready. Coins are per run, so it spends freely; it never buys during the collapse (with balls alive) or the win banner and never ends a run early. **Tree bot**, after every run: buy the cheapest available node with skill points (Chance and special pixel nodes included) until nothing is affordable, then Next tier / Try again. The sim also prints, per seed, the Basic share of rolled summons around tiers 10 / 20 / 30, the spawn count per class, the share of run coins from gold pixels around tiers 10 / 20 / 30, free balls from ball pixels per run, and when each special pixel node was first bought and maxed. A **lazy** scenario plays the tutorial tapping Summon only when no ball is alive.

| # | Target |
|---|---|
| P1 | Tutorial (tier 0) cleared by the bot within 45 s; lazy tutorial within 75 s (opening bounces included) |
| P2 | Gift tier 1 is won on the first try in every seed, in 35–50 s (bot; owner: 45–60 s for a normal player) |
| P3 | Tiers 1–9: at most 1.2 runs per tier on average; every run 20–60 s; the median run of tiers 7–9 is shorter than the tier 1 run (upgrades make it faster) |
| P4 | First failed run between tier 11 and tier 14 (owner: "real failures around 12–13") |
| P5 | Tier 30's first run starts between 45 and 65 real minutes; tiers 13–30 average 1.2–2.0 runs per tier (steady, not exponential) |
| P6 | Tiers 31–40 average at least 2.5 runs per tier, and every seed reaches tier 33 within 150 minutes |
| P7 | No run outside the tutorial shorter than 20 s; at least 80% of runs 30–180 s and 95% at most 300 s |
| P8 | At least 50% of failed runs are followed by at least one tree purchase; never 5 failed runs in a row without one (a fail always pays skill points, but late in the game one fail is not always enough for a node) |

Real sim (2026-12-18, phase 4c preview 3: special pixels unlocked in the tree, tutorial pays 40 points): tutorial 0:07–0:08, lazy 0:40; tier 1 won first try in 39–43 s; tiers 2–9 one run each in 23–56 s (tiers 7–9 median 36–39 s: faster than tier 1); **first fail at tier 12 in every seed**; tier 30 at 53:02–57:16; tiers 13–30 1.78–1.83 runs per tier; tiers 31–40 5.5–6.7 runs per tier, tier 33 at 78–85 min; runs min 23 / median 95 / max 165 s, 96–97% in 30–180 s; 83% reach ×3; ~70% of fails followed by a purchase, longest no-purchase streak 2. Gold pixels 6.0% / 6.8–7.5% / 5.8–6.1% of run coins at tiers 10 / 20 / 30. All P1–P8 pass; the targets did not change.

Previous (phase 4c random spawns: one price per summon 4 × 1.11^n, rarity unlocks L2–L9, class strengths retuned, skill points 120 × HP^0.46, cheaper Toughness / Speed / Cheaper Balls): tutorial 0:05, lazy 0:36; tier 1 won first try in 42–47 s; tiers 2–9 one run each in 20–47 s (tiers 7–9 median 34–37 s: faster than tier 1); **first fail at tier 12 in every seed** (boss, 3 runs); tier 30 at 48:54–50:48; tiers 13–30 1.78–1.89 runs per tier; tiers 31–40 5.9–6.1 runs per tier, tier 33 at 74–77 min; runs min 20 / median 93 / max 180 s, 94–96% in 30–180 s; 81% reach ×3; ~67% of fails followed by a purchase, longest no-purchase streak 3. Basic share of rolled summons: ~65–70% at tier 10, ~29–34% at tier 20, ~22–23% at tier 30. Paid spawns per seed (150 min): about 4,100 Basic, 2,100–2,300 each uncommon, 1,050–1,150 each rare, ~650 Explosive, ~350 Heavy. All P1–P8 pass; the targets did not change.

Previous (phase 4b: weaker opening, First Break, Bomb starts on a full recharge, ball ladder 4 × 1.12^n, tier HP ×2.1, collapse 2 s): tutorial 0:05, lazy 0:36; tier 1 won first try in 37–40 s; tiers 2–9 one run each in 21–35 s (tiers 7–9 median 24–26 s: faster than tier 1); **first fail at tier 12 in every seed**; tier 30 at 48–51 min; tiers 13–30 1.78–1.83 runs per tier; tiers 31–40 about 6 runs per tier, tier 33 at 69–70 min; runs min 21 / median 89 / max 137 s, 92–95% in 30–180 s; 82% reach ×3; ~70% of fails followed by a purchase, longest no-purchase streak 3. All P1–P8 pass.

Previous (phase 4 with the shared price ladder; the run bot buys the strongest affordable class first: Heavy, Explosive, Splitter, Seeker, Drill, Bouncy, Burning, Midas, Basic): tutorial 0:06, lazy 0:35; tier 1 won first try in 61–65 s; tiers 1–11 one run each; **first fail at tier 12 in every seed**; tier 30 at 49–51 min; tiers 13–30 1.83–1.89 runs per tier; tiers 31–40 about 6.3 runs per tier, tier 33 at 66–70 min; runs min 26 / median 83 / max 126 s, 98% in 30–180 s; 83% reach ×3; ~68% of fails followed by a purchase, longest no-purchase streak 3. All P1–P8 pass. Gold pixels 4–6% of run coins. Per-class check (tier 31, same tree, buying only that class): Heavy and Explosive clear fastest; Splitter, Drill, Seeker, Bouncy, Burning reach 85–100%; Midas 82% (it pays in coins, not damage); Basic alone 80%.

Previous (phase 3b): tutorial 0:06–0:07, lazy 0:41; tier 1 won first try in 61–67 s; tiers 1–11 one run each; **first fail at tier 12 in every seed** (Level 4 boss, 4 runs); then boss tiers take 2–5 runs while Tier 1–2 tiers stay one run; tier 30 at 52–54 min; tiers 13–30 1.83–1.89 runs per tier; tiers 31–40 about 6 runs per tier, tier 33 at 68–70 min; runs min 21 / median 81 / max 122 s, 99% in 30–180 s, none under 20 s (the post-boss victory lap is gone); 85% of runs reach ×3, none ×5; about 72% of failed runs are followed by a purchase, longest no-purchase fail streak 2. All P1–P8 pass (`npm run sim` exits 0). The sim prints skill points per run (tier 1 clear 78, tier 10 clear 1,765, tier 30 clear 1.8M).

Previous (phase 2d with boss tiers): tutorial 0:07–0:08, lazy 0:44; tier 1 won first try in 61–66 s; tiers 1–11 one run each; **first fail at tier 12 in every seed** (the Level 4 boss, 3 runs); failures then land on boss tiers (24: 2 runs, 27: 4–5, 30: 9) while Tier 1–2 tiers stay one run; tier 30 at 64–70 min; tiers 13–30 1.7 runs per tier; tiers 31–40 about 7 runs per tier, tier 33 at 89–94 min; runs min 22 / median 74 / max 336 s, 86% in 30–180 s; 94% of runs reach ×3, 20% reach ×5; about 57% of failed runs are followed by a purchase. All P1–P8 pass (`npm run sim` exits 0).

Watch in playtests: with coins per run nobody reaches ×5 any more (runs end around 70–120 s); the ×5 step may need to move earlier if late runs feel slow.

A 5-minute bus session should contain: 2–4 runs, each one a picture blowing apart (bomb blasts, the 90% collapse), at least one tree upgrade, and either a new tier or a near miss ("Best: 88%") with the upgrade that fixes it already affordable.

## Feel and juice (phase 3)

- Hit: pixel flashes white (phase 2 already has this), small particle puff in its colour.
- Break: burst of 8 to 16 square particles in the pixel's colour with a bit of gravity, small screen shake (capped, toggle in settings), short haptic tick, "pop" sound.
- Damage shown as darkening (phase 2 has simple darkening) plus crack overlay stages.
- Ball: short glowing trail, slight squash on bounce. Heavy: dust when it plows.
- Buying a ball: spawn flash at the start cell, coin counter ticks down, rising "plink" pitch on quick repeated buys.
- Ball break: small shard burst in the ball's colour (phase 2c has a simple shrinking ring).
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

- All progress is one JSON object (version 7 since phase 4c; no selected class since the picker is gone): save version, saved-at time, skill points, the run's coins, highest tier, best % on that tier, tree levels, the run in progress (map, tier, every pixel's HP, wallet, earnings, free balls left, balls bought this run, each living ball's class and HP left, Bomb recharge) or none between runs, hint flags, lifetime stats (pixels broken, coins earned, pictures cleared, balls bought, balls broken, bombs launched, runs, failed runs, taps, play time), settings (sound). Exact format: phase 2c spec.
- Versioned with migrations, so updates never wipe progress. v1/v2 saves (only the owner's test saves exist) keep their tree levels (clamped to the new maximums), stats and settings, and start at the tutorial with 0 points. v4 → v5 (phase 3b): skill points = the v4 coins converted as "that many tier-T clears" (coins ÷ (2.35 × HP(T)) × the points of a tier-T clear), at least the cheapest next node if there were any coins; a saved run keeps its coins; tree and tier kept. Ball positions and a bomb in flight are not saved: on load the balls regroup (the fountain) and the Bomb keeps its saved recharge (a run whose first ball never launched starts it full, phase 4b). The run also saves the opening time left (`openingLeft`, phase 4b; missing = 0 = opened, so older saves are never re-weakened).
- Read and write it only through a `SaveStore` interface. Phase 2: `LocalSaveStore` on `localStorage`, key `bounce-breaker:save` (namespaced, because all of the account's GitHub Pages sites share one origin). Phase 5: Capacitor Preferences behind the same interface. Phase 6: Play Games cloud save behind the same interface.
- The web version and the Android app are different origins, so their saves are separate. Cloud save (phase 6) is the bridge; no manual export in the first build.
- Autosave: within 1 second after any purchase, every 10 seconds, at every run end, and when the page or app goes to the background.
- A broken or too-new save is never silently destroyed: it is copied to a backup key first, then the game starts fresh.
- Settings has "Reset progress" behind a confirmation. Reset starts again at the tutorial and keeps the Sound setting.

## Screens

- **Game (a run)**: picture with frame in the play area, zoomed by the camera; "Show all" / "Follow" zoom button in the play area's top-right corner. Top bar: this run's coins, progress bar with %, map name and tier (and the 90% marker), pause button. Bottom bar: the big Summon button (with the price or "FREE"; phase 4c: no class chips, the class is rolled, a rarity flash shows what came out) and, once unlocked, the Bomb button with its recharge bar. No tree button during a run. Hints: "Tap Summon!" until the first ball; "Balls wear out with every bounce" and "Break 90% and the rest crumbles!" once each.
- **Run summary** (overlay after every run): result, map and tier, broken pixels and %, best % (fail), coins earned this run, skill points earned (big) and the point total; buttons Upgrade and Next tier / Try again.
- **Skill tree** (between runs): full-screen, scrollable, "Points N" (skill points) at the top, nodes with lines between them; tapping a node opens a panel with name, effect now → next, cost and a Buy button; a big "Play Tier T" button at the bottom.
- **Pause**: Resume, End run (with confirmation; not in the tutorial), Settings. Game time stops.
- **Settings**: Sound On/Off, Reset progress (with confirmation), build info. Later: haptics, screen shake.
- Win and fail banners show on the game screen, not as separate screens.
- The HUD stays inside the safe areas on all four sides (notches, rounded corners, gesture bar).

## Not in the first build (later ideas)

Offline earnings, auto-buyer, more classes, special pixels, juice, prestige, stats screen, gallery of finished pictures, daily bonus, choosing an earlier map to replay. Monetization is decided in phase 6 and must keep the game fully playable without paying.
