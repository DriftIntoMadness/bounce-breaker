# Phase 4f: main menu, 3 save slots, Skins screen, Gallery (lead contract, 2026-12-18)

## Owner's words (source of truth)

"When the game is first started, the tutorial should begin. After the tutorial, there's a box that gets opened and gives a ball skin. Then, I want the game to go to the menu. In the menu, I want to have: Play, Achievements, Skins, Gallery, Daily rewards, Settings. When you click play you can have up to 3 saves. Each save starts its own run, or lets you continue where you stopped last time. Achievements should for now say "coming soon". Skins should lead you to a skins menu that will allow you to see the ball types you have unlocked at that moment. If you haven't unlocked a ball yet, it should not have a skin, should be black with a little lock on it until you unlock it. Gallery should show you all pictures you have beaten (only after beating tier 3). Daily rewards should say coming soon as well, but they will give certain things every day you log in. Settings should hold settings."

Works with the skins session (`docs/specs/skins.md`): it owns the box screen, the skin collection and achievements; this phase owns the menu, slots, the Skins class screen, Gallery and the first-launch flow, and gives the skins session hooks (section 6).

## 1. First launch

- No save at all: the tutorial (tier 0, the heart) starts right away in save slot 1, no menu first.
- Tutorial cleared: after its win banner, the tutorial box hook runs (`openTutorialBox(done)`), then the **main menu** opens. Until the skins box screen exists, the hook calls `done` at once.
- Slot 1 is then on Level 1 Tier 1 with the tutorial's skill points; Play → slot 1 → the tree to spend them.
- Every later launch opens the main menu.
- Existing players (a save from before this phase): that save becomes slot 1; the menu opens; if they are mid-tutorial, the tutorial continues instead.

## 2. Main menu

Title "Bounce Breaker" and six buttons: **Play, Achievements, Skins, Gallery, Daily rewards, Settings**. The game is paused and not drawn behind the menu.
- Achievements: "Coming soon" screen (until the skins session's achievements screen lands, then it opens that).
- Daily rewards: "Coming soon" screen, with one line saying rewards will come every day you log in.
- Settings: the same Sound / Shake / Vibration toggles as in the pause menu. No "Reset progress" here (deleting is per save slot, section 3). Back returns to the menu.
- Skins button shows a badge with the number of unopened boxes once the skins session provides `skinsBadgeCount()`.

Getting back to the menu: a **Menu** button in the pause menu (during a run; the run is saved and Continue resumes it exactly) and on the run summary and the tree screen (between runs).

## 3. Save slots (Play)

- Three slots. Each is a complete game of its own (tier, skill points, tree, run in progress, stats): today's save format, unchanged, under its own key.
- A used slot shows its place ("Level 2 - Panda - Tier 1" or "Tutorial"), skill points and whether a run is in progress, with **Continue** and a small **Delete** (asks to confirm; can't be undone).
- An empty slot shows **New game**. A new game in slots 2 and 3 (or after a delete) skips the tutorial: it starts on Level 1 Tier 1 with the tutorial's skill points (`TUTORIAL_POINTS`) on the tree screen. Only the very first game plays the tutorial.
- Continue goes exactly where that slot stopped: mid-run, the summary, or the tree.

## 4. Skins screen

One tile per ball class (Basic, Bouncy, Burning, Drill, Explosive, Splitter, Seeker, Midas, Heavy), in unlock order. Unlocked: the ball drawn big in its current look, with its name. Not unlocked yet: a black ball with a small lock and "Locked". "Unlocked" = unlocked in the skill tree of **any** save slot (Basic always). Tapping an unlocked tile opens the skins session's collection for that class (`openSkinCollection(classKey)`); until then it does nothing.

## 5. Gallery

Every picture beaten in any slot: a map is beaten when its Tier 3 is cleared (the boss tier); the tutorial heart counts once the tutorial is cleared (it has only one tier). Grid of thumbnails with names, in level order; tap one to see it big. Pictures not beaten yet are not shown; a line says how many are found ("3 / 17 pictures"). Beaten pictures stay in the gallery even if their slot is deleted.

## 6. Data and hooks (engineering)

- Slot keys: slot 1 = `bounce-breaker:save` (the existing key, so old saves need no migration), slot 2 = `bounce-breaker:save:2`, slot 3 = `bounce-breaker:save:3`. Per-slot save version is not changed.
- Account-wide key `bounce-breaker:meta` (headless `src/game/meta.ts`, own `v` + migrations): `tutorialDone`, `settings` (moved out of the slots; copied once from slot 1 when meta is first made), `gallery` (beaten picture ids), `unlockedClasses` (class keys unlocked in any slot), `lastSlot`. Unknown fields are kept untouched on load and save. The skins session owns one sub-object, `skins`, read and written only through `getSection('skins')` / `setSection('skins', value)`.
- `unlockedClasses` and `gallery` are updated whenever a slot is saved and back-filled from every slot's save on start, so old saves count.
- UI hooks (`src/ui/menuHooks.ts`, replaced by the skins session with `setMenuHooks({...})`): `openTutorialBox(done)`, `openSkinCollection(classKey)`, `openAchievements()` (null = coming soon), `skinsBadgeCount()`.
- Debug: `menu=0` skips the menu and plays slot 1 directly (e2e tests use it); `slot=N` picks the slot for that; `tier=N` and `autoplay=1` also skip the menu.

## Pieces (previews)

1. Meta store, main menu, Settings and coming-soon screens, first-launch flow, Menu buttons.
2. Three save slots (Play screen, Continue / New game / Delete).
3. Skins screen.
4. Gallery.
