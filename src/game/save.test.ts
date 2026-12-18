import { describe, expect, it, vi } from 'vitest';
import { MAPS, MAX_BALLS, TIERS_PER_MAP, TREE_NODES, TUTORIAL_BALL_HP, V4_COINS_PER_CLEAR_BUDGETS } from '../config/balance';
import { CLS_BASIC, CLS_HEAVY, runPoints } from './economy';
import { Game } from './game';
import { loadLevelPictures } from './levels';
import { budget } from './tiers';
import { freshTreeLevels, nextNodeCost, NODE_COUNT, NODE_ROOT, nodeIndex, nodeState } from './tree';
import {
  applySave,
  loadGame,
  LocalSaveStore,
  MemorySaveStore,
  migrateV4,
  migrateV6,
  type Migrations,
  parseSave,
  roundHp,
  SAVE_KEY,
  SAVE_VERSION,
  saveToJson,
  serializeSave,
  type StorageLike,
} from './save';

const all = loadLevelPictures();
/** First tier of the second map (Flower). */
const T2 = TIERS_PER_MAP + 1;
const MAP2 = MAPS[1]!;

class FakeStorage implements StorageLike {
  readonly map = new Map<string, string>();
  getItem(k: string): string | null {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    this.map.set(k, v);
  }
  removeItem(k: string): void {
    this.map.delete(k);
  }
}

/** A game mid-run on tier T2 (Flower): tree levels, skill points, coins, balls of both classes with some wear, damaged pixels. */
function playedGame(): Game {
  const g = new Game(all);
  g.setTier(T2);
  g.endRunNow();
  g.skillPoints = 1e6;
  for (let i = 0; i < 5; i++) g.buyNode('power');
  for (const id of ['speed', 'coinValue', 'toughness', 'bombUnlock']) expect(g.buyNode(id)).toBe(true);
  // Phase 4c: Heavy needs Level 9 to buy; an owned unlock (e.g. from an old save) still counts.
  g.tree[nodeIndex('heavyUnlock')] = 1;
  g.refreshDerived();
  g.startRun();
  g.coins = 1e6;
  // buyBall does not roll (deterministic classes): a free Basic, 2 paid Basic, 1 paid Heavy.
  for (let i = 0; i < 3; i++) g.buyBall('basic');
  g.buyBall('heavy');
  for (let i = 0; i < 300; i++) g.step();
  return g;
}

