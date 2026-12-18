# Phase 4d: run choices, "pick 1 of 3 boons" (designer proposal)

Status: **Approved by the owner 2026-12-18** ("Yes, use all": all recommended answers below). Build after phase 4c is merged and playtested. Builds on phase 4c (`docs/specs/phase4c-random-spawns.md`): random spawns by rarity, Chance nodes, special pixels unlocked in the tree, Auto Summon. 4c ships save v7, so this ships save v8.

## 1. Goal in plain words

Today the only choice during a run is "press Summon when you can afford it", and after 4c even that goes away (random class, Auto Summon). This phase adds **two quick decisions per run**: twice per run the game stops and shows 3 cards; you tap one and its bonus (a "boon") lasts until the run ends. The cards change how the run plays (more bombs, fire that spreads, cheaper balls, a risky double-or-nothing), so two runs on the same tier play differently and each run has a "what will I get?" moment. A pick takes about 2 seconds and the game is paused while you choose, so it works at ×3/×5 speed and on a bus.

Why this and not the alternatives:
- **Mid-run, not before the run**: a pick at 25% or 60% reacts to how the run is going (low on balls? take Care Package; going fast? gamble on Double or Nothing). A pre-run pick is blind.
- **Paused, not a timer**: a timed pick at ×5 speed would punish a player who looks away. Pausing costs no game time (the speed-up timer, opening, Bomb and Auto Summon all count only while playing).
- **Passive effects, no new buttons**: boons change numbers and rules, so they matter just as much when the Bomb and Auto Summon play by themselves.

## 2. The mechanic

- An **offer** = 3 different boons, rolled from the eligible pool (section 4) with the game `Rng`. Each boon's weight = its rarity weight: common 60, rare 30, epic 10 (`BOON_RARITY_WEIGHT`), drawn without replacement. Boons already taken this run and boons whose requirement is not met are not eligible. If fewer than 3 are eligible, show the ones there are (the 5 commons without a requirement make this impossible in practice).
- Tap a card: that boon is active for the rest of this run, the game resumes. No confirm button. Taps are ignored for the first 0.4 s after the cards appear (`BOON_INPUT_LOCK_S`), so a Summon tap or hold does not pick by accident.
- Effects stack with the tree and with each other by multiplying (Sharp Edges ×1.25 and Glass Cannon ×2 = ×2.5 damage). They apply from the moment of the pick (not to coins already earned). Everything resets at the next run.
- The **first offer ever** (no boon taken in this save yet) is fixed: Sharp Edges, Pay Day, Reinforced (`BOON_FIRST_OFFER`), so the first choice is easy to read. Every later offer is rolled.

## 3. Offer timing

- 2 offers per run, when the HUD progress first reaches **25%** and **60%** (`BOON_OFFER_AT = [0.25, 0.60]`). Never at or after the 90% collapse.
- From **tier 1** (Gift Tier 1). Never in the tutorial (tier 0).
- If one hit crosses both thresholds, the second offer opens right after the first pick. If a hit crosses 25%/60% and 90% at once, the offers come first, then the collapse.
- While an offer is open: the game does not step (no balls move, no timers run), the fail check is off, Summon / Auto / Bomb buttons are disabled, hold-to-repeat is cancelled. After the pick the fail check runs normally (so Care Package can save a dying run: a real choice).
- A clear on the same step as a threshold: the clear wins, no offer.
- The pause button stays usable over the offer; End run discards the offer. Reloading the page shows the **same 3 cards** (they are saved, no reroll by reload).
- Loading a v7 save mid-run: thresholds already passed count as used (a 40% run does not pop a 25% offer).

## 4. Boon pool (first pass, all numbers in `src/config/balance.ts`)

Names are placeholders for the writer. "Needs" = when the boon can appear (4c unlock Levels).

