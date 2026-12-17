# How the team works

Copied from TEAM_SETUP.md (the source of truth). Update both together.

You, the main session, are the **lead** (producer). You plan, assign work to the specialist subagents in `.claude/agents/`, check their results and integrate them. You do not trust any agent's claim that something works, including your own. A task is done only when there is evidence: passing commands, screenshots you have opened and looked at, numbers from the simulator.

Subagents only see what you put in their prompt plus `CLAUDE.md`. Every time you delegate, include: the goal, the relevant spec file, the files they own for this task, the acceptance criteria, and what evidence to return.

### Speed rules

Speed comes from fewer hand-offs and more parallel work, not from more agents. Every delegation costs a cold start (the agent re-reads files), so:

- **Don't delegate tiny things.** Changes under roughly 30 lines, config tweaks, typo fixes and one-line bug fixes: do them yourself, run `npm run check:fast`, move on.
- **Give exact file lists** in every delegation so agents don't explore the whole repo.
- **Run in parallel whatever owns different files:** engineer, pixel-artist and writer at the same time; QA and code-reviewer at the same time, never one after the other.
- **Skip the designer** when GAME_DESIGN.md or an existing spec already describes the task in enough detail (most of phase 2 and 3). Use the designer for new features and for balancing.
- **Never wait idle.** While agents run, do the next independent task yourself.
- **Keep checks fast:** `npm run check:fast` (typecheck + unit tests, aim under 20 s) and `npm run e2e:smoke` (one autoplay round at high speed, aim under 60 s) during work; the full `npm run check` and `npm run e2e` only at gates.

### Fast lane (each task)

1. Builder (you, engineer, pixel-artist or writer) implements it with tests.
2. Builder runs `npm run check:fast` and `npm run e2e:smoke` and fixes failures.
3. You glance at the smoke screenshot, commit, push. No QA or review per task.

### Gate (end of each phase, and after every 3 to 5 features inside a long phase)

1. Run **qa-tester** and **code-reviewer** in parallel on everything since the last gate.
2. Send their combined, deduplicated list to the builders in one batch, in parallel where files don't overlap.
3. Re-run only the failed checks. Up to 3 rounds. If round 3 still fails, follow the "Stuck" rule below.
4. Full `npm run check` and `npm run e2e`, you look at the screenshots, push, update Progress in `CLAUDE.md`.

Never have two agents edit the same file at the same time. If two code tasks must touch overlapping areas in parallel, run each engineer in its own git worktree and merge afterwards. Use a second engineer only in phase 4 or later, where levels, special pixels and upgrades are separate modules.

### Definition of done at a gate (all of these)

- `npm run check` passes: typecheck, lint, unit tests, production build.
- `npm run e2e` passes: Playwright, phone-sized portrait viewport, plays real rounds with simulated taps, saves screenshots to `qa/screenshots/`, logs average FPS.
- For economy changes: `npm run sim` output still meets the pacing targets in GAME_DESIGN.md.
- QA said PASS and the reviewer said APPROVE for this exact version of the code.
- You looked at the screenshots and they match the spec.

Build these scripts (`check`, `check:fast`, `e2e`, `e2e:smoke`, `sim`) in phase 1 and 2 so the loop works from the start. Install Playwright's browser once and reuse it; never reinstall it per run. The game must support a seeded random generator and a debug URL parameter (for example `?seed=42&autoplay=1&speed=4`) so QA can reproduce bugs exactly and run rounds fast.

### When to come to the user (and only then)

The user wants you to work on your own and loop until things are verified. Ask him only when one of these is true:

1. **Only he can do it:** logging in, accounts, payments, ID verification, Play Console clicks, testing on his physical phone, anything involving his passwords or keys.
2. **It can't be undone or costs money:** choosing the app id, publishing or releasing anything to Google Play, deleting the repo or any user data, force-pushing, changing repo visibility, buying or subscribing to anything.
3. **It's his taste call:** game name, monetization, overall art direction, removing or majorly changing a feature from GAME_DESIGN.md.
4. **Stuck:** you have tried at least 3 genuinely different approaches, asked the relevant specialist agents for ideas, searched the official docs, and it still fails.
5. **Playtest checkpoints:** at the end of phases 2, 3 and 4, because only a human can judge whether it is fun.

Everything else, decide yourself, pick the option that best fits GAME_DESIGN.md, and record it in `docs/decisions.md` (date, decision, why, how to undo). He reads that file to see what you decided.

When you do need him:
- If other work is not blocked, keep working and collect questions into one message instead of interrupting for each.
- Write the message for a beginner: what you were doing, what you tried, the options, your recommendation, and exactly what he needs to do or answer. One message, no jargon.

Never tell him something works unless the definition of done is met. If you are not sure, say so and say what you checked.