describe('save v7 format (phase 4c)', () => {
  it('serializes every field of version 7 (no selected / seenHeavy)', () => {
    const g = playedGame();
    expect(g.runPhase).toBe('playing');
    const s = serializeSave(g, 1234);
    expect(s.v).toBe(7);
    expect(s.savedAt).toBe(1234);
    expect(s.coins).toBe(g.coins);
    expect(s.skillPoints).toBe(g.skillPoints);
    expect(s.skillPoints).toBeGreaterThan(0);
    expect(s.tier).toBe(T2);
    expect(s.tree.power).toBe(5);
    expect(s.tree.toughness).toBe(1);
    expect(Object.keys(s.tree)).toHaveLength(TREE_NODES.length - 1);
    expect(s.run).not.toBeNull();
    const r = s.run!;
    expect(r.mapId).toBe(MAP2);
    expect(r.tier).toBe(T2);
    expect(r.launched).toBe(true);
    expect(r.realSince).toBe(g.run.realSince);
    expect(r.realSince).toBeGreaterThan(0);
    expect(r.hp).toHaveLength(g.board.width * g.board.height);
    expect(r.balls.length).toBe(g.totalBalls);
    expect(r.balls.some(([c]) => c === CLS_HEAVY)).toBe(true);
    expect(r.freeLeft).toBe(0);
    expect(r.boughtBasic).toBe(2);
    expect(r.boughtHeavy).toBe(1);
    expect(r.earned).toBe(g.run.earned);
    expect('selected' in s).toBe(false);
    expect('seenHeavy' in s).toBe(false);
    expect(s.stats.runs).toBe(1);
    expect(s.stats.runsFailed).toBe(1);
    expect(s.hintWearDone).toBe(false);
    expect(s.settings).toEqual({ sound: true, shake: true, haptics: true });
    expect(JSON.parse(saveToJson(g, 5)).v).toBe(7);
  });

  it('a save made between runs has run null', () => {
    const g = playedGame();
    g.endRunNow();
    expect(serializeSave(g, 0).run).toBeNull();
  });

  it('a run saved during its banner is saved as finished (win: tier + 1, coins as they are, its skill points credited once)', () => {
    const g = new Game(all);
    g.setWeakOpening(false);
    g.setTier(5);
    g.coins = 10;
    g.skillPoints = 7;
    for (let i = 0; i < g.board.hp.length; i++) if (g.board.hp[i]! > 0) g.hitCell(i, 1e15, 0);
    expect(g.runPhase).toBe('won-banner');
    const s = serializeSave(g, 0);
    expect(s.run).toBeNull();
    expect(s.tier).toBe(6);
    expect(s.coins).toBeCloseTo(10 + g.run.earned, 6);
    expect(s.coins).toBe(g.coins);
    expect(s.best).toBe(0);
    expect(s.skillPoints).toBe(7 + runPoints(5, 100, true));
    expect(s.lastRun).toMatchObject({ pointsEarned: runPoints(5, 100, true), pointsAfter: s.skillPoints });
    const h = new Game(all);
    applySave(h, JSON.parse(JSON.stringify(s)));
    expect(h.tier).toBe(6);
    expect(h.runPhase).toBe('summary');
    expect(h.skillPoints).toBe(s.skillPoints);
    // The banner then finishes in the live game: the same points, credited once.
    while (g.runPhase === 'won-banner') g.step();
    expect(g.skillPoints).toBe(s.skillPoints);
  });

  it('LocalSaveStore uses only the namespaced key (plus backups)', async () => {
    const st = new FakeStorage();
    const store = new LocalSaveStore(st);
    expect(await store.load()).toBeNull();
    await store.save('{"v":1}');
    expect([...st.map.keys()]).toEqual([SAVE_KEY]);
    expect(SAVE_KEY).toBe('bounce-breaker:save');
    await store.backup('corrupt', 'x');
    expect(st.map.get('bounce-breaker:save-corrupt')).toBe('x');
    await store.clear();
    expect(st.map.has(SAVE_KEY)).toBe(false);
  });

  it('LocalSaveStore.load never throws when storage is unavailable', async () => {
    const broken: StorageLike = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {},
      removeItem: () => {},
    };
    expect(await new LocalSaveStore(broken).load()).toBeNull();
  });
});

describe('save v5 round trip', () => {
  it('restores coins, skill points, tier, best, tree, run (earned, prices, auto speed clock, pixel HP, balls with HP left), stats, hints', async () => {
    const g = playedGame();
    g.bestProgress = 37;
    g.markHint('wear');
    const store = new MemorySaveStore();
    await store.save(saveToJson(g, 0));
    const h = new Game(all);
    expect(await loadGame(store, h)).toBe('ok');
    expect(h.coins).toBe(g.coins);
    expect(h.skillPoints).toBe(g.skillPoints);
    expect(h.tier).toBe(T2);
    expect(h.mapId).toBe(MAP2);
    expect(h.run.realSince).toBe(g.run.realSince);
    expect(h.run.launched).toBe(true);
    expect(h.autoSpeed).toBe(g.autoSpeed);
    expect(h.bestProgress).toBe(37);
    expect(h.runPhase).toBe('playing');
    expect(Array.from(h.tree)).toEqual(Array.from(g.tree));
    expect(h.run.earned).toBe(g.run.earned);
    expect(h.summonPrice).toBe(g.summonPrice);
    expect(Array.from(h.run.bought)).toEqual(Array.from(g.run.bought));
    expect(Array.from(h.board.hp)).toEqual(Array.from(g.board.hp, (v, i) => Math.min(roundHp(v), g.board.maxHp[i]!)));
    expect(h.pixelsLeft).toBe(g.pixelsLeft);
    expect(h.ballsAlive).toEqual(g.ballsAlive);
    expect(h.ballHpLeft()).toEqual(g.ballHpLeft().map((v) => Math.max(1, Math.round(v))));
    // Balls regroup at the start cell.
    for (let i = 0; i < h.balls.count; i++) expect(h.balls.x[i]).toBe(h.board.startX);
    expect(h.stats).toEqual(g.stats);
    expect(h.hintWearDone).toBe(true);
    expect(h.hint90Done).toBe(false);
  });

  it('a save between runs on tier ≥ 1 loads on the summary; tier 0 with run null starts the tutorial run', () => {
    const g = playedGame();
    g.endRunNow();
    const h = new Game(all);
    applySave(h, JSON.parse(saveToJson(g, 0)));
    expect(h.runPhase).toBe('summary');
    expect(h.tier).toBe(T2);
    const t = new Game(all);
    applySave(t, { v: 5, tier: 0, run: null, coins: 5, skillPoints: 9 });
    expect(t.runPhase).toBe('playing');
    expect(t.mapId).toBe('p0');
    expect(t.coins).toBe(0); // a fresh run starts with fresh coins
    expect(t.skillPoints).toBe(9);
  });
});

