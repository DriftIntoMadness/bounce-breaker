import { describe, expect, it } from 'vitest';
import {
  AUTO_SUMMON_COOLDOWN_MIN_S,
  AUTO_SUMMON_COOLDOWN_S,
  AUTO_SUMMON_DURATION_MAX_S,
  AUTO_SUMMON_DURATION_S,
  AUTO_SUMMON_INTERVAL_S,
  AUTO_SUMMON_MAX,
  AUTO_SUMMON_UNLOCK_LEVEL,
  MAX_BALLS,
  STEP_HZ,
  TIERS_PER_MAP,
  TREE_NODES,
} from '../config/balance';
import { makeBotAction, runBotTurn } from './bot';
import { Game } from './game';
import { loadLevelPictures } from './levels';
import { applySave, parseSave, saveToJson, serializeSave } from './save';
import { makeGame } from './testing';
import { autoSummonCooldown, autoSummonDuration, isAutoPermanent, NODE_AUTO_SUMMON, NODE_BULK, nodeState } from './tree';

/** A frame with one tough pixel (plus the bottom filler row) and Auto Summon at `level`, `coins` coins, no free balls. */
function autoGame(level: number, coins = 1e9): Game {
  const g = makeGame(30, 30, 15, 10, [[3, 3]], 1e12);
  g.setTier(1); // the tutorial grants free balls when poor
  const b = g.board; // tier 1 scales pixel HP down: make them unbreakable for these tests
  for (let i = 0; i < b.hp.length; i++) if (b.hp[i]! > 0) b.hp[i] = b.maxHp[i] = 1e15;
  g.setAutoLevel(level);
  g.run.freeLeft = 0;
  g.coins = coins;
  return g;
}

function steps(g: Game, seconds: number): void {
  const n = Math.round(seconds * STEP_HZ);
  for (let i = 0; i < n; i++) g.step();
}

const all = loadLevelPictures();

describe('Auto Summon numbers (phase 4c §9)', () => {
  it('duration 5 s → 25 s and recharge 45 s → 25 s, linear over levels 1–9; 0 when locked or permanent', () => {
    expect(autoSummonDuration(0)).toBe(0);
    expect(autoSummonCooldown(0)).toBe(0);
    expect(autoSummonDuration(1)).toBe(AUTO_SUMMON_DURATION_S);
    expect(autoSummonCooldown(1)).toBe(AUTO_SUMMON_COOLDOWN_S);
    expect(autoSummonDuration(2)).toBe(7.5);
    expect(autoSummonCooldown(2)).toBe(42.5);
    expect(autoSummonDuration(AUTO_SUMMON_MAX - 1)).toBe(AUTO_SUMMON_DURATION_MAX_S);
    expect(autoSummonCooldown(AUTO_SUMMON_MAX - 1)).toBe(AUTO_SUMMON_COOLDOWN_MIN_S);
    for (let l = 2; l < AUTO_SUMMON_MAX; l++) {
      expect(autoSummonDuration(l)).toBeGreaterThan(autoSummonDuration(l - 1));
      expect(autoSummonCooldown(l)).toBeLessThan(autoSummonCooldown(l - 1));
    }
    expect(isAutoPermanent(AUTO_SUMMON_MAX)).toBe(true);
    expect(isAutoPermanent(AUTO_SUMMON_MAX - 1)).toBe(false);
    expect(autoSummonDuration(AUTO_SUMMON_MAX)).toBe(0);
  });

  it('node: max 10, parent Cheaper Balls 1, Reach Level N, steep costs', () => {
    const def = TREE_NODES[NODE_AUTO_SUMMON]!;
    expect(def.max).toBe(AUTO_SUMMON_MAX);
    expect(def.parent).toBe('bulk');
    expect(def.parentLevel).toBe(1);
    expect(def.minLevel).toBe(AUTO_SUMMON_UNLOCK_LEVEL);
    expect(def.growth).toBeGreaterThanOrEqual(1.3);
    const g = new Game(all);
    g.tree[NODE_BULK] = 1;
    g.refreshDerived();
    g.setTier((AUTO_SUMMON_UNLOCK_LEVEL - 1) * TIERS_PER_MAP); // last tier of Level N − 1
    g.endRunNow();
    g.skillPoints = 1e12;
    expect(nodeState(g.tree, NODE_AUTO_SUMMON, g.skillPoints, g.levelNumber)).toBe('locked');
    g.setTier((AUTO_SUMMON_UNLOCK_LEVEL - 1) * TIERS_PER_MAP + 1); // Level N
    g.endRunNow();
    expect(g.buyNode('autoSummon')).toBe(true);
    expect(g.autoSummon).toBe('ready');
  });
});

