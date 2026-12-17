# Bounce Breaker

Mobile incremental game: a ball bounces inside a pixel-art picture and breaks it pixel by pixel. Single-player, offline, target: Google Play.

- Game design (source of truth): `GAME_DESIGN.md`
- Full build plan and phases: `START_HERE.md`
- How the team of subagents works: `TEAM_SETUP.md` (lead + agents in `.claude/agents/`)
- Feature specs: `docs/specs/`
- Decisions made without asking the user: `docs/decisions.md`

## The user

Complete beginner: has never coded or used git. He plays builds on his Android phone and gives feedback. Explain every step in plain language. Never ask him to edit code or config. Only come to him for the cases listed in TEAM_SETUP.md ("When to come to the user").

## Commands

- `npm run dev` – local dev server (also reachable from a phone on the same Wi-Fi)
- `npm run check` – typecheck + lint + unit tests + production build (must pass before every commit)
- `npm run e2e` – Playwright, Pixel 7 portrait viewport, plays the built game, screenshots to `qa/screenshots/`, logs average FPS
- `npm test` – unit tests only (Vitest, `src/**/*.test.ts`)
- `npm run icons` – regenerate PWA icons from the pixel grid in `scripts/make-icons.mjs`
- Later: `npm run sim` (balance simulator, phase 4), `npm run render-art` (level previews to `qa/art/`)

Debug URL parameters (for QA): `?seed=42&autoplay=1&speed=4`.

## Tech rules (decided, don't change without asking)

- TypeScript (strict) + Vite + plain Canvas 2D. No game engine, no backend, no accounts, no Firebase/Supabase.
- Capacitor for Android (phase 5). GitHub Actions does all building and deploying.
- Pixel art: whole-number cell sizes, `imageSmoothingEnabled = false`, handle `devicePixelRatio`.
- No allocations inside the game loop. Cap particles (~600). Target 60 FPS on a mid-range phone.
- Game logic lives in `src/core/` (and later `src/game/`) as plain functions/classes with unit tests; rendering and input stay separate so logic can run headless (tests, simulator).
- All randomness goes through `Rng` (`src/core/rng.ts`) seeded from the URL `seed` parameter, so runs are reproducible.
- Save data only through the `SaveStore` interface (phase 2). Never break old saves: version + migrations.
- Vite `base` is `/bounce-breaker/` for GitHub Pages; `--mode capacitor` uses `./`.

## Architecture (current)

- `index.html` – full-screen portrait canvas, no zoom/scroll/selection
- `src/main.ts` – phase 1 placeholder screen: canvas sizing (ResizeObserver, device pixels), single `pointerdown` input, fixed-step loop, exposes `window.__game` stats for e2e
- `src/placeholder-layout.ts` – placeholder-only layout (replaced in phase 2)
- `src/core/loop.ts` – `FixedStepClock`: 120 Hz fixed timestep, `speed` = more steps per frame, max 8×speed steps/frame, leftover dropped
- `src/core/layout.ts` – integer cell-size fitting
- `src/core/rng.ts` – seeded RNG (mulberry32)
- `src/core/debug.ts` – parses `seed`, `autoplay`, `speed` URL params
- `public/manifest.webmanifest`, `public/icons/` – PWA ("Add to Home screen")
- `e2e/` – Playwright tests; `playwright.config.ts` builds and serves on port 4173
- `.github/workflows/deploy.yml` – on push to `main`: check + e2e, then deploy `dist/` to GitHub Pages

## GitHub

- Repo: `DriftIntoMadness/bounce-breaker` (public). Live site: https://driftintomadness.github.io/bounce-breaker/
- Commits use the account's noreply email (set in this repo's local git config).

## Progress

### Done
- **Phase 1 (2026-12-17)**: Vite + TS canvas placeholder, PWA manifest + icons, check/lint/unit/e2e scripts, seeded RNG + debug URL params, fixed-step loop, crisp DPR-aware canvas, Pages deploy workflow, team files. QA PASS (2 rounds), review APPROVE. Live: https://driftintomadness.github.io/bounce-breaker/

### Next
- Waiting for the user to open the link on his phone (end of phase 1 checkpoint).
- Phase 2: playable core (one level, Damage/Ball HP/Speed upgrades, coins, round end, shop, save). Start with game-designer spec in docs/specs/.

### Known issues / to handle later (from phase 1 review)
- Phase 2: keep physics in fixed game units (cells), convert to pixels only when drawing, so a resize or browser zoom never changes physics state (the placeholder rescales the ball position on resize and drifts on desktop zoom).
- Phase 2: HUD must respect top/left/right safe areas too (`--safe-top` etc., like `--safe-bottom` in `src/style.css`); notches can overlap with `viewport-fit=cover`.
- Phase 2: namespace localStorage keys (`bounce-breaker:save`); the `driftintomadness.github.io` origin is shared by all of the account's Pages sites.
- Phase 2/5: web (PWA) and the Capacitor app are different origins, so saves won't carry over between them; decide in the SaveStore spec.
- Phase 5: set `android.minWebViewVersion` >= 84 in `capacitor.config` (ResizeObserver with device-pixel-content-box) or guard `typeof ResizeObserver`.
- Phase 5: `env(safe-area-inset-*)` can read 0 in edge-to-edge Android WebViews; verify on a device and use Capacitor's safe-area values if needed.
- No service worker yet, so the home-screen web app needs internet to open. Add offline support before or in phase 5.
- Dev server URL is `http://<ip>:5173/bounce-breaker/` (not `/`).