describe('loading rules (criterion 28)', () => {
  function runSave(mut: (o: Record<string, unknown>, run: Record<string, unknown>) => void): Game {
    const o = JSON.parse(saveToJson(playedGame(), 0)) as Record<string, unknown>;
    mut(o, o.run as Record<string, unknown>);
    const h = new Game(all);
    applySave(h, o);
    return h;
  }

  it('a run whose tier, map or hp length does not match is dropped, skill points kept', () => {
    const points = playedGame().skillPoints;
    for (const mut of [
      (_o: Record<string, unknown>, r: Record<string, unknown>) => (r.tier = T2 + 1),
      (_o: Record<string, unknown>, r: Record<string, unknown>) => (r.mapId = 'nope'),
      (_o: Record<string, unknown>, r: Record<string, unknown>) => (r.mapId = 'p1'),
      (_o: Record<string, unknown>, r: Record<string, unknown>) => ((r.hp as number[]).length = 5),
    ]) {
      const h = runSave(mut);
      expect(h.runPhase).toBe('summary');
      expect(h.skillPoints).toBe(points);
      expect(h.tier).toBe(T2);
      expect(h.totalBalls).toBe(0);
    }
  });

  it('bad tier → 0; ball HP clamped to 1..ballHp; more than 300 balls → first 300; bad numbers → 0', () => {
    const bad = new Game(all);
    applySave(bad, { v: 5, tier: -2, coins: 'x', skillPoints: -4, tree: { power: 9999, nope: 3 } });
    expect(bad.tier).toBe(0);
    expect(bad.coins).toBe(0);
    expect(bad.skillPoints).toBe(0);
    expect(bad.nodeLevel('power')).toBe(200);
    const h = runSave((_o, r) => {
      const balls: Array<[number, number]> = [];
      for (let i = 0; i < 400; i++) balls.push([CLS_BASIC, i === 0 ? -5 : i === 1 ? 1e9 : 10]);
      r.balls = balls;
    });
    expect(h.totalBalls).toBe(MAX_BALLS);
    expect(h.balls.hp[0]).toBe(1);
    expect(h.balls.hp[1]).toBe(h.newBallHp);
  });

  it('missing key → fresh game; not JSON → corrupt with backup; v 99 → too new with backup', async () => {
    const h = new Game(all);
    h.coins = 5;
    expect(await loadGame(new MemorySaveStore(), h)).toBe('missing');
    expect(h.coins).toBe(0);
    const store = new MemorySaveStore();
    await store.save('not json');
    expect(await loadGame(store, h)).toBe('corrupt');
    expect(store.items.get('bounce-breaker:save-corrupt')).toBe('not json');
    const s2 = new MemorySaveStore();
    await s2.save('{"v":99}');
    expect(await loadGame(s2, h)).toBe('too-new');
    expect(s2.items.get('bounce-breaker:save-backup-v99')).toBe('{"v":99}');
    for (const raw of ['[]', '42', 'null', '{"coins":5}', '{"v":"1"}', '{"v":0}']) {
      expect(parseSave(raw)).toEqual({ status: 'corrupt', data: null, backupSuffix: 'corrupt' });
    }
  });

  it('applySave failure copies the raw save to -corrupt before starting fresh', async () => {
    const raw = saveToJson(playedGame(), 0);
    const store = new MemorySaveStore();
    await store.save(raw);
    const h = new Game(all);
    vi.spyOn(h, 'addLoadedBall').mockImplementation(() => {
      throw new Error('boom');
    });
    expect(await loadGame(store, h)).toBe('corrupt');
    expect(store.items.get('bounce-breaker:save-corrupt')).toBe(raw);
    expect(store.items.get(SAVE_KEY)).toBe(raw);
    expect(h.tier).toBe(0);
    expect(h.totalBalls).toBe(0);
  });
});

