# Decisions made without asking

Newest first. Format: date, decision, why, how to undo.

- **2026-12-18 – One shared ball-price ladder per run (all classes), each class with a price factor.** Previously each class had its own price counter.
  Why: the designer found that per-class counters make "buy the cheapest of every class" far stronger than sticking to one or two classes, and force tedious chip switching on a phone; the sim bot overstated real progress.
  Undo: restore per-class `ballPrice` counters in `src/game/economy.ts` / `game.ts` `nextPrice` and retune.
- **2026-12-18 – Phase 4 details the lead filled in:** special pixels are placed procedurally per map+tier (no art changes); Drill passes through the next pixels after each wall bounce (distinct from Heavy's plow); crit damage is 1.5× from the first Crit Chance level; Splitter minis are not saved.

- **2026-12-18 – The full e2e suite runs as a separate parallel job (`full-e2e`) in the deploy workflow; previews deploy right after `check` + smoke.** Builders run only `check:fast` + smoke + their own new spec per piece; the full suite runs at gates.
  Why: the owner asked why changes take so long; the full suite (~2.5 min on CI) was delaying every preview without being able to block it.
  Undo: move the e2e step back into the `build` job in `.github/workflows/deploy.yml`.

- **2026-12-18 – Phase 2d (owner feedback) details the lead filled in:** the skill tree stays between runs (money now persists, so unspent coins simply carry over); the tutorial can't be lost (a free ball is granted instead of a fail); "+X" pop-ups skip the 90% crumble (hundreds at once); the auto speed-up counts real seconds from the run's first ball and also applies to the tutorial; old saves move to the first tier of the same map under 3 tiers per map, keeping coins = bank + any mid-run wallet.
  Why: the owner's notes didn't cover these; these are the least surprising choices. Contract: `docs/specs/phase2d-feedback.md`.
  Undo: change the contract and the matching code in `src/game/game.ts` / `save.ts`.

- **2026-12-17 – Previews deploy when `npm run check` + `npm run e2e:smoke` pass; the full e2e suite runs in the same workflow but no longer blocks deploys.**
  Why: the owner wants a live preview after every engineering piece; work in progress can have failing long tests while the game itself runs fine. Phase gates still require the full suite (docs/TEAM.md).
  Undo: remove `continue-on-error: true` from the "Full e2e" step in `.github/workflows/deploy.yml`.

- **2026-12-17 – Switched to the faster team rules (new TEAM_SETUP.md):** fast lane per task (builder + `check:fast` + `e2e:smoke`, then commit), QA and review together only at gates. Rules copied to `docs/TEAM.md`; agent files updated. `.claude/settings.json` still has only the deny list (see below).
- **2026-12-17 – Playwright's preview server runs with `--bypass-lock`.**
  Why: a stray `vite preview` on this PC held Vite's project lock and stopped local browser tests from starting. Our tests use their own port (4180), so the lock adds nothing.
  Undo: remove `--bypass-lock` from `playwright.config.ts`.

- **2026-12-17 – New core loop chosen by the user** (recorded here for completeness; details in GAME_DESIGN.md): each tap buys a ball that bounces forever; prices rise; upgrades live on a skill tree whose branches unlock ball classes; first build = core only.
- **2026-12-17 – Phase 2 design details decided by the team (game designer, approved by lead):**
  first basic ball free, tapping when too poor shows "Need <price>"; max 300 balls (all classes) for performance; balls collide as boxes (exact mirror bounces) and pass through each other; deterministic anti-stuck (launch at least 10° off each axis, +7° nudge after 12 bounces without damage, no random jitter); the last 3% of pixels "collapse" (lose 25% max HP per second) so you never hunt the last pixel; with only one picture, clearing it rebuilds it one tier harder (HP × tier³) and balls regroup in a fountain; ball positions aren't saved (they regroup on load); upgrades apply to every ball of a class; no offline earnings yet; web and app saves are separate until cloud save; first extra class is Heavy (plows through pixels it breaks).
  Why: see docs/specs/phase2-core.md. Collapse and tier rebuild will be confirmed with the user at the phase 2 playtest.
  Undo: change GAME_DESIGN.md and src/config/balance.ts.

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

- **2026-12-18 – Random spawns (phase 4c): free balls stay Basic; `?force=<class>` debug param works for any buyable class but only applies once that class is unlocked.**
  Why: free balls are the tutorial/rescue safety net; the debug param lets QA pass it before buying the unlock.
  Undo: roll free balls too in `Game.summon`; restrict `force` in `src/ui/app.ts`.

- **2026-12-18 – Random spawns: Heavy's damage raised 3.5× → 16× (it now appears at 1–3% from Level 9), Toughness/Speed/Cheaper Balls got cheaper growths, summon price growth 1.12 → 1.11, skill points 120 × HP^0.46.**
  Why: early Heavy used to carry tiers 5–12; without it the first wall came at tier 10–11 and tier 30 at ~70 min. Sim P1–P8 pass again (first wall tier 12, tier 30 ~50 min).
  Undo: values in `src/config/balance.ts` (see the Designer notes in `docs/specs/phase4c-random-spawns.md`).

- **2026-12-18 – Skins: 20 box skins per class split 8 common / 5 uncommon / 4 rare / 2 epic / 1 legendary (180 total), plus at least one achievement skin per class; every class keeps today's look as a free Default skin.**
  Why: the owner asked for 20+ per class and left the split to us; most common, one legendary per class keeps legendaries special.
  Undo: the split is in `docs/specs/skins.md` §1 and the validator target in `src/skins/validate.ts`.

- **2026-12-18 – Skins keep their class's size, main colour family and class mark (flame, eye, split line…); only patterns, extra colours, trails and effects change.**
  Why: with random spawns the player must still tell a Heavy or Explosive from a Basic at a glance.
  Undo: loosen the readability check in `src/skins/validate.ts`.

- **2026-12-18 – Boxes are earned only by playing (never sold), give no duplicates, and the odds are shown on the box screen.**
  Why: selling random boxes brings Google Play odds rules, gambling laws in some countries and a purchase label on the rating; monetization is the owner's phase 6 call.
  Undo: n/a (any sale needs the owner's decision first).

- **2026-12-18 – Box shards only count runs that were won or reached 10% picture progress.**
  Why: the owner approved "1 shard per finished run"; without a floor, pressing End run right away would farm boxes.
  Undo: `SHARD_MIN_PROGRESS` = 0 in `src/config/skins.ts`.

- **2026-12-18 – Special pixels in the tree (phase 4c preview 3): Ball Pixels hangs under Extra Ball; no save version bump.**
  Why: the ball pixel drops a free ball, so it belongs with "Extra Ball" (free balls); the owner left Extra Ball / Toughness to the designer. The tree is saved by node id and missing ids load as 0, so the six new nodes need no migration: old saves start with all three kinds locked (unit test in `src/game/specials.test.ts`). The Coins branch is now 2 columns wide (Cheaper Balls and Gold Pixels under Coin Value), so it moved to its own row under the Ball branch; `e2e/tree.spec.ts` was updated for that.
  Undo: change the `parent` of `ballPixelUnlock` in `src/config/balance.ts` to `toughness`.

- **2026-12-18 – Special pixel node costs: Unlocks 20 / 50 / 100 (gold / ball / bomb), "More" nodes 60 / 100 / 150 × 1.6^level; tutorial pays 40 skill points (was 32).**
  Why: without free specials, tier 1 took 48–54 s (P2 limit 50 s); 40 tutorial points bring it to 39–43 s. Cheaper "More" nodes (25 / 40 / 60 × 1.5^level) made tiers 7–9 slower (the tree bot spent its points on them instead of Power), so they stay a mid-game buy (maxed by tiers 12–13) while the Unlocks are cheap. Sim P1–P8 pass (first wall tier 12, tier 30 at 53–57 min).
  Undo: values in `src/config/balance.ts`.

- **2026-12-18 – `?specials=1` debug param owns the three special pixel Unlocks (for QA and the special pixel e2e looks).**
  Why: a fresh save has no special pixels now; e2e/fx.spec.ts needs them on tier 4.
  Undo: remove the line in `src/ui/app.ts` and `Game.debugUnlockSpecials`.
- **2026-12-18 – Main menu (phase 4f, `docs/specs/phase4f-menu.md`): the first launch plays the tutorial right away; after it, the tutorial box hook, then the menu. Every later launch opens the menu.**
  Why: the owner's words. Players with a save from before the menu go to the menu too (or back into the tutorial if they were in it).
  Undo: `src/ui/app.ts` start-up block at the end of the load section.

- **2026-12-18 – Save slot 1 is the old save key (`bounce-breaker:save`); slots 2 and 3 use `bounce-breaker:save:2` / `:3`. The per-slot save version is unchanged.**
  Why: old saves become slot 1 with no migration, and the skins work can still take the next save version.
  Undo: `slotKey` in `src/game/meta.ts`.

- **2026-12-18 – Settings, tutorial done, the gallery and "classes unlocked in any slot" are account-wide, in a new `bounce-breaker:meta` key (with its own version). Skins, boxes and achievements also live there, in a `skins` section owned by the skins work.**
  Why: one player, several slots; the owner's Skins screen shows "the ball types you have unlocked". A fresh meta copies slot 1's settings.
  Undo: `src/game/meta.ts`.

- **2026-12-18 – A new game in slot 2 or 3 (or a deleted slot) skips the tutorial: Level 1 Tier 1 with the tutorial's skill points, the tree open.**
  Why: the owner said the tutorial is for when the game is first started; replaying the heart in every slot would only slow a player who already knows the game. Same points as the tutorial, so balance is unchanged.
  Undo: `newGameSkippingTutorial` calls in `src/ui/app.ts`.

- **2026-12-18 – The Gallery counts the tutorial heart once the tutorial is cleared; every other picture after its Tier 3.**
  Why: the heart has only one tier, so clearing it is beating it.
  Undo: `beatenPictures` in `src/game/meta.ts`.

- **2026-12-18 – "Menu" button in the pause menu (hidden during the very first tutorial), on the run summary and next to Play on the tree. Settings opened from the main menu has no "Reset progress" (deleting is per slot on the Play screen); from the pause menu it still resets the slot in play.**
  Why: the player needs a way back to the menu from every place; the first tutorial leads to the menu by itself.
  Undo: `onMenu` / `onMainMenu` handlers in `src/ui/app.ts`.

- **2026-12-18 – Menu text lives in `src/text/menu.ts` instead of `src/text/strings.ts`.**
  Why: the skins work edits strings.ts at the same time; a separate file avoids merge conflicts.
  Undo: move `MENU_STR` into `STR`.

- **2026-12-18 – Debug: `menu=0` (and `tier=N`, `autoplay=1`) skip the menu and play a slot directly (`slot=N`, default 1). The e2e helper `open()` adds `menu=0` by itself.**
  Why: every existing browser test starts in a game; the new `e2e/menu.spec.ts` opens the game without it.
  Undo: `withMenuParam` in `e2e/helpers.ts`.

- **2026-12-18 – Auto Summon (phase 4c §9): Reach Level 9 (not 8), cost 100,000 × 1.65^level.**
  Why: the sim's tree bot buys level 1 at 36–44 min (target 30–45); with Level 8 or cheaper / flatter costs the points spent on it before tier 30 pushed P5 (tiers 13–30 ≤ 2.0 runs per tier) over its limit. All ten levels cost ~22.7M points, roughly what a player earns by ~1.5–2 h.
  Undo: `AUTO_SUMMON_*` in `src/config/balance.ts`.

- **2026-12-18 – The tree bot buys at most one Auto Summon level per summary, and only when it costs ≤ 10% of its points (`BOT_AUTO_SUMMON_SHARE`); it is not part of the cheapest-first pass.**
  Why: the bot already summons as fast as Auto Summon would, so every point spent on it is taken from Power. Cheapest-first (and even "buy from leftovers") failed P5. With the rule the bot reaches level 5 at 82–95 min and is at level 7–8 when the sim stops at 150 min (level 10 is not reached in the sim window; the lead's target was "not before ~90–120 min").
  Undo: `treeBot` in `src/game/bot.ts`.

- **2026-12-18 – Auto Summon timers (active time, recharge) count game time, like the Bomb; the gap between two auto summons counts real time (0.15 s, the hold-to-repeat rate). Both only run while playing.**
  Why: the lead asked for game time like the Bomb recharge; the summon rate should match what a held finger does, also at ×3 / ×5.
  Undo: `autoStep` / `autoTick` in `src/game/game.ts`.

- **2026-12-18 – Auto button in the bottom bar between "%" and Bomb; with it, Bomb takes 25% of the row (was 35%), "%" shrinks to 44 px and Auto is 64 px. Summon stays the widest (126 px at 360 px wide).**
  Why: everything fits one row at 360 px; Summon keeps priority.
  Undo: `computeLayout` in `src/ui/layout.ts`.

- **2026-12-18 – Auto Summon save: `autoOn` (top level, missing = On) and `run.autoLeft` / `run.autoCooldown` (missing = ready). No save-version bump.**
  Why: optional fields with safe defaults, like `openingLeft`; old saves load unchanged.
  Undo: `src/game/save.ts`.

- **2026-12-18 – Phase 4c gate fixes: Auto Summon buys don't trigger the 1 s purchase autosave (they ride on the 10 s interval and the page-hide save); sim bot spends at most 5% of its points on an Auto Summon level (was 10%).**
  Why: at level 10 Auto Summon buys a ball every 0.15 s, so the game saved every second all run (frame hitches on phones); the sim's P5 sat exactly at its 2.00 limit, now 1.78–1.83. The bot now buys Auto Summon level 1 at ~46–53 min (a player can buy it from Level 9, ~36–44 min).
  Undo: `src/ui/app.ts` playEvents (`sAuto`), `BOT_AUTO_SUMMON_SHARE` in `src/game/bot.ts`.

- **2026-12-18 – Odds panel compacts its rows on screens up to 700 px tall (and drops the subtitle up to 600 px), so all 9 balls fit without scrolling; overlays sit above the TEMPORARY test button.**
  Why: QA found Heavy hidden below the fold at 360×640 with no scroll cue.
  Undo: the `@media (max-height: …)` blocks after `.odds-chance` and `z-index: 6` on `.overlay` in `src/style.css`.

- **2026-12-18 – Owner: ball skins keep their pixel-art pattern inside, but every ball has a smooth anti-aliased round edge; trails, glow and particles are smooth, thin and mostly transparent, never chunky pixels; a ball plus its effects stays within ~2.5 ball diameters.**
  Why: the owner saw Bouncy's legendary on his phone with a fat blocky trail ("looks like it came from slither.io", "one ball type takes up half the screen") and chose "smooth edges, keep art" for the bodies.
  Undo: n/a (owner's direction); caps live in `src/skins/validate.ts` and are clamped in `src/ui/skins/engine.ts`.
