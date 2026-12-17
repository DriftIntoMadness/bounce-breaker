# START HERE (instructions for Claude Code)

You are building a mobile incremental game from scratch with a user who has never coded, never used git and never shipped an app. You write all the code. The user plays the builds on his Android phone and tells you what feels good or bad. Read this whole file before doing anything.

## How to work with this user

- Explain every step in plain language, one or two sentences, no jargon without a short explanation.
- Never ask him to edit code or config files by hand. If something needs his action (logging in, clicking a button on GitHub, installing an app on his phone), give exact steps: what to click, what he should see.
- When you need a decision from him, ask one question at a time and suggest a default.
- Work in the phases below. Finish one phase, push it, tell him exactly how to try it on his phone, then stop and wait for his feedback before starting the next phase.
- Keep a "Progress" section at the bottom of `CLAUDE.md` up to date (what's done, what's next, known issues), so a fresh session can pick up where the last one stopped.
- If a command fails, fix it yourself first. Only involve him when it really needs him.

## Step 0: environment and GitHub

1. Detect the operating system. Check for `git`, `node` (current LTS, 20 or newer), `npm` and the GitHub CLI `gh`. Install anything missing with the platform's normal method (winget on Windows, Homebrew on macOS, apt on Linux). If an install needs admin rights or a restart of the terminal, tell him exactly what to do.
2. Run `gh auth status`. If he is not logged in, run `gh auth login --web --git-protocol https` and tell him: a one-time code will appear, open the link in the browser, log in as **driftintomadness**, paste the code, approve. Then confirm the logged-in account is `driftintomadness`. If it is a different account, stop and tell him.
3. If `git config user.name` / `user.email` are empty, set them to `driftintomadness` and the noreply email from `gh api user` (`<id>+driftintomadness@users.noreply.github.com`).
4. Ask him for the game's name. Default: **Bounce Breaker**, repo `bounce-breaker`. Check the repo name is free with `gh repo view driftintomadness/<slug>`.

## Tech stack (decided, don't change without asking)

- TypeScript + Vite + plain HTML5 Canvas 2D. No game engine. Pixel grids of up to ~64x64 cells and a few hundred particles run fine on Canvas 2D on mid-range phones.
- Vitest for unit tests of game logic (collision, economy, save/load).
- Capacitor to wrap the web build as a native Android app (phase 5).
- GitHub Actions for everything that builds or deploys, so the user never has to install Android Studio:
  - On every push to `main`: build and deploy to GitHub Pages, so he can play instantly in his phone browser at `https://driftintomadness.github.io/<slug>/`.
  - From phase 5: build a debug APK and attach it to a rolling GitHub Release named `latest-apk`, so he can download and install it on his phone.
- The repo is **public** (free GitHub Pages and unlimited Actions minutes need that on a free account).
- The goal is a release on Google Play. Every architecture choice should keep that path open.
- **No custom backend, database or user accounts.** This is a single-player game. Progress lives on the device, and cloud save, achievements and a leaderboard come from Google Play Games Services (phase 6). Our own account system would mean servers to pay for, personal data under GDPR, Google Play's mandatory account-deletion flow (in-app and on the web), and cheating protection, all for no gameplay benefit. Do not add Firebase, Supabase or any server unless the user explicitly asks, and if he does, explain these costs to him first.

## Phase 1: skeleton and pipeline (prove the deploy works before any game code)

- Scaffold Vite + TypeScript. Portrait, full-screen canvas, `viewport` meta with `user-scalable=no`, no page scroll or text selection, touch events with `preventDefault`.
- Add a PWA manifest and icons so "Add to Home screen" opens it full-screen.
- Create `CLAUDE.md` (project rules, commands, architecture notes, Progress section) and copy the full "Game design" section below into `GAME_DESIGN.md`.
- `.gitignore` for node_modules, dist, Android build outputs, keystores, `.env`.
- Create the repo and push: `gh repo create driftintomadness/<slug> --public --source=. --remote=origin --push`.
- Add the Pages workflow, enable Pages with source "GitHub Actions" (`gh api -X POST repos/driftintomadness/<slug>/pages -f build_type=workflow`, or tell him which button to click if that fails), wait for the workflow to go green, open the URL to confirm it loads.
- Tell him: open the link on his phone, he should see a placeholder screen. Stop and wait.

