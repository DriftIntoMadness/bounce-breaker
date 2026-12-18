# Skin content brief (one session per ball class)

You make the 20 box skins of ONE ball class for Bounce Breaker. Read first: `CLAUDE.md`, `docs/specs/skins.md` (the contract: owner's words, count per rarity, readability rule, rarity ladder), `src/skins/README.md` (the data format, every trail/effect kind with examples, the ladder table), `src/skins/examples.ts` (5 reference Basic skins, common → legendary) and `src/skins/defaults.ts` (today's look of your class).

## Your files (touch nothing else, commit nothing; the lead commits)

- `src/skins/<class>.ts`: the 20 `SkinDef`s (8 common, 5 uncommon, 4 rare, 2 epic, 1 legendary).
- `src/text/skins/<class>.ts`: name (≤ 18 characters) and one-line flavour text for each skin id.
- `qa/skins/<class>/`: your screenshots and QA notes.

Other sessions write the other classes' files at the same time in this same folder. Never edit shared files (`src/skins/index.ts`, `types.ts`, the engine, `package.json`, …). If the engine is missing something you really need, write it in `qa/skins/<class>/engine-requests.md` and tell the lead in your final report; work around it meanwhile.

## The team inside your session (use subagents)

1. **pixel-artist**: concept list first (20 themes that fit the class's fantasy and stay readable), then the `SkinDef`s.
2. **writer**: names and flavour lines for the final list (fun, short, no real brands/people/other games' characters, fits the class).
3. **qa-tester**: evaluates the result (below). Run the writer in parallel with the artist once the concept list exists.

## Quality bar (QA checks every point, with screenshots)

- `npm run skins:check -- <class>` passes with no errors and no warnings.
- Skin lab screenshots at all three sizes: `skinlab.html?cls=<class>&size=tiny|normal|close&freeze=3&seed=1` (run `npm run dev` or `npm run build && npx vite preview --port <free port>`; use your own port, other sessions run too), plus `&skin=<id>` close-ups of every rare, epic and legendary skin, and `&stress=300&skin=<legendary id>` with its FPS.
- Readability: at tiny and normal size every skin is still obviously this class (size, colour family, class mark), and none could be mistaken for another class's ball.
- The ladder visibly climbs: an average player looking at the grid can sort the skins by rarity without the labels; every epic and legendary is a real "wow", not a recolour.
- Variety: no two skins of the class feel like the same idea; commons are varied themes, not palette swaps.
- Pixel art quality: clean shapes, no noisy single stray pixels, good contrast on the dark background and on bright pictures.
- Text: names fit the art, are unique in the class, read well on a phone, no typos.
- Performance: the legendary stress test holds ~60 FPS (report the number).

QA writes `qa/skins/<class>/review-N.md` with PASS or a numbered list of fixes. Fix everything and run QA again. Loop until QA says PASS with no fixes (at least 2 rounds; a fresh QA agent each round so it is not anchored on its last review). Then give a final report: the 20 names by rarity, the QA rounds and final verdict, the stress FPS, screenshot paths, and any engine requests.
