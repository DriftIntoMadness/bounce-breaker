# Phase 4c: random ball spawns (lead contract, 2026-12-18)

## Owner's words (source of truth)

- "Instead of being able to choose which ball you're shooting, let's make it so that you have one button to spawn balls, but they're spawned randomly based on chance."
- "Depending on the power of a ball, it should have lower spawn chance."
- "Skill trees should be able to increase the spawn chance of all balls."
- "The basic ball is the default one and I'd say that when you increase spawn % chance for a certain ball, you're lowering basic ball spawn chance."
- He approved the lead's proposal below ("Yes, build it"), including moving Heavy to a late Legendary unlock.

## 1. Rarities, unlocks, odds

| Class | Rarity | Unlock node needs | Chance when unlocked | Chance at max Chance node | Value target (× Basic) |
|---|---|---|---|---|---|
| Basic | common | always | the rest | n/a | 1 |
| Bouncy | uncommon | Level 2 | 8% | 15% (7 levels, +1%) | ~1.5 |
| Burning | uncommon | Level 3 | 8% | 15% (7 levels, +1%) | ~1.5 |
| Drill | uncommon | Level 4 | 8% | 15% (7 levels, +1%) | ~1.5 |
| Splitter | rare | Level 5 | 4% | 8% (4 levels, +1%) | ~2.5 |
| Seeker | rare | Level 6 | 4% | 8% (4 levels, +1%) | ~2.5 |
| Midas | rare | Level 7 | 4% | 8% (4 levels, +1%) | ~2.5 in coins |
| Explosive | epic | Level 8 | 2% | 5% (6 levels, +0.5%) | ~6 |
| Heavy | legendary | Level 9 (still also Power ≥ 3) | 1% | 3% (4 levels, +0.5%) | ~10 |

- Basic's chance = 1 − sum of the unlocked specials' chances, never below `SPAWN_BASIC_FLOOR` = 20% (if the specials add up to more than 80%, scale them all down proportionally). With the table the floor is never reached (max sum 77%), it is a safety net.
- Locked classes have chance 0. The mini ball is never rolled.
- "Value target" = how many Basic balls one ball is worth in the sim (what `priceFactor` measured before). Today Bouncy 0.8, Drill 0.9, Burning 1.0 are below target: buff them (damage, HP, their own numbers) so rolling a special never feels like a loss. Rarer = stronger.
- Old saves that already own `heavyUnlock` (or any unlock now behind a higher Level) keep it. The Level requirement only gates buying.

## 2. Summon

- One Summon button. Each paid summon rolls the class with the game `Rng` (seeded, reproducible) from `spawnChance`, then spawns it exactly like today (summon direction, ball HP, etc.).
- Free balls (`run.freeLeft`, tutorial) are always Basic.
- One price for every summon: the shared ladder without a class factor: `round(BALL_PRICE_BASE × BALL_PRICE_GROWTH^(paid this run) × discount × tierPriceScale)`, at least 1. Remove `priceFactor` from the price (remove the field if nothing else needs it). Retune BASE/GROWTH as needed.
- Hold to repeat Summon stays as it is.
- The class picker, `selected`, `select()`, `seenHeavy` / the Heavy "NEW" badge and `selectAffordable` go away.

## 3. Skill tree

- 8 new nodes, one per special class: `bouncyChance`, `burningChance`, `drillChance`, `splitterChance`, `seekerChance`, `midasChance`, `explosiveChance`, `heavyChance`. Parent = that class's Unlock node (level 1). Max levels as in the table. Costs: designer (cheap enough that a player picks one up soon after the unlock).
- No global "luck" node for now.

## 4. Logic API (contract between designer and UI)