describe('migration v1/v2 → v3 → v4 → v5 (criterion 28)', () => {
  const v2 = {
    v: 2,
    savedAt: 1,
    coins: 5e6,
    level: 3,
    selected: 'heavy',
    seenHeavy: true,
    hintDone: true,
    picture: { id: 'panda', tier: 2, hp: [1, 2, 3] },
    balls: { basic: 40, heavy: 3 },
    bomb: { cooldown: 7 },
    tree: { power: 250, speed: 4, heavyUnlock: 1, heavyImpact: 2, bulk: 30, coinValue: 3, nope: 4 },
    stats: { pixelsBroken: 10, coinsEarned: 99, picturesCleared: 2, ballsBought: 43, bombsLaunched: 1, taps: 50, playSeconds: 600 },
    settings: { sound: false },
  };

  it('keeps tree levels clamped to the new maxes, stats, settings, hint flags; bank 0, tier 0, run null; coins and balls dropped', () => {
    const p = parseSave(JSON.stringify(v2));
    expect(p.status).toBe('ok');
    expect(p.backupSuffix).toBeNull();
    const h = new Game(all);
    applySave(h, p.data!);
    expect(h.nodeLevel('power')).toBe(200);
    expect(h.nodeLevel('bulk')).toBe(15);
    expect(h.nodeLevel('speed')).toBe(4);
    expect(h.nodeLevel('heavyImpact')).toBe(2);
    expect(h.nodeLevel('toughness')).toBe(0);
    expect(h.nodeLevel('extraBall')).toBe(0);
    expect(h.skillPoints).toBe(0);
    expect(h.tier).toBe(0);
    expect(h.mapId).toBe('p0');
    expect(h.runPhase).toBe('playing');
    expect(h.coins).toBe(0);
    expect(h.totalBalls).toBe(0);
    expect(h.stats.pixelsBroken).toBe(10);
    expect(h.stats.ballsBroken).toBe(0);
    expect(h.stats.runs).toBe(0);
    expect(h.settings.sound).toBe(false);
    expect(h.hintWearDone).toBe(false);
    expect(h.hint90Done).toBe(false);
  });

  it('a v1 save chains through v2 to v3 the same way', () => {
    const v1 = { ...v2, v: 1, level: undefined };
    const p = parseSave(JSON.stringify(v1));
    expect(p.status).toBe('ok');
    expect(p.data!.v).toBe(SAVE_VERSION);
    const h = new Game(all);
    applySave(h, p.data!);
    expect(h.nodeLevel('power')).toBe(200);
    expect(h.tier).toBe(0);
    expect(h.coins).toBe(0);
    expect(h.skillPoints).toBe(0);
  });

  it('migration helpers: a future v8, a missing migration, a non-increasing one', () => {
    const v8: Migrations = { 7: (o) => ({ ...o, v: 8, renamedCoins: o.coins }) };
    const g = playedGame();
    const raw = saveToJson(g, 0);
    const p = parseSave(raw, v8, 8);
    expect(p.status).toBe('ok');
    expect(p.data!.renamedCoins).toBe(g.coins);
    expect(parseSave('{"v":1}', {}, 2).status).toBe('corrupt');
    expect(parseSave('{"v":1}', { 1: (o) => o }, 2).status).toBe('corrupt');
    expect(parseSave('{"v":1}', { 1: (o) => ({ ...o, v: 2, a: 1 }), 2: (o) => ({ ...o, v: 3, b: (o.a as number) + 1 }) }, 3).data).toEqual({
      v: 3,
      a: 1,
      b: 2,
    });
  });
});

