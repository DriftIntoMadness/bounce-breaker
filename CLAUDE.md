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
- `src/main.ts` – phase 1 placeholder screen, input, loop, exposes `window.__game` stats for e2e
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
- Phase 1 (in progress): skeleton, PWA manifest + icons, check/lint/unit/e2e scripts, deploy workflow, team files.

### Next
- Phase 1: push, confirm Pages deploy, user opens the link on his phone.
- Phase 2: playable core (one level, Damage/Ball HP/Speed upgrades, coins, round end, shop, save).

### Known issues
- None yet.
