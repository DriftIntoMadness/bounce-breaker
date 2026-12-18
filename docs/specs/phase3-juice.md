# Phase 3: juice (lead contract, 2026-12-18)

Source of truth for *what*: GAME_DESIGN.md "Feel and juice (phase 3)". This file adds the owner's calls and splits the work.

## Owner's calls

- Combos: **no bonus coins**, purely look and sound ("make sure it looks and sounds good and cool").
- Vibration only on big moments: bomb explosion, a ball breaking (wear), combo milestones, picture clear. Never per pixel.
- Screen shake: **punchy**, strongest on Bomb explosions and picture clears; small on ordinary breaks (rate-limited so 300 balls don't make it constant). Off switch in Settings.
- All balls move 20% faster by default. Heavy does more damage but is destroyed (wears out) faster.
- "Add a loading bar (screen counter) to show when the next speed up will happen." → thin HUD bar + "×3 in 42s" / "×5 in 18s", hidden before the first ball and after ×5 (screens engineer).
- "Make the bomb automatically fire every time it's ready." → auto-launch in game.step() while playing (designer, src/game); the "Last bomb!" grace goes away; the Bomb button becomes a recharge meter (screens engineer).

## Shared rules

- No allocations per frame (pools, typed arrays, cached strings). Particles capped at ~600 total. 60 FPS with 300 balls on a mid-range phone; effects degrade (skip spawns) rather than drop frames.
- Effects are cosmetic only: never change game state, coins or physics. Randomness for effects may use a local cosmetic PRNG (not the game Rng) so runs stay reproducible.
- Settings: `game.settings.shake` and `game.settings.haptics` (booleans, saved, default on) already exist (lead). Sound setting as before.
- Effects time runs on real time (stay readable at auto speed ×3/×5) unless they follow a moving ball.

## Ownership (parallel work, no overlapping files)

**Effects engineer** — `src/ui/renderer.ts`, `src/ui/coinPops.ts`, new files under `src/ui/fx/`, new `e2e/fx.spec.ts`. Detects events by reading the game inside the renderer (board flash/dirty cells, `coinFx`, `ballBreakFx`, `bomb.ringTime`, `runPhase` changes, `stats.ballsBought`) — does not edit app.ts.
1. Breaks: 8–16 square particles in the pixel's colour with gravity; hit puff; crack overlay stages on damaged pixels; shake (small on breaks, rate-limited; big on bomb; biggest on clear), applied as a whole-pixel canvas offset, off when `settings.shake` is false.
2. Balls: short glow trail, slight squash on bounce, Heavy plow dust, ball-break shard burst (replaces the shrinking ring), summon flash at the start cell.
3. Coins: "+X" pop-ups fly toward the coin counter (`#coins` element's screen position) and merge when many; fixes overlap when zoomed in; text cache keyed by the shown value.
4. Clear: fireworks in the picture's colours, picture shown whole (camera to fit) during the win banner.

**Screens engineer** — `src/ui/app.ts`, `hud.ts`, `overlays.ts`, `treeScreen.ts`, `summary.ts`, `sound.ts`, new `src/ui/haptics.ts`, new `src/ui/combo.ts`, `src/style.css`, `src/text/strings.ts`, `e2e/helpers.ts` and other existing e2e specs, new `e2e/phase3ui.spec.ts`.
1. Combo: breaks within 0.5 s of each other (from `game.coinFx`, collapse excluded) build a counter; popping DOM text "x5!" near the progress bar at milestones (5, 10, 25, 50, 100…), rising sound pitch; resets after 0.5 s without a break. No coins.
2. Haptics: `navigator.vibrate` (feature-checked) on bomb explosion, ball break (rate-limited), combo milestone, clear; off when `settings.haptics` false.
3. Settings: Shake On/Off and Vibration On/Off toggles next to Sound (saved).
4. Tree: affordable nodes glow and pulse; purchase animation + chime.
5. Summary: clear bonus and coins count up; coin counter bump when coins arrive; rising "plink" on quick repeated Summons (if not already).

`src/ui/debugApi.ts`: both may add fields, each in its own marked block (`// fx (effects engineer)` / `// phase 3 UI`); re-read before editing.

**Game designer** — `src/config/balance.ts`, minimal `src/game/**` changes needed for per-class wear (e.g. a Heavy wear multiplier in ClassStats/physics), `src/game` tests, `scripts/sim.ts`, GAME_DESIGN.md. Ball speed +20% (all classes), Heavy more damage + faster wear; sim P1–P8 must still pass.
