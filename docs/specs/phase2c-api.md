# Phase 2c – API contract between game logic (src/game) and UI (src/ui)

Written by the lead so two engineers can build phase 2c in parallel. The logic engineer implements these names on `Game` (src/game/game.ts and helpers) exactly; the UI engineer codes against them. If either needs a change, tell the lead (don't silently rename). Behaviour is defined in `docs/specs/phase2c-runs-economy.md`.

## Run state (on `Game`)

```ts
type RunPhase = 'playing' | 'won-banner' | 'fail-banner' | 'summary';

game.runPhase: RunPhase;            // 'tree' is a UI-only screen on top of 'summary'
game.tier: number;                  // current (highest unlocked) tier; 0 = tutorial
game.mapId: string;                 // picture id of the current tier's map ('p0' on tier 0)
game.mapIndex: number;              // 0-based index into MAPS (-1 on tier 0)
game.bank: number;                  // banked coins (tree currency)
game.wallet: number;                // run coins; `game.coins` stays as an alias getter/setter of wallet
game.bestProgress: number;          // best progress % (0–100) on the current tier
game.run: {
  earned: number;                   // coins earned this run (incl. clear bonus)
  clearBonus: number;               // 0 unless won
  freeLeft: number;                 // free basic balls left this run
  boughtBasic: number;
  boughtHeavy: number;
  won: boolean;                     // valid in won-banner / summary
  endProgress: number;              // progress % at run end
  lastBombGrace: number | null;     // seconds left of the "Last bomb!" grace, or null
  summonPulse: boolean;             // true when no living balls but a ball is affordable
};
game.startRun(): void;              // from 'summary': build a fresh run on game.tier
game.endRunNow(): void;             // pause menu "End run": fail at once, no banner, -> 'summary' (no-op on tier 0)
```

Phase transitions happen inside `game.step()` (won-banner -> summary after CLEAR_BANNER_S, fail-banner -> summary after OUT_OF_BALLS_BANNER_S). Bank is credited when the summary starts.

## Balls

- `game.balls.hp: Float32Array` – ball HP left per ball slot (alongside the existing typed arrays); `game.derived.ballHp` – max HP for new balls.
- `game.ballsAlive: { basic: number; heavy: number }` and `game.totalBalls` count living balls.
- Ball break effects ring buffer (for the shrinking ring), no allocations:
  `game.ballBreakFx: { head: number; x: Float32Array; y: Float32Array; cls: Uint8Array; time: Float32Array }` with capacity 64; `head` increments per break (write at `head % 64`), `time` = gameTime of the break.
- `game.events.ballsBroken`, `game.events.runEnds` (counters that only go up).

## Tree (paid from the bank)

- `game.buyNode(id)` works only when `runPhase === 'summary'`; pays from `bank`; returns boolean.
- `game.nodeState(id)`, `game.nodeCost(id)`, `game.anyNodeAffordable()` use the bank.
- New node ids: `toughness`, `extraBall` (plus existing ids; see spec table).
- `game.derived`: adds `damage` (float), `ballHp`, `freeBalls`, `coinMult` (existing fields stay where they still make sense).

## Last run result (gate fix: reload returns to the summary)

```ts
game.lastRun: {
  tier: number; mapId: string; won: boolean;
  endProgress: number; bestProgress: number;
  earned: number; clearBonus: number; bankAfter: number;
} | null;   // set when a run's summary starts; saved in v3 (missing in old saves = null); cleared by startRun()
```

On load with `runPhase === 'summary'` and `lastRun` set, the UI reopens the summary from `lastRun`; with `lastRun` null it opens the tree as now.

## One-time hints (saved flags)

- `game.hintWearDone: boolean`, `game.hint90Done: boolean` (saved in v3); `game.markHint(name: 'wear' | '90'): void` sets the flag (the UI decides when to show the hint and calls this once shown).

## Test button

- `game.addBank(n: number): void` – the "+100T (test)" button calls this (adds to the bank in any phase).

## Text

- Map display names live in `src/text/strings.ts` keyed by picture id (UI engineer adds them from `docs/text/strings-draft.md`); logic never needs names.