| # | id | Name | Rarity | Needs | Effect (this run) | Numbers | Bot score |
|---|---|---|---|---|---|---|---|
| 1 | `sharp` | Sharp Edges | common | – | all ball damage (incl. minis, splash, burn) | ×1.25 | 10 |
| 2 | `payDay` | Pay Day | common | – | coins from everything | ×1.3 | 8 |
| 3 | `reinforced` | Reinforced | common | – | ball wear (living balls too) | ×0.67 | 9 |
| 4 | `bulkDeal` | Bulk Deal | common | – | Summon price | ×0.8 | 8 |
| 5 | `carePackage` | Care Package | common | – | free balls now, each rolled like a summon, not counted in the price ladder | 4 balls | 6 (+20 if ≤ 3 balls alive and coins < price) |
| 6 | `shortFuse` | Short Fuse | common | Bomb unlocked | Bomb recharge (the current countdown too) | ×0.6 | 9 |
| 7 | `bigBang` | Big Bang | rare | Bomb | Bomb radius / damage | +1.2 cells, ×1.5 | 12 |
| 8 | `clusterBomb` | Cluster Bomb | rare | Bomb | after its blast the Bomb keeps flying and explodes once more on the next pixel; fizzle timer restarts | 2nd blast 60% damage, same radius | 12 |
| 9 | `critMass` | Critical Mass | rare | – | crit chance = max(2%, chance ×10) | 2% / ×10 | 9 |
| 10 | `goldRush` | Gold Rush | rare | `goldPixelUnlock` | gold pixels pay ×3 their usual (10× → 30×) | ×3 | 7 |
| 11 | `luckyDraw` | Lucky Draw | rare | ≥ 1 special class unlocked | next paid summons roll only among unlocked specials (relative chances), never Basic | 8 summons | 12 |
| 12 | `wildfire` | Wildfire | rare | Burning unlocked | a burning pixel that breaks with ticks left passes ticks left + 2 to the first intact neighbour (N, E, S, W) | +2 ticks, max 6 hops per burn | 10 |
| 13 | `shrapnel` | Shrapnel | rare | Splitter unlocked | mini damage; mini cap | ×2; 100 → 150 | 10 |
| 14 | `doubleOrNothing` | Double or Nothing | rare | tier ≥ 4 | skill points of this run ×2 on a clear, ×0.5 on a fail or End run (≥ `POINTS_MIN`) | ×2 / ×0.5 | 0, or 25 at the 60% offer if run time ≤ 40 s |
| 15 | `glassCannon` | Glass Cannon | epic | – | ball damage ×2, ball wear ×2 (risk) | ×2 / ×2 | 16 |
| 16 | `jackpot` | Jackpot | epic | ≥ 1 rare-or-better class unlocked | next paid summons are the rarest unlocked class (ties: lowest chance, then lowest id) | 3 summons | 18 |
| 17 | `echo` | Echo | epic | – | every Nth pixel broken (anything) spawns a free Basic ball there; counts toward `MAX_BALLS`, not the price | N = 25, max 12 per run | 15 |

- Risk/reward: Glass Cannon (fast but you run out of balls sooner), Double or Nothing (pure gamble on the clear). Both are visibly marked "Risky" on the card.
- Synergy examples a player discovers: Short Fuse + Big Bang (bomb run), Lucky Draw / Jackpot + Wildfire or Shrapnel (class run), Reinforced + Glass Cannon (cancel the drawback), Echo + Pay Day (more balls, more coins).
- The pool grows by itself as the player unlocks things: at Gift Tier 1 about 6 boons can appear, by Level 9 all 17. Later content adds boons for Bouncy, Drill, Seeker, Midas, Explosive, Heavy (not in this phase).
- Debug `forceClass` wins over Lucky Draw / Jackpot. Free balls (tutorial, Care Package rolls excepted) stay Basic as in 4c.

## 5. Tree changes (preview 3, optional, small)

- `boonReroll` "Reroll": a Reroll button on the cards, 1 / 2 uses per run (max level 2), parent Crit Chance or Bomb (designer), needs Level 5. Rerolls all 3 cards with the game Rng.
- `boonThird` "Third Pick": one level, adds a third offer at 75% (`BOON_OFFER_AT_THIRD = 0.75`), needs Level 8.
- No node is needed for the first two offers: choices are part of the core game.

## 6. Logic API (contract)

