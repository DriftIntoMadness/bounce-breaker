# Bounce Breaker

Mobile incremental game: a ball bounces inside a pixel-art picture and breaks it pixel by pixel. Single-player, offline, target: Google Play.

- Game design (source of truth): `GAME_DESIGN.md`
- Full build plan and phases: `START_HERE.md`
- How the team of subagents works: `docs/TEAM.md` (copy of the rules in `TEAM_SETUP.md`; fast lane per task, QA + review only at gates)
- Feature specs: `docs/specs/`
- Decisions made without asking the user: `docs/decisions.md`

## The user

Complete beginner: has never coded or used git. He plays builds on his Android phone and gives feedback. Explain every step in plain language. Never ask him to edit code or config. Only come to him for the cases listed in TEAM_SETUP.md ("When to come to the user").

**Previews (his standing rule, 2026-12-17):** split every big task block into small pieces; after each piece passes `npm run check:fast` + `npm run e2e:smoke`, commit and push to `main` so the live site updates as a preview (CI still runs the full checks before deploying), and tell him what to try. Give an ETA at the start of every task block. Phase-end QA/review gates still apply.

## Commands

- `npm run dev` – local dev server (also reachable from a phone on the same Wi-Fi)
- `npm run check:fast` – typecheck + unit tests (~6 s); run during work and before every fast-lane commit
- `npm run check` – typecheck + lint + unit tests + production build (at gates)
- `npm run e2e:smoke` – one autoplay game at 16× until the first clear (~20 s; tests tagged `@smoke`); run during work
- `npm run e2e` – full Playwright suite, Pixel 7 portrait viewport, screenshots to `qa/screenshots/`, logs average FPS (at gates; always builds fresh on port 4180 with `--bypass-lock`)
- `npm test` – unit tests only (Vitest, `src/**/*.test.ts`)
- `npm run icons` – regenerate PWA icons from the pixel grid in `scripts/make-icons.mjs`
- `npm run sim` – balance simulator (bot plays 60 game-min × 5 seeds, checks pacing targets P1–P8)
- `npm run render-art` – validates pictures and writes PNG previews to `qa/art/`


## Tech rules (decided, don't change without asking)

- TypeScript (strict) + Vite + plain Canvas 2D. No game engine, no backend, no accounts, no Firebase/Supabase.
- Capacitor for Android (phase 5). GitHub Actions does all building and deploying.
- Pixel art: whole-number cell sizes, `imageSmoothingEnabled = false`, handle `devicePixelRatio`.
- No allocations inside the game loop. Cap particles (~600). Target 60 FPS on a mid-range phone.
- Game logic lives in `src/game/` (plus `src/core/`) as plain functions/classes with unit tests, no DOM; rendering and input live in `src/ui/`, so logic runs headless (tests, simulator). Never copy numbers out of `src/config/balance.ts`.
- All randomness goes through `Rng` (`src/core/rng.ts`) seeded from the URL `seed` parameter, so runs are reproducible.
- Save data only through the `SaveStore` interface (phase 2). Never break old saves: version + migrations.
- Vite `base` is `/bounce-breaker/` for GitHub Pages; `--mode capacitor` uses `./`.

## Architecture (current)

Headless logic (no DOM) is separated from the browser layer so tests and the simulator run the real rules.

