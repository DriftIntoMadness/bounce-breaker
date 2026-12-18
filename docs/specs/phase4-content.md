# Phase 4: special pixels, new ball types, crits, cleanup (lead contract, 2026-12-18)

Starting numbers are *provisional*: engineers use them, the game designer tunes them with `npm run sim` at the end (P1–P8 must still pass). All numbers live in `src/config/balance.ts`.

## Owner's words (source of truth)

- "Go with special pixels and new ball types, all that you mentioned." (Explosive, Bouncy, Splitter, Drill, Seeker, Midas; gold/ball/bomb pixels)
- "Add a burning ball, which has much less hp, but all pixels it hits get tick damage (let's say 5 times) and burn."
- "Do the cleanup."
- "Bombs should only fire when there's a ball in play, if no balls are in play, do not fire bombs."
- "Make sure each ball type has its own branching in the skill tree."
- "Add a critical hit option in the skill tree … starts with 0.1% chance … scale with the skill tree to get to 1% … also scale critical hit damage (starts at 1.5x, then allow upgrading until you get to 4x damage)."

## 1. Cleanup + Bomb rule (piece 1)

- Bomb skill auto-fires only while playing, after the first ball, AND with ≥ 1 ball alive (`balls.count > 0`). Fail check: no living balls, no free balls, coins < cheapest unlocked ball, no bomb flying → fail (a ready bomb no longer matters).
- `lastRun.endedByPlayer` (End run): summary title "Run ended" instead of "Out of balls" (saved; missing = false).
- Speed-up countdown bar hidden whenever not playing (incl. under the summary).
- Reload while on the tree screen returns to the tree (save a `screen: 'tree' | 'summary'` hint between runs; missing = summary).
- Remove the dead coin clear-bonus fields/strings (`run.clearBonus`, `RunInfo.clearBonus`, `STR.clearBonus`, `STR.summaryBonus`).

## 2. Special pixels (piece 2)

- Placed procedurally and deterministically per (mapId, tier) with a hash-based generator (NOT the game Rng stream), on solid non-frame pixels away from the start cell. Recomputed on load (not saved); broken ones are simply gone.
- `board.special: Uint8Array` per cell: 0 none, 1 ball, 2 gold, 3 bomb.
  - **Ball pixel** (`SPECIAL_BALL_COUNT` 3–5 per picture): when broken, spawns one Basic ball at that cell (direction from the existing summon-direction rule), free; counts toward MAX_BALLS, not toward the per-run price.
  - **Gold pixel** (`SPECIAL_GOLD_FRACTION` ≈ 0.5% of pixels, ≥ 1 from tier 1): its coins × `GOLD_COIN_MULT` (10).
  - **Bomb pixel** (from Level 2, `SPECIAL_BOMB_FRACTION` ≈ 1%): when broken, deals the breaking hit's damage to its 8 neighbours (may chain into other bomb pixels; bounded queue, no recursion).
- Tutorial: 1 ball pixel, 1 gold pixel, no bomb pixels.
- `specialFx` ring buffer {head, x, y, kind, time} for the renderer (capacity 64).

## 3. Critical hits (piece 3)

- Every ball hit on a pixel rolls a crit with the game Rng (seeded → reproducible): chance from node **Crit Chance** (0.1% at level 1 → 1.0% at max), damage × node **Crit Damage** (1.5× at level 1 → 4.0× at max). Crit Chance unlocks from Power; Crit Damage needs Crit Chance 1. Bomb skill and burn ticks don't crit.
- `critFx` ring buffer {head, x, y, time} for a "CRIT!" pop.

## 4. Ball classes (pieces 3–4)

One class table in balance.ts (`BALL_CLASSES`): id, speedMult, damageMult, hpMult, wearMult, price base/growth, colour, unlock node, unlock level. Class ids: 0 basic, 1 heavy (existing, unchanged ids for saves), 2 explosive, 3 bouncy, 4 burning, 5 splitter, 6 drill, 7 seeker, 8 midas, 9 mini (splitter child, not buyable).

Each buyable class has **its own branch**: an Unlock node (needs reaching its Level, below) + 2 upgrade nodes. Unlock nodes hang off Power (attack classes) or Coin Value (Midas, Splitter); a node can require `minLevel` (highest level reached) — shown as "Reach Level N".