## Phase 2: playable core

Implement the core loop from the design below with one level, three upgrades (Damage, Ball HP, Speed), coins, round end, the shop, and saving. Graphics can be simple but must be crisp pixel art. Unit tests for collision and economy. Push, tell him what to try, stop.

## Phase 3: juice (this is what makes it addictive, do not skimp)

Everything in "Feel and juice" below. Push, stop, ask him what feels good or bad.

## Phase 4: content and economy

10 levels, special pixels, the remaining upgrades, the balance simulator, tuning to the pacing targets. Push, stop.

## Phase 5: Android app

- Add Capacitor (latest stable). Ask the user to confirm the app id before creating it, because **it can never be changed after the first Play upload**. Suggest `io.github.driftintomadness.<slug-without-dashes>`.
- Before setting SDK versions, check Google's current "Target API level requirements for Google Play apps" page and target the level it requires for new apps (Android 16 / API 36 as of December 2026). Keep minSdk at Capacitor's default.
- Portrait lock, immersive full-screen, edge-to-edge with correct safe-area insets (notches, gesture bar), Android back button opens the pause menu, pause and save when the app goes to background.
- Haptics through the Capacitor Haptics plugin (fall back to `navigator.vibrate` in the browser).
- App icon (adaptive icon) and splash screen generated from original pixel art.
- Debug build workflow: set up Java and the Android SDK, `npm ci`, `npm run build`, `npx cap sync android`, `./gradlew assembleDebug`, upload `app-debug.apk` to the `latest-apk` release (replace the old file each time). Use one fixed debug keystore stored as a GitHub Actions secret so updates install over the old version and keep the save.
- Release build workflow (manual trigger): `./gradlew bundleRelease` producing a signed `.aab`, signed with an **upload key**. Walk the user through generating the upload keystore once, store it base64-encoded plus its passwords as GitHub Actions secrets, and tell him to also keep a backup copy and the passwords somewhere safe offline (password manager). Never commit keystores. `versionCode` increases automatically on every release build (for example from the workflow run number); `versionName` comes from `package.json`.
- Give him phone install steps for the debug APK: open the release page on the phone, download, allow "Install unknown apps" for the browser when Android asks, install.

## Phase 6: Google Play readiness

Before starting, re-read Google's current Play Console requirements (target API level, Data safety, testing requirements for new personal accounts, Play Games Services setup). They change every year; follow the official docs over this file where they differ, and tell the user what changed.

1. **Google Play Games Services v2** (needs the app to exist in Play Console first; guide the user through creating it and uploading the first `.aab` to the internal testing track):
   - Automatic sign-in (no login screen; the game must stay fully playable if sign-in fails or the player declines).
   - Cloud save through Saved Games, plugged in behind the `SaveStore` interface. On start, load local and cloud saves and keep the one with more lifetime progress (not simply the newest timestamp). Never silently overwrite a more advanced save.
   - Achievements (10 to 20: first pixel, first level, 100/1,000/10,000 pixels, first 10-ball chain, and so on).
   - One leaderboard, "Total pixels destroyed". Be upfront with the user that leaderboards in an offline incremental game are easy to cheat.
   - There is no official Capacitor plugin for Play Games Services. Check for a maintained community plugin that covers sign-in, Saved Games, achievements and leaderboards. If none covers all four, write a small custom Capacitor plugin in Kotlin. Explain the tradeoff to the user before choosing.
   - Walk the user through the Play Console side: Play Games Services project, OAuth credentials, SHA-1 fingerprints of both the upload key and the Play App Signing key, test accounts.