- `src/config/balance.ts` – every tunable number (owned by the game designer; tune with `npm run sim`)
- `src/game/` – headless game logic, fully unit-tested. Start with `src/game/README.md` (API). `game.ts` (Game: step, tapBuy, buyNode, select, reset), `physics.ts` (box collision in grid units, mirror bounces, heavy plow, stall nudge), `board.ts`/`balls.ts` (typed arrays), `economy.ts`, `tree.ts`, `picture.ts` (loader/validator), `save.ts` (SaveStore, LocalSaveStore key `bounce-breaker:save`, v1 + migrations), `autosave.ts`, `bot.ts` (autoplay policy shared with sim), `specials.ts` (ball/gold/bomb pixels), `crit.ts` (crit chance/damage, game Rng), `burn.ts` (Burning ball ticks), `format.ts`, `cellColor.ts`
- `src/levels/` – pictures as text grids (`types.ts` = PictureDef, `picture1.ts` = gift box). Owned by the pixel artist; preview with `npm run render-art` → `qa/art/`
- `src/ui/` – browser layer: `app.ts` (frame loop, input, save wiring, debug params, bot), `renderer.ts` (canvas; offscreen 1-px-per-cell board scaled by whole-number cell size; ball sprites), `hud.ts`, `treeScreen.ts`, `overlays.ts` (pause/settings/reset, HTML in `#ui`), `layout.ts`, `canvasSize.ts` (ResizeObserver device pixels), `safeArea.ts`, `debugApi.ts` (`window.__game`)
- `src/text/strings.ts` – all player-facing text (owned by the writer)
- `src/core/` – `loop.ts` (FixedStepClock: 120 Hz, speed = more steps, max 8×speed steps/frame, leftover dropped), `rng.ts` (seeded), `debug.ts`, `layout.ts`
- `src/main.ts` – entry point; `index.html` – canvas `#game` + UI root `#ui`
- `scripts/sim.ts` (`npm run sim`, pacing targets P1–P8), `scripts/render-art.ts`, `scripts/make-icons.mjs`
- `e2e/` – Playwright (Pixel 7 portrait); `helpers.ts` fails tests on console errors
- `.github/workflows/deploy.yml` – on push to `main`: check + e2e, then deploy `dist/` to GitHub Pages

Debug URL params: `menu=0` (skip the main menu), `slot=N`, `seed`, `speed` (1–16), `autoplay=1` (plays runs + buys tree), `tier=N`, `bank=N`, `coins=N` (wallet), `balls=N`, `wear=0`, `bomb=1`, `nosave=1`, `force=<class key>` (every paid Summon spawns that class once unlocked), `specials=1` (unlock gold/ball/bomb pixels), `auto=N` (Auto Summon level), `menu=0` (skip the main menu), `slot=N`.

## GitHub

- Repo: `DriftIntoMadness/bounce-breaker` (public). Live site: https://driftintomadness.github.io/bounce-breaker/
- Commits use the account's noreply email (set in this repo's local git config).

## Progress

### Done
- **Phase 1 (2026-12-17)**: Vite + TS canvas placeholder, PWA manifest + icons, check/lint/unit/e2e scripts, seeded RNG + debug URL params, fixed-step loop, crisp DPR-aware canvas, Pages deploy workflow, team files. QA PASS (2 rounds), review APPROVE. Live: https://driftintomadness.github.io/bounce-breaker/

- **Phase 2 (2026-12-17)**: new core design chosen by the user (tap buys a ball that bounces forever, mirror physics, skill tree, Heavy class), picture 1 (gift box), headless logic + sim (P1–P7 pass), screens/HUD/tree/pause/settings, save v1. QA PASS (3 rounds), review APPROVE (2 rounds).

- **Phase 2b/2c (2026-12-17/18)**, owner-driven redesign: camera zoom (starts 7 cells around S, auto zoom-out, pinch, Show all/Follow), Summon button (16-sector "most picture left" direction, hold to repeat), bomb as a recharging skill, synthesized sounds, 17 maps (heart tutorial + gift + 15 new), roguelite run loop (wallet resets per run, balls wear 1 HP per bounce and break, run fails when out of balls, all earned coins go to the bank, permanent skill tree between runs, 2 tiers per map then loop, budget(T) HP normalisation), save v3. Sim P1–P8 pass (tier 30 ~52–57 min, first fail ~tier 26). Gate (2026-12-18): QA PASS (2 rounds), review APPROVE (2 rounds).

- **Phase 2d (2026-12-18)**, owner feedback (`docs/specs/phase2d-feedback.md`): one persistent coin balance (no wallet/bank split), tutorial balls wear (never lost), "+X" coin pop-ups, auto speed-up ×3 at 60 s / ×5 at 120 s per run, 3 tiers per map named "Level N - Map - Tier T", boss tiers (Tier 3 from Level 4), ball prices scale with tier, bomb 20 s → 5 s, 1 s whole-picture intro, Summon locked outside play, save v4. Sim P1–P8 pass (first fail tier 12, tier 30 ~64–70 min). Gate: QA PASS, review must-fix (real-time last-bomb grace) fixed.

