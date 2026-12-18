# Skins gate: cross-class content fixes (lead, 2026-12-18)

A gate QA looked at all 199 skins together for the first time. Evidence (screenshots, stats):
`C:\Users\Dimitrije\Desktop\Bouncy\.claude\worktrees\lead-push\qa\gate-skins-content\`
(`body-all-px10.png`, `body-px6-*.png`, `legendaries.png`, `pairs-a.png`, `pairs-b.png`, `ach.png`,
`ladder-stats.txt`, `palette-by-ladder.txt`, `nearest-cross-class.txt`, `all-skins.txt`).

The engine also changed since your QA rounds (now on main and in this folder): glow reaches at least 8 px,
effects on small balls are ~1.3x bigger, wear darkens without turning grey, downscaling keeps 1-px details,
the outline follows the shape. Look at your class in the skin lab again with the new engine.

## Cross-class targets (so every class's ladder is comparable)
- Legendary: a visible aura, glow >= 0.8, about 10+ break-burst and 7+ bounce particles, a trail with length/width set, ball still readable through its effects.
- Epic: glow >= 1.0 and a trail width ~1.5+, bounce and ambient particles that read at normal size (Bouncy/Basic epics are the reference; quiet classes should come up, not Bouncy down).
- Common: about 5-6 colours per body; commons must not be richer than the class's rares.

## Process (same as before)
Only your own files, commit nothing. Fix your items, run `npm run skins:check -- <class>`, then one fresh QA round on the changed skins plus a look at the whole class grid. Loop until PASS, then report what changed.

## OWNER RULE (2026-12-18, overrides the targets above)
Owner, after playing on his phone: "I do not want any pixelated trails at all. If there's a trail, it has to be high quality, transparent and looking good. Currently, the legendary skin for bouncy ball has a crap looking trail that looks like it came from slither.io. I do not want that, I want it looking sharp, fresh, cool, not like a crappy 2d pixel game. The thing about the game is we're breaking pixels, but balls aren't supposed to be pixelated like this. I don't want one ball type to take up half of the screen because of shit graphics."
- The "trail width ~1.5+" and "glow >= 1.0" targets above were wrong (lead's mistake) and are withdrawn.
- Trails: thin (width <= 1.0 x ball diameter, tapering), mostly transparent, smooth. No chunky pixel trails.
- Footprint: a ball plus glow/aura/orbit stays within ~2.5 ball diameters across. Glow soft and small; orbit sprites small and close.
- Higher rarities impress with colour, shimmer, motion, sparkle and polish, not size.
- The engine is being changed so every trail and particle is drawn smooth and anti-aliased and the validator enforces these caps (watch `npm run skins:check`). Judge your skins in real play at phone size, not only in the lab: `index.html?seed=1&allskins=1&equip=<id>&tier=5&balls=40&wear=0`.
