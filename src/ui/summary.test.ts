import { describe, expect, it } from 'vitest';
import { levelName, levelShort, summaryModel } from './runText';
import { COUNT_UP_MS, countUp, summaryFromLastRun } from './summary';

describe('summaryFromLastRun (reload on the summary)', () => {
  it('rebuilds the summary content from the saved last run; the skill points stay live', () => {
    let coins = 45678;
    const v = summaryFromLastRun(
      { won: false, endProgress: 90.4, bestProgress: 92, earned: 12345, pointsEarned: 9 },
      () => coins,
      () => true,
    );
    const m = summaryModel(v, { tier: 4, mapId: 'flower', pixelsTotal: 812, pixelsLeft: 78, endedByPlayer: false });
    expect(m.title).toBe('Out of balls');
    expect(m.mapLine).toBe(levelName(4, 'flower'));
    expect(m.best).toBe('Best: 92%');
    expect(m.earned).toBe('Coins earned +12.3A');
    expect(m.points).toBe('Skill points +9');
    expect(m.pointsTotal).toBe('Points 45.6A');
    coins = 1e14;
    expect(summaryModel(v, { tier: 4, mapId: 'flower', pixelsTotal: 812, pixelsLeft: 78, endedByPlayer: false }).pointsTotal).toBe('Points 100D');
    expect(v.anyNodeAffordable()).toBe(true);
  });

  it('a won last run: cleared title, no coin clear bonus (phase 3b: a clear pays skill points)', () => {
    const v = summaryFromLastRun({ won: true, endProgress: 100, bestProgress: 0, earned: 900, pointsEarned: 30 }, () => 900, () => false);
    const m = summaryModel(v, { tier: 1, mapId: 'p1', pixelsTotal: 811, pixelsLeft: 0, endedByPlayer: false });
    expect(m.title).toBe(`${levelShort(1)} cleared!`);
    expect(m.points).toBe('Skill points +30');
    expect(m.next).toBe('Next tier');
  });
});

describe('countUp (summary count-up, phase 3)', () => {
  it('starts at from, rises monotonically, ends exactly at to', () => {
    expect(countUp(10, 110, 0)).toBe(10);
    let prev = 10;
    for (let t = 0; t <= COUNT_UP_MS; t += 50) {
      const v = countUp(10, 110, t);
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
    expect(countUp(10, 110, COUNT_UP_MS)).toBe(110);
    expect(countUp(10, 110, 99999)).toBe(110);
  });
  it('eases out (more than halfway at half time)', () => {
    expect(countUp(0, 100, COUNT_UP_MS / 2)).toBeGreaterThan(50);
  });
});