describe('gate fixes (save)', () => {
  it('a reload on the summary keeps lastRun; a run in its banner is saved with its lastRun; old saves → null', () => {
    const g = playedGame();
    g.endRunNow();
    const lr = g.lastRun;
    expect(lr).not.toBeNull();
    const h = new Game(all);
    applySave(h, JSON.parse(saveToJson(g, 0)));
    expect(h.runPhase).toBe('summary');
    expect(h.lastRun).toEqual(lr);
    h.startRun();
    expect(h.lastRun).toBeNull();

    const w = new Game(all);
    w.setWeakOpening(false);
    w.setTier(2);
    for (let i = 0; i < w.board.hp.length; i++) if (w.board.hp[i]! > 0) w.hitCell(i, 1e15, 0);
    const s = serializeSave(w, 0);
    expect(s.lastRun).toMatchObject({ tier: 2, won: true, pointsEarned: runPoints(2, 100, true), pointsAfter: s.skillPoints });
    const o = new Game(all);
    applySave(o, { v: 5, tier: 4, run: null });
    expect(o.lastRun).toBeNull();
    applySave(o, { v: 5, tier: 4, run: null, lastRun: { tier: 'x' } });
    expect(o.lastRun).toBeNull();
  });

  it('pixel HP is saved to 7 significant digits; 0 stays 0 and loading keeps every live pixel alive', () => {
    const g = playedGame();
    const b = g.board;
    let live = -1;
    for (let i = 0; i < b.hp.length; i++) if (b.hp[i]! > 0) live = i;
    b.hp[live] = 1.0000001234567;
    const s = serializeSave(g, 0);
    for (const v of s.run!.hp) expect(v === 0 || Number(v.toPrecision(7)) === v).toBe(true);
    expect(s.run!.hp.filter((v) => v === 0).length).toBe(Array.from(b.hp).filter((v) => v === 0).length);
    const h = new Game(all);
    applySave(h, JSON.parse(JSON.stringify(s)));
    expect(h.pixelsLeft).toBe(g.pixelsLeft);
    for (let i = 0; i < b.hp.length; i++) {
      expect(h.board.hp[i]! > 0).toBe(b.hp[i]! > 0);
      if (b.hp[i]! > 0) expect(Math.abs(h.board.hp[i]! / b.hp[i]! - 1)).toBeLessThan(1e-6);
    }
  });
});

describe('migration v3 → v4 (phase 2d section 9)', () => {
  /**
   * A v3 save on `tier`, optionally mid-run having earned `earned` coins (its
   * wallet is lower: v3 spent wallet coins on balls but banked all earned coins).
   */
  function v3(tier: number, earned: number | null): Record<string, unknown> {
    return {
      v: 3,
      savedAt: 9,
      bank: 1000,
      tier,
      best: 42,
      tree: { power: 7, recharge: 99, toughness: 2 },
      run:
        earned === null
          ? null
          : { mapId: 'panda', tier, hp: [1, 2], wallet: 1, earned, freeLeft: 0, boughtBasic: 1, boughtHeavy: 0, balls: [[0, 3]], bombCooldown: 0 },
      selected: 'basic',
      seenHeavy: true,
      hintDone: true,
      hintWearDone: true,
      hint90Done: true,
      lastRun: { tier, mapId: 'panda', won: false, endProgress: 10, bestProgress: 42, earned: 5, clearBonus: 0, bankAfter: 1000 },
      stats: { pixelsBroken: 77, runs: 4 },
      settings: { sound: false },
    };
  }

  it('a v3 save on tier 5 mid-run → v4 tier 7 (map 3, tier 1), coins = bank + run.earned, run / best / lastRun dropped', () => {
    const p = parseSave(JSON.stringify(v3(5, 250)), undefined, 4);
    expect(p.status).toBe('ok');
    const d = p.data!;
    expect(d.v).toBe(4);
    expect(d.tier).toBe(7);
    expect(d.coins).toBe(1250); // bank 1000 + earned 250 (not the wallet)
    expect(d.run).toBeNull();
    expect(d.lastRun).toBeNull();
    expect(d.best).toBe(0);
    const h = new Game(all);
    applySave(h, parseSave(JSON.stringify(v3(5, 250))).data!);
    expect(h.tier).toBe(7);
    expect(h.mapId).toBe(MAPS[2]);
    expect(h.levelNumber).toBe(3);
    expect(h.tierInLevel).toBe(1);
    // v5: the 1250 coins became skill points (no run in progress, so a fresh run starts with fresh coins).
    expect(h.skillPoints).toBe(migrateV4(d).skillPoints);
    expect(h.skillPoints).toBeGreaterThan(0);
    expect(h.runPhase).toBe('summary');
    expect(h.lastRun).toBeNull();
    expect(h.totalBalls).toBe(0);
    expect(h.nodeLevel('power')).toBe(7);
    expect(h.nodeLevel('toughness')).toBe(2);
    expect(h.nodeLevel('recharge')).toBe(TREE_NODES.find((n) => n.id === 'recharge')!.max);
    expect(h.hintWearDone).toBe(true);
    expect(h.hint90Done).toBe(true);
    expect(h.stats.pixelsBroken).toBe(77);
    expect(h.settings.sound).toBe(false);
  });

  it('tier mapping: map m = ceil(T / 2) → (m − 1) × TIERS_PER_MAP + 1; tier 0 stays 0; between runs coins = bank', () => {
    for (const [t, want] of [
      [0, 0],
      [1, 1],
      [2, 1],
      [3, TIERS_PER_MAP + 1],
      [4, TIERS_PER_MAP + 1],
      [32, 15 * TIERS_PER_MAP + 1],
      [33, 16 * TIERS_PER_MAP + 1],
    ] as const) {
      const d = parseSave(JSON.stringify(v3(t, null)), undefined, 4).data!;
      expect(d.tier, `v3 tier ${t}`).toBe(want);
      expect(d.coins).toBe(1000);
    }
    const tut = new Game(all);
    applySave(tut, parseSave(JSON.stringify(v3(0, 3))).data!);
    expect(tut.tier).toBe(0);
    expect(tut.runPhase).toBe('playing');
    expect(tut.coins).toBe(0);
    expect(tut.skillPoints).toBe(migrateV4({ v: 4, coins: 1003, tier: 0, tree: {} }).skillPoints); // bank 1000 + earned 3, converted
    expect(tut.newBallHp).toBe(TUTORIAL_BALL_HP);
  });

  it('bad v3 fields: negative bank / earned → 0, bad tier → 0', () => {
    const o = v3(3, -5);
    o.bank = -1;
    o.tier = 'x';
    const d = parseSave(JSON.stringify(o)).data!;
    expect(d.coins).toBe(0);
    expect(d.skillPoints).toBe(0);
    expect(d.tier).toBe(0);
  });
});

