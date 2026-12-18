# Ball skins, boxes and achievements (lead contract, 2026-12-18)

Builds on phase 4c (`docs/specs/phase4c-random-spawns.md`: rarities, `BALL_CLASSES[c].rarity`, `RARITIES`, spawn reveal colours). Independent of the 4d (run choices) and 4e (prestige) proposals; takes the next free save version when it merges.

## Owner's words (source of truth)

- "Do you think ball skins would be a good addition to the game? We can have lootboxes that unlock them." Lead's answer, which he then built on: skins are looks only; boxes are earned by playing, never sold.
- "The player should only be able to get skins for the balls they have unlocked in the skill tree (e.g. if only the basic ball is unlocked, you can only get that one)."
- "After beating the tutorial, the player should get one free box to open and will get one basic ball skin."
- "A box can be obtained every time you beat tier 3."
- "Ball skin rarity should follow the same principle as ball spawn chance does, so uncommon, common, epic, rare, legendary, etc..."
- "Skins should look better and better, with more effects, better trails, and so on based on their rarity."
- "Have writers and designers write and create skins for each ball type. There should be at least 20 skins per ball type, and you can choose how many are uncommon, common, legendary, etc..."
- "Have some skins that will be unlockable with achievements as well."
- "Have QA agents review what's written and made, and then evaluate it. If it's not good enough, loop it until it is and everything is perfect."

## 1. Skins

- Skins are **looks only**. They never change damage, speed, size, HP, wear, hitbox or anything the logic or the sim sees. `src/game/**` gameplay must not read skin data.
- One skin per ball class is **equipped**; every ball of that class uses it (paid, free and ball-pixel balls). Splitter minis use a small version of the equipped Splitter skin's body colours (no effects).
- Every class keeps today's look as its **Default** skin: always owned, not counted in the 20.
- Classes (9): basic, bouncy, burning, drill, splitter, seeker, midas, explosive, heavy. The mini is not a class you skin.
- Rarities and colours are the spawn ones: common `#c8ccd4`, uncommon `#4ade80`, rare `#3b9cff`, epic `#b05cff`, legendary `#ffc83d`.

### Count per class (lead's choice; the owner said "you can choose")

| Rarity | Box skins per class |
|---|---|
| common | 8 |
| uncommon | 5 |
| rare | 4 |
| epic | 2 |
| legendary | 1 |
| **total** | **20** (9 classes = 180) |

Plus **achievement skins**: at least one per class (designer lists them, section 4). They cannot come from boxes.

### Readability rule (the game must stay readable)

With random spawns the player must tell classes apart at a glance. A skin keeps its class's **size** (from `BALL_LOOKS`), its **dominant hue family** (most body pixels stay in the class hue: Basic white/neutral, Bouncy green, Burning yellow/orange, Drill steel grey-blue, Splitter purple, Seeker cyan, Midas dark gold, Explosive red, Heavy dark grey with a light rim), and a recognisable version of its **class mark** (Explosive core + fuse, Burning flame, Splitter split line, Drill steel glints, Seeker eye, Midas/Bouncy shine). Patterns, secondary colours, trails and effects are free.

### Rarity ladder (each step keeps everything below it and adds)

| Rarity | Body | Trail | Effects |
|---|---|---|---|
| common | new pattern / palette within the hue family (stripes, dots, faces, materials) | plain trail in the skin's colours | none |
| uncommon | + finer detail, a 1-px highlight outline | + styled trail (two colours, wider, dashed or tapered) | none |
| rare | + animated body (2–4 frames: spin, blink, pulse) | + shaped trail (ribbon, dots, sparkle) | + small burst on wall bounces |
| epic | + glow / aura | + glowing trail | + ambient particles; tinted pixel-break particles |
| legendary | + layered or orbiting elements | + multi-layer trail (gradient, rainbow, afterimages) | + custom break burst and a special spawn entrance |

The engine's validator enforces the ladder (an effect above a skin's rarity is an error), so the rules are checked, not just reviewed.

### Performance (CLAUDE.md tech rules)

- No allocations in the game loop. Skin particles come from a shared, capped pool (the game total stays ~600).
- Level of detail: when a ball is tiny on screen (diameter under ~6 device px, e.g. "Show all" on a big picture) draw only the body colours and a plain trail.
- 300 balls all wearing legendary skins must still hold ~60 FPS in the Pixel 7 e2e run.

