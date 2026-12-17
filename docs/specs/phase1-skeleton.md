# Spec: Phase 1 skeleton and pipeline

## Goal

Prove that code pushed to `main` is checked, tested and published automatically, and that the page behaves like a full-screen app on an Android phone, before any game code exists.

## Behavior

A placeholder screen: a small original pixel-art heart in a frame, the title "BOUNCE BREAKER", "coming soon", a tap counter and a white ball. Tapping throws the ball toward the finger; it bounces off the screen edges and slows to a stop. A small footer shows the build time so the user can tell when a new version is live.

## Acceptance criteria

1. `npm run check` passes (typecheck, lint, unit tests, production build).
2. `npm run e2e` passes in a Pixel 7 sized portrait viewport and saves screenshots to `qa/screenshots/`.
3. The canvas fills the whole viewport; the page cannot scroll horizontally or vertically.
4. Pixel art is drawn with whole-number cell sizes and no smoothing (cells have sharp edges in screenshots).
5. Each touch tap launches the ball and increments the tap counter by exactly 1; no page zoom, scroll or text selection happens.
6. `manifest.webmanifest` loads, has `display: fullscreen`, `orientation: portrait`, and all listed icons (192, 512, maskable 512) load.
7. `?seed=N` sets the random seed, `?autoplay=1` makes the page tap by itself, `?speed=K` (1 to 16) speeds up game time.
8. Average FPS logged by the e2e test is above 30 (target 60).
9. No console errors or page errors during the e2e run.
10. The GitHub Actions workflow runs check and e2e on every push to `main`, and only deploys to GitHub Pages if both pass.
11. The live site at `https://driftintomadness.github.io/bounce-breaker/` loads the placeholder.