describe('Auto Summon levels 1–9 (active skill)', () => {
  it('locked at level 0: never summons', () => {
    const g = autoGame(0);
    expect(g.autoSummon).toBe('locked');
    expect(g.useAutoSummon()).toBe(false);
    steps(g, 2);
    expect(g.totalBalls).toBe(0);
  });

  it('ready at the start; tap → 5 s of summons at the hold-repeat rate without taps; then cooling 45 s; then ready', () => {
    const g = autoGame(1);
    expect(g.autoSummon).toBe('ready');
    expect(g.autoDuration).toBe(5);
    expect(g.autoCooldown).toBe(45);
    const taps = g.stats.taps;
    expect(g.useAutoSummon()).toBe(true);
    expect(g.totalBalls).toBe(1); // first attempt at once
    expect(g.autoSummon).toBe('active');
    expect(g.useAutoSummon()).toBe(false);
    steps(g, 5);
    const expected = Math.floor(5 / AUTO_SUMMON_INTERVAL_S) + 1;
    expect(Math.abs(g.events.autoSummons - expected)).toBeLessThanOrEqual(1);
    expect(g.totalBalls).toBe(g.events.autoSummons);
    expect(g.stats.taps).toBe(taps); // auto summons are not taps
    expect(g.autoSummon).toBe('cooling');
    expect(g.autoCooldownLeft).toBeGreaterThan(44.9);
    const n = g.events.autoSummons;
    steps(g, 44.8);
    expect(g.autoSummon).toBe('cooling');
    expect(g.events.autoSummons).toBe(n); // nothing while cooling
    steps(g, 0.3);
    expect(g.autoSummon).toBe('ready');
  });

  it('pays like Summon, does nothing when too poor, respects MAX_BALLS', () => {
    const g = autoGame(9, 0);
    g.setBallCounts(1, 0); // a ball in play, so no coins does not end the run
    g.useAutoSummon();
    steps(g, 1);
    expect(g.totalBalls).toBe(1);
    expect(g.events.autoSummons).toBe(0);
    g.coins = 1e12;
    steps(g, 10);
    expect(g.events.autoSummons).toBeGreaterThan(50);
    expect(g.paidBalls).toBe(g.events.autoSummons);
    expect(g.coins).toBeLessThan(1e12);
    const h = autoGame(AUTO_SUMMON_MAX, 1e30);
    h.setWear(false);
    steps(h, 60);
    expect(h.totalBalls).toBe(MAX_BALLS);
  });

  it('free balls first', () => {
    const g = autoGame(1, 0);
    g.run.freeLeft = 2;
    g.useAutoSummon();
    steps(g, 1);
    expect(g.totalBalls).toBe(2);
    expect(g.run.freeLeft).toBe(0);
    expect(g.paidBalls).toBe(0);
  });

  it('timers run in game time (the speed-up shortens them in real time); summons follow the real-time hold rate', () => {
    const g = autoGame(1);
    g.run.launched = true;
    g.run.realSince = 200; // ×5
    expect(g.autoSpeed).toBe(5);
    g.useAutoSummon();
    steps(g, 5); // 5 game s = 1 real s
    expect(g.autoSummon).toBe('cooling');
    expect(Math.abs(g.events.autoSummons - (Math.floor(1 / AUTO_SUMMON_INTERVAL_S) + 1))).toBeLessThanOrEqual(1);
  });

  it('only while playing; ready again at the next run start', () => {
    const g = new Game(all);
    g.setTier(4);
    g.setAutoLevel(3);
    g.coins = 1e12;
    g.useAutoSummon();
    steps(g, 20);
    expect(g.autoSummon).toBe('cooling');
    g.endRunNow();
    expect(g.useAutoSummon()).toBe(false);
    const cd = g.autoCooldownLeft;
    steps(g, 1);
    expect(g.autoCooldownLeft).toBe(cd);
    g.startRun();
    expect(g.autoSummon).toBe('ready');
  });
});