2. **Monetization: ask the user** which he wants: none, rewarded ads only (for example "watch an ad for 2x coins this round", always optional), a one-time "supporter pack" purchase, or both. Default: rewarded ads only. If ads: Google AdMob plus Google's UMP consent form (required for EU/EEA users), no forced interstitials during play. If purchases: Google Play Billing. Keep the game fully winnable without paying.
3. **Policy and listing material** in a `store/` folder:
   - Privacy policy page hosted on GitHub Pages (`/privacy.html`), written to match exactly what the app collects (with Play Games and AdMob that includes Google's data handling; without ads it's minimal).
   - A filled-out draft of the Data safety answers, the content rating questionnaire answers and the target audience answer (recommend 13+ so the Families policy does not apply; tell the user why).
   - Store listing text (short and full description), 512x512 icon, 1024x500 feature graphic, and 4 to 8 phone screenshots captured from the real game with a headless browser.
4. Final checks: Android vitals-friendly (no crashes or ANRs on background/resume, rotation, low memory), tested on a low-end device profile, offline play works, save survives app updates and reinstall with cloud save.

## Phase 7 (only if he wants it): extras

Prestige layer, stats screen, gallery of finished pixel arts, daily bonus, more levels. Ask before starting.

---

# Game design

## Core idea

A pixel-art picture fills the screen as a grid of square "pixels" (cells). One cell near the middle is empty: that's where the ball starts. The player taps the screen and the ball launches from the start cell toward the tap point. It bounces around inside the picture. Every time it hits a pixel, that pixel loses HP equal to the ball's damage, and the ball loses 1 of its own HP. When a pixel reaches 0 HP it breaks, drops coins and opens space, so the ball carves its way outward from the middle. When the ball's HP hits 0 it shatters. When no balls are left, the round ends and the player spends coins on upgrades, then plays again with a stronger ball. Destroy every pixel to finish the picture and unlock the next one.

## Grid and level

- Each level is a W x H grid defined in code as a palette plus rows of characters (easy to author, no image files needed). `.` = empty cell, `S` = start cell. All art must be original: simple generic subjects (heart, mushroom, sword, potion, cherry, rocket, cat face, crown, planet, treasure chest). No copyrighted characters or logos.
- An indestructible frame surrounds the grid. Hitting the frame bounces the ball and costs the ball 1 HP like any bounce, so rounds always end.
- Each palette color has a base HP (darker or "harder" colors have more). Pixel HP = base HP x level multiplier. Level 1 pixels should have 1 to 4 HP so a 1-damage ball can break some on the first run.
- Damage on pixels persists between rounds: broken pixels stay broken and damaged pixels keep their damage until the level is finished. Keep this as one config flag (`PERSIST_LEVEL_DAMAGE`) in case the user wants a reset-every-round mode later.
- Scale cells to fit the screen width with a margin, integer pixel sizes, `imageSmoothingEnabled = false`, handle `devicePixelRatio`.

## Ball and physics

