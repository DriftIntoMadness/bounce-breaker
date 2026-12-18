# Phase 3b: skill points (lead contract, 2026-12-18)

## Owner's words (source of truth)

"The skill tree should have its own points which are earned every time you play a round, and the current coins are only used to buy balls in the game - so they should reset in each round. This gives a clear progression with the skill tree."

Overrides phase 2d §1 (one persistent coin balance).

## Rules

- **Coins** (`game.coins`): per run only. Start each run at 0 (plus any designer-chosen starting amount *(tune)*), earned from damage as now, spent only on balls (Summon). Reset at every run start. Not spent in the tree.
- **Skill points** (`game.skillPoints`, saved, never reset except by Reset progress): earned once at the end of every run (win, fail or End run), spent only on tree nodes. Node costs are in skill points.
- **Points per run** (designer owns the formula, in balance.ts): grows with how much of the picture was broken and with the tier; a clear adds a bonus; a failed run always pays at least something (≥ 1) so every round progresses. Tutorial clear pays enough for the first purchase. Formula must not reward farming low tiers over pushing (e.g. weight by tier).
- Summary: "Coins earned +X" (this run) and "Skill points +N" (big, highlighted), plus total points. Tree header "Points N". HUD during a run shows coins (this run).
- Fail condition: unchanged in shape (no living balls, no free balls, coins < cheapest ball, no bomb flying/ready).
- "+X" pop-ups keep showing coins.
- The temporary "+100T (test)" button: adds 100T coins to the current run AND a large number of skill points (e.g. 1e6), so the owner can still test everything.
- Auto speed-up, auto Bomb, tiers, bosses, tier-scaled ball prices: unchanged (designer may retune).

## Save v5

- v4 → v5: `skillPoints` = a fair conversion of the v4 coins (designer picks, e.g. by what those coins would buy in the new tree costs; at least enough for one node if coins > 0); coins of a saved mid-run kept for that run; tree levels kept (clamped); everything else kept. Older chains v1→…→v5.

## Ownership

- Logic (src/game/**, balance.ts structure, save, bots, sim): skill points, per-run coin reset, tree paid in points, save v5, bot spends points between runs, sim reports points.
- Designer (balance.ts numbers, sim P-targets, GAME_DESIGN.md): points formula and tree costs; P1–P8 keep the owner's pacing (first fail ~tier 12, steady to 30, walls after).
- UI (src/ui/**, strings, style, e2e): summary/tree/HUD wording, test button, e2e.