- `BALL_CLASSES[c].rarity: Rarity` with `type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary'`; export `RARITIES` (that order). Balance: `SPAWN_CHANCE_BASE`, `SPAWN_CHANCE_MAX` (per class, or as fields on BALL_CLASSES), `SPAWN_BASIC_FLOOR`.
- `game.spawnChance: Float64Array` (length BALL_CLASSES.length), recomputed in `refreshDerived()`, sums to 1.
- `game.summonPrice: number` getter: −1 at MAX_BALLS, 0 for a free ball, else the price. Replaces `nextPrice(cls)` for the UI and bot.
- `game.summon(): SummonResult` rolls and buys. `game.buyBall(cls)` stays (tests, debug), does not roll.
- `game.spawnFx` ring buffer like `breakFx` (capacity 32): `head`, `cls: Uint8Array`, `time: Float64Array`; written on every spawned ball (paid or free, not minis). The UI reads entries since the last head it saw.
- Debug: `game.forceClass: number` (−1 = roll). URL `force=<class key>` sets it (only if unlocked), so QA can see each rarity's effect.
- Run summary keeps per-class counts (`run.bought`).

## 5. Save (v7)

- `selected` and `seenHeavy` are ignored when loading and no longer written. New nodes missing = 0. Old saves (v1–v6) still load.

## 6. Bot and sim

- Bot: just calls `summon()` while affordable (free balls first); `BOT_CLASS_PREFERENCE` goes. Tree bot also buys Chance nodes.
- Sim: P1–P8 still pass (first wall ~tier 12, tier 30 ~45–65 min). Also print per seed: average Basic share of spawns at tier 10 / 20 / 30, and spawn counts per class.

## 7. UI (preview 2)

- Summon button: price + a neutral ball icon (no class colour). The picker row's space goes back to the layout.
- Spawn reveal at the start cell, by rarity: uncommon green `#4ade80`, rare blue `#3b9cff`, epic purple `#b05cff`, legendary gold `#ffc83d`. Ring flash in that colour; from rare up a short label pop ("RARE!", "EPIC!", "LEGENDARY!"); a chime that rises with rarity; legendary adds a bigger flash, a short shake and a vibration (respect the Shake and Vibration settings). Basic: today's summon flash only. Capped and allocation-free like other FX.
- Odds panel: a small "%" button beside Summon opens a panel (like the pause overlay; the game pauses) listing unlocked balls with rarity colour, name and chance; locked ones show "?" and "Reach Level N". Close returns to play.
- Tree: Unlock nodes say they add the ball to Summon at its base chance; Chance nodes show "8% → 9%".
- All text in `src/text/strings.ts`.

## 8. Special pixels unlocked in the tree (preview 3, owner request 2026-12-18)

Owner's words: "I want all special blocks on maps to be unlocked through the skill tree as well, with % chance for spawn rates, but it should not overwhelm the whole map, it should be low percentages, basically what we have now, but unlockable with scaling %. I'm talking about the bomb blocks, the splitter, the golden one, and all other." ("the splitter" = the ball pixel that drops a free ball.)

- No special pixels on a map until their Unlock node is bought (the tutorial included: it has none). Old saves start with them locked (nothing granted).
- Each kind = Unlock node + one "more of them" node; the share of a picture's pixels that become that kind (placement stays the deterministic (map, tier) hash, never the game Rng):

| Kind | Unlock node (parent, needs) | Share when unlocked | Share at max | Today |
|---|---|---|---|---|
| Gold pixel (×10 coins) | `goldPixelUnlock` (Coin Value 1, Level 1) | 0.3% | 0.8% (5 levels, +0.1%) | 0.5% |
| Ball pixel (free ball) | `ballPixelUnlock` (Extra Ball / Toughness branch, designer picks, Level 2) | 0.15% | 0.4% (5 levels, +0.05%) | 3–5 per picture (~0.2%) |
| Bomb pixel (blasts its neighbours) | `bombPixelUnlock` (Bomb branch, Level 3) | 0.5% | 1.5% (5 levels, +0.2%) | 1% from Level 2 |

- At least 1 pixel of a kind once it is unlocked (as gold today). All three at max ≈ 2.7% of a picture: never overwhelming.
- Upgrade node ids: `goldPixelChance`, `ballPixelChance`, `bombPixelChance`. Costs: designer, cheap enough to matter early.
- Tree text shows the share as "% of pixels" (e.g. "Gold pixels: 0.3% → 0.4%").
- Save: new nodes missing = 0. Sim P1–P8 still pass (specials used to give 3–6% of run coins for free; retune if the early game slows).

## 9. Auto Summon skill (preview 4, owner request 2026-12-18)

