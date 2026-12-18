/**
 * Local achievements (docs/specs/skins.md D4). Account-wide counters (summed over every save slot)
 * compared with ACHIEVEMENTS thresholds. The check walks fixed typed arrays and allocates nothing
 * unless something unlocks. Unlocks are reported through a ring buffer + events counter (no callbacks).
 */
import { ACHIEVEMENTS, type AchievementCounter } from '../config/skins';
import {
  C_BOMBS,
  C_BOSSES,
  C_BOXES_OPENED,
  C_CRITS,
  C_MINIS,
  C_PIXELS,
  C_PIXELS_BY_CLASS,
  C_RUNS_FAILED,
  C_SUMMONS_BY_CLASS,
  COUNTER_COUNT,
  skinClassIndex,
} from './skinCounters';

export const ACHIEVEMENT_COUNT = ACHIEVEMENTS.length;
/** Ring buffer capacity of unlock events (toasts). */
export const ACHIEVEMENT_RING = 8;

/** Index into the account counters of an achievement's counter. */
export function counterIndex(counter: AchievementCounter, cls: string | null): number {
  switch (counter) {
    case 'pixelsBroken':
      return C_PIXELS;
    case 'bombsLaunched':
      return C_BOMBS;
    case 'runsFailed':
      return C_RUNS_FAILED;
    case 'crits':
      return C_CRITS;
    case 'bossesBeaten':
      return C_BOSSES;
    case 'minis':
      return C_MINIS;
    case 'boxesOpened':
      return C_BOXES_OPENED;
    case 'pixelsByClass':
    case 'summonsByClass': {
      const k = cls === null ? -1 : skinClassIndex(cls as never);
      if (k < 0) throw new Error(`achievement counter ${counter} needs a class`);
      return (counter === 'pixelsByClass' ? C_PIXELS_BY_CLASS : C_SUMMONS_BY_CLASS) + k;
    }
  }
}

/** Counter index and threshold of every achievement, in ACHIEVEMENTS order (fixed arrays). */
export const ACH_COUNTER = Int32Array.from(ACHIEVEMENTS.map((a) => counterIndex(a.counter, a.cls)));
export const ACH_THRESHOLD = Float64Array.from(ACHIEVEMENTS.map((a) => a.threshold));

/** Index of an achievement id; −1 = unknown. */
export function achievementIndex(id: string): number {
  return ACHIEVEMENTS.findIndex((a) => a.id === id);
}

export class AchievementTracker {
  /** Account counters (skinCounters.ts layout). */
  readonly counters = new Float64Array(COUNTER_COUNT);
  /** 1 = unlocked, by ACHIEVEMENTS index. */
  readonly unlocked = new Uint8Array(ACHIEVEMENT_COUNT);
  /** Last unlocks (ACHIEVEMENTS indices); slot = (event number) % ACHIEVEMENT_RING. */
  readonly ring = new Uint8Array(ACHIEVEMENT_RING);
  /** Unlocks so far this session (the UI keeps its own read position, like the other fx buffers). */
  events = 0;

  /**
   * Compares every locked achievement with its threshold. For each new unlock: marks it, writes the
   * ring and calls `onUnlock(index)` (the account adds the reward skin and box). Returns the number of new unlocks.
   */
  check(onUnlock: (index: number) => void): number {
    const c = this.counters;
    const u = this.unlocked;
    let n = 0;
    for (let k = 0; k < ACHIEVEMENT_COUNT; k++) {
      if (u[k] === 1 || !(c[ACH_COUNTER[k]!]! >= ACH_THRESHOLD[k]!)) continue;
      u[k] = 1;
      this.ring[this.events % ACHIEVEMENT_RING] = k;
      this.events++;
      n++;
      onUnlock(k);
    }
    return n;
  }

  /** Progress of achievement k: current counter value (not capped) and its threshold. */
  progress(k: number): number {
    return this.counters[ACH_COUNTER[k]!]!;
  }

  isUnlocked(id: string): boolean {
    const k = achievementIndex(id);
    return k >= 0 && this.unlocked[k] === 1;
  }
}
