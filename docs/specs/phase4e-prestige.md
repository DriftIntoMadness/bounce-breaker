# Phase 4e: prestige (proposal)

Status: **Approved by the owner 2026-12-18** ("Yes, use all": all recommended answers below). Build after phase 4d. Assumes phase 4c (save v7) and phase 4d (save v8) have shipped; this phase is save v9. If 4d is not in yet, ship as v8 and skip the 4d perk (node 10).

## Goal in plain words

From tier 30 on, every tier takes about 6 runs (sim today: tier 30 at 49–50 min, tier 33 at 68–70 min, tier 36 at ~95 min, tier 38 at ~122 min with 12 runs). Players quit when each try feels the same as the last. **Prestige** gives them a choice at that wall: start over from Tier 1 with an empty skill tree, and get **Shards** (placeholder name, the writer names it). Shards buy permanent upgrades that never reset, so the next climb is much faster and goes further. The first replay is the "wow": tiers that took minutes now burst open in seconds.

## 1. Unlock and introduction

- **Unlock**: the first time the player reaches Tier 30 (`PRESTIGE_UNLOCK_TIER` = 30, the Level 10 boss; sim 49–50 real min). From then the Prestige button shows on the tree screen. Nothing about prestige shows before that.
- **Hint at the wall** (once, hint flag `prestigeHint`): the first failed run at tier ≥ 30 after unlocking. The run summary shows one extra line ("Stuck? Prestige: start over much stronger"), the Upgrade button pulses, and the tree's Prestige button has a "NEW" badge until it is first opened.
- **Can prestige when**: between runs only (tree screen), and this cycle's best tier ≥ max(`PRESTIGE_MIN_TIER` = 25, cycle start tier + 10). Before that the button shows "Reach Tier N".

## 2. What resets and what stays