Owner's words: "Somewhere in the middle of the skill tree, so after let's say ~30-45 minutes of play, I want the player to have an option to purchase in the skill tree a skill that will allow them to enable/disable automatic ball spawning. First, it will be a skill that can be used and lasts for 5 seconds, and it can then be upgraded in the skill tree to be permanent so it always spawns balls automatically after leveling it up 10 times, but that shouldn't be something the player can unlock quickly and upgrade too quickly, as we still want them involved."

- Node `autoSummon` ("Auto Summon"), max level 10, parent `bulk` (Cheaper Balls ≥ 1), `minLevel` chosen so a normal player can first buy it after ~30–45 min of play (sim: check the tree bot buys level 1 between 30 and 45 game-min; around Level 8).
- Levels 1–9: an active skill. Tap the Auto button: for `duration` seconds the game summons by itself at the hold-to-repeat rate while coins allow (same rules as a Summon: paid, rolled class, MAX_BALLS, only while playing). Then a `cooldown` before it can be used again. Level 1: 5 s duration. Each level adds duration and trims cooldown (designer, e.g. 5 s → 25 s, cooldown 45 s → 25 s). Manual only (it never fires by itself), first use of a run starts ready.
- Level 10: permanent. The button becomes an On/Off toggle; while On it summons whenever affordable, all the time. The toggle state is saved (default On when level 10 is first bought).
- Slow on purpose: costs grow steeply so level 10 needs roughly 1.5–2 h of total play or more (sim: report the game-min at which the tree bot reaches levels 1, 5 and 10). The player must still tap through the mid game.
- Logic API: `game.autoSummon` state (`'locked' | 'ready' | 'active' | 'cooling' | 'on' | 'off'`), `game.autoTimeLeft`, `game.autoCooldownLeft`, `game.useAutoSummon()` (levels 1–9) and `game.setAutoSummon(on: boolean)` (level 10). Summons it makes count like normal summons (stats.taps not incremented).
- UI: an "Auto" button in the tool row next to Bomb: hidden while locked; shows a draining bar while active, a recharge ring while cooling; at level 10 an On/Off toggle look. Tree text: "Auto Summon: 5 s → 7.5 s, recharge 45 s → 43 s", level 10 "Always on (toggle)".
- Save: node level + toggle state; missing = 0 / On.

## Ownership

- **Designer (preview 1)**: `src/config/balance.ts`, `src/game/**` (+ tests, README), `scripts/sim.ts`, `GAME_DESIGN.md`, and the minimum UI glue so it builds and plays: remove the picker and `selected` uses in `src/ui/hud.ts`, `src/ui/app.ts`, `src/ui/debugApi.ts`, names for the new nodes in `src/text/strings.ts` / `src/ui/treeText.ts`, e2e specs that used the picker.
- **Screens engineer (preview 2)**: `src/ui/**`, `src/style.css`, `src/text/strings.ts`, sounds, e2e for the reveal, odds panel and tree text.

## Designer notes (preview 1, 2026-12-18)

Final numbers as built (`src/config/balance.ts`; `npm run sim` P1–P8 all pass).

### Odds and Chance nodes

| Class | Rarity | Unlock (Level / cost) | Chance 0 → max | Chance node: base cost × 1.6^level, max level |
|---|---|---|---|---|
| Basic | common | – | the rest (floor 20%; 23% with every Chance node maxed) | – |
| Bouncy | uncommon | L2 / 40 | 8% → 15% | 30, 7 |
| Burning | uncommon | L3 / 80 | 8% → 15% | 60, 7 |
| Drill | uncommon | L4 / 120 | 8% → 15% | 90, 7 |
| Splitter | rare | L5 / 100 | 4% → 8% | 120, 4 |
| Seeker | rare | L6 / 160 | 4% → 8% | 150, 4 |
| Midas | rare | L7 / 200 | 4% → 8% | 180, 4 |
| Explosive | epic | L8 / 220 | 2% → 5% | 240, 6 |
| Heavy | legendary | L9 + Power 3 / 260 | 1% → 3% | 300, 4 |

The tree bot buys each Chance node within one or two runs of its unlock (a tier-4 clear pays ~500 points, a tier-25 clear ~600k), so "picked up soon after the unlock" holds. Open question for later: from Level 5 on, unlocks and Chance nodes cost a tiny share of a run's points (no decision at all). Scaling them to 10–30% of a clear at their level cost 10–18 min to tier 30 in the sim (points diverted from Power), so that needs its own pass.

