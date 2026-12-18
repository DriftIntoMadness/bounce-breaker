# Phase 2d: owner feedback after the run-loop playtest (2026-12-18)

Lead-written contract. Overrides phase2c-runs-economy.md / phase2c-api.md where they differ.
Numbers marked *(tune)* are starting values; the game designer tunes them with `npm run sim`.

## Owner's words (source of truth)

- "Tutorial level, the ball should disappear/break much quicker to show that mechanic."
- "When a block breaks, add an animation pop up on it showing +X to show how much money it generated."
- "The money should not reset after each level, it stays, you should be able to upgrade, and if you don't upgrade, the money stays."
- "After 60 seconds of the first ball being launched, if the map isn't cleared, auto speed everything up by 3x so it ends soon. If it doesn't end after another 60 seconds, speed up 5x times."
- Pacing: "you can make real failures around 12-13, but don't make it exponential until level 30, since players still need to be able to progress."
- Banking everything earned: keep (incremental).
- Bomb: "Too slow, make it 20 seconds, and as you scale in the skill tree, make it 5 instead of 10 seconds in the end."
- "1 second view of the whole picture is good" (before the zoom-in).
- Naming: "Level 1 - Gift - Tier 1 ... until tier 3. Then, level 2 - name - tier 1/2/3 ..."

## 1. One persistent coin balance (replaces wallet + bank)

- `game.coins` is the only balance. It is saved, never reset by a run start, a win or a fail. Only Reset progress zeroes it.
- Summon is paid from `coins`; tree nodes are paid from `coins`. Coins earned in a run are added to `coins` immediately (no end-of-run banking step).
- `run.earned` stays (coins earned this run, for the summary). `run.clearBonus` is added to `coins` at the win.
- Compatibility: `game.bank` and `game.wallet` become getters returning `coins` (deprecated; keep for tests/debug API until removed). `addBank(n)` adds to `coins`. `?bank=N` and `?coins=N` both set `coins`.
- The tree stays between runs (summary → Upgrade → tree → Play). Money not spent stays.
- Ball price still escalates per run: `ballPrice(cls, boughtThisRun)` resets at every run start (base 3, growth 1.35; designer recommends scaling the base with the tier, see section 8).
- Fail condition unchanged in shape: no living balls, no free balls, `coins` < cheapest unlocked ball price, no bomb flying (last-bomb grace as before).
- Summary: "Coins earned +X" and "Coins Y" (was "Bank"). Tree header "Coins Y".

## 2. Tutorial wear

- Tier 0 balls wear (TUTORIAL_WEAR = true) with their own low HP: `TUTORIAL_BALL_HP` (12), so the first ball visibly darkens and breaks within ~10 s.
- The tutorial still cannot be lost: on tier 0, when the fail condition would trigger, grant one free ball instead (Summon shows FREE).
- Bot still clears it ≤ 60 s; a lazy player ≤ 90 s.

## 3. Pixel coin pop-ups (+X)

- Logic exposes a ring buffer `game.coinFx { head, x: Float32Array, y: Float32Array, amount: Float64Array, time: Float64Array }`, capacity `COIN_FX_CAPACITY` (128), written when a pixel breaks: cell centre (grid units), the coins that pixel generated in total (all damage dealt to it × coin multiplier, i.e. what was credited for it), game time. Collapse breaks (the 90% crumble) are NOT written (too many at once); the clear bonus is not a pop-up.
- UI draws "+X" (format.ts short format, gold, outlined, pixel font size relative to cell, readable at fit zoom) rising ~1 cell and fading over ~0.7 s. At most ~40 visible; when full, skip new ones. Cache formatted strings; no per-frame allocations. Only pop-ups inside the camera view are drawn.

## 4. Auto speed-up

- Last-bomb grace (gate fix): `run.lastBombGrace` is real seconds: it starts at `LAST_BOMB_GRACE_S` and loses STEP_S / autoSpeed per step, so it lasts 5 real seconds at ×1, ×3 and ×5.

- Each run tracks real-time-equivalent seconds since its first ball launch: `run.realSince` += step / `game.autoSpeed` each fixed step, counting from the first Summon (or free ball) of the run.
- `game.autoSpeed`: 1, then 3 once `realSince` ≥ `AUTO_SPEED_1_AT_S` (60), then 5 once ≥ `AUTO_SPEED_2_AT_S` (120). Constants in balance.ts: `AUTO_SPEEDS = [{ at: 60, speed: 3 }, { at: 120, speed: 5 }]`.
- Resets to 1 at run start. Not active during banners/summary (the banner timers run at 1×). Applies to every tier including the tutorial.
- The UI's FixedStepClock runs `debugSpeed × game.autoSpeed`. HUD shows a small "×3" / "×5" badge next to the progress text while active, and plays no extra sound.
- Bomb recharge, wear, everything runs in game time (so it all speeds up together).
- Sim: every reported time (run length, time to tier N, P targets) is real time = Σ step / autoSpeed (plus the per-run overhead), not game time.