- **Phase 3 + 3b (2026-12-18)** (`docs/specs/phase3-juice.md`, `phase3b-skill-points.md`): juice (break particles, hit puffs, crack stages, punchy shake with a Shake setting, ball trails/squash, Heavy dust, ball shards, summon flash, "+X" flying to the coin counter, clear fireworks + whole picture, combo "xN!" look/sound only, vibration on big moments with a Vibration setting, tree glow/buy pop, summary count-up, speed-up countdown bar, auto-firing Bomb with a recharge meter); balls +20% speed, Heavy 3.5× damage / 2× wear; skill points (coins reset every run and only buy balls; the tree uses points earned at every run end; save v5). Sim P1–P8 pass (first fail tier 12, tier 30 ~52–54 min). Gate: QA PASS, review must-fixes fixed.

- **Phase 4 (2026-12-18)** (`docs/specs/phase4-content.md`): special pixels (ball/gold/bomb, procedural per map+tier), critical hits (0.1%→1% chance, 1.5×→4× damage), 7 new ball classes each with its own tree branch (Bouncy L2, Explosive L3, Burning L4, Splitter L5 + minis capped at 100, Drill L6, Seeker L8, Midas L10), one shared ball-price ladder per run with per-class price factors, data-driven scrollable tree (36 nodes) and class picker row, Bomb fires only with a ball in play, End run → "Run ended", reload returns to the tree, save v6. Sim P1–P8 pass (first fail tier 12, tier 30 ~50 min). Gate: QA PASS, review must-fixes fixed. `PW_PORT` lets parallel Playwright runs use their own port + build folder.

- **Phase 4b (2026-12-18)** (`docs/specs/phase4b-feel.md`): tree tap = buy 1, hold 2 s / right-click = buy max (scroll never buys); weaker opening (first pixel of every run takes `openingHits` hits, 6 → 1 via the First Break node); Bomb starts each run on the full countdown from the first ball; faster start (Gift Tier 1 ~40 s bot, collapse 2 s). Sim P1–P8 pass. Review APPROVE; full e2e 90/90.