## 2. Boxes

- **Tutorial box**: clearing the tutorial gives one box. It always contains a **Basic** skin (designer picks the rarity rule).
- **Tier 3 box**: every clear of a map's Tier 3 (Tier 3, 6, 9, …; the boss tiers included) gives one box. Clearing it again after a fail is still one box per clear.
- A box only gives a skin of a class the player has **unlocked in the skill tree** at the moment of opening (Basic is always unlocked).
- No duplicates: a box always gives a skin not owned yet. What happens when every skin of every unlocked class is owned: designer (e.g. bonus skill points).
- Odds by rarity, a pity rule (guaranteed rare-or-better after N boxes without one, and so on) and how the class is chosen: designer, written into this file and `src/config/skins.ts`. Odds are shown to the player (an odds line on the box screen).
- Boxes are kept until opened (a counter). Opening uses the game `Rng` (seeded, reproducible); reload must not reroll an opened box.

### Box opening (the wow moment)

On the run summary after the clear: "Box earned!" with an Open button (or Later). Opening: the box shakes and glows, the glow builds up to the rarity colour (rarer = longer build-up, bigger burst, rising chime, vibration for epic/legendary, respecting the Shake and Vibration settings), then the skin appears bouncing with its full trail and effects, with its name, rarity and class. Buttons: Equip, Done.

## 3. Collection screen

Opened from the tree screen (between runs) with a "Skins" button, with a badge when boxes are waiting.
- One tab per class. A locked class shows "Unlock in the skill tree".
- Grid of that class's Default, 20 box skins and its achievement skins. Owned: animated preview with its trail, tap to equip (the equipped one is marked). Not owned: a dark silhouette in its rarity colour frame. Achievement skins not owned show the achievement and its progress.
- A count per class ("7 / 21") and a total.
- "Open box (N)" button when boxes are waiting.

## 4. Achievements

There are no achievements yet (Play Games achievements are planned for phase 5). Build a small local system now (headless, tested, saved) that phase 5 can mirror later.
- Designer: 12–20 achievements spread across the game (first clears, pixels broken, bosses, class milestones like "break 10,000 pixels with Explosive balls", collection milestones). Each rewards one specific achievement skin; at least one achievement skin per class. Rarity of an achievement skin = the designer's call (they show as their own "achievement" badge in the collection, but follow the ladder for their looks by the rarity given).
- A toast when one unlocks ("Achievement: X. New skin!"). Progress shows in the collection.
- Tracking must not allocate in the game loop (counters only).

## 5. Save

New fields (next free save version, migration from the previous one): boxes waiting, owned skin ids, equipped skin per class, pity counters, achievement progress and unlocked ids, rng state used for boxes if needed. Old saves: Default equipped everywhere, nothing owned, 0 boxes. A player who already cleared the tutorial gets the tutorial box once on load (so existing players get it too), and no back-pay for old Tier 3 clears (designer may change this).

## 6. Text

All player-facing text is written by the writer. Skin names and one-line flavour texts live in `src/text/skins/<class>.ts` (one file per class, so parallel work never collides); UI strings in `src/text/strings.ts`. Names: short (≤ 18 characters), fun, no real brands, people or other games' characters.

## 7. Tooling and QA

- **Skin lab**: a page (`skinlab.html`, also deployed) that shows every skin of a class bouncing in small boxes at 3 zoom levels (tiny, normal, close-up), with its rarity, name and validator result, and a "300 balls" stress mode with an FPS counter. Artists, QA and the owner use it.
- `npm run skins:check`: validator over all skins (ladder, readability numbers, sizes, palettes, counts, unique ids and names, text present).
- Each class's skins are reviewed by a QA agent against this file (readability at all 3 sizes, ladder visibly climbing, variety inside the class, quality of the pixel art and names) and redone until it passes.

## Pieces (previews to the owner)

1. Skin engine + skin lab + validator, with the Default skins and a few Basic samples.
2. Skins in the game: equip, boxes (tutorial + Tier 3), opening, collection screen, save.
3. All 180 box skins (one content session per class, in parallel with piece 2).
4. Achievements + achievement skins.
Gate: QA + code review loop until PASS / APPROVE, full `npm run check` + `npm run e2e`.

## Ownership