### Class strength (worth = Basic balls one ball replaces)

Measured with the bot's own tree at tiers 12 / 20 / 26 / 30, two ways (15 balls on a fresh picture until they wear out; a whole clear at one summon per 0.5 s), averaged:

| Class | Changes | Worth |
|---|---|---|
| Bouncy | damage 0.8 → 0.85 | ~1.8 |
| Burning | ball HP × 0.35 → 0.4 (max 0.8 unchanged) | ~1.6 |
| Drill | ball HP × 0.6 → 1.0, max 1.2 → 1.5; damage 1 | ~1.6 |
| Splitter | damage 1 → 1.6 | ~2.3 |
| Seeker | damage 1 → 1.75 | ~2.4 |
| Midas | coins × 3 → 5 (max 6 → 7); Midas Damage +0.1 → +0.05 per level | 2.5 → 7 in coins |
| Explosive | damage 1 → 2; splash 0.3 → 0.5 (max 0.5 → 0.7) | ~4 at unlock, ~9 with Explosive Power / Size (avg ~6) |
| Heavy | damage 3.5 → 16; Heavy Impact +5% → +2.5% per level; wear 2× and speed 0.75× kept (owner) | ~9.5 |

Note: the old price factors (Bouncy 0.8, Drill 0.9, Burning 1.0) under-rated those classes: in this measure Bouncy at 0.8 damage is already ~1.6× Basic (frame bounces are free), so it needed only a small buff.

### Economy

- One price per summon: 4 × 1.11^(paid summons) × Cheaper Balls × tier scale (growth 1.12 → 1.11, base 4 unchanged).
- Skill points: 120 × (HP / boss / 900)^0.46 (was 82 × …^0.48): more points early, about the same by tier 30.
- Toughness / Speed / Cheaper Balls cost growth 1.73 / 1.67 / 1.5 → 1.45 / 1.45 / 1.35 (they arrive by tiers 5–10, still max before tier 30).
- Why: Heavy used to be bought from about tier 4 at 10× price for one ladder step, a big early boost. As a Level 9 legendary it is gone from the early game; without these changes tiers 7–11 ran 45–110 s, the first fail came at tier 10–11 and tier 30 at 66–72 min.

### Sim, before / after (seeds 1–5)

| | Before (phase 4b, picker) | After (phase 4c) |
|---|---|---|
| P1 tutorial bot / lazy | 0:05 / 0:36 | 0:05 / 0:36 |
| P2 tier 1 | W 37–40 s | W 42–47 s |
| P3 tiers 1–9 | 1.00 runs/tier, 21–40 s, T7–9 med 24–26 | 1.00 runs/tier, 20–47 s, T7–9 med 34–37 (< T1 42–47) |
| P4 first fail | 12 (all seeds) | 12 (all seeds) |
| P5 tier 30 / runs 13–30 | 48:29–50:31 / 1.78–1.83 | 48:54–50:48 / 1.78–1.89 |
| P6 runs 31–40 / tier 33 | 6.0–6.2 / 68–70 min | 5.9–6.1 / 74–77 min |
| P7 runs 30–180 s | 92–95% | 94–96% (min 20 s) |
| P8 fails followed by a purchase | 45–48 of 64–67, streak ≤ 3 | 38–41 of 57–60, streak ≤ 3 |
| Basic share of rolled summons, tier 10 / 20 / 30 | – | ~65–70% / ~29–34% / ~22–23% |

Paid spawns per seed (150 sim minutes): ~4,100 Basic, 2,050–2,300 each uncommon, 1,020–1,160 each rare, ~630–650 Explosive, ~340–375 Heavy.

The P-target texts did not change.

### Player check (5 minutes on a bus)

- Tiers 1–11 are one run each of 20–60 s: the next upgrade and the next tier are always close.
- Wow moments: a new class every level from Level 2 to 9 (one per ~3 tiers), rarity rolls on every summon, and late runs see a Heavy or Explosive several times per run (Explosive 2–5%, Heavy 1–3% of ~100 summons).
- Quit risks to watch: boss walls after tier 30 are still steep (one seed needed 15 runs on tier 36; P8 still holds because fails keep buying nodes). Seeds see the first Heavy only at tier 25+, so the owner's favourite ball now arrives about 25 minutes in.

