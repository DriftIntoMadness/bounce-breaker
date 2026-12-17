import { describe, expect, it, vi } from 'vitest';
import { MAX_BALLS, TREE_NODES } from '../config/balance';
import { CLS_BASIC, CLS_HEAVY } from './economy';
import { Game } from './game';
import { loadLevelPictures } from './levels';
import {
  applySave,
  loadGame,
  LocalSaveStore,
  MemorySaveStore,
  type Migrations,
  parseSave,
  roundHp,
  SAVE_KEY,
  saveToJson,
  serializeSave,
  type StorageLike,
} from './save';

const all = loadLevelPictures();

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

/** A game mid-run on tier 3 (Flower): tree levels, bank, balls of both classes with some wear, damaged pixels. */
function playedGame(): Game {
  const g = new Game(all);
  g.setTier(3);
  g.endRunNow();
  g.bank = 1e6;
  for (let i = 0; i < 5; i++) g.buyNode('power');
  for (const id of ['heavyUnlock', 'speed', 'coinValue', 'toughness', 'bombUnlock']) expect(g.buyNode(id)).toBe(true);
  g.bank = 1234.5;
  g.startRun();
  g.wallet = 1e6;
  for (let i = 0; i < 3; i++) g.summon();
  g.select('heavy');
  g.summon();
  for (let i = 0; i < 1200; i++) g.step();
  return g;
}