- **Designer**: this file's sections marked "Designer", `src/config/skins.ts` (odds, pity, achievement thresholds).
- **Engine engineer (piece 1)**: `src/skins/` engine files (`types.ts`, `validate.ts`, `index.ts`, `README.md`), `src/ui/skins/` (drawing, effects), `skinlab.html` + `src/skinlab/`, `scripts/skins-check.ts`, the `skins:check` script line and the Vite page entry.
- **Content sessions (piece 3)**: one class each: `src/skins/<class>.ts`, `src/text/skins/<class>.ts`, `qa/skins/<class>/`. Nothing else.
- **Integration engineer (pieces 2 and 4)**: renderer hook, save, boxes, collection and box screens, achievements, `src/text/strings.ts` UI lines, e2e.

## Designer notes (rules)

Game designer, 2026-12-18. Every number below lives in `src/config/skins.ts` (class unlock Levels are imported from `balance.ts`). Timings come from `npm run sim` (phase 4c balance, seeds 1–5) and a one-off counter run on seed 1. Those are bot times; a real player takes about 1.3× as long (P2: the bot clears tier 1 in 42–47 s, the owner expects 45–60 s).

### D1. Box odds and pity

| Rarity | Odds per box | Pity: guaranteed this or better on the Nth box in a row without one |
|---|---|---|
| common | 50% | – |
| uncommon | 28% | – |
| rare | 14% | every 4 |
| epic | 6% | every 8 |
| legendary | 2% | every 12 |

- **Rolling.** Counters `sinceRare`, `sinceEpic` and `sinceLegendary` count rolled boxes opened since the last result at or above that rarity. When a box is opened, the pity floor is checked from the top down: legendary if `sinceLegendary + 1 ≥ 12`, else epic if `sinceEpic + 1 ≥ 8`, else rare if `sinceRare + 1 ≥ 4`, else common. The rarity is then rolled from `BOX_ODDS`, using only the rarities at or above the floor, renormalised (rare pity uses 14 : 6 : 2, epic pity 6 : 2).
- **Updating.** The counters update from the *final* rarity, after the fallbacks in D2. Each counter resets to 0 if the final rarity is at or above its own rarity, and otherwise goes up by 1. The tutorial box and full-collection boxes (D2) do not change the counters.
- **Why these numbers.** The odds halve at each step, like spawn chances do. Pity is "4 / 8 / 12", which is easy to show on the odds line ("Rare+ at least every 4 boxes, Epic+ every 8, Legendary every 12"). With one box per Tier 3, the latest possible dates are: first rare+ from the Tier 12 box (the first boss, about 10 min), first epic+ from the Tier 24 box (about 30 min), first legendary from the Tier 36 box (about 2 h). The average first legendary is the 10th rolled box (about tier 30). A lucky early legendary is possible (6% within the first 3 boxes). The first legendary is reachable but special.
- **Reload never rerolls.** Box number n (n = boxes opened before it) uses `new Rng((boxSeed + Math.imul(n + 1, 0x9e3779b1)) >>> 0)` and always draws exactly 3 numbers: u1 picks the rarity, u2 the class, u3 the skin. Unused draws are still drawn. `boxSeed` is a uint32 stored once, when the skins save block is created. It comes from the same source as the game seed (the URL `seed` when given), so QA can reproduce a sequence. Opening a box applies the result and then saves right away.

**Boxes a player has by the time they reach a tier** (bot pacing; one tutorial box plus one box per cleared Tier 3). The rarity columns are Monte Carlo averages (200,000 trials) over the *rolled* boxes only. The tutorial box is always one Basic uncommon on top of these.

| Reaching | Bot time (player) | Boxes (rolled) | common / uncommon / rare / epic / legendary | Chance of ≥ 1 legendary |
|---|---|---|---|---|
| tier 10 | ~6 min (~8 min) | 4 (3) | 1.5 / 0.8 / 0.4 / 0.2 / 0.06 | 6% |
| tier 30 | ~50 min (~65 min) | 10 (9) | 3.8 / 2.1 / 1.7 / 1.1 / 0.35 | 32% (epic+: 100%) |
| tier 60 | ~6.5 h (~8.5 h), extrapolated* | 20 (19) | 7.8 / 4.4 / 3.4 / 2.0 / 1.4 | 100% |

