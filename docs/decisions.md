# Decisions made without asking

Newest first. Format: date, decision, why, how to undo.

- **2026-12-17 – On very slow phones (below ~15 FPS) the game runs in slow motion instead of skipping ahead.**
  Why: the fixed 120 Hz clock runs at most 8 × speed steps per frame and drops the rest. Catching up would freeze the phone further ("spiral of death") and let a fast ball skip through pixels. Don't "fix" this.
  Undo: raise the cap in `src/core/loop.ts`.

- **2026-12-17 – No devicePixelRatio cap.**
  Why: the canvas always matches the physical screen, so cells stay whole device pixels and crisp; a cap would blur them. Cost is about 18 MB on a 1440x3200 phone.
  Undo: cap `dpr` in `src/main.ts` sizing.

- **2026-12-17 – `.claude/settings.json` has only the "deny" list from TEAM_SETUP.md, not the "allow" list.**
  Why: Claude won't loosen its own permission settings, even on request. The deny list (no force-push, no repo deletion, no visibility change, no release deletion) only adds safety.
  Undo: the user can add the allow list himself, or pick a more permissive mode in the app's permission picker.

- **2026-12-17 – Commits use `204088345+DriftIntoMadness@users.noreply.github.com`, set in this repo only.**
  Why: this computer's default git identity is a different account; the repo is public, so commits should not carry another account's name or a personal email.
  Undo: `git config --local --unset user.email` (then the computer default is used).

- **2026-12-17 – Deploy only happens if `npm run check` and `npm run e2e` both pass in GitHub Actions.**
  Why: a broken build never reaches the phone; matches the "definition of done" in TEAM_SETUP.md.
  Undo: remove the check/e2e steps from `.github/workflows/deploy.yml`.

- **2026-12-17 – Test screenshots are not committed; CI uploads them as a downloadable "qa-screenshots" artifact instead.**
  Why: images in git make the repo grow with every run.
  Undo: remove `qa/screenshots/` from `.gitignore`.

- **2026-12-17 – Web app opens in `fullscreen` display mode, portrait only.**
  Why: hides the browser bars when launched from the home screen, closest to the future Android app.
  Undo: change `display` to `standalone` in `public/manifest.webmanifest`.

- **2026-12-17 – Tool versions: Node 24 (LTS), Vite 8, TypeScript 6, Vitest 5, ESLint 10, Playwright 1.66.**
  Why: current stable versions at project start.
  Undo: change versions in `package.json` and run `npm install`.