| Class | Unlock | Mechanic | Upgrade nodes |
|---|---|---|---|
| Explosive | Level 3 | each pixel hit also deals `splash × damage` to the 8 neighbours (radius 1; radius 2 at Blast Size max); slow (0.8× speed), wears 1.5× | Explosive Power (splash 0.4→1.0), Explosive Size (radius 1→2) |
| Bouncy | Level 2 | frame bounces don't wear it; +8% speed per bounce up to a cap (1.5× → 2.5×); damage 0.6× | Bouncy Top Speed, Bouncy Damage |
| Burning | Level 4 | ball HP × 0.35; every pixel it hits burns: 5 ticks, one per 0.5 s game time, each tick `burnFrac × hit damage` (0.3 → 1.0); re-hitting refreshes the burn (no stacking); burning cells are flagged for the renderer | Burn Damage, Burning Toughness (ball HP) |
| Splitter | Level 5 | every `N` pixel breaks (6 → 3) spawns a mini ball (class 9: 0.5 damage, its own short HP 15 → 40 bounces, no price, counts toward MAX_BALLS) | Split Rate, Mini Lifespan |
| Drill | Level 6 | after each frame bounce, passes straight through the next `P` pixels it touches (3 → 10), damaging them without bouncing (they need not break); then normal; HP 0.6× | Drill Depth, Drill Toughness |
| Seeker | Level 8 | steers toward the nearest remaining pixels (turn rate 30 → 120 °/s), speed constant; use a cheap target (e.g. the existing 16-sector "most picture left" field or a coarse grid), no allocations | Seeker Turning, Seeker Damage |
| Midas | Level 10 | damage 0.5×; coins from pixels it damages × 3 (→ × 6) | Midas Touch (coin mult), Midas Damage |

Existing Heavy keeps its branch (Heavy Balls + Heavy Impact). Prices per run like Basic/Heavy, scaled by `tierPriceScale`.

## 5. Save v6

- New tree node ids default 0; `selected` may be any buyable class (unknown → basic); run balls keep class ids (minis included or dropped — engineer's call, document it); `lastRun.endedByPlayer`; `screen` hint. Migration v5 → v6 lossless. Burns and specialFx not saved.

## 6. Bots and sim

- Run bot: summons the cheaper next-priced unlocked class (existing rule) — fine as is unless a class is useless to the bot. Tree bot: cheapest affordable node (unchanged). Sim P1–P8 must pass after the designer tunes.

## Ownership (parallel, fresh agents)

- **Logic A — balls**: `src/game/physics.ts`, `balls.ts`, class table + class constants in `balance.ts` (own section), `economy.ts` class/price parts, tree nodes for classes + `minLevel` gating in `tree.ts`, `save.ts` (v6), `bot.ts`, unit tests. Pieces 3–4 classes.
- **Logic B — rules**: piece 1 game side (bomb rule, endedByPlayer, screen hint via the save fields Logic A adds — coordinate through this file), new `src/game/specials.ts` (piece 2), crit (piece 3: nodes + roll + critFx), own section in `balance.ts`, unit tests. Edits to `game.ts` small and in its own regions; re-read before each edit (Logic A edits game.ts too).
- **Screens**: `src/ui/app.ts`, `hud.ts`, `overlays.ts`, `summary.ts`, `treeScreen.ts`, `treeText.ts`, `runText.ts`, `runView.ts`, `params.ts`, `src/style.css`, `src/text/strings.ts`, `e2e/**` except `e2e/fx.spec.ts`. Tree screen redesign for ~36 nodes (scrollable, one branch per ball class + Bomb + Crit + economy, "Reach Level N" locks), class picker row (scrollable chips for all unlocked classes), piece-1 UI cleanup, node texts.
- **Effects**: `src/ui/renderer.ts`, `src/ui/fx/**`, `src/ui/coinPops.ts`, `e2e/fx.spec.ts`: ball sprites/colours per class (+ mini), special pixel looks (ball ring, gold shimmer, bomb mark) and their break effects, burning pixels (flicker/embers), explosive splash flash, drill/seeker/bouncy flair, "CRIT!" pops.
- **Designer** (after pieces 3–4 land): tunes every number above with the sim.
- `src/ui/debugApi.ts`: each agent adds its own marked block.