*The sim stops at tier 38 at 150 min. After tier 33 it takes about 11 min per tier, and I extrapolated that rate. Prestige (4e) will change late pacing.

**Honest note.** At one box per 3 tiers, the 180 box skins take about 540 tiers to collect, so nobody finishes the collection. What carries the feature is variety in the first hours: every class gets its first skin on the box right after it unlocks (D2 fresh-class rule). After that, each box feels like a lottery. Even so, after tier 30 a box arrives only every 25–35 real minutes (6 runs per tier). Players on 5-minute sessions will often end a session without one. See the Proposed change lines at the end.

### D2. Which skin a box gives

1. **Rarity:** rolled as in D1. This gives rarity R.
2. **Eligible classes:** the classes unlocked in the skill tree *when the box is opened* (Basic always; any other class when its Unlock node level is ≥ 1, read from the tree) that have at least one not-owned **box** skin of rarity R. Achievement skins never come from boxes.
3. **Rarity fallback:** if no class is eligible for R, try R−1, R−2 … down to common, then R+1 … up to legendary. The first rarity with an eligible class becomes the final rarity F.
4. **Fresh-class rule:** if any eligible class owns 0 box skins, the box gives that class. If several qualify, it picks the one with the highest unlock Level (`SKIN_CLASS_UNLOCK_LEVEL`), so the newest class wins. No draw is needed (u2 is still drawn).
   - With the normal pacing, the Tier 6 box gives Bouncy, Tier 9 Burning, Tier 12 Drill, Tier 15 Splitter, Tier 18 Seeker, Tier 21 Midas, Tier 24 Explosive and Tier 27 Heavy. Each new ball's first skin arrives on the first box after it is bought.
   - Each class's Level is reached right after the previous Tier 3 clear, so the class is normally bought 3 tiers before that box. The box is earned on the summary, before the tree, which is why the Tier 3 box gives Basic. A player who presses Later and buys the unlock first gets the new class straight away. That is allowed.
5. **Otherwise, weighted by what is left:** the weight of each eligible class is its number of not-owned box skins of *all* rarities. u2 picks the class. Classes the player has collected less of come up more often, with no saved state.
6. **Skin:** u3 picks uniformly among that class's not-owned box skins of rarity F, in catalogue order.
7. **Everything owned:** if no unlocked class has any not-owned box skin, the box gives `max(1, round(1 × runPoints(max(1, tier − 1), 100, true)))` skill points (one clear of the highest cleared tier). Pity counters do not change. In practice this needs 20 boxes per unlocked class, so it is a safety net. Locked classes do not count, and the box never waits for a future unlock.
8. Every opening adds 1 to `boxesOpened`, the tutorial box included.

### D3. Tutorial box and old saves