describe('Auto Summon level 10 (permanent toggle)', () => {
  it('On summons all the time while affordable; Off stops; the toggle is refused below level 10', () => {
    const g = autoGame(AUTO_SUMMON_MAX - 1);
    expect(g.setAutoSummon(false)).toBe(false);
    g.setAutoLevel(AUTO_SUMMON_MAX);
    expect(g.autoSummon).toBe('on');
    expect(g.useAutoSummon()).toBe(false);
    steps(g, 10);
    const n = g.events.autoSummons;
    expect(n).toBeGreaterThan(50);
    expect(g.setAutoSummon(false)).toBe(true);
    expect(g.autoSummon).toBe('off');
    steps(g, 5);
    expect(g.events.autoSummons).toBe(n);
    g.setAutoSummon(true);
    steps(g, 1);
    expect(g.events.autoSummons).toBeGreaterThan(n);
  });

  it('buying level 10 turns it On (even if it was Off)', () => {
    const g = new Game(all);
    g.tree[NODE_AUTO_SUMMON] = AUTO_SUMMON_MAX - 1;
    g.tree[NODE_BULK] = 1;
    g.refreshDerived();
    g.autoOn = false;
    g.setTier(AUTO_SUMMON_UNLOCK_LEVEL * TIERS_PER_MAP);
    g.endRunNow();
    g.skillPoints = 1e15;
    expect(g.buyNode('autoSummon')).toBe(true);
    expect(g.autoOn).toBe(true);
    expect(g.autoSummon).toBe('on');
  });
});

describe('Auto Summon save', () => {
  it('saves the toggle and a run’s active / recharge seconds; saves without them load ready / On; bad values clamped', () => {
    const g = new Game(all);
    g.setTier(4);
    g.setAutoLevel(2);
    g.coins = 1e12;
    g.useAutoSummon();
    steps(g, 3);
    expect(g.autoSummon).toBe('active');
    const left = g.autoTimeLeft;
    const o = serializeSave(g, 0);
    expect(o.run!.autoLeft).toBeCloseTo(left, 9);
    expect(o.autoOn).toBe(true);
    const h = new Game(all);
    applySave(h, parseSave(JSON.stringify(o)).data!);
    expect(h.autoSummon).toBe('active');
    expect(h.autoTimeLeft).toBeCloseTo(left, 9);

    steps(g, 10);
    expect(g.autoSummon).toBe('cooling');
    const cd = g.autoCooldownLeft;
    const h2 = new Game(all);
    applySave(h2, parseSave(saveToJson(g, 0)).data!);
    expect(h2.autoSummon).toBe('cooling');
    expect(h2.autoCooldownLeft).toBeCloseTo(cd, 9);

    const raw = JSON.parse(saveToJson(g, 0)) as Record<string, unknown>;
    delete raw.autoOn;
    const run = raw.run as Record<string, unknown>;
    delete run.autoLeft;
    delete run.autoCooldown;
    const h3 = new Game(all);
    applySave(h3, parseSave(JSON.stringify(raw)).data!);
    expect(h3.autoSummon).toBe('ready');
    expect(h3.autoOn).toBe(true);

    run.autoCooldown = 1e9;
    const h4 = new Game(all);
    applySave(h4, parseSave(JSON.stringify(raw)).data!);
    expect(h4.autoCooldownLeft).toBe(h4.autoCooldown);
  });

  it('level 10 Off survives a reload (between runs too)', () => {
    const g = new Game(all);
    g.setTier(4);
    g.setAutoLevel(AUTO_SUMMON_MAX);
    g.setAutoSummon(false);
    g.endRunNow();
    const h = new Game(all);
    applySave(h, parseSave(saveToJson(g, 0)).data!);
    expect(h.autoSummon).toBe('off');
  });
});

describe('Auto Summon bot', () => {
  it('the run bot uses it when ready', () => {
    const g = autoGame(1);
    runBotTurn(g, makeBotAction());
    expect(g.autoSummon).toBe('active');
  });
});
