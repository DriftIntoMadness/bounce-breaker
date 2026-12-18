// Phase 3b (docs/specs/phase3b-skill-points.md): per-run coins, persistent skill points.
import { describe, expect, it } from 'vitest';
import {
  MAX_TIER,
  POINTS_BASE,
  POINTS_BOSS_EXP,
  POINTS_CLEAR_MULT,
  POINTS_MIN,
  POINTS_PROGRESS_EXP,
  POINTS_TIER_EXP,
  RUN_START_COINS,
  TIER_HP_BASE,
  TUTORIAL_POINTS,
} from '../config/balance';
import { runPoints } from './economy';
import { Game } from './game';
import { loadLevelPictures } from './levels';
import { budget, tierBossMult } from './tiers';
import { freshTreeLevels, nextNodeCost, NODE_COUNT, NODE_ROOT, nodeState } from './tree';

const all = loadLevelPictures();

describe('runPoints (points formula)', () => {
  it('matches the formula in balance.ts', () => {
    for (const t of [1, 2, 5, 12, 13, 30, 31, 45]) {
      for (const p of [0, 1, 37.5, 99, 100]) {
        for (const won of [false, true]) {
          const boss = tierBossMult(t);
          const w = (budget(t) / boss / TIER_HP_BASE) ** POINTS_TIER_EXP * boss ** POINTS_BOSS_EXP;
          const raw = POINTS_BASE * w * (p / 100) ** POINTS_PROGRESS_EXP * (won ? POINTS_CLEAR_MULT : 1);
          expect(runPoints(t, p, won), `T${t} ${p}% ${won}`).toBe(Math.max(POINTS_MIN, Math.round(raw)));
        }
      }
    }
  });

  it('every played run pays ≥ 1; more progress, a clear and a higher tier pay more', () => {
    expect(runPoints(1, 0, false)).toBeGreaterThanOrEqual(1);
    expect(runPoints(MAX_TIER, 0, false)).toBeGreaterThanOrEqual(1);
    expect(runPoints(5, NaN, false)).toBe(runPoints(5, 0, false));
    expect(runPoints(5, 150, false)).toBe(runPoints(5, 100, false));
    for (let t = 1; t < 60; t++) {
      expect(runPoints(t, 60, false)).toBeLessThan(runPoints(t, 90, false));
      expect(runPoints(t, 100, false)).toBeLessThan(runPoints(t, 100, true));
      // No farming: any run on a lower tier pays less than the same run one tier up.
      expect(runPoints(t, 100, true)).toBeLessThan(runPoints(t + 1, 100, true));
      expect(runPoints(t, 80, false)).toBeLessThanOrEqual(runPoints(t + 1, 80, false));
      expect(Number.isFinite(runPoints(MAX_TIER, 100, true))).toBe(true);
    }
  });

  it('the tutorial clear pays TUTORIAL_POINTS, enough for the cheapest first node', () => {
    expect(runPoints(0, 100, true)).toBe(TUTORIAL_POINTS);
    const levels = freshTreeLevels();
    let cheapest = Infinity;
    for (let i = 0; i < NODE_COUNT; i++) {
      if (i !== NODE_ROOT && nodeState(levels, i, Infinity, Infinity) === 'affordable') cheapest = Math.min(cheapest, nextNodeCost(levels, i));
    }
    expect(TUTORIAL_POINTS).toBeGreaterThanOrEqual(cheapest);
  });
});

describe('skill points in the game', () => {
  it('a tutorial clear credits TUTORIAL_POINTS once, and lastRun shows it', () => {
    const g = new Game(all);
    g.setWeakOpening(false);
    g.summon();
    for (let i = 0; i < g.board.hp.length; i++) if (g.board.hp[i]! > 0) g.hitCell(i, 1e12, 0);
    expect(g.runPhase).toBe('won-banner');
    expect(g.skillPoints).toBe(0); // credited at the run end, after the banner
    while (g.runPhase !== 'summary') g.step();
    expect(g.skillPoints).toBe(TUTORIAL_POINTS);
    expect(g.lastRun).toMatchObject({ tier: 0, won: true, pointsEarned: TUTORIAL_POINTS, pointsAfter: TUTORIAL_POINTS });
    expect(g.anyNodeAffordable()).toBe(true);
    g.step();
    expect(g.skillPoints).toBe(TUTORIAL_POINTS);
  });

  it('End run pays by progress; points persist across runs and only reset zeroes them; coins restart', () => {
    const g = new Game(all);
    g.setTier(7);
    g.coins = 500;
    for (let i = 0, n = 0; i < g.board.hp.length && n < 40; i++) {
      if (g.board.hp[i]! > 0) {
        g.hitCell(i, 1e15, 0);
        n++;
      }
    }
    const progress = g.progress;
    g.endRunNow();
    const pts = runPoints(7, progress, false);
    expect(g.run.pointsEarned).toBe(pts);
    expect(g.skillPoints).toBe(pts);
    g.startRun();
    expect(g.coins).toBe(RUN_START_COINS);
    expect(g.skillPoints).toBe(pts);
    g.endRunNow();
    expect(g.skillPoints).toBe(pts + runPoints(7, 0, false));
    g.endRunNow(); // not playing: no second credit
    expect(g.skillPoints).toBe(pts + runPoints(7, 0, false));
    g.reset();
    expect(g.skillPoints).toBe(0);
  });
});
