/**
 * The UI-facing shape of the phase 2c run API on `Game`
 * (docs/specs/phase2c-api.md). Names and types follow the contract exactly;
 * `Game` satisfies this interface structurally. UI components and their
 * tests take a `RunView` so they can be tested with plain fake objects.
 */

import { BREAK_FX_CAPACITY, type BallBreakFx } from '../game/game';

export type RunPhase = 'playing' | 'won-banner' | 'fail-banner' | 'summary';

export interface RunInfo {
  /** Coins earned this run (incl. clear bonus). */
  earned: number;
  /** Skill points this run paid (0 until the run ends; phase 3b). */
  pointsEarned: number;
  /** 0 unless won. */
  clearBonus: number;
  /** Free basic balls left this run. */
  freeLeft: number;
  boughtBasic: number;
  boughtHeavy: number;
  /** Valid in won-banner / summary. */
  won: boolean;
  /** Progress % at run end. */
  endProgress: number;
  /** Seconds left of the "Last bomb!" grace, or null. */
  lastBombGrace: number | null;
  /** True when no living balls but a ball is affordable. */
  summonPulse: boolean;
}

export type { BallBreakFx };
/** Capacity of the ball-break ring buffer (owned by the game). */
export const BALL_BREAK_FX_CAPACITY = BREAK_FX_CAPACITY;

export type HintName = 'wear' | '90';

/**
 * Pixel coin pop-ups (phase 2d §3): ring buffer written by the game when a
 * pixel breaks: cell centre (grid units), coins it generated, game time.
 * Slot of the n-th write is n % capacity; `head` counts all writes.
 */
export interface CoinFxView {
  readonly head: number;
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly amount: Float64Array;
  readonly time: Float64Array;
}

export interface RunView {
  readonly runPhase: RunPhase;
  /** Current (highest unlocked) tier; 0 = tutorial. */
  readonly tier: number;
  /** Picture id of the current tier's map ('p0' on tier 0). */
  readonly mapId: string;
  /** 0-based index into MAPS (-1 on tier 0). */
  readonly mapIndex: number;
  /** Coins of this run (reset every run start, spent on balls; phase 3b). */
  readonly coins: number;
  /** Skill points (persistent; pay the tree; phase 3b). */
  readonly skillPoints: number;
  /** Auto speed-up of the current run: 1, 3 or 5 (phase 2d §4). */
  readonly autoSpeed: number;
  readonly coinFx: CoinFxView;
  /** Best progress % (0–100) on the current tier. */
  readonly bestProgress: number;
  readonly run: Readonly<RunInfo>;
  readonly ballsAlive: { readonly basic: number; readonly heavy: number };
  readonly totalBalls: number;
  readonly ballBreakFx: BallBreakFx;
  readonly events: { readonly ballsBroken: number; readonly runEnds: number };
  readonly derived: { readonly damage: number; readonly ballHp: number; readonly freeBalls: number; readonly coinMult: number };
  readonly hintWearDone: boolean;
  readonly hint90Done: boolean;
  startRun(): void;
  endRunNow(): void;
  markHint(name: HintName): void;
  addCoins(n: number): void;
  addSkillPoints(n: number): void;
  buyNode(id: string): boolean;
  anyNodeAffordable(): boolean;
}

/** Summons made in this run so far (free + bought). */
export function summonsThisRun(v: Pick<RunView, 'run' | 'derived'>): number {
  return Math.max(0, v.derived.freeBalls - v.run.freeLeft) + v.run.boughtBasic + v.run.boughtHeavy;
}

/** A run is on screen (playing or a banner); the tree and summary are not. */
export function inRun(phase: RunPhase): boolean {
  return phase !== 'summary';
}