- **Tutorial box:** when the tutorial (tier 0) is won, `boxes` += 1 and `tutorialBoxGiven` = true. The *first* box opened while `tutorialBoxPending` is true is the tutorial box: always a **Basic uncommon** (u3 picks among Basic's 5 uncommons). Uncommon is chosen because the first opening should already show an outline and a two-colour trail, while animation and effects (rare+) stay to be discovered. It does not change the pity counters.
- **Old saves** (before the skins version): if tier ≥ 1, the save gets the tutorial box once (`boxes` = 1, `tutorialBoxGiven` = true, `tutorialBoxPending` = true).
  - **Proposed change to the lead's default (built this way unless the lead says no):** old saves also get back-pay of `min(3, floor((tier − 1) / 3))` rolled boxes for Tier 3s already cleared. The only old saves are the owner's preview saves, and four boxes to open on first load are the best preview of the feature. The cap of 3 keeps an old save from skipping the early pity curve.
  - `bossesBeaten` is back-filled on migration: the number of Levels L ≥ `BOSS_FROM_LEVEL` with 3L < tier. The existing `pixelsBroken`, `bombsLaunched` and `runsFailed` are lifetime stats already, so old players unlock those achievements on the first check after load. All other new counters start at 0.
- **Box sources:** a won run whose `tierInLevel(tier)` = 3 gives exactly 1 box. Boss tiers are included, and so are tiers after the map loop. A failed run gives no box. There is no cap on waiting boxes.

### D4. Achievements

19 achievements are tracked locally. Each one rewards one specific achievement skin. Basic gets 3 reward skins and every other class gets 2. Rarity follows the §1 ladder. Draft names are for the writer to finalise (≤ 18 characters). "Bot time" is when the seed-1 counter run passed the threshold.

| # | id | Draft name | Condition (counter ≥ threshold) | Bot time | Reward skin id | Class | Rarity | Art brief |
|---|---|---|---|---|---|---|---|---|
| 1 | `pixels_1k` | First Cracks | pixels broken ≥ 1,000 | ~1 min | `basic.ach-first-cracks` | basic | uncommon | White ball with hairline cracks; trail sheds white chips |
| 2 | `bouncy_500` | Boing Boing | pixels broken by Bouncy ≥ 500 | ~5 min | `bouncy.ach-boing` | bouncy | uncommon | Green coiled spring (stripes as coils); dashed zig-zag trail |
| 3 | `first_fail` | Not Today | failed runs ≥ 1 | ~8 min (first boss wall) | `basic.ach-band-aid` | basic | rare | Scuffed white ball with a blinking band-aid; small spark on bounces |
| 4 | `burning_1k` | Slow Burn | pixels by Burning (incl. burn ticks) ≥ 1,000 | ~12 min | `burning.ach-ember` | burning | rare | Ember with a pulsing dark-red core; ash-dot trail |
| 5 | `first_boss` | Boss Breaker | bosses beaten ≥ 1 | ~14 min | `bouncy.ach-champion` | bouncy | epic | Green ball with a tiny gold crown, glow; confetti particles |
| 6 | `drill_1k` | Deep Core | pixels by Drill ≥ 1,000 | ~23 min | `drill.ach-deep-core` | drill | rare | Drill bit head-on, spinning spiral grooves; rock-dust trail |
| 7 | `minis_500` | Family Tree | Splitter minis spawned ≥ 500 | ~24 min | `splitter.ach-family-tree` | splitter | rare | Purple seed pod, pulsing split line; leaf-dot trail |
| 8 | `seeker_1k` | Homing In | pixels by Seeker ≥ 1,000 | ~28 min | `seeker.ach-homing` | seeker | rare | Radar eye with a sweeping line; ping-ring trail |
| 9 | `pixels_25k` | Wrecking Crew | pixels broken ≥ 25,000 | ~32 min | `drill.ach-wrecking` | drill | epic | Hazard-striped steel, glowing glints; orange spark breaks |
| 10 | `midas_500` | Gold Digger | pixels by Midas ≥ 500 | ~38 min | `midas.ach-nugget` | midas | rare | Lumpy gold nugget, travelling glint; coin-dot trail |
| 11 | `bombs_500` | Demolition Pro | Bombs fired ≥ 500 | ~45 min | `explosive.ach-dynamite` | explosive | rare | Dynamite-bundle wrap, blinking fuse; smoke-puff trail |
| 12 | `explosive_1k` | Supernova (was Big Bada Boom, a film quote) | pixels by Explosive (incl. splash) ≥ 1,000 | ~48 min | `explosive.ach-supernova` | explosive | epic | Red-hot core, flaring aura; ember trail, fire-tinted breaks |
| 13 | `crits_5k` | Bullseye | critical hits ≥ 5,000 | ~50 min | `seeker.ach-bullseye` | seeker | epic | Glowing target rings round the eye; crosshair particles |
| 14 | `heavy_100` | Heavyweight | Heavy balls summoned ≥ 100 | ~63 min | `heavy.ach-anvil` | heavy | epic | Anvil-stamped iron, glowing rim; falling dust motes |
| 15 | `boxes_12` | Collector | boxes opened ≥ 12 | ~90 min | `midas.ach-treasure` | midas | epic | Gold ball with a glowing gem inlay; drifting coins, gold breaks |
| 16 | `minis_2500` | Big Family | Splitter minis spawned ≥ 2,500 | ~115 min | `splitter.ach-mitosis` | splitter | epic | Cell mid-division, halves pulse apart; bubble particles |
| 17 | `burning_10k` | Wildfire | pixels by Burning ≥ 10,000 | ~125 min | `burning.ach-phoenix` | burning | legendary | Phoenix: orbiting wing-flames, gradient afterimage trail, feather-ember burst, rises from a flame on spawn |
| 18 | `bosses_10` | Boss Hunter | bosses beaten ≥ 10 | ~3 h | `heavy.ach-titan` | heavy | legendary | Titan: orbiting stone ring, rune rim, shockwave trail, boulder burst, ground-slam spawn |
| 19 | `pixels_100k` | Masterpiece | pixels broken ≥ 100,000 | ~3 h | `basic.ach-masterpiece` | basic | legendary | Mostly white body with a shifting paint swirl, orbiting brush dabs, rainbow paint trail, splat burst, brush-stroke spawn |

**Spread.** For a real player, two achievements come in the first 10 minutes (#1, #2), with #3 close behind at the first fail. 13 come in the first 1–2 hours and 3 are long-term (#17–19). The first epic achievement skin comes at the first boss, which is the first wall a player hits. "Not Today" rewards the first failed run on purpose: the first loss is the moment players quit, and this turns it into a new skin.

Every per-class reward comes from that class's own activity, so its class is already unlocked. The general ones are timed after their class's unlock: Bouncy at first boss, Drill at 25k pixels, Seeker at 5k crits, Midas at 12 boxes, Explosive at 500 Bombs, Heavy at 10 bosses.

**Counters.** These already exist (`GameStats`, saved): `pixelsBroken`, `bombsLaunched`, `runsFailed`. New ones (lifetime, saved, plain numbers or a preallocated `Float64Array(9)` in memory, incremented next to the existing stats lines):
- `crits`: +1 where the crit roll succeeds (`game.ts` hitCell). `critFx.head` is per session, so it cannot be reused.
- `bossesBeaten`: +1 when a run is won on a tier with `tierInLevel = 3` and Level ≥ `BOSS_FROM_LEVEL`.
- `minis`: +1 per Splitter mini spawned (next to `events.splits`, which is per session).
- `boxesOpened`: +1 per opening (D2.8).
- `pixelsByClass[9]` (by class key): on every pixel break, attribute to the hit's kind. A ball class id counts for that class, mini → splitter, `HIT_KIND_BURN` → burning, `HIT_KIND_SPLASH` → explosive. `HIT_KIND_BOMB`, bomb pixels and the collapse count for no class.
- `summonsByClass[9]`: +1 per ball of that class entering play (paid, free or from a ball pixel; minis never).

**Checking.** The game compares the 19 counters with their thresholds every 0.5 game seconds (`ACHIEVEMENT_CHECK_INTERVAL_S`), at every run end, after every box opening and once after load. The check walks a fixed array and does not allocate.
- An achievement unlocks at most once. Its id is added to `unlocked`, its reward skin to `owned`, and its index is written to a small ring buffer (capacity 8) plus an events counter, so the UI can show the toast without callbacks.
- If several unlock at the same moment, all of them unlock (the UI queues the toasts).
- An achievement skin of a locked class is still owned. The collection shows it in the locked tab and it can be equipped once the class is unlocked.

### D5. Save fields (next free version)

```ts
skins: {
  boxSeed: number;              // uint32, set once (D1)
  boxes: number;                // boxes waiting, integer ≥ 0
  tutorialBoxGiven: boolean;    // the tutorial box was granted (fresh clear or migration)
  tutorialBoxPending: boolean;  // the next box opened is the tutorial box (Basic uncommon)
  boxesOpened: number;          // lifetime openings; also the n of the next box's Rng
  owned: string[];              // box + achievement skin ids (Defaults are implicit, never stored)
  equipped: Record<SkinClassKey, string>; // 'default' or an owned id of that class; 9 keys
  pity: { sinceRare: number; sinceEpic: number; sinceLegendary: number };
}
achievements: {
  unlocked: string[];           // achievement ids
  crits: number; bossesBeaten: number; minis: number;
  pixelsByClass: Record<SkinClassKey, number>;
  summonsByClass: Record<SkinClassKey, number>;
}
```

Loading rules:
- Unknown skin or achievement ids are dropped. An `equipped` entry that is not owned, or is of another class, falls back to `'default'`.
- Negative or non-finite numbers become 0. Pity counters are clamped to [0, every − 1].
- Missing blocks mean a fresh state (migration: D3).
- `boxesOpened` is kept even if `owned` loses ids, so a box never rerolls.

### D6. Acceptance criteria (headless, unit-testable)

1. `src/config/skins.ts`: `BOX_ODDS` sums to 1 (±1e-9). `BOX_SKINS_PER_CLASS` sums to 20. `BOX_PITY` is ordered legendary, epic, rare with `every` 12, 8, 4. There are 19 `ACHIEVEMENTS` with unique ids and unique `rewardSkinId`s. Every one of the 9 classes is a `rewardClass` at least once. Every `draftName` is ≤ 18 characters.
2. A fresh game has 0 boxes, `tutorialBoxGiven` false, nothing owned, `'default'` equipped for all 9 classes, pity 0 / 0 / 0, and every new counter at 0.
3. Winning the tutorial sets `boxes` = 1 and `tutorialBoxGiven` = `tutorialBoxPending` = true. Losing or quitting it gives nothing. A second tutorial clear (if a test forces one) does not add a box.
4. Opening the tutorial box gives a Basic skin of rarity uncommon in 100% of 1,000 seeds. Pity counters stay 0 / 0 / 0. `boxesOpened` = 1 and `boxes` = 0.
5. Winning a run on tiers 3, 6, 9, 12 and 33 adds exactly 1 box each. Winning tiers 1, 2, 4 and 5 adds none, and so does failing tier 3.
6. Over 100,000 rolled boxes with pity disabled (thresholds set to infinity in the test) and every class unlocked, the rarity shares are within ±0.5 percentage points of 50 / 28 / 14 / 6 / 2. (The test uses a pool that never runs out, or resets ownership.)
7. With real pity, in 10,000 simulated sequences of 30 boxes, no run of 4 boxes is without a rare+, no run of 8 is without an epic+, and no run of 12 is without a legendary. With an unlimited pool, the average first legendary is box 9.5–10.5.
8. Determinism: the same `boxSeed`, `boxesOpened` and collection always give the same skin. Opening a box, saving, reloading and comparing gives the same `owned` list. Re-applying the same save never changes the result of the next box.
9. Each opening draws exactly 3 numbers from its own Rng. It never touches the game Rng, so summon and crit rolls of a run are the same with and without box openings.
10. Class gate: with only Basic unlocked, 1,000 openings (fresh collection each time) give only Basic skins. Unlocking Bouncy (node level 1) makes Bouncy eligible on the next opening, with no reload.
11. No duplicates: opening 20 boxes with only Basic unlocked (tutorial box included) gives each of Basic's 20 box skins exactly once. The 21st box gives skill points equal to `runPoints(max(1, tier − 1), 100, true)` (at least 1) and leaves the pity counters unchanged.
12. Rarity fallback: with Basic only and every Basic legendary owned, a forced-legendary box (pity 11) gives an epic. `sinceLegendary` becomes 12 (not reset), and once a class with a legendary is unlocked, the next box gives a legendary. If all Basic commons are owned and R = common, the box gives an uncommon. If both commons and uncommons are owned, it gives a rare.
13. Fresh-class rule: with Basic (5 owned) and Bouncy (0 owned) unlocked, the next box gives Bouncy for every seed. With Bouncy, Burning and Drill all at 0 owned, it gives Drill.
14. Weighted class pick: with Basic and Bouncy unlocked, Basic having 15 not-owned and Bouncy 5 not-owned (all rarities), and both having a not-owned skin of R, Bouncy's share over 100,000 trials is 25% ± 1 point.
15. Achievement skins never come out of a box. A box never gives a skin of a locked class or an already-owned skin.
16. Old save (previous version, tier 13, `runsFailed` 2, `pixelsBroken` 30,000) migrates to: `boxes` = 1 + min(3, 4) = 4, `tutorialBoxGiven` and `tutorialBoxPending` true, and `bossesBeaten` = 1 (Level 4's Tier 12 < 13). After the first check it has unlocked `pixels_1k`, `first_fail`, `first_boss` and `pixels_25k`, and owns their 4 skins. A tier-0 old save gets 0 boxes and the tutorial box later on its clear.
17. Each achievement unlocks exactly once, when its counter first reaches the threshold (tested at threshold − 1 and threshold). It adds its reward skin to `owned`, bumps the unlock event counter and writes its index to the ring buffer. Two thresholds crossed on the same check both unlock.
18. Counters: a Burning burn-tick break adds to `pixelsByClass.burning`, a splash break to `explosive`, a mini hit to `splitter`, and a Bomb-skill or collapse break to no class. A crit adds 1 to `crits`. Winning tier 12 adds 1 to `bossesBeaten` and winning tier 9 does not. Each mini spawned adds 1 to `minis`. Each Heavy summon adds 1 to `summonsByClass.heavy`.
19. The achievement check and counter updates do not allocate: a unit test runs 10,000 steps with balls and counts no new arrays or objects (same method as the existing loop tests), or the code review confirms only preallocated typed arrays are used.
20. Save round trip: every field in D5 survives save → load. Corrupted values follow D5's loading rules (unknown ids dropped, bad numbers become 0, pity clamped, a bad `equipped` falls back to `'default'`). A save with `boxes` = 3 still shows 3 after reload.
21. `equip(cls, id)` succeeds only for an owned skin of that class, or `'default'`. Otherwise it returns false and changes nothing. Equipping changes no gameplay value: `npm run sim` output is byte-identical before and after this feature (the bot never opens boxes).

### Proposed changes (owner decides; not built)

- **Proposed change: box shards.** Every finished run outside the tutorial, won or failed, gives 1 shard, and 8 shards make a box. Reasons:
  - After tier 30 a box comes only every 25–35 min, which is longer than a 5-minute bus session.
  - A failed run then still moves something forward, which supports P8 and works against quitting.
  - Bot estimate: about +1 box by tier 10, +5 by tier 30 and +28 by tier 60, so a total of roughly 48 boxes by tier 60 instead of 20. Pity counts boxes, so the first legendary would also arrive sooner (around tier 22).
- **Proposed change: achievements also give a box.** Each achievement gives a box on top of its skin, which adds 19 boxes over the game, mostly in the first 2 hours. Without it, achievements reward only their skin, which is fine. With it, the early game feels generous. Shards and achievement boxes together put the first legendary inside the first hour for most players.
- **Not proposed:** selling boxes or speeding them up with money. The lead's line is that boxes are earned by playing only.

## Lead update (2026-12-18): main menu and save slots

The owner asked another session ("Game menu and tutorial flow") for a main menu: first launch plays the tutorial, then **the tutorial box opens**, then the menu (Play → up to 3 save slots, Achievements, Skins, Gallery, Daily rewards, Settings). Skins screen in his words: "allow you to see the ball types you have unlocked at that moment. If you haven't unlocked a ball yet, it should not have a skin, should be black with a little lock on it until you unlock it." This changes, and overrides where it conflicts:

- **Account-wide, not per slot.** Everything in D5 (`skins` and `achievements` blocks) lives in the shared meta key `bounce-breaker:meta` under our own sub-objects with their own version and migrations; the per-slot game save gets no new fields and no version bump. Achievement counters add up across all slots.
- **"Unlocked" = unlocked in any slot** (for box rolls, the collection and the Skins screen). Read from the account-wide unlocked-classes list the menu session keeps in meta.
- **Tutorial box** happens in the first-launch flow through the menu session's hook: we implement `openTutorialBox(done)` (our box opening screen, then `done()`). Tier 3 boxes stay on the run summary as in §2.
- **Collection** opens from the menu's Skins screen: the menu session draws one tile per class (locked ones black with a lock); tapping an unlocked class calls our `openSkinCollection(classKey)`. No Skins button on the tree screen. We also expose `skinsBadgeCount()` (boxes waiting) for the menu.
- **Achievements screen**: we build it (`openAchievements()`), so the menu's Achievements item opens it once it lands (coming soon until then).
- **Old saves / migration**: when the meta has no `skins` block yet, create it from the existing save(s): the tutorial box if any slot has tier ≥ 1, D3 back-pay from the highest slot tier, `bossesBeaten` back-filled the same way, and lifetime stats summed over the slots.

## Lead update 2 (2026-12-18): extra box sources approved

Owner, answering whether boxes should also come from run shards and achievements: "Yes, add both". Both "Proposed changes" above are now **built**:
- **Box shards:** every finished run outside the tutorial, won or failed, gives 1 shard; 8 shards make a box (`SHARDS_PER_BOX`). Anti-farm guard (lead): a failed or ended run gives its shard only if it reached at least 10% picture progress (`SHARD_MIN_PROGRESS`), so instant "End run" spam gives nothing. Shards are account-wide (skins section), no back-pay for old saves. The UI shows "Shards 5 / 8".
- **Achievement boxes:** every achievement unlock also gives 1 rolled box (normal pity), on top of its skin.
