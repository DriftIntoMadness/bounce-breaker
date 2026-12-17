import { describe, expect, it, vi } from 'vitest';
import { LEVELS } from '../config/balance';
import { picture1 } from '../levels/picture1';
import { makeDirection, regroupDirection } from './direction';
import { tierHpMult } from './economy';
import { Game } from './game';
import { loadLevelPictures } from './levels';
import { loadPicture } from './picture';
import {
  applySave,
  loadGame,
  LocalSaveStore,
  MemorySaveStore,
  type Migrations,
  parseSave,
  SAVE_KEY,
  saveToJson,
  serializeSave,
  type StorageLike,
} from './save';

const pic1 = loadPicture(picture1);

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

/** A game with some progress: balls of both classes, tree levels, damaged pixels, stats. */
function playedGame(): Game {
  const g = new Game(pic1);
  g.summon();
  g.coins = 1e6;
  g.buyNode('power');
  g.buyNode('heavyUnlock');
  g.buyNode('speed');
  g.buyNode('coinValue');
  g.select('heavy');
  g.summon();
  g.select('basic');
  g.summon();
  for (let i = 0; i < 1200; i++) g.step();
  g.select('heavy');
  return g;
}

describe('save format (criterion 26)', () => {
  it('serializes every field of version 2', () => {
    const g = playedGame();
    const s = serializeSave(g, 1766000000000);
    expect(s.v).toBe(2);
    expect(s.level).toBe(0);
    expect(s.bomb).toEqual({ cooldown: 0 });
    expect(s.savedAt).toBe(1766000000000);
    expect(s.coins).toBe(g.coins);
    expect(s.picture.id).toBe('p1');
    expect(s.picture.tier).toBe(1);
    expect(s.picture.hp).toHaveLength(28 * 36);
    expect(s.balls).toEqual({ basic: 2, heavy: 1 });
    expect(s.selected).toBe('heavy');
    expect(s.seenHeavy).toBe(true);
    expect(s.hintDone).toBe(true);
    expect(s.tree).toEqual({
      power: 1,
      heavyUnlock: 1,
      heavyImpact: 0,
      speed: 1,
      coinValue: 1,
      bulk: 0,
      bombUnlock: 0,
      blastPower: 0,
      blastRadius: 0,
      recharge: 0,
    });
    expect(Object.keys(s.stats).sort()).toEqual(
      ['ballsBought', 'bombsLaunched', 'coinsEarned', 'picturesCleared', 'pixelsBroken', 'playSeconds', 'taps'].sort(),
    );
    expect(s.stats.ballsBought).toBe(3);
    expect(s.stats.taps).toBe(3);
    expect(s.settings).toEqual({ sound: true });
    expect(JSON.parse(saveToJson(g, 1))).toEqual({ ...s, savedAt: 1 });
  });

  it('LocalSaveStore uses only the namespaced key (plus backups)', async () => {
    const st = new FakeStorage();
    const store = new LocalSaveStore(st);
    expect(await store.load()).toBeNull();
    await store.save('{"v":1}');
    expect([...st.map.keys()]).toEqual([SAVE_KEY]);
    expect(SAVE_KEY).toBe('bounce-breaker:save');
    expect(await store.load()).toBe('{"v":1}');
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

describe('save round trip (criterion 27)', () => {
  it('restores coins, balls, selection, tree, tier, stats and every pixel HP; balls regroup', async () => {
    const g = playedGame();
    const store = new MemorySaveStore();
    await store.save(saveToJson(g, 123));

    const h = new Game(pic1);
    expect(await loadGame(store, h)).toBe('ok');
    expect(h.coins).toBe(g.coins);
    expect(Array.from(h.owned)).toEqual(Array.from(g.owned));
    expect(h.selected).toBe('heavy');
    expect(h.seenHeavy).toBe(true);
    expect(h.hintDone).toBe(true);
    expect(Array.from(h.tree)).toEqual(Array.from(g.tree));
    expect(h.derived).toEqual(g.derived);
    expect(h.tier).toBe(g.tier);
    expect(h.stats).toEqual(g.stats);
    expect(h.pixelsLeft).toBe(g.pixelsLeft);
    for (let r = 0; r < 36; r++) for (let c = 0; c < 28; c++) expect(h.pixelHp(c, r)).toBe(g.pixelHp(c, r));

    const d = makeDirection();
    for (let i = 0; i < h.balls.count; i++) {
      expect(h.balls.x[i]).toBe(h.board.startX);
      expect(h.balls.y[i]).toBe(h.board.startY);
      regroupDirection(i, d);
      expect(h.balls.angle[i]).toBeCloseTo(d.angleDeg, 12);
      expect(h.balls.sx[i]).toBe(d.sx);
      expect(h.balls.sy[i]).toBe(d.sy);
    }
  });

  it('a save with 0 pixels left is rebuilt one tier higher on load', () => {
    const g = new Game(pic1);
    g.summon();
    const s = serializeSave(g, 0);
    s.picture.tier = 3;
    s.picture.hp = s.picture.hp.map(() => 0);
    const h = new Game(pic1);
    applySave(h, s as unknown as Record<string, unknown>);
    expect(h.tier).toBe(4);
    expect(h.pixelsLeft).toBe(h.pixelsTotal);
    expect(h.bannerVisible).toBe(false);
  });
});

describe('loading rules (criterion 29)', () => {
  it('missing key → fresh game', async () => {
    const h = new Game(pic1);
    h.coins = 5;
    expect(await loadGame(new MemorySaveStore(), h)).toBe('missing');
    expect(h.coins).toBe(0);
  });

  it('not JSON → fresh, raw copied to -corrupt, no exception', async () => {
    const store = new MemorySaveStore();
    await store.save('not json');
    const h = new Game(pic1);
    expect(await loadGame(store, h)).toBe('corrupt');
    expect(store.items.get('bounce-breaker:save-corrupt')).toBe('not json');
    expect(h.coins).toBe(0);
    expect(h.totalBalls).toBe(0);
  });

  it('JSON without a number v → corrupt', () => {
    for (const raw of ['[]', '42', 'null', '{"coins":5}', '{"v":"1"}', '{"v":0}']) {
      expect(parseSave(raw)).toEqual({ status: 'corrupt', data: null, backupSuffix: 'corrupt' });
    }
  });

  it('v = 99 → fresh, raw copied to -backup-v99', async () => {
    const store = new MemorySaveStore();
    const raw = '{"v":99,"coins":1e9}';
    await store.save(raw);
    const h = new Game(pic1);
    expect(await loadGame(store, h)).toBe('too-new');
    expect(store.items.get('bounce-breaker:save-backup-v99')).toBe(raw);
    expect(h.coins).toBe(0);
  });

  it('wrong-length hp keeps coins, balls and tree and rebuilds the picture at the saved tier', async () => {
    const g = playedGame();
    const s = serializeSave(g, 0);
    s.picture.tier = 3;
    s.picture.hp = s.picture.hp.slice(0, 100);
    const store = new MemorySaveStore();
    await store.save(JSON.stringify(s));
    const h = new Game(pic1);
    expect(await loadGame(store, h)).toBe('ok');
    expect(h.coins).toBe(g.coins);
    expect(Array.from(h.owned)).toEqual(Array.from(g.owned));
    expect(Array.from(h.tree)).toEqual(Array.from(g.tree));
    expect(h.tier).toBe(3);
    expect(h.pixelsLeft).toBe(h.pixelsTotal);
    expect(tierHpMult(3)).toBeGreaterThan(tierHpMult(1));
    for (let i = 0; i < h.board.hp.length; i++) expect(h.board.hp[i]).toBe(pic1.baseHp[i]! * tierHpMult(3));
  });

  it('unknown picture id → picture rebuilt at the saved tier', () => {
    const s = serializeSave(playedGame(), 0);
    s.picture.id = 'p99';
    s.picture.tier = 2;
    const h = new Game(pic1);
    applySave(h, s as unknown as Record<string, unknown>);
    expect(h.tier).toBe(2);
    expect(h.pixelsLeft).toBe(h.pixelsTotal);
  });

  it('cleans bad values: unknown tree ids, levels clamped, balls ≤ 300, bad coins → 0, missing fields → defaults', () => {
    const h = new Game(pic1);
    applySave(h, {
      v: 1,
      coins: -5,
      tree: { power: 1e9, speed: -3, bulk: 2.7, wings: 4, root: 0 },
      balls: { basic: 250, heavy: 250 },
      selected: 'heavy',
      stats: { taps: 'x', pixelsBroken: 12 },
    });
    expect(h.coins).toBe(0);
    expect(h.nodeLevel('power')).toBe(100);
    expect(h.nodeLevel('speed')).toBe(0);
    expect(h.nodeLevel('bulk')).toBe(2);
    expect(h.nodeLevel('root')).toBe(1);
    expect(h.totalBalls).toBe(300);
    expect(h.owned[0]).toBe(250);
    expect(h.owned[1]).toBe(50);
    expect(h.selected).toBe('basic'); // heavy is locked
    expect(h.stats.taps).toBe(0);
    expect(h.stats.pixelsBroken).toBe(12);
    expect(h.tier).toBe(1);
    expect(h.pixelsLeft).toBe(h.pixelsTotal);

    for (const coins of [NaN, Infinity, '7', null]) {
      applySave(h, { v: 1, coins });
      expect(h.coins).toBe(0);
    }
  });

  it('clamps hp values to 0..max HP and keeps empty cells empty', () => {
    const s = serializeSave(new Game(pic1), 0);
    const startIdx = pic1.startRow * 28 + pic1.startCol;
    const pixelIdx = pic1.baseHp.findIndex((v) => v > 0);
    s.picture.hp[startIdx] = 50;
    s.picture.hp[pixelIdx] = 1e9;
    const h = new Game(pic1);
    applySave(h, s as unknown as Record<string, unknown>);
    expect(h.board.hp[startIdx]).toBe(0);
    expect(h.board.hp[pixelIdx]).toBe(pic1.baseHp[pixelIdx]);
  });
});

describe('applySave failure keeps the raw save', () => {
  it('copies the raw string to -corrupt before resetting, so the next autosave cannot destroy the only copy', async () => {
    const raw = saveToJson(playedGame(), 0);
    const order: string[] = [];
    class LoggingStore extends MemorySaveStore {
      override async backup(suffix: string, r: string): Promise<void> {
        order.push(`backup-${suffix}`);
        await super.backup(suffix, r);
      }
    }
    const store = new LoggingStore();
    await store.save(raw);
    const h = new Game(pic1);
    vi.spyOn(h, 'setBallCounts').mockImplementation(() => {
      throw new Error('boom');
    });
    const reset = h.reset.bind(h);
    vi.spyOn(h, 'reset').mockImplementation(() => {
      order.push('reset');
      reset();
    });
    expect(await loadGame(store, h)).toBe('corrupt');
    expect(store.items.get('bounce-breaker:save-corrupt')).toBe(raw);
    expect(store.items.get(SAVE_KEY)).toBe(raw); // main key untouched by loading
    // applySave's own reset, then the backup, then the fresh-start reset.
    expect(order).toEqual(['reset', 'backup-corrupt', 'reset']);
    expect(h.coins).toBe(0);
    expect(h.totalBalls).toBe(0);
  });

  it('still starts fresh when the backup itself fails', async () => {
    const store = new MemorySaveStore();
    await store.save(saveToJson(playedGame(), 0));
    store.backup = () => Promise.reject(new Error('quota'));
    const h = new Game(pic1);
    vi.spyOn(h, 'setBallCounts').mockImplementation(() => {
      throw new Error('boom');
    });
    expect(await loadGame(store, h)).toBe('corrupt');
    expect(h.coins).toBe(0);
  });
});

describe('migrations', () => {
  const v3Migrations: Migrations = {
    1: (o) => ({ ...o, v: 2 }),
    2: (o) => ({ ...o, v: 3, renamedCoins: o.coins }),
  };

  it('pattern for a future format change: a v2 save is migrated to v3', () => {
    const raw = saveToJson(playedGame(), 0);
    const p = parseSave(raw, v3Migrations, 3);
    expect(p.status).toBe('ok');
    expect(p.backupSuffix).toBeNull();
    expect(p.data!.v).toBe(3);
    expect(p.data!.renamedCoins).toBe(JSON.parse(raw).coins);
    expect(parseSave('{"v":3,"x":1}', v3Migrations, 3).data).toEqual({ v: 3, x: 1 });
    expect(parseSave('{"v":4}', v3Migrations, 3).status).toBe('too-new');
  });

  it('a missing migration is corrupt', () => {
    expect(parseSave('{"v":1}', {}, 2)).toEqual({ status: 'corrupt', data: null, backupSuffix: 'corrupt' });
  });

  it('a migration that does not increase v is corrupt instead of looping forever', () => {
    const bad: Migrations[] = [
      { 1: (o) => o },
      { 1: (o) => ({ ...o, v: 0 }) },
      { 1: (o) => ({ ...o, v: '2' }) },
      { 1: (o) => ({ ...o, v: 1.5 }) },
      { 1: (o) => ({ ...o, v: 5 }) }, // past the current version
      { 1: () => null as unknown as Record<string, unknown> },
      {
        1: () => {
          throw new Error('bad');
        },
      },
    ];
    for (const m of bad) {
      expect(parseSave('{"v":1}', m, 2)).toEqual({ status: 'corrupt', data: null, backupSuffix: 'corrupt' });
    }
  });

  it('chains several migrations in order', () => {
    const chain: Migrations = {
      1: (o) => ({ ...o, v: 2, a: 1 }),
      2: (o) => ({ ...o, v: 3, b: (o.a as number) + 1 }),
    };
    expect(parseSave('{"v":1}', chain, 3).data).toEqual({ v: 3, a: 1, b: 2 });
  });
});

// ------------------------------------------------------------ phase 2b: levels, v1 → v2 (criterion 21)

const allLevels = (): Game => new Game(loadLevelPictures());
const LAST = LEVELS.length - 1;
const GIFT = LEVELS.findIndex((l) => l.id === 'p1');

/** A v1 save as phase 2 wrote it (gift picture). */
function v1Save(tier: number, hpOf: (max: number, i: number) => number): Record<string, unknown> {
  const pic = loadPicture(picture1);
  const mult = tierHpMult(tier);
  return {
    v: 1,
    savedAt: 5,
    coins: 1234.5,
    picture: { id: 'p1', tier, hp: Array.from(pic.baseHp, (b, i) => hpOf(b * mult, i)) },
    balls: { basic: 17, heavy: 2 },
    selected: 'heavy',
    seenHeavy: true,
    hintDone: true,
    tree: { power: 3, heavyUnlock: 1, heavyImpact: 2, speed: 1, coinValue: 1, bulk: 0 },
    stats: { pixelsBroken: 900, coinsEarned: 5000, picturesCleared: 2, ballsBought: 19, taps: 40, playSeconds: 600 },
    settings: {},
  };
}

describe('save v2 and the v1 migration (criterion 21)', () => {
  it('a v1 save on p1 loads on the gift level with the same HP, coins, balls, tree, stats; Sound on; bomb cooldown 0', async () => {
    // Tier 1: the gift is no longer the last level, so it is only played at tier 1.
    const raw = v1Save(1, (max, i) => (i % 3 === 0 ? 0 : max / 2));
    const store = new MemorySaveStore();
    await store.save(JSON.stringify(raw));
    const g = allLevels();
    expect(await loadGame(store, g)).toBe('ok');
    expect(g.level).toBe(GIFT);
    expect(g.levelId).toBe('p1');
    expect(g.tier).toBe(1);
    expect(Array.from(g.board.hp)).toEqual((raw.picture as { hp: number[] }).hp);
    expect(g.coins).toBe(1234.5);
    expect(g.owned[0]).toBe(17);
    expect(g.owned[1]).toBe(2);
    expect(g.selected).toBe('heavy');
    expect(g.nodeLevel('power')).toBe(3);
    expect(g.nodeLevel('heavyImpact')).toBe(2);
    expect(g.nodeLevel('bombUnlock')).toBe(0);
    expect(g.stats.picturesCleared).toBe(2);
    expect(g.stats.bombsLaunched).toBe(0);
    expect(g.stats.playSeconds).toBe(600);
    expect(g.settings.sound).toBe(true);
    expect(g.bomb.cooldown).toBe(0);
    expect(g.hintDone).toBe(true);
    // The next write is v2.
    const out = serializeSave(g, 1);
    expect(out.v).toBe(2);
    expect(out.level).toBe(GIFT);
  });

  it('a v1 save with 0 pixels left moves on to the level after the gift; a higher v1 tier is not carried to a non-last level', async () => {
    const store = new MemorySaveStore();
    await store.save(JSON.stringify(v1Save(3, () => 0)));
    const g = allLevels();
    await loadGame(store, g);
    expect(g.level).toBe(GIFT + 1);
    expect(g.tier).toBe(1);
    expect(g.pixelsLeft).toBe(g.pixelsTotal);
    // A v1 save at tier 3 (HP above the tier-1 max) loads cleanly at tier 1, HP clamped.
    const store3 = new MemorySaveStore();
    await store3.save(JSON.stringify(v1Save(3, (max) => max)));
    const h = allLevels();
    expect(await loadGame(store3, h)).toBe('ok');
    expect(h.level).toBe(GIFT);
    expect(h.tier).toBe(1);
    expect(h.pixelsLeft).toBe(h.pixelsTotal);
    for (let i = 0; i < h.board.hp.length; i++) expect(h.board.hp[i]).toBeLessThanOrEqual(h.board.maxHp[i]!);
  });

  it('a v2 save with level 99 is clamped to the last level; bad levels → 0', () => {
    const g = allLevels();
    g.setLevel(LAST);
    const s = serializeSave(g, 0) as unknown as Record<string, unknown>;
    s.level = 99;
    const h = allLevels();
    applySave(h, s);
    expect(h.level).toBe(LAST);
    expect(h.levelId).toBe(LEVELS[LAST]!.id);
    for (const bad of [undefined, 'x', -3]) {
      applySave(h, { ...s, level: bad });
      expect(h.level).toBe(0);
    }
  });

  it('a v2 save whose picture does not match its level rebuilds that level at tier 1 (levels 0–1)', () => {
    const g = allLevels();
    g.setLevel(LAST);
    g.setTier(3);
    const s = serializeSave(g, 0) as unknown as Record<string, unknown>;
    for (const level of [0, 1]) {
      const h = allLevels();
      applySave(h, { ...s, level });
      expect(h.level).toBe(level);
      expect(h.levelId).toBe(LEVELS[level]!.id);
      expect(h.tier).toBe(1);
      expect(h.pixelsLeft).toBe(h.pixelsTotal);
      expect(h.coins).toBe(g.coins);
    }
  });

  it('round trip mid level 1 keeps level, tier, HP, bomb cooldown and Sound; v 99 is backed up', async () => {
    const g = allLevels();
    g.setLevel(1);
    g.tree[1] = 1; // power
    g.coins = 1e6;
    expect(g.buyNode('bombUnlock')).toBe('bought');
    g.setBallCounts(20, 0);
    for (let i = 0; i < 600; i++) g.step();
    g.launchBomb();
    for (let i = 0; i < 2000 && g.bomb.active; i++) g.step();
    expect(g.bomb.cooldown).toBeGreaterThan(0);
    g.settings.sound = false;
    const store = new MemorySaveStore();
    await store.save(saveToJson(g, 0));
    const h = allLevels();
    await loadGame(store, h);
    expect(h.level).toBe(1);
    expect(Array.from(h.board.hp)).toEqual(Array.from(g.board.hp));
    expect(h.bomb.cooldown).toBeCloseTo(g.bomb.cooldown, 9);
    expect(h.bombState).toBe('cooling');
    expect(h.settings.sound).toBe(false);
    h.reset();
    expect(h.settings.sound).toBe(false); // Reset progress keeps the Sound setting
    expect(h.level).toBe(0);

    const store2 = new MemorySaveStore();
    await store2.save('{"v":99}');
    expect(await loadGame(store2, allLevels())).toBe('too-new');
    expect(store2.items.get(`${SAVE_KEY}-backup-v99`)).toBe('{"v":99}');
  });

  it('a bomb in flight is saved as ready', () => {
    const g = allLevels();
    g.tree[1] = 1;
    g.coins = 1e6;
    g.buyNode('bombUnlock');
    expect(g.launchBomb()).toBe('launched');
    const s = serializeSave(g, 0);
    expect(s.bomb.cooldown).toBe(0);
  });
});