describe('migration v4 → v5 (phase 3b)', () => {
  const tree = { power: 7, toughness: 2 };

  it('skill points = coins as tier-T clears worth of points; at least the cheapest buyable node; everything else kept', () => {
    // 3 clears' worth of v4 coins on tier 10 → 3 tier-10 clears of points.
    const coins = 3 * V4_COINS_PER_CLEAR_BUDGETS * budget(10);
    const d = migrateV4({ v: 4, coins, tier: 10, best: 12, tree, run: null, selected: 'basic', stats: { runs: 3 } });
    expect(d.v).toBe(5);
    expect(d.skillPoints).toBe(Math.round(3 * runPoints(10, 100, true)));
    expect(d.coins).toBe(coins);
    expect(d.tier).toBe(10);
    expect(d.best).toBe(12);
    expect(d.tree).toEqual(tree);
    // A few coins still buy one node: the cheapest the saved tree can buy next.
    const few = migrateV4({ v: 4, coins: 1, tier: 30, tree });
    let cheapest = Infinity;
    const levels = freshTreeLevels();
    levels[nodeIndex('power')] = 7;
    levels[nodeIndex('toughness')] = 2;
    for (let i = 0; i < NODE_COUNT; i++) {
      if (i !== NODE_ROOT && nodeState(levels, i, Infinity, Infinity) === 'affordable') cheapest = Math.min(cheapest, nextNodeCost(levels, i));
    }
    expect(few.skillPoints).toBe(cheapest);
    // No coins: no points.
    expect(migrateV4({ v: 4, coins: 0, tier: 5, tree }).skillPoints).toBe(0);
    expect(migrateV4({ v: 4, coins: -3, tier: 'x' }).skillPoints).toBe(0);
  });

  it('a v4 mid-run keeps its coins for that run; a v4 summary gets lastRun points fields', () => {
    const g = playedGame();
    const o = JSON.parse(saveToJson(g, 0)) as Record<string, unknown>;
    o.v = 4;
    delete o.skillPoints;
    o.coins = 4321;
    const p = parseSave(JSON.stringify(o));
    expect(p.status).toBe('ok');
    expect(p.data!.v).toBe(SAVE_VERSION);
    const h = new Game(all);
    applySave(h, p.data!);
    expect(h.runPhase).toBe('playing');
    expect(h.coins).toBe(4321);
    expect(h.skillPoints).toBe(migrateV4(o).skillPoints);
    expect(Array.from(h.tree)).toEqual(Array.from(g.tree));

    g.endRunNow();
    const q = JSON.parse(saveToJson(g, 0)) as Record<string, unknown>;
    q.v = 4;
    delete q.skillPoints;
    q.lastRun = { ...(q.lastRun as object), bankAfter: 99 };
    const k = new Game(all);
    applySave(k, parseSave(JSON.stringify(q)).data!);
    expect(k.runPhase).toBe('summary');
    expect(k.lastRun).toMatchObject({ pointsEarned: 0, pointsAfter: k.skillPoints });
  });
});