| Resets on prestige | Stays |
|---|---|
| Tier → cycle start tier (1, or higher with Head Start); the tutorial is never replayed | Shards (unspent) and every prestige node level |
| Highest tier and best % of this cycle | **Best tier ever** (new field, shown as "Best ever: Tier 33") |
| Every skill tree node → 0 (root stays), incl. class unlocks, Chance nodes, special-pixel unlocks, Bomb | **Auto Summon** level and its On/Off toggle (see Questions; it is the owner's 1.5–2 h goal measured in play time) |
| Skill points → `TUTORIAL_POINTS` (32) × Shard Wisdom, + Head Start grant | Lifetime stats (plus new `prestiges` count), settings, hint flags |
| Run coins (already 0 between runs); 4d boons (run-only anyway) | Gallery and other later collections |

Muscle Memory (node 6) keeps the level-1 Unlock nodes; their upgrades still reset.

## 3. Currency formula and worked table

`shards(B) = floor(SHARD_BASE × SHARD_GROWTH^(B − PRESTIGE_MIN_TIER) × 1.25^ShardGain)`, B = highest tier reached (started) this cycle, `SHARD_BASE` = 5, `SHARD_GROWTH` = 1.2. Pure function of B, no randomness. ×1.2 per tier, while a climb's time grows roughly linearly, so pushing further always pays better per minute than quick repeat prestiges (cycle 2 at tier 25: 5 in ~15 min; at tier 40: 77 in ~45 min).

| Prestige at tier | Shards (Shard Gain 0) | What that buys on a first prestige (costs in §4) |
|---|---|---|
| 25 | 5 | Shard Power 1 + Shard Wisdom 1 (4), 1 left |
| 30 | 12 | Power 2, Wisdom 2, Wealth 1 (12) |
| 33 (bot's expected first) | 21 | Power 3, Wisdom 2, Wealth 1, Starter Pack 1 (20): damage ×5.4, points ×3.1 |
| 35 | 30 | the above + Fast Forward 1 (28) |
| 40 | 77 | Power 4, Wisdom 4, Wealth 3, Starter Pack 2, Fast Forward 1, Head Start 1, Muscle Memory |
| 48 | 331 | most of the first 3 levels of everything |

## 4. Prestige tree (first version, 10 nodes)

Same shape as `TREE_NODES`: new `PRESTIGE_NODES` table in `balance.ts`, cost of next level = round(base × growth^level), paid in Shards. Root `pRoot` owned and free.

| # | id | Name (placeholder) | Effect per level | Base | Growth | Max | Needs |
|---|---|---|---|---|---|---|---|
| 1 | `pPower` | Shard Power | all damage ×1.75 (balls, splash, burn, Bomb, bomb pixels) | 2 | 1.6 | 30 | root |
| 2 | `pWisdom` | Shard Wisdom | skill points earned ×1.75 | 2 | 1.6 | 30 | root |
| 3 | `pWealth` | Shard Wealth | run coins ×1.5 | 2 | 1.6 | 30 | root |
| 4 | `pStarter` | Starter Pack | +1 free Basic ball per run | 3 | 2 | 5 | Wealth 1 |
| 5 | `pHeadStart` | Head Start | cycle starts at tier 1 + 5 × level (6/11/16/21), plus the skill points those skipped clears would pay (100%, cleared, × Shard Wisdom); only usable if best ever ≥ start tier + 15 | 6 | 2.5 | 4 | Wisdom 3 |
| 6 | `pMemory` | Muscle Memory | keep every level-1 Unlock node (classes, Bomb, special pixels) through prestige | 12 | – | 1 | Wisdom 1 |
| 7 | `pLucky` | Lucky Rolls | +1 point to every unlocked uncommon/rare spawn chance, +0.5 to epic/legendary (Basic floor still 20%) | 15 | 2.5 | 3 | Memory 1 |
| 8 | `pFastFwd` | Fast Forward | auto speed-up 15 s earlier per level (×3 at 60 → 45 → 30 s, ×5 at 120 → 105 → 90 s) | 8 | 3 | 2 | Power 1 |
| 9 | `pShardGain` | Shard Gain | shards earned ×1.25 | 10 | 2 | 8 | Wisdom 3 |
| 10 | `pReroll` | Second Thoughts | +1 free reroll of the 4d boon choice per run (hidden if 4d is absent) | 10 | 3 | 2 | Fast Forward 1 |

Why: three cheap multiplicative core nodes so every prestige buys several levels (the next upgrade is always close), and small rule nodes that change how a run feels (more free balls, earlier ×3/×5, specials from tier 1). Late walls stay steep on purpose: they are the signal to prestige. P6 (tiers 31–40 ≥ 2.5 runs per tier in a no-prestige game) stays as it is.

## 5. Pacing targets P9–P11 and the bot

`npm run sim` gets a second scenario, **prestige**: seeds 1–5, 240 real min or tier 60. The existing **classic** scenario (prestige off) keeps checking P1–P8 unchanged.

**Prestige bot** (after every run summary, before the tree bot): prestige if it can (§1) AND the last 6 runs gave no new tier AND this cycle's best ≥ best ever. After a prestige, buy the cheapest affordable prestige node until none is affordable (skip `pReroll` without 4d), then the normal tree bot. Expected first prestige: tier 33 after its 6th fail, ~80 min.

| # | Target |
|---|---|
| P9 | Prestige unlocks in every seed at 45–65 real min; the first prestige happens at 60–100 real min, at tier 31–36, paying 12–40 shards |
| P10 | Cycle 2 first starts cycle 1's best tier in **30–50%** of the time cycle 1 took to get there (cycle 1 from game start, cycle 2 from the prestige) |
| P11 | Cycles 2 and 3 each end with best tier ≥ previous best + 5 and ≤ previous best + 12; every seed prestiges at least 3 times in 240 min; in cycles ≥ 2 no failed run below (previous best − 5), no run under 10 s and at least 90% of runs ≥ 20 s |

The sim prints per cycle: start/end time, start tier, best tier, runs, fails, shards earned, prestige nodes bought.

## 6. Logic API (`src/game/prestige.ts`, headless, unit-tested)

- Balance: `PRESTIGE_UNLOCK_TIER`, `PRESTIGE_MIN_TIER`, `PRESTIGE_MIN_CYCLE_GAIN` (10), `SHARD_BASE`, `SHARD_GROWTH`, `SHARD_GAIN_PER_LEVEL` (1.25), `PRESTIGE_NODES`, per-node effect constants (`P_POWER_MULT` 1.75, `P_WISDOM_MULT` 1.75, `P_WEALTH_MULT` 1.5, `P_HEADSTART_TIERS` 5, `P_FASTFWD_S` 15, `P_LUCKY_PTS` 1 / 0.5), `BOT_PRESTIGE_STALL_RUNS` (6).
- `pendingShards(bestTier, gainLevel): number` (pure), `game.prestigeUnlocked`, `game.canPrestige: { ok: boolean; reason: 'locked' | 'in-run' | 'tier' | null; needTier: number }`, `game.prestigePending`.
- `game.prestige(): PrestigeResult | null` (`{ shards, fromTier, toTier, pointsGranted }`): applies §2, increments `stats.prestiges`, `events.prestiges`, calls `refreshDerived()`. Null if not allowed.
- `game.buyPrestigeNode(id)`, `prestigeLevel(id)`, `prestigeNodeCost(id)`, `prestigeNodeState(id)` (like the tree's).
- `refreshDerived()` folds the multipliers into the existing derived values (damage, points, coin mult, free balls, speed-up thresholds, spawn chances). No new work per step: zero allocations in the loop.
- Determinism: prestige uses no randomness; the game `Rng` keeps its sequence.
- Debug: URL `shards=N` (unspent shards), `best=N` (best tier ever, unlocks prestige); "+100T (test)" also adds 100 shards.

## 7. Save v9

New object `prestige: { count, shards, shardsEarned, levels: Record<id, number>, bestTierEver, cycleStartTier, lastPayout, cycleStartPlayTime }` + hint flag `prestigeHint`. Migration v8 → v9: all missing = 0 / false, `bestTierEver` = saved highest tier, `cycleStartTier` = 0. v1–v8 still load through the chain. Unknown prestige node ids are dropped, levels clamped to max. Autosave right after a prestige and after a prestige purchase.

## 8. UI

- **Tree screen**: once unlocked, a "Prestige +21" button top-right of the header (the pending shards; pulses when pending ≥ max(5, 1.5 × last payout)). Opens the **Prestige screen**: "Shards N" header, the prestige tree (same node look as the tree), a big "Prestige" button (or "Reach Tier N", greyed), and "Back".
- **Confirm overlay** (game paused, nothing changes until confirmed): "You lose": Tier 33 → Tier 1 (or the Head Start tier), N skill points, all skill tree upgrades (Auto Summon kept; Unlocks kept with Muscle Memory). "You keep": Shards and prestige upgrades, Auto Summon, best ever Tier 33, stats and settings. "You gain": +21 Shards (total after). Buttons Prestige / Cancel.
- **Celebration** (2.5 s): white flash, the last picture bursts into all its pixels, the Shards counter counts up with a rising chime, vibration and shake (respect settings). Then the Prestige screen with affordable nodes glowing; its Play button starts the new cycle.
- **Counter**: HUD badge "★N" (prestige count) beside the level name when N ≥ 1; run summary shows "Best ever: Tier T" while this cycle is below it.
- All text in `src/text/strings.ts`.

## 9. Previews (each playable on its own)

1. **Core**: logic, save v9, sim scenario + P9–P11, nodes 1–4, 8, 9; plain Prestige button, confirm overlay with the lose/keep/gain lines, prestige tree screen.
2. **Rule nodes**: Head Start, Muscle Memory, Lucky Rolls, Second Thoughts (if 4d); sim retune.
3. **Feel**: celebration, HUD badge, "Best ever", hint at the wall, "NEW" badge, e2e.

## 10. Acceptance criteria

1. With `?best=29` no prestige UI exists anywhere; reaching Tier 30 shows the Prestige button in the tree.
2. The hint line shows on the first failed run summary at tier ≥ 30, and never again (after reload too).
3. With cycle best 24 the button reads "Reach Tier 25" and `game.prestige()` returns null; during a run it returns null.
4. Pending shards equal the §3 table: tier 25 → 5, 30 → 12, 35 → 30, 40 → 77, 48 → 331 (unit test).
5. After confirming: tier = 1 (or Head Start tier), every tree node 0 except root and Auto Summon, skill points = 32 × Shard Wisdom (+ Head Start grant), shards += pending, stats and settings unchanged, best ever unchanged.
6. Cancel on the confirm overlay changes nothing (save byte-identical apart from saved-at time).
7. Each node's effect is visible: Shard Power 1 multiplies by 1.75 the damage shown by `window.__game`; Starter Pack 1 = 2 free balls with Extra Ball 0; Fast Forward 1 = "×3" badge at 45 s.
8. A v8 save loads as v9 with prestige fields 0 and best ever = its highest tier; a v1–v7 save still loads.
9. `npm run sim` passes P1–P11; the same seed gives identical results twice.
10. Celebration lasts 2.5 s ± 0.2 s, and the game holds 60 FPS on the e2e FPS log during it.

## Ownership

- **Designer**: `src/config/balance.ts` numbers, sim targets P9–P11, `GAME_DESIGN.md` once approved.
- **Logic engineer** (preview 1–2): `src/game/prestige.ts` (+ tests, README), `game.ts` hooks, `save.ts` v9, `bot.ts`, `scripts/sim.ts`, minimal UI glue.
- **Screens engineer** (preview 1 UI, 3): `src/ui/**`, `src/style.css`, sounds, e2e. **Writer**: currency and node names, all strings.

## Owner's answers (2026-12-18: "Yes, use all" = the recommended answer to each)

1. **When should Prestige first appear?** Recommended: when you first reach Tier 30 (about 50 minutes in), with a one-time tip the first time you fail there. Earlier, players restart before they have seen most balls; later, many will already have quit at the wall.
2. **Should Auto Summon survive a Prestige?** Recommended: yes. Everything else on the skill tree resets, but Auto Summon is your long goal (1.5–2 hours to make it permanent); losing it would mean tapping through the whole climb again every time.
3. **Should the levels after Tier 30 stay hard on purpose?** Recommended: yes. Those walls are what makes Prestige feel worth it, and each Prestige pushes the wall about 5–10 tiers further.
