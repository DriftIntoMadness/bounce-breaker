# Spec: Phase 2c – runs, ball wear, bank and tiers

Source of truth: `GAME_DESIGN.md`. This spec changes the phase 2 and 2b builds (`docs/specs/phase2-core.md`, `docs/specs/phase2b-camera-summon-levels-sound.md`). Everything there stays unless this spec says otherwise. Camera, Summon button and direction rule, Bomb flight and explosion, Heavy plowing, mirror physics, collapse, sound and the "+100T (test)" button stay.

## Goal

The owner's playtest: progress was "way too steep and way too slow", nothing could fail, and he wants a roguelite-style loop. From now on the game is a series of **runs**. A run is one attempt at one map at one tier: you start with 0 coins and one free ball, summon more balls with the coins they earn, and every bounce wears a ball down until it breaks. Break 90% of the picture and the rest crumbles: you win and move to the next tier. Run out of balls and coins and the run fails. Either way, every coin you earned goes to your **bank**, which you spend on the permanent skill tree between runs, so the next run's balls are stronger. Tiers climb through 16 maps (2 tiers each, 32 tiers on the first pass) and then loop with ever higher HP. A player should cruise through about 25 tiers winning almost every run, feel it getting harder around tiers 25–30, and need several runs per tier after 30. A 5-minute bus session = 2–4 runs, at least one upgrade, a picture blowing apart every run.

## 1. Runs

### Start of a run
- A run is played on the current tier `T` (one number for the whole game, see section 3). Its map and HP come from `T`.
- At the start: the picture is built with full HP for tier `T`; no balls exist; **wallet** (run coins) = 0; free balls left = `1 + Extra Ball level`; the Bomb (if unlocked) is ready (cooldown 0); the camera plays the intro (phase 2b); `run.earned` = 0. The hint "Tap Summon!" shows until the first summon of the run.
- Tier 0 is the heart tutorial (`p0`). It is a normal run with one difference: **balls do not wear on tier 0** (`TUTORIAL_WEAR` = false), so the tutorial cannot be lost.

### Ball wear (ball HP)
- Every ball has **ball HP**, a whole number. A new ball gets `ballHp = round(BALL_HP × (1 + TOUGHNESS_PER_LEVEL × Toughness level))` = 60 at Toughness 0. Heavy balls get the same value.
- **Every bounce costs 1 ball HP**: each sub-step in which the ball's move is blocked on any axis or by the corner rule, by the frame or by one or more live pixels, costs exactly 1, no matter how many cells it hit. A Heavy ball plowing through a pixel it broke (no bounce) also costs 1. Nothing else costs ball HP (time does not).
- Why every bounce and not only pixel hits: a ball that only bounces off the frame would otherwise live forever and a lost run could never end. With every bounce costing HP, every ball dies within `ballHp` bounces.
- When a ball's HP reaches 0 it breaks at the end of that sub-step (the hit that took the last point still deals its damage). The ball is removed from the pool; it no longer counts toward the 300 maximum. Events: `events.ballsBroken` + 1, `stats.ballsBroken` + 1.
- **Readout**: the ball sprite shows wear in 4 stages by `hpLeft / ballHp`: above 0.75 normal; 0.5–0.75 at 85% brightness; 0.25–0.5 at 70%; 0.25 and below 55% brightness plus a 1-device-pixel `#ff3b30` rim. Stages are pre-rendered sprites (no per-frame allocation). Breaking shows a ring in the ball's colour shrinking from the ball's radius to 0 over 0.25 s game time and plays the new `ballBreak` sound (sine 520 → 180 Hz over 90 ms, decay 110 ms, peak 0.10, min gap 60 ms). The ball chips show the number of **living** balls of each class.
- Stall nudge, launch clamp, regroup and plow rules are unchanged.

