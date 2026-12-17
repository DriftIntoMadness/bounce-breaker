import { describe, expect, it } from 'vitest';
import { summaryModel } from './runText';
import { summaryFromLastRun } from './summary';

describe('summaryFromLastRun (reload on the summary)', () => {
  it('rebuilds the summary content from the saved last run; the bank stays live', () => {
    let bank = 45678;
    const v = summaryFromLastRun(
      { won: false, endProgress: 90.4, bestProgress: 92, earned: 12345, clearBonus: 0 },
      () => bank,
      () => true,
    );
    const m = summaryModel(v, { tier: 4, mapId: 'flower', pixelsTotal: 812, pixelsLeft: 78 });
    expect(m.title).toBe('Out of balls');
    expect(m.mapLine).toBe('Flower · Tier 4');
    expect(m.best).toBe('Best: 92%');
    expect(m.earned).toBe('Coins earned +12.3K');
    expect(m.bank).toBe('Bank 45.6K');
    bank = 1e14;
    expect(summaryModel(v, { tier: 4, mapId: 'flower', pixelsTotal: 812, pixelsLeft: 78 }).bank).toBe('Bank 100T');
    expect(v.anyNodeAffordable()).toBe(true);
  });

  it('a won last run: cleared title and the bonus line', () => {
    const v = summaryFromLastRun({ won: true, endProgress: 100, bestProgress: 0, earned: 900, clearBonus: 450 }, () => 900, () => false);
    const m = summaryModel(v, { tier: 1, mapId: 'p1', pixelsTotal: 811, pixelsLeft: 0 });
    expect(m.title).toBe('Tier 1 cleared!');
    expect(m.bonus).toBe('incl. clear bonus +450');
    expect(m.next).toBe('Next tier');
  });
});