- **Phase 4f (2026-12-18)** (`docs/specs/phase4f-menu.md`): main menu (Play, Achievements and Daily rewards "coming soon", Skins, Gallery, Settings); first launch plays the tutorial, then the tutorial-box hook, then the menu; Play = 3 save slots (slot 1 = old key `bounce-breaker:save`, `:2`, `:3`; new slots skip the tutorial); account-wide `bounce-breaker:meta` (`src/game/meta.ts`: settings, tutorial done, gallery, classes unlocked in any slot, the skins session's `skins` section); Skins screen (class tiles, locked = black with a lock); Gallery (beaten pictures). Hooks for the skins work in `src/ui/menuHooks.ts`. Menu text in `src/text/menu.ts`. Debug `menu=0` / `slot=N` (the e2e `open()` adds `menu=0`). No QA/review gate yet.

- **Phase 4c (2026-12-18)** (`docs/specs/phase4c-random-spawns.md`), 4 previews: (1) random ball spawns by rarity — one Summon button rolls the class (Basic = the rest, floor 20%; Bouncy/Burning/Drill uncommon L2–4 8%→15%, Splitter/Seeker/Midas rare L5–7 4%→8%, Explosive epic L8 2%→5%, Heavy legendary L9 1%→3%), 8 Chance nodes, one price per summon, class picker removed, specials buffed (Heavy 16× damage), save v7, `?force=<class>`; (2) rarity reveal (ring, label, chime; legendary glow/shake/vibration), "%" Summon odds panel, one-row bottom bar; (3) special pixels (gold/ball/bomb) locked until their tree Unlock (L1/L2/L3) + "More" nodes scaling their share (0.3→0.8%, 0.15→0.4%, 0.5→1.5%), `?specials=1`; (4) Auto Summon node (under Cheaper Balls, Reach Level 9, max 10): levels 1–9 tap Auto for 5→25 s of summoning, recharge 45→25 s; level 10 always on with an On/Off toggle; `?auto=N`. Sim P1–P8 pass (first fail tier 12, tier 30 ~53–56 min, P5 ≤ 1.83 runs/tier; Auto Summon buyable from Level 9 ~36–44 min, sim bot buys level 1 at ~46–53 min, level 5 at ~95–116 min). Gate: QA PASS, review APPROVE; should-fixes fixed (auto buys don't autosave every second, odds panel fits 360×640, sim margin).

### Next
- Owner playtest of 4c.
- Then phase 4d, choices during runs (pick 1 of 3 run-only boons at 25% / 60%, save v8): `docs/specs/phase4d-run-choices.md`, approved by the owner 2026-12-18.
- Then phase 4e, prestige (unlocks at Tier 30, Shards, prestige tree, Auto Summon kept, save v9): `docs/specs/phase4e-prestige.md`, approved by the owner 2026-12-18.
- After that (decide with the owner): gallery of finished pictures (lead's suggestion), phase 5 (Android app).

### Known issues / to handle later (from phase 1 review)
- TEMPORARY "+100Z (test)" button, adds 100Z (1e80) coins + 100Z skill points (owner's request, 2026-12-17; 100Z since 2026-12-18), sits in the tool row above the picture: `src/ui/testCoins.ts` (flag `TEST_COINS_BUTTON`), one call in `src/ui/app.ts`, CSS at the end of `src/style.css`, test `e2e/testCoins.spec.ts`. Remove before any store release. Keep it working until then.
- Phase 2: keep physics in fixed game units (cells), convert to pixels only when drawing, so a resize or browser zoom never changes physics state (the placeholder rescales the ball position on resize and drifts on desktop zoom).
- Phase 2: HUD must respect top/left/right safe areas too (`--safe-top` etc., like `--safe-bottom` in `src/style.css`); notches can overlap with `viewport-fit=cover`.
- Phase 2: namespace localStorage keys (`bounce-breaker:save`); the `driftintomadness.github.io` origin is shared by all of the account's Pages sites.
- Phase 2/5: web (PWA) and the Capacitor app are different origins, so saves won't carry over between them; decide in the SaveStore spec.
- Phase 5: set `android.minWebViewVersion` >= 84 in `capacitor.config` (ResizeObserver with device-pixel-content-box) or guard `typeof ResizeObserver`.
- Phase 5: `env(safe-area-inset-*)` can read 0 in edge-to-edge Android WebViews; verify on a device and use Capacitor's safe-area values if needed.
- Phase 5: `navigator.vibrate` (src/ui/haptics.ts) needs the Android VIBRATE permission in the Capacitor WebView, or switch to `@capacitor/haptics`.
- Painting map (tier 9) clears faster than others (low-HP sky); consider rebalancing its art.
- The very end of a lost run (few worn balls chipping) can feel slow; designer couldn't fix it by numbers alone.
- No service worker yet, so the home-screen web app needs internet to open. Add offline support before or in phase 5.
- Dev server URL is `http://<ip>:5173/bounce-breaker/` (not `/`).
- Landscape leaves the picture small (tool row + HUD).
- After tier 30 boss walls are steep (tier 30 ~9 runs, tier 33 ~15 runs); watch in playtests.
- v1/v2 saves lose coins and tier (tree kept) by the phase 2c migration design.
- Tiers 31–40 ~6 runs per tier (steep). Phase 4c: from Level 5 on, class Unlock/Chance nodes cost a tiny share of a run's points (no real choice); needs its own balance pass.
- Auto Summon: the sim bot never reaches level 10 in 150 min (bot buys at most one level per summary, ≤5% of points); a human saving points gets there sooner. Bomb's ready label "Auto" sits next to the new Auto button (writer may rename).
- e2e `phase2d.spec.ts` "auto speed-up" fails locally on this PC in one of its runs (58.7 s < 59 s game time) on main too; passes on CI.
- Drill does nothing special until its first frame bounce (dense pictures: behaves like Basic for a while).
- Tree hold-to-buy click handler relies on e.detail === 0 for keyboard (treeScreen.ts ~463). (Stuck hold on blur/hide fixed in phase 4c.)
- A crit during the weak opening still shows "CRIT!" though the cap removes the extra damage (game.ts ~870–880).
- `?bomb=1` without `tier=` starts the Bomb ready (debug only, app.ts ~577). First Break max is tied to OPENING_HITS_BASE − 1 (balance.ts ~546); use its own constant before lowering the base.
- Check on a real Android phone that a 2 s tree hold isn't interrupted by the browser's long-press.
- With coins resetting per run, runs end before ×5; consider earlier speed-up thresholds if the owner wants to see ×5.