## 5. Three tiers per map, level naming

- `TIERS_PER_MAP = 3`. Tier T ≥ 1 plays map `((T − 1) div 3) mod 16`; budget map-final multiplier applies on T % 3 == 0.
- `game.levelNumber` = floor((T − 1) / 3) + 1 (keeps counting after the maps loop: Level 17 - Gift - Tier 1); `game.tierInLevel` = ((T − 1) mod 3) + 1. Tier 0: levelNumber 0.
- Display everywhere (HUD, summary title, tree Play button): "Level 1 - Gift - Tier 1"; tutorial: "Tutorial". HUD: "37% · Level 1 - Gift - Tier 1" must fit at 360 px (shrink or wrap to two lines). Play button: "Play Level 1 - Tier 2" (or "Play" + line below; must fit).

## 6. Bomb recharge

- `BOMB_COOLDOWN_S = 20`. The Recharge node lowers it to 5 s at its max level *(tune the curve; spec value at max must be exactly 5)*.

## 7. Intro

- At every run start (and first load), the camera shows the whole picture (fit) for 1 s, then animates into the zoomed-in start view (existing intro mode). The intro does not block Summon.

## 8. Pacing targets (designer, 2026-12-18)

Targets in GAME_DESIGN.md "Pacing targets" (P1–P8, all real time): P1 tutorial ≤ 60 s bot / ≤ 90 s lazy; P2 tier 1 won first try in 60–180 s; P3 tiers 1–10 ≤ 1.2 runs/tier, runs 20–240 s; P4 first failed run at tier 11–14; P5 tier 30 reached in 45–75 min, tiers 13–30 1.2–2.0 runs/tier; P6 tiers 31–40 ≥ 2.5 runs/tier, tier 33 within 150 min; P7 no run < 20 s, ≥ 85% of runs 30–180 s, ≥ 95% ≤ 300 s; P8 ≥ 75% of fails followed by a purchase, never 4 in a row without one.

Run bot (sim and ?autoplay=1, src/game/bot.ts) now plays like a saver: buys a ball only if its price ≤ 2 × the coins a ball life earned (this run, else last run) or ≤ 5% of the coins at run start; never during collapse or the win banner; out of balls it buys a not-worth-it ball only from 50% progress and for ≤ half the coins, otherwise it ends the run (End run) and keeps the coins.

Boss tiers (lead decision 2026-12-18): Tier 3 of each level (T % 3 == 0) multiplies budget(T) by `bossMult(L)` (tiers.ts) = MAP_FINAL_TIER_HP_MULT (1.0) before BOSS_FROM_LEVEL (4), then 1 + (BOSS_HP_PEAK 6 − 1) × BOSS_HP_DECAY (0.75)^(L − 4): ×6 at tier 12, ×4.75 at 15, ×3.8 at 18, ×1.9 at 30. Ball prices follow the boss budget through tierPriceScale.

Tuned numbers (src/config/balance.ts): TIER_HP_BASE 600, TIER_HP_GROWTH 2.0 up to tier 30, TIER_HP_LATE_GROWTH 1.75 after; MAX_TIER 1000; BASIC_BALL_GROWTH 1.25; BALL_PRICE_TIER_EXP 0.6; HEAVY_DAMAGE_MULT 1.5; TUTORIAL_BALL_HP 12; TUTORIAL_CLEAR_BONUS_FRACTION 8; CLEAR_BONUS_FRACTION 0.5. Tree: Power growth 1.3, Toughness 3.5, Speed 3.2, Extra Ball 8, Blast Radius 5, Recharge 4, Heavy Balls 800 at Power 3, Heavy Impact max 20. P7 ≥ 80% of runs 30–180 s; P8 revised: ≥ 50% of fails followed by a purchase, never 5 in a row without one.

Result: all P1–P8 pass. First fail tier 12 in every seed; failing tiers 12 (3 runs), 24 (2), 27 (4–5), 30 (9), then 32+; tier 30 at 64–70 min; tiers 13–30 1.7 runs/tier; 31–40 about 7.

## 9. Save v4

- v3 → v4: `coins = bank (+ run.earned of a saved mid-run)` (gate fix: v3 banked every earned coin at the run end, so bank + wallet would lose the coins already spent on balls); tier mapping from 2 tiers/map to 3: v3 tier T ≥ 1 → map m = ceil(T / 2) → new tier (m − 1) × 3 + 1; a saved mid-run is dropped in this migration (lands on the summary/tree of the new tier with coins kept); tree levels kept; Recharge node level clamped to its new max; hints kept; `lastRun` dropped.
- Older saves chain v1 → v2 → v3 → v4.
