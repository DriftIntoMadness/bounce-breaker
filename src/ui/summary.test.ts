import { describe, expect, it } from 'vitest';
import { levelName, levelShort, summaryModel } from './runText';
import { summaryFromLastRun } from './summary';

describe('summaryFromLastRun (reload on the summary)', () => {
  it('rebuilds the summary content from the saved last run; the coins stay live', () => {
    let coins = 45678;
    const v = summaryFromLastRun(
      { won: false, endProgress: 90.4, bestProgress: 92, earned: 12345, clearBonus: 0 },
      () => coins,
      () => true,
    );
    const m = summaryModel(v, { tier: 4, mapId: 'flower', pixelsTotal: 812, pixelsLeft: 78 });
    expect(m.title).toBe('Out of balls');
    expect(m.mapLine).toBe(levelName(4, 'flower'));
    expect(m.best).toBe('Best: 92%');
    expect(m.earned).toBe('Coins earned +12.3K');
    expect(m.coins).toBe('Coins 45.6K');
    coins = 1e14;
    expect(summaryModel(v, { tier: 4, mapId: 'flower', pixelsTotal: 812, pixelsLeft: 78 }).coins).toBe('Coins 100T');
    expect(v.anyNodeAffordable()).toBe(true);
  });

  it('a won last run: cleared title and the bonus line', () => {
    const v = summaryFromLastRun({ won: true, endProgress: 100, bestProgress: 0, earned: 900, clearBonus: 450 }, () => 900, () => false);
    const m = summaryModel(v, { tier: 1, mapId: 'p1', pixelsTotal: 811, pixelsLeft: 0 });
    expect(m.title).toBe(`${levelShort(1)} cleared!`);
    expect(m.bonus).toBe('incl. clear bonus +450');
    expect(m.next).toBe('Next tier');
  });
});