- Starting stats: damage 1, ball HP 8 bounces, speed about 6 cells per second, 1 ball per round.
- Fixed timestep (120 Hz) with sub-steps so the ball never moves more than a quarter of a cell per sub-step; no tunneling through pixels at high speed.
- Ball is a circle (radius about 0.3 cell) colliding with axis-aligned cells. Reflect the velocity on the axis of contact; handle corner hits. One contact = one hit (short per-cell cooldown so a single bounce can't hit twice).
- Add a tiny random angle jitter (about +/-2 degrees) on each bounce and enforce a minimum angle from horizontal and vertical, so the ball never gets stuck in a perfectly straight loop.
- Launch: press shows an aim line from the start cell to the finger; releasing fires. A quick tap fires immediately toward the tap. If the player has several balls, each tap launches the next one; show remaining balls in the HUD.

## Coins and economy

- Coins for every point of damage dealt, plus a bonus when a pixel breaks (its max HP). Multiplied by the coin multiplier upgrade.
- Level-clear bonus that grows with level number.
- Upgrade costs grow exponentially: cost = base x growth^level. Show numbers with short suffixes (1.2K, 3.4M) once they get big.

Upgrades (starting values, tune with the simulator):

| Upgrade | Effect per level | Base cost | Growth |
|---|---|---|---|
| Damage | +1 (later +15% once flat gains get small) | 10 | 1.5 |
| Ball HP | +2 bounces | 8 | 1.45 |
| Speed | +8% (cap so physics stays stable) | 15 | 1.6 |
| Extra ball | +1 ball per round | 100 | 3.0 |
| Coin multiplier | +10% | 50 | 1.7 |
| Crit chance (unlocks at level 3) | +3% chance for 3x damage | 200 | 1.8 |
| Pierce (unlocks at level 5) | chance that a breaking hit passes through without bouncing or costing ball HP | 500 | 2.0 |

## Special pixels

- Ball pixel (about 3% of cells, marked with a small glowing white ring): when broken, spawns an extra ball at that spot with a random direction and the player's current stats, for this round only. This is the main scaling mechanic: chain reactions of multiplying balls should feel great.
- Gold pixel (rare, shimmering): 10x coins.
- Bomb pixel (from level 4): when broken, deals the ball's damage to all 8 neighbours.

## Pacing targets (the balance simulator must verify these)

- First run: 10 to 20 seconds, earns enough for 1 or 2 upgrades.
- Level 1: cleared in roughly 6 to 12 runs (about 5 minutes).
- Each later level takes a bit longer than the previous one, never more than about 15 runs without at least one affordable upgrade.
- Write `npm run sim`: a headless script that plays the game with a simple bot (random aim, buys the cheapest useful upgrade) and prints runs per level, coins per run and time per level. Use it to tune numbers, and report the table to the user in plain language.

## Feel and juice

- Hit: pixel flashes white for a frame, small particle puff in its color.
- Break: burst of 8 to 16 square particles in the pixel's color with a bit of gravity, small screen shake (capped, toggle in settings), short haptic tick, satisfying "pop" sound.
- Damage shown as darkening plus crack overlay stages; HP numbers drawn on cells only when cells are large enough to read (toggle in settings).
- Ball: glowing trail, slight squash on bounce, flash and shatter particles when it dies.
- Combo: breaks within 0.5 s of each other build a combo counter with a coin multiplier, rising sound pitch per step, popping text ("x5!").
- Floating "+coins" numbers that fly toward the coin counter.
- Level clear: fireworks in the picture's colors, the finished picture shown whole, big bonus counter ticking up.
- Shop: big thumb-friendly buttons, affordable upgrades glow and pulse, short purchase animation and sound.
- Progress bar at the top: percentage of the picture destroyed.
- All sounds synthesized with the Web Audio API (no audio files). Settings: sound, haptics, screen shake, HP numbers.
- Target 60 fps on a mid-range Android phone: draw the grid to an offscreen canvas and redraw only changed cells, cap particles at about 600, avoid allocations in the game loop.

## Save

- All progress is one JSON object (save version, last-modified time, lifetime stats such as total pixels destroyed and total coins earned, upgrades, level state, settings). Versioned with migrations, so updates never wipe progress.
- Read and write it only through a `SaveStore` interface. Phase 2 implements `LocalSaveStore` (local storage in the browser, Capacitor Preferences in the app). Phase 6 adds the Play Games cloud save behind the same interface without touching game code.
- Autosave at round end, on purchase and when the page or app goes to background.
- Settings screen has "Reset progress" behind a confirmation.
- Leave a clean hook for optional rewarded bonuses (for example "2x coins this round") in the round summary, disabled until phase 6 decides on monetization.

## Screens

Main game (HUD: coins, balls left, level, progress bar, pause button), round summary (pixels broken, coins earned, % done, "Upgrade" and "Play again" buttons), upgrade shop, level complete, settings, pause.
