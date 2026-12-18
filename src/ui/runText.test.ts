import { describe, expect, it } from 'vitest';
import { TIERS_PER_MAP } from '../config/balance';
import { bannerTitle, levelName, levelOf, levelShort, playedTierFallback, progressLabel, summaryModel, tierInLevelOf, type PlayedRun } from './runText';
import type { RunInfo } from './runView';

function run(over: Partial<RunInfo> = {}): RunInfo {
  return {
    earned: 0,
    pointsEarned: 0,
    freeLeft: 0,
    boughtBasic: 0,
    boughtHeavy: 0,
    won: false,
    endProgress: 0,
    summonPulse: false,
    ...over,
  };
}

const played = (over: Partial<PlayedRun> = {}): PlayedRun => ({ tier: 4, mapId: 'flower', pixelsTotal: 812, pixelsLeft: 78, endedByPlayer: false, ...over });

const N = TIERS_PER_MAP;

describe('level naming (phase 2d §5)', () => {
  it('level number and tier in level', () => {
    expect(levelOf(0)).toBe(0);
    expect(tierInLevelOf(0)).toBe(0);
    expect(levelOf(1)).toBe(1);
    expect(tierInLevelOf(1)).toBe(1);
    expect(levelOf(N)).toBe(1);
    expect(tierInLevelOf(N)).toBe(N);
    expect(levelOf(N + 1)).toBe(2);
    expect(tierInLevelOf(N + 1)).toBe(1);
    expect(levelOf(16 * N + 1)).toBe(17); // keeps counting after the maps loop
  });
  it('"Level 1 - Gift - Tier 1", short "Level 1 - Tier 2", tutorial "Tutorial"', () => {
    expect(levelName(1, 'p1')).toBe('Level 1 - Gift - Tier 1');
    expect(levelName(2, 'p1')).toBe('Level 1 - Gift - Tier 2');
    expect(levelName(0, 'p0')).toBe('Tutorial');
    expect(levelShort(2)).toBe('Level 1 - Tier 2');
    expect(levelShort(N + 1)).toBe('Level 2 - Tier 1');
    expect(levelShort(0)).toBe('Tutorial');
  });
});

describe('progressLabel', () => {
  it('"37% · Level 2 - Flower - Tier 1", tier 0 "37% · Tutorial"', () => {
    expect(progressLabel(N + 1, 'flower', 37.9)).toBe('37% · Level 2 - Flower - Tier 1');
    expect(progressLabel(0, 'p0', 37.2)).toBe('37% · Tutorial');
    expect(progressLabel(1, 'p1', 0)).toBe('0% · Level 1 - Gift - Tier 1');
    expect(progressLabel(5 * N, 'monitor', 100)).toBe(`100% · Level 5 - Old Monitor - Tier ${N}`);
  });
  it('an unknown map id falls back to the id', () => {
    expect(progressLabel(3, 'newmap', 5)).toBe(`5% · Level ${levelOf(3)} - newmap - Tier ${tierInLevelOf(3)}`);
  });
});

describe('bannerTitle', () => {
  it('win, tutorial win, fail, none', () => {
    expect(bannerTitle('won-banner', N + 2)).toBe('Level 2 - Tier 2 cleared!');
    expect(bannerTitle('won-banner', 0)).toBe('Tutorial cleared!');
    expect(bannerTitle('fail-banner', 7)).toBe('Out of balls!');
    expect(bannerTitle('playing', 7)).toBe('');
    expect(bannerTitle('summary', 7)).toBe('');
  });
});

describe('summaryModel', () => {
  it('fail: title, map line, broken, best (incl. this run), coins earned, skill points + total, Try again', () => {
    const m = summaryModel({ run: run({ earned: 12345, pointsEarned: 7, endProgress: 90.39 }), skillPoints: 45678, bestProgress: 88 }, played());
    expect(m.won).toBe(false);
    expect(m.title).toBe('Out of balls');
    expect(m.mapLine).toBe(`Level ${levelOf(4)} - Flower - Tier ${tierInLevelOf(4)}`);
    expect(m.broken).toBe('Broken 734 / 812 (90%)');
    expect(m.fill).toBeCloseTo(0.9);
    expect(m.best).toBe('Best: 90%');
    expect(m.earned).toBe('Coins earned +12.3A');
    expect(m.points).toBe('Skill points +7');
    expect(m.pointsTotal).toBe('Points 45.6A');
    expect(m.next).toBe('Try again');
  });

  it('End run (phase 4): "Run ended" instead of "Out of balls"', () => {
    const m = summaryModel({ run: run({ endProgress: 40 }), skillPoints: 0, bestProgress: 0 }, played({ endedByPlayer: true }));
    expect(m.title).toBe('Run ended');
    expect(m.next).toBe('Try again');
  });

  it('fail keeps an older, better best', () => {
    const m = summaryModel({ run: run({ endProgress: 40 }), skillPoints: 0, bestProgress: 88.7 }, played());
    expect(m.best).toBe('Best: 88%');
  });

  it('win: cleared title, no coin clear bonus line (phase 3b), no best, Next tier', () => {
    const m = summaryModel(
      { run: run({ won: true, earned: 9000, endProgress: 100 }), skillPoints: 100, bestProgress: 0 },
      played({ pixelsLeft: 0 }),
    );
    expect(m.title).toBe(`${levelShort(4)} cleared!`);
    expect(m.broken).toBe('Broken 812 / 812 (100%)');
    expect(m.best).toBeNull();
    expect(m.next).toBe('Next tier');
  });

  it('tutorial win', () => {
    const m = summaryModel(
      { run: run({ won: true, earned: 300, endProgress: 100 }), skillPoints: 300, bestProgress: 0 },
      played({ tier: 0, mapId: 'p0', pixelsLeft: 0 }),
    );
    expect(m.title).toBe('Tutorial cleared!');
    expect(m.mapLine).toBe('Heart · Tutorial');
  });

  it('End run before the first summon: zeros, no crash', () => {
    const m = summaryModel({ run: run(), skillPoints: 0, bestProgress: 0 }, played({ pixelsTotal: 0, pixelsLeft: 0 }));
    expect(m.broken).toBe('Broken 0 / 0 (0%)');
    expect(m.earned).toBe('Coins earned +0');
  });

  it('played tier fallback after a reload: a win already moved the tier on', () => {
    expect(playedTierFallback({ run: run({ won: true }), tier: 5 })).toBe(4);
    expect(playedTierFallback({ run: run(), tier: 5 })).toBe(5);
    expect(playedTierFallback({ run: run({ won: true }), tier: 0 })).toBe(0);
  });
});