### Implementation notes for preview 2

- `game.summonPrice`, `game.spawnChance`, `game.spawnFx` (cls, time; written for paid and free Summon balls, not for minis or ball-pixel balls), `game.forceClass` / `setForceClass(key)`, `BALL_CLASSES[c].rarity`, `RARITIES` as in §4. `classChanceAt(cls, level)` (spawn.ts) gives a class's own chance at a Chance level (tree text uses it).
- `?force=<key>` is stored for any buyable class and applies only while that class is unlocked (so QA can pass it before buying the unlock in the tree).
- The class picker row's slot is still reserved by `src/ui/layout.ts` (`chipBasic` / `chipHeavy` rects) and its CSS is still in `src/style.css`: both are for the screens engineer.

## Designer notes (preview 3, 2026-12-18)

Special pixels are unlocked and scaled in the tree (§8). Built as specified; `npm run sim` P1–P8 all pass.

### Final numbers (`src/config/balance.ts`)

| Node | Name | Parent (level) | Reach Level | Max | Cost | Effect |
|---|---|---|---|---|---|---|
| `goldPixelUnlock` | Gold Pixels | Coin Value (1) | 1 | 1 | 20 | gold pixels 0.3% of every picture (×10 coins) |
| `goldPixelChance` | More Gold | Gold Pixels (1) | – | 5 | 60 × 1.6^level (60, 96, 154, 246, 393) | +0.1% per level → 0.8% |
| `ballPixelUnlock` | Ball Pixels | Extra Ball (1) | 2 | 1 | 50 | ball pixels 0.15% (each drops a free Basic ball) |
| `ballPixelChance` | More Balls | Ball Pixels (1) | – | 5 | 100 × 1.6^level (100 … 655) | +0.05% per level → 0.4% |
| `bombPixelUnlock` | Bomb Pixels | Bomb (1) | 3 | 1 | 100 | bomb pixels 0.5% (blast their 8 neighbours) |
| `bombPixelChance` | More Bombs | Bomb Pixels (1) | – | 5 | 150 × 1.6^level (150 … 983) | +0.2% per level → 1.5% |

