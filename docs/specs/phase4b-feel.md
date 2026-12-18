# Phase 4b: opening feel, faster start, tree buying (lead contract, 2026-12-18)

## Owner's words (source of truth)

- "Make clicking on a power up in the skill tree unlock it. Holding it for 2 seconds will buy as many as it can with the current funds. On the PC, you can do it with right click."
- "I don't like the fact that the first ball is always one shotting the first couple of pixels. I want it to bounce around for a few bounces until it can destroy something in the beginning. Can we make it so that before the first pixel breaks, the first ball is just weaker so we have that fun bouncing effect? We can also add that in the skill tree, something like "first pixel break", and when you max it, then the ball can immediately destroy blocks like it does now."
- "The level 1 gift tier 1 takes way too long to break. I want the level to be able to finish within 45-60 seconds."
- "The game needs to be catchy in the beginning so people continue to play it. Right now, it seems way too slow in the start. I need it to start a little faster, then as you're progressing and upgrading, it gets faster, and then slows down at some more difficult levels."

- "The bomb countdown should not start with a bomb ready at the start of each match. It should start from full countdown, then when it's ready, it fires." → each run starts with the full cooldown, counting down from the first ball; auto-fires when ready (with a ball alive). Designer, src/game.

## 1. Tree buying (UI)

- Tap a node: buys 1 level if affordable (with the existing pop/chime) and shows its description; if not affordable/locked, just shows the description (and the existing denied feedback).
- Press and hold 2 s on a node: buys as many levels as the current skill points allow (repeatedly, cheapest-first is just that node's next level), with a visible hold progress ring on the node during the 2 s and one combined pop at the end. Releasing earlier than 2 s after the first tap does nothing extra (the tap already bought 1).
- Right click (contextmenu) on a node: buy max immediately (desktop). Suppress the browser context menu on the tree.
- The old Buy button can go (or stay as a secondary path); hint text "Tap to buy · hold to buy max".

## 2. Weaker opening + "First Break" node (logic + balance)

- Each run starts "unopened" (`run.opened = false`). While unopened, every damaging hit on a pixel deals at most `maxHp(cell) / OPENING_HITS` (so the first pixel needs ~OPENING_HITS hits), regardless of ball damage/crit/class; splash/burn/bomb follow the same cap. The first pixel break sets `run.opened = true` for the rest of the run. Applies to every tier including the tutorial.
- New tree node `firstBreak` ("First Break") in the Ball branch (parent `power`, Power ≥ 1), levels reduce OPENING_HITS from the base (designer picks, e.g. 5) down to 1 at max (= today's behaviour: immediate breaks). Saved like any node; old saves = 0.
- Expose `run.opened` and `game.openingHits` for the UI/tests. Save the flag mid-run (missing = true for old saves so a reload doesn't re-weaken a running game).
- UI (optional, nice): nothing required; the bouncing is the effect.

## 3. Pacing (designer, sim)

- Level 1 - Gift - Tier 1 clearable by a normal player in 45–60 s → bot target ~35–50 s (P2).
- Early tiers (1–9) quick and snappy (runs ~25–60 s), getting faster as upgrades come in; first real wall still ~tier 12 (bosses), steady to 30 (~45–65 min total), steep after 30.
- Tutorial stays ≤ 45 s for the bot, lazy ≤ 75 s, including the new opening bounces.
- Update P-targets in scripts/sim.ts and GAME_DESIGN.md to match.

## Ownership

- **Screens engineer**: `src/ui/treeScreen.ts`, `treeText.ts` (+ text for `firstBreak`), `src/style.css`, `src/text/strings.ts`, e2e for tree buying (tap, hold 2 s, right click) in `e2e/tree.spec.ts` / `e2e/phase4ui.spec.ts`.
- **Designer**: `src/game/**` (opening cap in hitCell/resolve path, run.opened, firstBreak node, save field), `src/config/balance.ts`, `scripts/sim.ts`, `GAME_DESIGN.md`, src/game tests.
