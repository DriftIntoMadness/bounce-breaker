import { describe, expect, it } from 'vitest';
import { bannerTitle, playedTierFallback, progressLabel, summaryModel, type PlayedRun } from './runText';
import type { RunInfo } from './runView';

function run(over: Partial<RunInfo> = {}): RunInfo {
  return {
    earned: 0,
    clearBonus: 0,
    freeLeft: 0,
    boughtBasic: 0,
    boughtHeavy: 0,
    won: false,
    endProgress: 0,
    lastBombGrace: null,
    summonPulse: false,
    ...over,
  };
}

const played = (over: Partial<PlayedRun> = {}): PlayedRun => ({ tier: 4, mapId: 'flower', pixelsTotal: 812, pixelsLeft: 78, ...over });

describe('progressLabel', () => {
  it('"37% · Flower · Tier 4", tier 0 "37% · Tutorial"', () => {
    expect(progressLabel(4, 'flower', 37.9)).toBe('37% · Flower · Tier 4');
    expect(progressLabel(0, 'p0', 37.2)).toBe('37% · Tutorial');
    expect(progressLabel(1, 'p1', 0)).toBe('0% · Gift · Tier 1');
    expect(progressLabel(13, 'monitor', 100)).toBe('100% · Old Monitor · Tier 13');
  });
  it('an unknown map id falls back to the id', () => {
    expect(progressLabel(3, 'newmap', 5)).toBe('5% · newmap · Tier 3');
  });
});

describe('bannerTitle', () => {
  it('win, tutorial win, fail, none', () => {
    expect(bannerTitle('won-banner', 7)).toBe('Tier 7 cleared!');
    expect(bannerTitle('won-banner', 0)).toBe('Tutorial cleared!');
    expect(bannerTitle('fail-banner', 7)).toBe('Out of balls!');
    expect(bannerTitle('playing', 7)).toBe('');
    expect(bannerTitle('summary', 7)).toBe('');
  });
});

describe('summaryModel', () => {
  it('fail: title, map line, broken, best (incl. this run), coins, bank, Try again', () => {
    const m = summaryModel({ run: run({ earned: 12345, endProgress: 90.39 }), bank: 45678, bestProgress: 88 }, played());
    expect(m.won).toBe(false);
    expect(m.title).toBe('Out of balls');
    expect(m.mapLine).toBe('Flower · Tier 4');
    expect(m.broken).toBe('Broken 734 / 812 (90%)');
    expect(m.fill).toBeCloseTo(0.9);
    expect(m.best).toBe('Best: 90%');
    expect(m.earned).toBe('Coins earned +12.3K');
    expect(m.bonus).toBeNull();
    expect(m.bank).toBe('Bank 45.6K');
    expect(m.next).toBe('Try again');
  });

  it('fail keeps an older, better best', () => {
    const m = summaryModel({ run: run({ endProgress: 40 }), bank: 0, bestProgress: 88.7 }, played());
    expect(m.best).toBe('Best: 88%');
  });

  it('win: cleared title, clear bonus line, no best, Next tier', () => {
    const m = summaryModel(
      { run: run({ won: true, earned: 9000, clearBonus: 3100, endProgress: 100 }), bank: 100, bestProgress: 0 },
      played({ pixelsLeft: 0 }),
    );
    expect(m.title).toBe('Tier 4 cleared!');
    expect(m.broken).toBe('Broken 812 / 812 (100%)');
    expect(m.best).toBeNull();
    expect(m.bonus).toBe('incl. clear bonus +3100');
    expect(m.next).toBe('Next tier');
  });

  it('tutorial win', () => {
    const m = summaryModel(
      { run: run({ won: true, earned: 300, clearBonus: 200, endProgress: 100 }), bank: 300, bestProgress: 0 },
      played({ tier: 0, mapId: 'p0', pixelsLeft: 0 }),
    );
    expect(m.title).toBe('Tutorial cleared!');
    expect(m.mapLine).toBe('Heart · Tutorial');
  });

  it('End run before the first summon: zeros, no crash', () => {
    const m = summaryModel({ run: run(), bank: 0, bestProgress: 0 }, played({ pixelsTotal: 0, pixelsLeft: 0 }));
    expect(m.broken).toBe('Broken 0 / 0 (0%)');
    expect(m.earned).toBe('Coins earned +0');
  });

  it('played tier fallback after a reload: a win already moved the tier on', () => {
    expect(playedTierFallback({ run: run({ won: true }), tier: 5 })).toBe(4);
    expect(playedTierFallback({ run: run(), tier: 5 })).toBe(5);
    expect(playedTierFallback({ run: run({ won: true }), tier: 0 })).toBe(0);
  });
});
