import { STR } from '../text/strings';
import { summonsThisRun, type HintName, type RunView } from './runView';

/** Game seconds a one-time hint stays up (spec phase 2c section 3: 4 s). */
export const ONE_TIME_HINT_S = 4;

export type HintView = Pick<RunView, 'runPhase' | 'tier' | 'run' | 'derived' | 'totalBalls' | 'hintWearDone' | 'hint90Done' | 'markHint'>;

/**
 * Which hint shows above Summon (spec phase 2c):
 * - "Balls wear out with every bounce": the first time a run on tier 1 starts, 4 s (flag hintWearDone).
 * - "Break 90% and the rest crumbles!": after the first summon of a tier-1 run, once, 4 s (flag hint90Done).
 * - "Tap Summon!": until the first summon of the run (while no one-time hint shows).
 * A one-time hint is marked done (game.markHint) as soon as it shows.
 */
export class HintScheduler {
  private active: HintName | null = null;
  private since = 0;

  /** Text to show now ('' = none). `gameTime` in game seconds. */
  update(v: HintView, gameTime: number): string {
    if (v.runPhase !== 'playing') {
      this.active = null;
      return '';
    }
    if (this.active !== null && (gameTime - this.since >= ONE_TIME_HINT_S || gameTime < this.since)) this.active = null;
    if (this.active === null && v.tier === 1) {
      if (!v.hintWearDone) this.start(v, 'wear', gameTime);
      else if (!v.hint90Done && summonsThisRun(v) > 0) this.start(v, '90', gameTime);
    }
    if (this.active === 'wear') return STR.hintWear;
    if (this.active === '90') return STR.hint90;
    if (summonsThisRun(v) === 0 && v.totalBalls === 0) return STR.hint;
    return '';
  }

  reset(): void {
    this.active = null;
  }

  private start(v: HintView, name: HintName, gameTime: number): void {
    this.active = name;
    this.since = gameTime;
    v.markHint(name);
  }
}