describe('save v3 format (phase 2c criterion 28)', () => {
  it('serializes every field of version 3', () => {
    const g = playedGame();
    expect(g.runPhase).toBe('playing');
    const s = serializeSave(g, 1234);
    expect(s.v).toBe(3);
    expect(s.savedAt).toBe(1234);
    expect(s.bank).toBe(1234.5);
    expect(s.tier).toBe(3);
    expect(s.tree.power).toBe(5);
    expect(s.tree.toughness).toBe(1);
    expect(Object.keys(s.tree)).toHaveLength(TREE_NODES.length - 1);
    expect(s.run).not.toBeNull();
    const r = s.run!;
    expect(r.mapId).toBe('flower');
    expect(r.tier).toBe(3);
    expect(r.hp).toHaveLength(g.board.width * g.board.height);
    expect(r.balls.length).toBe(g.totalBalls);
    expect(r.balls.some(([c]) => c === CLS_HEAVY)).toBe(true);
    expect(r.freeLeft).toBe(0);
    expect(r.boughtBasic).toBe(2);
    expect(r.boughtHeavy).toBe(1);
    expect(r.earned).toBe(g.run.earned);
    expect(s.selected).toBe('heavy');
    expect(s.stats.runs).toBe(1);
    expect(s.stats.runsFailed).toBe(1);
    expect(s.hintWearDone).toBe(false);
    expect(s.settings).toEqual({ sound: true });
    expect(JSON.parse(saveToJson(g, 5)).v).toBe(3);
  });

  it('a save made between runs has run null', () => {
    const g = playedGame();
    g.endRunNow();
    expect(serializeSave(g, 0).run).toBeNull();
  });

  it('a run saved during its banner is saved as finished (win: tier + 1, bank + earned; fail: best kept)', () => {
    const g = new Game(all);
    g.setTier(5);
    g.bank = 10;
    for (let i = 0; i < g.board.hp.length; i++) if (g.board.hp[i]! > 0) g.hitCell(i, 1e15);
    expect(g.runPhase).toBe('won-banner');
    const s = serializeSave(g, 0);
    expect(s.run).toBeNull();
    expect(s.tier).toBe(6);
    expect(s.bank).toBeCloseTo(10 + g.run.earned, 6);
    expect(s.best).toBe(0);
    const h = new Game(all);
    applySave(h, JSON.parse(JSON.stringify(s)));
    expect(h.tier).toBe(6);
    expect(h.runPhase).toBe('summary');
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

describe('save v3 round trip', () => {
  it('restores bank, tier, best, tree, run (wallet, earned, prices, pixel HP, balls with HP left), stats, hints', async () => {
    const g = playedGame();
    g.bestProgress = 37;
    g.markHint('wear');
    const store = new MemorySaveStore();
    await store.save(saveToJson(g, 0));
    const h = new Game(all);
    expect(await loadGame(store, h)).toBe('ok');
    expect(h.bank).toBe(g.bank);
    expect(h.tier).toBe(3);
    expect(h.mapId).toBe('flower');
    expect(h.bestProgress).toBe(37);
    expect(h.runPhase).toBe('playing');
    expect(Array.from(h.tree)).toEqual(Array.from(g.tree));
    expect(h.wallet).toBe(g.wallet);
    expect(h.run.earned).toBe(g.run.earned);
    expect(h.nextPrice('basic')).toBe(g.nextPrice('basic'));
    expect(h.nextPrice('heavy')).toBe(g.nextPrice('heavy'));
    expect(Array.from(h.board.hp)).toEqual(Array.from(g.board.hp, (v, i) => Math.min(roundHp(v), g.board.maxHp[i]!)));
    expect(h.pixelsLeft).toBe(g.pixelsLeft);
    expect(h.ballsAlive).toEqual(g.ballsAlive);
    expect(h.ballHpLeft()).toEqual(g.ballHpLeft().map((v) => Math.max(1, Math.round(v))));
    // Balls regroup at the start cell.
    for (let i = 0; i < h.balls.count; i++) expect(h.balls.x[i]).toBe(h.board.startX);
    expect(h.stats).toEqual(g.stats);
    expect(h.hintWearDone).toBe(true);
    expect(h.hint90Done).toBe(false);
    expect(h.selected).toBe('heavy');
  });

  it('a save between runs on tier ≥ 1 loads on the summary; tier 0 with run null starts the tutorial run', () => {
    const g = playedGame();
    g.endRunNow();
    const h = new Game(all);
    applySave(h, JSON.parse(saveToJson(g, 0)));
    expect(h.runPhase).toBe('summary');
    expect(h.tier).toBe(3);
    const t = new Game(all);
    applySave(t, { v: 3, tier: 0, run: null, bank: 5 });
    expect(t.runPhase).toBe('playing');
    expect(t.mapId).toBe('p0');
    expect(t.bank).toBe(5);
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

  it('a run whose tier, map or hp length does not match is dropped, the bank kept', () => {
    for (const mut of [
      (_o: Record<string, unknown>, r: Record<string, unknown>) => (r.tier = 4),
      (_o: Record<string, unknown>, r: Record<string, unknown>) => (r.mapId = 'nope'),
      (_o: Record<string, unknown>, r: Record<string, unknown>) => (r.mapId = 'p1'),
      (_o: Record<string, unknown>, r: Record<string, unknown>) => ((r.hp as number[]).length = 5),
    ]) {
      const h = runSave(mut);
      expect(h.runPhase).toBe('summary');
      expect(h.bank).toBe(1234.5);
      expect(h.tier).toBe(3);
      expect(h.totalBalls).toBe(0);
    }
  });

  it('bad tier → 0; ball HP clamped to 1..ballHp; more than 300 balls → first 300; bad numbers → 0', () => {
    const bad = new Game(all);
    applySave(bad, { v: 3, tier: -2, bank: 'x', tree: { power: 9999, nope: 3 } });
    expect(bad.tier).toBe(0);
    expect(bad.bank).toBe(0);
    expect(bad.nodeLevel('power')).toBe(200);
    const h = runSave((_o, r) => {
      const balls: Array<[number, number]> = [];
      for (let i = 0; i < 400; i++) balls.push([CLS_BASIC, i === 0 ? -5 : i === 1 ? 1e9 : 10]);
      r.balls = balls;
    });
    expect(h.totalBalls).toBe(MAX_BALLS);
    expect(h.balls.hp[0]).toBe(1);
    expect(h.balls.hp[1]).toBe(h.derived.ballHp);
  });

  it('missing key → fresh game; not JSON → corrupt with backup; v 99 → too new with backup', async () => {
    const h = new Game(all);
    h.wallet = 5;
    expect(await loadGame(new MemorySaveStore(), h)).toBe('missing');
    expect(h.wallet).toBe(0);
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

describe('migration v1/v2 → v3 (criterion 28)', () => {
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
    expect(h.bank).toBe(0);
    expect(h.tier).toBe(0);
    expect(h.mapId).toBe('p0');
    expect(h.runPhase).toBe('playing');
    expect(h.wallet).toBe(0);
    expect(h.totalBalls).toBe(0);
    expect(h.stats.pixelsBroken).toBe(10);
    expect(h.stats.ballsBroken).toBe(0);
    expect(h.stats.runs).toBe(0);
    expect(h.settings.sound).toBe(false);
    expect(h.seenHeavy).toBe(true);
    expect(h.hintWearDone).toBe(false);
    expect(h.hint90Done).toBe(false);
  });

  it('a v1 save chains through v2 to v3 the same way', () => {
    const v1 = { ...v2, v: 1, level: undefined };
    const p = parseSave(JSON.stringify(v1));
    expect(p.status).toBe('ok');
    expect(p.data!.v).toBe(3);
    const h = new Game(all);
    applySave(h, p.data!);
    expect(h.nodeLevel('power')).toBe(200);
    expect(h.tier).toBe(0);
    expect(h.bank).toBe(0);
  });

  it('migration helpers: a future v4, a missing migration, a non-increasing one', () => {
    const v4: Migrations = { 3: (o) => ({ ...o, v: 4, renamedBank: o.bank }) };
    const raw = saveToJson(playedGame(), 0);
    const p = parseSave(raw, v4, 4);
    expect(p.status).toBe('ok');
    expect(p.data!.renamedBank).toBe(1234.5);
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
    w.setTier(2);
    for (let i = 0; i < w.board.hp.length; i++) if (w.board.hp[i]! > 0) w.hitCell(i, 1e15);
    const s = serializeSave(w, 0);
    expect(s.lastRun).toMatchObject({ tier: 2, won: true, bankAfter: s.bank });
    const o = new Game(all);
    applySave(o, { v: 3, tier: 4, run: null });
    expect(o.lastRun).toBeNull();
    applySave(o, { v: 3, tier: 4, run: null, lastRun: { tier: 'x' } });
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