### Summoning (coins per ball)
- Summon costs wallet coins. Each run starts with `1 + Extra Ball level` free balls; they apply to Basic only (with Heavy selected, Summon buys a heavy ball at the heavy price and the free balls stay). A free ball does not raise the price.
- Price of the k-th **paid** basic ball of this run (k = 1, 2, …): `max(1, round(BASIC_BALL_BASE × BASIC_BALL_GROWTH^(k−1) × BULK_DISCOUNT_PER_LEVEL^Cheaper Balls level))`. Heavy: `max(1, round(HEAVY_BALL_BASE × HEAVY_BALL_GROWTH^(heavy bought this run) × discount))`. Prices depend only on balls **bought this run**, not on balls alive, and reset every run.
- The 300-ball maximum counts living balls.
- Direction rule, hold-to-repeat, "Need <price>" and "Max balls" are unchanged.

### Coins during a run
- Unchanged hit rule: a hit removes min(damage, HP left); the player gets that HP × Coin Value multiplier, plus the pixel's max HP × multiplier when it breaks. Collapse and bomb damage pay the same way.
- Every coin earned goes into the wallet **and** is added to `run.earned`. Spending wallet coins on balls does not reduce `run.earned`.

### Win
- When the last pixel breaks (ball, bomb or collapse): clear bonus = `CLEAR_BONUS_FRACTION` × (sum of all pixels' max HP at this tier) × coin multiplier (tier 0: `TUTORIAL_CLEAR_BONUS_FRACTION` instead), added to wallet and `run.earned`. Clear sound, `stats.picturesCleared` + 1.
- Banner "Tier T cleared!" (tier 0: "Tutorial cleared!") for `CLEAR_BANNER_S` (2.5 s game time); balls keep bouncing (and wearing); Summon still works.
- Then the run ends as a win: `bank += run.earned`, the highest tier becomes `T + 1`, best-progress for the new tier = 0, the game saves, and the run summary shows.

### Fail ("Out of balls")
- **Out-of-balls condition**, checked every step while no banner is showing and the picture is not collapsing: 0 living balls AND 0 free balls left AND wallet < the cheapest next price among unlocked classes AND no bomb in flight.
- If the condition holds and the Bomb is **ready** (unlocked, cooldown 0, pixels left): the "last bomb" grace starts: the Bomb button pulses (scale 1.0 ↔ 1.08 at 2 Hz) and "Last bomb!" shows above it. If the player launches it, the run continues (no fail while it flies); when it has exploded or fizzled the condition is checked again (its coins may pay for a new ball). If it is not launched within `LAST_BOMB_GRACE_S` (5 s game time), the run fails.
- If the condition holds and the Bomb is locked or recharging, the run fails at once (the player is never made to wait for a cooldown).
- A run never fails during collapse or the clear banner (collapse always finishes the picture within 4 s).
- If the player can afford a ball but has no living balls, the run does not fail; Summon pulses (same animation) until they summon.
- On fail: banner "Out of balls!" for `OUT_OF_BALLS_BANNER_S` (1.5 s game time), then `bank += run.earned`, best progress for this tier = max(old, this run's progress %), the game saves, the run summary shows. The tier does not change.
- **End run**: the pause menu gets "End run" (confirm dialog "End this run? Your coins go to your bank." with "End run" / "Cancel"). Confirming ends the run as a fail at once (no banner). Not shown on tier 0.

### Run summary (overlay after every run)
- Title: "Tier T cleared!" or "Out of balls" (tier 0: "Tutorial cleared!").
- Line 1: map name and "Tier T".
- Line 2: progress bar of this run, "Broken 734 / 812 (90%)", and on a fail "Best: 88%" (best progress on this tier, including this run).
- Line 3: "Coins earned +12.3K" (on a win also "incl. clear bonus +3.1K").
- Line 4: "Bank 45.6K".
- Buttons, each at least 140 × 56 CSS px: **Upgrade** (opens the tree; shows a dot when a node is affordable) and **Next tier** (win) / **Try again** (fail). Next tier / Try again starts the next run on the current tier directly.
- The summary does not close by tapping outside it.

## 2. Bank and skill tree

- **Bank**: one saved number. It only grows from `run.earned` at the end of each run and from the test button; it only shrinks by buying tree nodes.
- **The tree is only open between runs**: from the summary's Upgrade button. During a run the tree button is hidden (row A of the bottom bar is only the ball chips). The tree screen shows "Bank 45.6K" at the top and a big **Play Tier T** button at the bottom (at least 200 × 56 CSS px) that closes the tree and starts the run.
- Node costs, prerequisites and the node panel work as in phase 2b, but nodes are paid from the bank.
- Tree effects apply from the next run (between runs there are no balls).
- The "+100T (test)" button adds 100 trillion to the **bank** (visible in the tree screen and summary; during a run it adds to the bank too).

### Nodes (costs: cost of the next level = round(base × growth^level))

| id | Name | Effect per level | Base | Growth | Max | Needs |
|---|---|---|---|---|---|---|
| `root` | Ball | – | owned | – | – | – |
| `power` | Power | damage ×1.18 (damage = 1.18^level) | 200 | 1.5 | 200 | root |
| `toughness` | Toughness | ball HP +5% of 60 (+3 bounces) | 100 | 2.4 | 10 | root |
| `speed` | Speed | ball speed +10% | 125 | 2.1 | 10 | root |
| `coinValue` | Coin Value | coins ×1.08 (multiplier = 1.08^level) | 150 | 1.8 | 200 | root |
| `bulk` | Cheaper Balls | ball prices ×0.9 | 200 | 2.5 | 15 | coinValue 1 |
| `extraBall` | Extra Ball | +1 free basic ball per run | 750 | 4 | 4 | bulk 1 |
| `bombUnlock` | Bomb | unlocks the Bomb | 300 | – | 1 | power 1 |
| `blastPower` | Blast Power | bomb damage factor +0.25 | 400 | 2.2 | 20 | bombUnlock 1 |
| `blastRadius` | Blast Radius | bomb radius +0.4 cells | 1,500 | 2.6 | 5 | blastPower 1 |
| `recharge` | Recharge | bomb cooldown ×0.9 | 1,000 | 2.8 | 8 | bombUnlock 1 |
| `heavyUnlock` | Heavy Balls | unlocks the Heavy class | 6,000 | – | 1 | power 5 |
| `heavyImpact` | Heavy Impact | heavy damage factor +0.1 | 3,000 | 1.6 | 100 | heavyUnlock 1 |

- Damage of a basic ball = `POWER_MULT_PER_LEVEL ^ Power level` (a float; HP is a float). Heavy damage = basic damage × `HEAVY_DAMAGE_MULT` (2) × (1 + 0.1 × Heavy Impact). Bomb damage = basic damage × `BOMB_DAMAGE_MULT` (5) × (1 + 0.25 × Blast Power). No `floor` anywhere (it would freeze damage at 1 for the first Power levels).
- Panel effect lines show damage with 2 significant decimals below 10 ("Damage 1.18 → 1.39"), then `formatNumber`; Coin Value "Coins ×1.08 → ×1.17"; Toughness "Ball HP 60 → 63"; Extra Ball "Free balls 1 → 2".
- Tree layout (4 columns, root at the bottom centre): Row 1: Power (1), Toughness (2), Speed (3), Coin Value (4). Row 2: Heavy Balls (1), Bomb (2), Cheaper Balls (4). Row 3: Heavy Impact (1), Blast Power (2), Recharge (3), Extra Ball (4). Row 4: Blast Radius (2).

## 3. Tiers and maps

- **Tier** is one global number shown to the player: tier 0 = heart tutorial, then 1, 2, 3, … Each map owns 2 consecutive tiers (`TIERS_PER_MAP` = 2): map m (1-based) has tiers 2m − 1 and 2m.
- Map order (`MAPS` in `balance.ts`, ids from `src/levels/`): 1 Gift `p1`, 2 Flower `flower`, 3 Panda `panda`, 4 Car `car`, 5 Picture `picture`, 6 Snowglobe `snowglobe`, 7 Monitor `monitor`, 8 Strawberry `strawberry`, 9 Duck `duck`, 10 Dinosaur `dinosaur`, 11 Sunflower `sunflower`, 12 Burger & fries `burger`, 13 Mouth `mouth`, 14 Skull `skull`, 15 Penguin `penguin`, 16 Guitar `guitar`. The potion `p2` is no longer played (its file may stay).
- Map for tier T ≥ 1: index `((T − 1) div 2) mod 16`. So tiers 1–32 are the first pass, tier 33 is the Gift again, and so on forever. A map whose picture file does not exist yet is skipped by the loader (the next existing one is used; the tier number is unchanged) so builds work while maps are being drawn.
- **No map choice**: the player always plays the current (highest unlocked) tier. Replaying earlier tiers is not needed: a failed run on the current tier always earns at least as much as winning an easier one would.
- **Tier HP** (every map gets the same total HP at the same tier, so difficulty does not depend on how big the art is):
  - `budget(T) = TIER_HP_BASE × TIER_HP_GROWTH^(min(T, 30) − 1) × TIER_HP_LATE_GROWTH^max(0, T − 30) × (MAP_FINAL_TIER_HP_MULT if T is even, else 1)`
  - Pixel max HP = base HP (palette) × `budget(T)` / (sum of the map's base HP over all its pixels). Tier 0: pixel HP = base HP (no scaling).
  - With the starting numbers: tier 1 = 900 total HP, tier 2 = 1,863, tier 3 = 1,714, tier 10 ≈ 24.5K, tier 20 ≈ 614K, tier 30 ≈ 15.4M, tier 31 ≈ 14.4M, tier 32 ≈ 30.1M, tier 40 ≈ 445M.
  - The even ("final") tier of each map is the harder one: every map is an easy tier followed by a tougher one.
- HP is never shown, so fractional pixel HP is fine. `TIER_HP_EXPONENT` is removed.
- HUD progress text: "37% · Flower · Tier 4" (tier 0: "37% · Tutorial"). The progress bar gets a thin marker at 90% (the collapse point), labelled nowhere; the tutorial hint after the first summon of tier 1 says "Break 90% and the rest crumbles!" once (saved flag `hint90Done`).
- The first time a run on tier 1 starts, a hint above Summon: "Balls wear out with every bounce" for 4 s (saved flag `hintWearDone`).

## 4. Exact numbers (`src/config/balance.ts`)

| Name | Value | Meaning |
|---|---|---|
| `BALL_HP` | 60 | Bounces a ball survives at Toughness 0 |
| `TOUGHNESS_PER_LEVEL` | 0.05 | Ball HP factor per Toughness level (additive) |
| `TUTORIAL_WEAR` | false | Balls wear on tier 0 |
| `BASIC_FREE_BALLS` | 1 | Free basic balls per run before Extra Ball |
| `EXTRA_BALL_PER_LEVEL` | 1 | Free balls per Extra Ball level |
| `BASIC_BALL_BASE` / `BASIC_BALL_GROWTH` | 3 / 1.28 | k-th paid basic ball of a run costs 3 × 1.28^(k−1) × discount |
| `HEAVY_BALL_BASE` / `HEAVY_BALL_GROWTH` | 30 / 1.35 | Heavy price per run (not yet simulated) |
| `POWER_MULT_PER_LEVEL` | 1.18 | Damage = this^Power (replaces `POWER_PER_LEVEL`) |
| `COIN_VALUE_MULT_PER_LEVEL` | 1.08 | Coin multiplier = this^Coin Value (replaces `COIN_VALUE_PER_LEVEL`) |
| `BULK_DISCOUNT_PER_LEVEL` | 0.9 | Price factor per Cheaper Balls level |
| `SPEED_PER_LEVEL` | 0.10 | Speed = 6 × (1 + this × Speed) |
| `HEAVY_DAMAGE_MULT`, `HEAVY_IMPACT_PER_LEVEL` | 2, 0.1 | unchanged meaning, no floor |
| `BOMB_DAMAGE_MULT`, `BLAST_POWER_PER_LEVEL` | 5, 0.25 | unchanged meaning, no floor |
| `BOMB_COOLDOWN_S` | 25 | unchanged; the Bomb is ready at every run start |
| `TIERS_PER_MAP` | 2 | Tiers per map |
| `MAPS` | the 16 ids of section 3, in order | Replaces `LEVELS`; tier 0 uses `TUTORIAL_MAP` = `'p0'` |
| `TIER_HP_BASE` | 900 | Total HP of tier 1 |
| `TIER_HP_GROWTH` | 1.37 | Per tier up to tier 30 |
| `TIER_HP_LATE_FROM` | 30 | Tier after which the late growth applies |
| `TIER_HP_LATE_GROWTH` | 1.33 | Per tier after tier 30 |
| `MAP_FINAL_TIER_HP_MULT` | 1.2 | Extra HP on each map's second (even) tier |
| `CLEAR_BONUS_FRACTION` | 0.5 | Win bonus × total HP at that tier |
| `TUTORIAL_CLEAR_BONUS_FRACTION` | 4.5 | Tier 0 win bonus (bank ≈ 640 after the tutorial: Power, Toughness, Speed and Coin Value level 1) |
| `COLLAPSE_THRESHOLD`, `COLLAPSE_RATE` | 0.1, 0.25 | unchanged |
| `OUT_OF_BALLS_BANNER_S` | 1.5 | Game seconds of the fail banner |
| `LAST_BOMB_GRACE_S` | 5 | Game seconds to launch a ready Bomb when out of balls |
| `SIM_RUN_OVERHEAD_S` | 4 | Sim only: seconds added per run for summary and tree |
| `TREE_NODES` | table in section 2 | |

Removed: `TIER_HP_EXPONENT`, `LEVELS`, `POWER_PER_LEVEL`, `COIN_VALUE_PER_LEVEL`. These are starting values from a prototype (simplified physics, no Heavy). After the build the game designer runs the real `npm run sim` and retunes until P1–P8 pass.

## 5. Save v3

```json
{
  "v": 3,
  "savedAt": 1766000000000,
  "bank": 4560.5,
  "tier": 7,
  "best": 63.2,
  "tree": { "power": 6, "toughness": 2, "speed": 1, "coinValue": 3, "bulk": 1, "extraBall": 0,
            "bombUnlock": 1, "blastPower": 1, "blastRadius": 0, "recharge": 0, "heavyUnlock": 0, "heavyImpact": 0 },
  "run": {
    "mapId": "snowglobe", "tier": 7, "hp": [0, 0, 3.2, "... W×H numbers"],
    "wallet": 120.4, "earned": 5310.2, "freeLeft": 0, "boughtBasic": 14, "boughtHeavy": 0,
    "balls": [[0, 41], [0, 12], [1, 60]], "bombCooldown": 12.4
  },
  "selected": "basic", "seenHeavy": false, "hintDone": true, "hintWearDone": true, "hint90Done": true,
  "stats": { "pixelsBroken": 5200, "coinsEarned": 40000.2, "picturesCleared": 6, "ballsBought": 180,
             "ballsBroken": 160, "bombsLaunched": 30, "runs": 9, "runsFailed": 2, "taps": 400, "playSeconds": 1820.4 },
  "settings": { "sound": true }
}
```
- `tier` = highest unlocked tier = the tier the next run plays. `best` = best progress % on that tier.
- `run` = the run in progress, or `null` between runs (the game then opens on the summary of the last run if it was just finished, otherwise on the tree with Play). `balls` = [class, HP left] per living ball. On load mid-run the balls regroup (fountain) with their HP left; a bomb in flight is not saved (Bomb ready on load).
- A run that was in the fail banner or win banner when saved is finished on load (fail or win applied, summary shown).
- Loading rules: `tier` not a whole number ≥ 0 → 0; `run.tier` ≠ `tier`, unknown `mapId`, `mapId` ≠ the map for that tier, or wrong `hp` length → `run` dropped (`bank` kept) and a fresh run is offered; ball HP clamped to 1..ballHp; more than 300 balls → first 300; missing new fields → defaults.
- **Migration v1/v2 → v3** (only the owner's test saves exist): tree levels kept for every id that still exists, clamped to the new max levels (new nodes 0); `bank` = 0; `tier` = 0 (heart tutorial); `run` = null (a fresh tier-0 run starts); balls and coins dropped; stats kept (new stats 0); settings kept; hint flags kept, new ones false. Note: old levels mean different effects now (Power was +1 damage, now ×1.18), so an old save is stronger than a fresh one; Reset progress gives a true fresh start.
- Reset progress: fresh v3 state (tier 0, bank 0, tree empty, run null), settings kept.
- Autosave unchanged, plus a save at every run end and every tree purchase.

## 6. Debug URL parameters

- `tier=N`: start a fresh run on tier N (sets the highest tier to N).
- `bank=N`: set the bank. `coins=N`: set the wallet of the current run.
- `balls=N`: summon N basic balls at the run start (free, full HP). `wear=0`: balls never wear (for screenshots and FPS tests).
- `bomb=1`, `seed`, `speed`, `autoplay`, `nosave` unchanged. `level=N` is removed.
- `autoplay=1` plays the whole loop: in a run it uses the run bot; on the summary it buys tree nodes with the tree bot, then presses Next tier / Try again.

## 7. `window.__game` changes

- New: `tier`, `mapId`, `mapIndex`, `bank`, `best`, `wallet` (replaces `coins` during a run; `coins` stays as an alias of `wallet`), `runState`: `'playing' | 'won-banner' | 'fail-banner' | 'summary' | 'tree'`, `run`: `{ earned, freeLeft, boughtBasic, boughtHeavy, alive, lastBombGrace }`, `ballHp` (current max), `ballsAlive`, `ballHpLeft()` (allocates; tests only), `budget` (total HP of the current tier), `events.ballsBroken`, `events.runEnds`, `stats.runs`, `stats.runsFailed`, `stats.ballsBroken`.
- `layout.buttons` adds `summaryUpgrade`, `summaryNext`, `treePlay`, `endRun` (in the pause menu; null on tier 0); `tree` button is null during runs.
- `derived` adds `damage` (float), `ballHp`, `freeBalls`, `coinMult`.

## 8. Bot and `npm run sim`

- **Run bot** (every `AUTOPLAY_TAP_INTERVAL_S` = 0.5 s game time): launch the Bomb if ready and pixels are left; then summon while affordable (free balls first), at most 10 summons per tick, choosing the class with the cheaper next price (Basic on ties). On the summary it acts at once (no wait).
- **Tree bot** (on every summary): buy the cheapest available node, repeat until nothing is affordable; ties by `TREE_NODES` order. Then Next tier / Try again.
- `npm run sim`: seeds 1–5, each plays from a fresh save until 150 game minutes or the first run of tier 41, whichever is first. Game time counts everything in runs (including banners) plus `SIM_RUN_OVERHEAD_S` (4 s) per run. Plus the **lazy** scenario: tier 0, one summon at t = 0, nothing else. Prints per seed: tutorial time, lazy tutorial time, per tier the number of runs and run durations, time when each tier's first run starts, first failed tier, runs per tier averaged over tiers 1–10, 11–20, 21–30, 31–40, run duration min / median / max (tiers 1–30 and all), the share of failed runs after which the tree bot bought at least one node, the longest streak of failed runs without a purchase, final tree levels; then PASS/FAIL for P1–P8 (GAME_DESIGN.md). Exit code 1 on any FAIL. Must finish in under 3 minutes total.

## Edge cases

- Last ball breaks on the same step the last pixel breaks: the win wins (clear is checked before the out-of-balls condition).
- Last ball breaks while collapse is running: no fail; collapse clears the picture.
- Last ball breaks, wallet can afford a ball: no fail; Summon pulses until the player summons (no timer).
- Last ball breaks while the bomb is flying: no fail until it has exploded or fizzled; then re-check.
- Bomb ready but every pixel left is unreachable: it fizzles after 8 s, then the run fails (bounded: at most 5 + 8 s of waiting).
- Free balls left but no balls alive: no fail (the player can summon for free).
- Holding Summon when the last ball breaks and the wallet just affords one: the hold buys it; no fail.
- 300 living balls: Summon says "Max balls"; when some break, Summon works again.
- A ball broken on its first bounce (ball HP 1 after a clamp on load): normal break.
- Clear banner: balls keep wearing; a ball breaking during the banner changes nothing.
- Tree opened from the summary, then the app is closed: on reload the tree (or summary) shows again with Play; no run is lost.
- Page hidden mid-run: game time stops as before; the run continues on return.
- `tier` beyond 32: the map loops (tier 33 = Gift), HP keeps growing. Numbers past 1e15 use the existing exponent format.
- Map file missing for a tier: the next existing map in `MAPS` order is used; if none exist, the Gift.
- The test button during the summary or tree: the bank shown updates at once.
- End run on a run where the first ball has not been summoned: allowed; `run.earned` = 0; it counts as a failed run (best progress unchanged if 0).

## Acceptance criteria

Build
1. `npm run check` passes; `npm run e2e` passes in the Pixel 7 portrait viewport with no console errors and saves screenshots of: tutorial run, a tier-1 run with worn balls, the fail banner, the run summary (fail and win), the tree between runs with the bank and Play button, and the pause menu with End run.
2. With `?seed=1&balls=300&wear=0&nosave=1`, `frameMs` averages ≤ 8 ms over 5 s (phase 2b criterion still holds).

Run start, wear and summon
3. Fresh start (`?seed=1&nosave=1`): `tier` 0, `mapId` 'p0', `wallet` 0, `bank` 0, `ballsAlive` 0, Summon shows "FREE", the bar reads "0% · Tutorial", the tree button is null.
4. Unit test: a ball with ball HP 3 bouncing only between frame walls is removed after exactly 3 bounces; a ball whose one sub-step hits 2 pixels loses exactly 1; a heavy ball plowing through 3 pixels it breaks loses 3; `stats.ballsBroken` and `events.ballsBroken` + 1 per removed ball.
5. Unit test: on tier 0 a ball bouncing 1,000 times keeps its full HP.
6. With Toughness 0, 3, 10: `derived.ballHp` = 60, 69, 90, and every ball summoned in that run starts with exactly that HP.
7. Prices in one run with Cheaper Balls 0: free, 3, 4, 5, 6, 8 (round(3 × 1.28^(k−1))); with Cheaper Balls 2 the first paid ball costs 2 (round(3 × 0.81)); after a new run starts, the first summon is free again and the next costs 3.
8. With Extra Ball 2: the first 3 summons of every run are free; the 4th costs 3.
9. In an e2e run the ball sprites change through the 4 wear stages (sampled `ballHpLeft()` values cross 0.75, 0.5 and 0.25 of `ballHp`), and `audio.played.ballBreak` increases when a ball breaks.

Fail and win
10. Unit test: with 0 living balls, 0 free balls, wallet below the next price and the Bomb locked, the run fails in that step; `runState` becomes 'fail-banner', after 1.5 s game time (± 1 step) 'summary'; `bank` increased by exactly `run.earned`; `tier` unchanged; `stats.runsFailed` + 1.
11. Same with the Bomb ready: no fail for 5.0 s (± 1 step), "Last bomb!" visible, then fail. Launching the bomb within the 5 s: no fail while it flies; if its coins afford a ball afterwards, no fail at all.
12. Same with the Bomb recharging: immediate fail.
13. Last ball breaking during collapse or the clear banner never fails the run; the picture clears.
14. Last ball breaking with wallet ≥ next price: no fail for 60 s of game time; Summon pulses; after a summon play continues.
15. Win: clear bonus = 0.5 × `budget` × coin multiplier added once; banner "Tier T cleared!" 2.5 s; then `bank` + `run.earned` (including the bonus), `tier` = T + 1, `best` = 0, summary with "Next tier"; pressing it starts a run on T + 1 with wallet 0 and full HP.
16. Pause → End run → confirm: the run ends as a fail at once, bank + `run.earned`, summary shown. End run does not exist on tier 0.
17. Summary shows map name, tier, "Broken a / b (p%)", "Best" on a fail, coins earned, bank, and the two buttons (each ≥ 140 × 56 CSS px); tapping outside does nothing.

Bank and tree
18. During a run `layout.buttons.tree` is null and no tree purchase is possible (`buyNode` returns 'locked' while `runState` is 'playing' or a banner).
19. Summary → Upgrade opens the tree with "Bank <value>" and Play Tier T; buying deducts exactly the node cost from `bank` (Power level 0 → 200, level 1 → 300, level 2 → 450); Play starts the run with the new derived values (`derived.damage` = 1.18^Power within 1e-9).
20. "+100T (test)" adds exactly 1e14 to `bank` from any screen.
21. Unit tests of `derived`: Power 0/1/5 → damage 1, 1.18, 2.2878 (±0.0001); Coin Value 3 → ×1.259712; Heavy Impact 2 with Power 1 → heavy damage 1.18 × 2 × 1.2; Blast Power 2 with Power 0 → bomb damage 7.5; no value is floored.

Tiers and maps
22. Unit tests of `budget(T)`: T = 1 → 900, 2 → 1,479.6, 3 → 1,689.21, 30 → 900 × 1.37^29 × 1.2, 31 → 900 × 1.37^29 × 1.33, 32 → 900 × 1.37^29 × 1.33^2 × 1.2 (each ±0.01%); tier 0 uses base HP.
23. Unit test: for every map in `MAPS` and T ∈ {1, 2, 17, 33}, the sum of all pixel max HP equals `budget(T)` (±0.01%) and each pixel's max HP is proportional to its palette HP.
24. Map for tiers 1, 2, 3, 32, 33, 34: Gift, Gift, Flower, Guitar, Gift, Gift (with all maps present); with a map file missing the next existing map is used and no error is thrown.
25. HUD text: "37% · Flower · Tier 4" format on tiers ≥ 1; the progress bar has the 90% marker; the two hints ("Balls wear out with every bounce", "Break 90% and the rest crumbles!") each appear once per save.

Save
26. Reload mid-run: tier, map, every pixel HP, wallet, `run.earned`, free balls left, bought counts, each living ball's class and HP left, bank, tree, best and settings match; balls regroup at S; saved JSON has `v` = 3 and every field of section 5.
27. Reload on the summary or tree: the same screen returns with the same bank; no run is in progress.
28. Unit tests: v2 save with tree `{ power: 30, speed: 20, bulk: 12, ... }` and coins 1e14 → v3 with power 30, speed 10 (clamped), bulk 12, toughness 0, extraBall 0, bank 0, tier 0, run null, stats kept; a v1 save the same way; v3 with a `run` whose `mapId` does not match its tier → run dropped, bank kept; v3 with `v` = 99 → backed up as before.
29. Reset progress → fresh v3 state (criterion 3), Sound setting kept.

Simulator
30. `npm run sim` runs the run bot, tree bot and lazy scenario as in section 8, prints every listed metric and PASS/FAIL for P1–P8, exits 1 on any FAIL, and finishes in under 3 minutes.
31. `?autoplay=1&speed=16&seed=1&nosave=1` plays tutorial → tier 1 → tier 2 (through summaries and tree purchases) within 120 s real time with no console errors.

## Prototype results (designer's scratch model, for reference)

Simplified physics (mirror box, 1 sub-step, no Heavy, bomb modelled as a blast every cooldown), the numbers above, 5 seeds: tutorial 8–10 s (bot), lazy tutorial 71–101 s; Gift tier 1 won on the first try in every seed (118–160 s); tiers 1–20: 1.0 runs per tier; tiers 21–30: 1.1–1.4; tiers 31–40: about 3–5; tier 30 first reached at 54–60 min; first failed run at tier 26–30; run median about 85 s, tiers 1–30 max 278–348 s; 11 of 13 failed runs were followed by a purchase. The real sim decides; expect to retune `TIER_HP_GROWTH`, `BALL_HP` and node costs.

### Real sim retune (2026-12-17, game designer)

The real build was far easier than the prototype (tier 30 at 18:45, first fail at tier 40, runs of 14–20 s at tiers 6–21, Heavy at 3× and cheap capped nodes made damage outrun HP). Changed in `src/config/balance.ts`: BALL_SPEED 6 → 8, HEAVY_DAMAGE_MULT 3 → 2, TOUGHNESS_PER_LEVEL 0.10 → 0.05, TUTORIAL_CLEAR_BONUS_FRACTION 3.0 → 4.5, TIER_HP_GROWTH 1.38 → 1.37, TIER_HP_LATE_GROWTH 1.40 → 1.33, MAP_FINAL_TIER_HP_MULT 1.5 → 1.2, and the node costs in the tree table above. Result (all 5 seeds identical): tutorial 0:07, lazy 0:40; tier 1 won first try in 82 s; tiers 1–20 1.00 runs per tier, runs 33–92 s; first failed run at tier 26; tiers 21–30 1.70 runs per tier; tier 30 at 55:19; tiers 31–40 4.80 runs per tier, tier 33 at 99:36; median run 71 s (tiers 1–30), max 303 s; 21 of 27 failed runs followed by a purchase. P1–P8 pass.