- New `src/game/boons.ts` (pure, unit-tested): `BOONS` table read from balance (`id`, `rarity`, `needs`, numbers), `rollOffer(game, rng, out: Int8Array)`, `isBoonEligible(game, idx)`, `applyBoonMods(active, mods)`.
- Balance: `BOONS`, `BOON_OFFER_AT`, `BOON_RARITY_WEIGHT`, `BOON_CARDS` (3), `BOON_FIRST_OFFER`, `BOON_FROM_TIER` (1), `BOON_INPUT_LOCK_S` (0.4), `SIM_OFFER_OVERHEAD_S` (1.5).
- `game.offer: Int8Array(3)` (boon indices, −1 = empty), `game.offerOpen: boolean` getter, `game.offersMade: number` (this run), `game.pickBoon(slot): boolean` (false if no offer or empty slot), `game.runBoons: Uint8Array(BOONS.length)` (1 = active), `game.boonsTakenEver` (for the fixed first offer).
- `game.boonMods` (damageMult, wearMult, coinMult, priceMult, bombCooldownMult, bombRadiusAdd, bombDamageMult, critChanceMult/min, miniDamageMult, maxMinis, goldMult, echoEvery, luckyLeft, jackpotLeft, pointsWinMult, pointsFailMult): recomputed only at `startRun()` and `pickBoon()`, read by `refreshDerived()` users. No allocation in `step()`; counters (`luckyLeft`, `jackpotLeft`, echo break count / given) are plain numbers.
- `step()` returns at once while `offerOpen` (the UI also stops its clock). Threshold check runs after damage each step.
- `game.boonFx` ring buffer (capacity 8, like `spawnFx`): `head`, `idx: Uint8Array`, `time: Float64Array`, one entry per pick (UI flash) and per Echo ball.
- Debug URL: `boon=<id>[,<id>]` grants boons at run start (only if eligible); `offer=1` opens an offer at the first playing step; `noboons=1` turns offers off (for e2e specs that must not be interrupted). `autoplay=1` picks with the bot policy.
- Run summary: `lastRun.boons` (ids taken, in order) and `lastRun.doubleOrNothing` result.

## 7. Save (v8)

- `run.boons: string[]` (ids, in pick order; unknown ids dropped on load), `run.offer: string[] | null` (pending cards), `run.offersMade: number`, `run.luckyLeft`, `run.jackpotLeft`, `run.echoBroken`, `run.echoGiven`. Top level: `boonsTakenEver: number`, `hintBoonDone: boolean`.
- v7 → v8: a run in progress gets no boons, no offer, `offersMade` = number of `BOON_OFFER_AT` already passed by its progress; `boonsTakenEver` 0. v1–v7 still load. A pending offer with an unknown id is re-rolled on load.

## 8. Bot and sim

- Bot (`bot.ts`, shared with autoplay): pick the card with the highest score (table column; context bonuses as listed), ties → leftmost. With `boonReroll`: reroll if the best score < 9.
- Sim adds `SIM_OFFER_OVERHEAD_S` per offer to real time. Print per seed: offers and picks per run, pick counts per boon, Double or Nothing wins/losses.
- Expectation: two picks add roughly +20–35% effective power over the last 75% of a run, so the first wall would slide from tier 12 to ~13–14 and tier 30 would come a few minutes early. P1–P8 keep their numbers; retune `BALL_PRICE_GROWTH` (1.12 → ~1.13) and/or `TIER_HP_GROWTH` first, boon numbers second. Report sim with offers on vs `noboons`.
- New pacing targets:
  - **P9**: every non-tutorial run that reaches 60% makes exactly 2 picks (3 with Third Pick); average picks per run over tiers 1–30 ≥ 1.6.
  - **P10** (choices matter, no traps): a random-pick bot reaches tier 30 later than the scoring bot in every seed, but within 115% of its time.

## 9. Tutorial and hints

- Tier 0: no offers. First offer: Gift Tier 1 at 25%, fixed cards (section 2) and a one-line hint above them: "Pick one. It lasts until this run ends." Shown once (`hintBoonDone`).

## 10. UI

