import { describe, expect, it } from 'vitest';
import { HintScheduler, ONE_TIME_HINT_S, type HintView } from './hints';
import type { HintName, RunInfo, RunPhase } from './runView';

class FakeRun implements HintView {
  runPhase: RunPhase = 'playing';
  tier = 1;
  totalBalls = 0;
  hintWearDone = false;
  hint90Done = false;
  derived = { damage: 1, ballHp: 60, freeBalls: 1, coinMult: 1 };
  run: RunInfo = {
    earned: 0,
    pointsEarned: 0,
    clearBonus: 0,
    freeLeft: 1,
    boughtBasic: 0,
    boughtHeavy: 0,
    won: false,
    endProgress: 0,
    lastBombGrace: null,
    summonPulse: false,
  };
  marked: HintName[] = [];
  markHint(name: HintName): void {
    this.marked.push(name);
    if (name === 'wear') this.hintWearDone = true;
    else this.hint90Done = true;
  }
  summon(): void {
    if (this.run.freeLeft > 0) this.run.freeLeft--;
    else this.run.boughtBasic++;
    this.totalBalls++;
  }
}

describe('HintScheduler', () => {
  it('tier 0: "Tap Summon!" until the first summon of the run, no one-time hints', () => {
    const v = new FakeRun();
    v.tier = 0;
    const h = new HintScheduler();
    expect(h.update(v, 0)).toBe('Tap Summon!');
    v.summon();
    expect(h.update(v, 1)).toBe('');
    expect(v.marked).toEqual([]);
  });

  it('tier 1: wear hint for 4 s (marked once), then Tap Summon, then the 90% hint after the first summon', () => {
    const v = new FakeRun();
    const h = new HintScheduler();
    expect(h.update(v, 10)).toBe('Balls wear out with every bounce');
    expect(v.marked).toEqual(['wear']);
    expect(h.update(v, 10 + ONE_TIME_HINT_S - 0.01)).toBe('Balls wear out with every bounce');
    expect(h.update(v, 10 + ONE_TIME_HINT_S)).toBe('Tap Summon!');
    v.summon();
    expect(h.update(v, 15)).toBe('Break 90% and the rest crumbles!');
    expect(v.marked).toEqual(['wear', '90']);
    expect(h.update(v, 15 + ONE_TIME_HINT_S)).toBe('');
    // A later tier-1 run: both done, only Tap Summon.
    const v2 = new FakeRun();
    v2.hintWearDone = true;
    v2.hint90Done = true;
    expect(h.update(v2, 30)).toBe('Tap Summon!');
    expect(v2.marked).toEqual([]);
  });

  it('summoning during the wear hint shows the 90% hint after it', () => {
    const v = new FakeRun();
    const h = new HintScheduler();
    h.update(v, 0);
    v.summon();
    expect(h.update(v, 1)).toBe('Balls wear out with every bounce');
    expect(h.update(v, ONE_TIME_HINT_S)).toBe('Break 90% and the rest crumbles!');
  });

  it('nothing outside the playing phase', () => {
    const v = new FakeRun();
    v.runPhase = 'summary';
    const h = new HintScheduler();
    expect(h.update(v, 0)).toBe('');
    expect(v.marked).toEqual([]);
  });

  it('no Tap Summon while balls exist (debug balls=N)', () => {
    const v = new FakeRun();
    v.tier = 0;
    v.totalBalls = 5;
    expect(new HintScheduler().update(v, 0)).toBe('');
  });
});