describe('save v6 → v7 (phase 4c random spawns)', () => {
  /** A v6 save as phase 4 wrote it: selected / seenHeavy, no Chance nodes, a run with Heavy and Bouncy balls. */
  function v6Save(): Record<string, unknown> {
    const g = playedGame();
    const o = JSON.parse(saveToJson(g, 0)) as Record<string, unknown>;
    o.v = 6;
    o.selected = 'heavy';
    o.seenHeavy = true;
    const tree = o.tree as Record<string, number>;
    for (const id of ['bouncyChance', 'burningChance', 'drillChance', 'splitterChance', 'seekerChance', 'midasChance', 'explosiveChance', 'heavyChance']) delete tree[id];
    return o;
  }

  it('migrateV6 drops selected / seenHeavy, sets v 7 and keeps everything else', () => {
    const o = v6Save();
    const m = migrateV6(o);
    expect(m.v).toBe(7);
    expect('selected' in m).toBe(false);
    expect('seenHeavy' in m).toBe(false);
    expect(m.tree).toEqual(o.tree);
    expect(m.run).toEqual(o.run);
    expect(m.coins).toBe(o.coins);
    expect(m.skillPoints).toBe(o.skillPoints);
  });

  it('a v6 save loads: owned Heavy kept (even below Level 9), Chance nodes 0, run balls and bought counts kept', () => {
    const o = v6Save();
    const p = parseSave(JSON.stringify(o));
    expect(p.status).toBe('ok');
    expect(p.data!.v).toBe(7);
    const h = new Game(all);
    applySave(h, p.data!);
    expect(h.runPhase).toBe('playing');
    expect(h.levelNumber).toBeLessThan(9);
    expect(h.nodeLevel('heavyUnlock')).toBe(1);
    expect(h.isClassUnlocked('heavy')).toBe(true);
    expect(h.nodeLevel('heavyChance')).toBe(0);
    expect(h.spawnChance[CLS_HEAVY]).toBeCloseTo(0.01, 12);
    expect(h.ballsAlive.heavy).toBe(1);
    expect(h.run.boughtHeavy).toBe(1);
    expect(h.run.boughtBasic).toBe(2);
    // Saving again writes v7 without the picker fields.
    const again = serializeSave(h, 0);
    expect(again.v).toBe(7);
    expect('selected' in again).toBe(false);
  });

  it('v1–v5 saves still load and end on v7', () => {
    const g = playedGame();
    for (const v of [5, 4]) {
      const o = JSON.parse(saveToJson(g, 0)) as Record<string, unknown>;
      o.v = v;
      o.selected = 'heavy';
      o.seenHeavy = true;
      if (v === 4) delete o.skillPoints;
      const p = parseSave(JSON.stringify(o));
      expect(p.status, `v${v}`).toBe('ok');
      expect(p.data!.v).toBe(7);
      expect('selected' in p.data!).toBe(false);
      const h = new Game(all);
      applySave(h, p.data!);
      expect(h.tier).toBe(g.tier);
    }
    for (const v of [1, 2, 3]) {
      const p = parseSave(JSON.stringify({ v, savedAt: 0, tree: { power: 3 }, selected: 'heavy', seenHeavy: true, stats: {}, settings: {} }));
      expect(p.status, `v${v}`).toBe('ok');
      expect(p.data!.v).toBe(7);
      const h = new Game(all);
      applySave(h, p.data!);
      expect(h.nodeLevel('power')).toBe(3);
    }
  });
});