- Overlay like the pause screen: board dimmed, title "Choose a boon", 3 cards stacked vertically, full width minus margins, each at least 72 CSS px tall (thumb-sized). Card: 16×16 pixel icon (whole-number scale), name, one line of effect with numbers ("Bomb recharge −40%"), rarity border and label. Colours reuse 4c: common neutral `#c8c8c8`, rare blue `#3b9cff`, epic purple `#b05cff`; Risky cards add a red "Risky" tag `#ff5c5c`.
- Cards slide in (0.2 s, staggered 0.05 s); epic card: shimmer + vibration (respects Vibration setting). Pick: chosen card pops, the others fade (0.25 s total), chime rising with rarity, then play resumes.
- HUD: small icons of active boons in a row under the progress bar (max 3). Pause screen and run summary list the boons with their text. Summary shows Double or Nothing as "Points ×2!" or "Points ×0.5".
- All text in `src/text/strings.ts`.

## 11. Previews (each playable on its own)

1. **Logic + plain cards**: offers at 25%/60%, commons 1–5 + Glass Cannon only, pause + plain card overlay, save v8, bot picks, sim P1–P10 pass, `noboons` for e2e.
2. **Full pool**: boons 6–17 (Bomb, class, gold, risk), rarity colours, Risky tag, HUD icons, summary list, first-offer hint, sounds.
3. **Tree (optional)**: Reroll and Third Pick nodes, sim retune.

## 12. Acceptance criteria

1. Tier 0: no offer appears in a full tutorial run.
2. Gift Tier 1 (fresh save): an offer appears when progress first reaches 25%; it shows exactly Sharp Edges, Pay Day, Reinforced and the hint line.
3. While cards show, `window.__game` ball positions, `run.realSince`, Bomb cooldown and Auto Summon time do not change over 3 s.
4. Taps in the first 0.4 s after the cards appear do nothing; a tap after that picks the card and play resumes within 0.3 s.
5. A run reaching 60% shows exactly 2 offers; no offer at or after 90%; no boon appears twice in one offer or after it was taken that run.
6. Same seed + same picks → identical offers and identical run result (headless test).
7. `?boon=sharp` gives exactly ×1.25 damage per hit (unit test); each boon in section 4 has a unit test of its number.
8. Reload with an offer open shows the same 3 cards; reload after a pick keeps the boon; a v7 save mid-run at 40% loads with `offersMade` = 1.
9. Boons are gone at the next run (all `runBoons` 0, mods = 1).
10. `npm run sim` passes P1–P10; `npm run e2e` passes with `noboons=1` where needed and the smoke run (autoplay) picks by itself.

## Ownership

- **Designer (preview 1, 3)**: `src/config/balance.ts`, `src/game/**` (new `boons.ts`, hooks in `game.ts`, `save.ts` v8, `bot.ts`, tests, README), `scripts/sim.ts`, `GAME_DESIGN.md`, and the minimum UI glue for preview 1 (plain cards, `noboons`/`boon`/`offer` params in `src/ui/app.ts`, `src/ui/debugApi.ts`).
- **Screens engineer (preview 2)**: `src/ui/**` (card overlay, HUD icons, summary, pause list), `src/style.css`, sounds, e2e for the cards.
- **Writer**: boon names and one-line texts in `src/text/strings.ts`. **Pixel artist**: 17 boon icons (16×16).

## Owner's answers (2026-12-18: "Yes, use all" = the recommended answer to each)

1. **How many choices per run?** Two (at 25% and 60% broken) or three? *Recommended: two to start, with a later skill "Third Pick" that adds a third. Short early runs (20–35 s) would feel interrupted by three.*
2. **When should choices start?** On the first real map (Gift Tier 1) or a bit later (Level 2, Flower)? *Recommended: Gift Tier 1, with an easy first set of cards and one hint line, so new players see the feature in their first 2 minutes.*
3. **Risky cards** (Glass Cannon: double damage but balls wear out twice as fast; Double or Nothing: double skill points if you clear, half if you fail): in from the start, or not at all? *Recommended: in, but rare and marked "Risky" in red, with Double or Nothing only from Level 2 (tier 4).*