- Count per kind = 0 while locked, else max(1, round(share × the picture's pixels)); the tutorial follows the same rule (so a fresh save has none anywhere). A "More" level without its Unlock gives nothing (a hand-edited save cannot leak specials).
- Placement: same (map, tier) hash as before, lowest hashes → ball, then gold, then bomb pixels; the counts come from `game.derived` (`ballPixelShare` / `goldPixelShare` / `bombPixelShare`). Recomputed at run start and after a load. The tree can only be bought on the summary, so a reload mid-run gives the same cells as the run start. Allocation-free per step (placement runs only at run start / load).
- Ball pixels hang under Extra Ball (free balls), not Toughness. Side effect: the Coins branch is now 2 columns wide (Cheaper Balls and Gold Pixels under Coin Value) and moved to its own row under the Ball branch.
- Save: no version bump. The tree is saved by node id; missing ids load as 0, so old saves start with all three kinds locked and are granted nothing (unit test).
- Tutorial points 32 → 40 (`TUTORIAL_POINTS`): tier 1 lost its 3–5 free ball pixels and 1 gold pixel and took 48–54 s (P2 asks 35–50 s for the bot).
- Debug: `?specials=1` owns the three Unlocks (Chance levels kept) and places the pixels at once (`game.debugUnlockSpecials()`); `e2e/fx.spec.ts` uses it.
- Tree text: Unlock "Gold pixels appear on every map (0.3% of the picture): ×10 coins", "More" nodes "Gold pixels 0.3% → 0.4% of the picture" (max: "Gold pixels 0.8% of the picture"). Names and lines are provisional for the writer (`src/text/strings.ts`): "More Ball Pixels" / "More Bomb Pixels" did not fit a tree node at 360 px, hence "More Balls" / "More Bombs".

### Cost tuning (what I tried)

| Try | Unlocks | "More" nodes | Tutorial pts | Result |
|---|---|---|---|---|
| 1 | 20 / 150 / 300 | 40 / 120 / 200 × 1.8 | 32 | P2 FAIL (tier 1 48–54 s); tier 30 52–60 min |
| 2 | 20 / 80 / 150 | 40 / 80 / 120 × 1.8 | 60 | P3 FAIL (tier 1 36–41 s, now faster than tiers 7–9) |
| 3 | 20 / 50 / 100 | 40 / 80 / 120 × 1.5 | 45 | P3 FAIL on one seed (T7–9 median 40 = T1 40) |
| 4 | same + Power growth 1.125 → 1.12 | | 45 | P5 FAIL (tier 30 at 33–35 min): Power is the late game's lever, left alone |
| 5 | 20 / 50 / 100 | 25 / 40 / 60 × 1.5 | 45 | P3 FAIL (T7–9 median 43–48 s): the cheapest-first bot spends early points on "More" nodes instead of Power |
| **final** | **20 / 50 / 100** | **60 / 100 / 150 × 1.6** | **40** | **all pass** |

Lesson: at these small shares the "More" nodes are worth less than Power per point early, so they must not be the cheapest thing in the tree before tier ~6. The Unlocks are cheap (the "wow" of new pixels on the map), the "More" nodes are a mid-game buy.

### Sim, before / after (seeds 1–5)

| | Before (preview 1, specials free) | After (preview 3) |
|---|---|---|
| P1 tutorial bot / lazy | 0:06–0:07 / 0:39 | 0:07–0:08 / 0:40 |
| P2 tier 1 | W 43–49 s | W 39–43 s |
| P3 tiers 1–9 | 1.00 runs/tier, 23–49 s, T7–9 med 33–38 | 1.00 runs/tier, 23–56 s, T7–9 med 36–39 (< T1 39–43) |
| P4 first fail | 12 (all seeds) | 12 (all seeds) |
| P5 tier 30 / runs 13–30 | 50:02–51:17 / 1.78–1.83 | 53:02–57:16 / 1.78–1.83 |
| P6 runs 31–40 / tier 33 | 5.9–6.4 / 74–78 min | 5.5–6.7 / 78–85 min |
| P7 runs 30–180 s | 96–97% | 96–97% (min 23 s) |
| P8 fails followed by a purchase | 39–41 of 57–61, streak ≤ 3 | 39–43 of 56–60, streak ≤ 2 |
| Gold share of run coins, tier 10 / 20 / 30 | ~3–6% (phase 4 note) | 6.0% / 6.8–7.5% / 5.8–6.1% |
| Free balls from ball pixels per run, tier 5 / 10 / 20 / 30 | ~1 (phase 4 note) | 0.3 / 1.7 / 4.0 / 3.5–4.2 |
| Special nodes bought by the tree bot | – | Gold Pixels after tier 2 (~1:30), Ball Pixels after tier 5 (~3:00), Bomb Pixels after tier 8 (~5:00); More Gold / Balls / Bombs maxed after tiers 12 / 12 / 13 (11–18 min) |

### Player check (5 minutes on a bus)

- The first tree visit (40 points) can already buy Coin Value 1 + Gold Pixels (26): the first special pixel appears on the second map in the first 2 minutes. Ball pixels arrive around minute 3, bomb pixels around minute 5: one new "toy" on the map every couple of minutes, between the class unlocks.
- Quit risk: tiers 10–12 got ~10 s slower (64–78 s with the ×3 speed-up) and tier 30 arrives 3–6 min later than before. Still inside every target; watch whether the owner feels the Level 4 wall more.
- Quit risk (small): a player who spends the first points on Gold Pixels instead of Power plays tier 1 a bit slower; it is still one run.

## Engineer notes (preview 4, 2026-12-18)

Auto Summon (§9) is built: logic, tree node, Auto button, save, debug, sim. `npm run sim` P1–P8 all pass.

### Final numbers (`src/config/balance.ts`)

| | Value |
|---|---|
| Node | `autoSummon` "Auto Summon", Coins branch, parent Cheaper Balls (1), Reach Level **9**, max 10 |
| Cost | 100,000 × 1.65^level: 100K, 165K, 272K, 449K, 741K, 1.22M, 2.02M, 3.33M, 5.49M, 9.06M (all ten ≈ 22.7M) |
| Duration (levels 1–9) | 5 s → 25 s, +2.5 s per level (5, 7.5, 10, … 25) |
| Recharge (levels 1–9) | 45 s → 25 s, −2.5 s per level (45, 42.5, 40, … 25) |
| Level 10 | always on, On/Off toggle (saved, On when bought) |
| Summon rate | one attempt every 0.15 real s (`AUTO_SUMMON_INTERVAL_S` = `HOLD_REPEAT_INTERVAL_S`) |

- Duration and recharge are game seconds (the ×3 / ×5 speed-up shortens them, as with the Bomb); the 0.15 s gap is real-time-equivalent so the rate matches a held finger at any speed. Timers run only while playing; every run starts ready.
- Tree bot: at most one Auto Summon level per summary, only when it costs ≤ 10% of its points (`BOT_AUTO_SUMMON_SHARE`), before the usual cheapest-first pass. Plain cheapest-first (Level 8, 200K × 1.75) and "leftovers only" both pushed P5 to 2.0–2.17 runs per tier: the bot already taps as fast as Auto Summon would, so every point there is taken from Power.
- Run bot: taps Auto whenever it is ready (exercises the code; ~3,000 auto summons per seed).

### Sim (seeds 1–5)

| | Level 1 | Level 5 | Level 10 |
|---|---|---|---|
| Tree bot buys at | 36:06–44:04 (after tiers 26–27) | 81:47–95:05 (after tiers 32–33) | not within the 150 min sim (level 7–8 at the end) |

```
P1 PASS  bot 0:07.2 0:07.0 0:07.0 0:07.2 0:08.2; lazy 0:40.4
P2 PASS  W 40s, W 39s, W 40s, W 43s, W 41s
P3 PASS  1.00 (24–50 s, T7–9 med 39 < T1 40), 1.00 (24–53 s, T7–9 med 36 < T1 39), 1.00 (23–45 s, T7–9 med 37 < T1 40), 1.00 (23–46 s, T7–9 med 39 < T1 43), 1.00 (23–56 s, T7–9 med 36 < T1 41)
P4 PASS  12, 12, 12, 12, 12
P5 PASS  T30 55:11.8 / 1.89, T30 53:17.5 / 1.94, T30 55:46.9 / 1.83, T30 55:39.4 / 1.89, T30 53:57.6 / 2.00
P6 PASS  6.43 / T33 81:50.8, 6.43 / T33 80:52.3, 6.57 / T33 81:22.1, 5.63 / T33 82:36.5, 6.14 / T33 83:07.5
P7 PASS  (all seeds) <20s 0, 30–180s 96–97%, ≤300s 100%
P8 PASS  42/59, streak 2; 41/60, streak 2; 39/59, streak 3; 41/58, streak 2; 42/59, streak 2
```

- P5 is tight: before, tiers 13–30 took 1.78–1.83 runs per tier; now 1.83–2.00 (limit 2.0) because of the ~100–300K points the bot spends on levels 1–2 before tier 30.
- A player who saves for it can be faster than the bot: all ten levels cost ~22.7M points; the sim bot earns ~230–260M over 150 min, most of it after tier 30.

### UI

- Bottom bar: Summon | % | Auto | Bomb. With Auto shown, Bomb takes 25% of the row (was 35%), "%" is 44 px (was 48), Auto 64 px; at 360 px wide Summon is 126 px, still the widest. Hidden while locked.
- Ready: teal, "Auto / Tap". Active: light teal glow, seconds left and a draining bar. Cooling: dark slate like the Bomb's recharge, seconds and a refilling bar; a tap shows "Ready in Ns" above it. Level 10: "ON" pill on teal / "OFF" pill on grey.
- Tree text: level 0 "Tap Auto: it summons by itself for 5s, recharge 45s"; then "Auto Summon 5s → 7.5s, recharge 45s → 42.5s"; level 9 "Auto Summon 25s → always on (On/Off toggle)"; max "Always on (On/Off toggle)". Strings are provisional for the writer.
- Debug: `?auto=N` (0–10), `__game.auto { level, state, timeLeft, cooldownLeft, duration, cooldown, on, summons }`, `layout.buttons.auto`.
