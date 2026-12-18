import { describe, expect, it } from 'vitest';
import { ACHIEVEMENT_BOX, SKIN_CLASSES } from '../config/skins';
import { C_BOSSES, C_CRITS, C_PIXELS, C_PIXELS_BY_CLASS, C_RUNS_FAILED, C_SUMMONS_BY_CLASS } from './skinCounters';
import { SkinAccount } from './skinAccount';
import {
  MAX_SAVED_BOXES,
  applySkinSave,
  bossesBeforeTier,
  initFromOldSaves,
  loadSkinAccount,
  MemorySkinStore,
  serializeSkinAccount,
  SKIN_SAVE_VERSION,
} from './skinSave';
import { fakeAccount, fakeCatalog, fakeId } from './skinTesting';

const cat = fakeCatalog();
const unlockedAll = (): boolean => true;

function roundTrip(acc: SkinAccount): SkinAccount {
  const store = new MemorySkinStore();
  store.save(serializeSkinAccount(acc));
  const back = new SkinAccount(cat, acc.isUnlocked, 0);
  expect(applySkinSave(back, store.load())).toBe(true);
  return back;
}

describe('save round trip (D6 #8, #20)', () => {
  it('every field survives save → load', () => {
    const acc = fakeAccount(['bouncy', 'drill'], 1234);
    acc.grantTutorialBox();
    acc.skins.boxes += 5;
    acc.openBox(4);
    acc.openBox(4);
    acc.skins.shards = 5;
    acc.counters[C_CRITS] = 17;
    acc.counters[C_PIXELS] = 1500;
    acc.counters[C_PIXELS_BY_CLASS + 2] = 33;
    acc.counters[C_SUMMONS_BY_CLASS + 8] = 4;
    acc.counters[C_RUNS_FAILED] = 2;
    acc.check();
    const first = [...acc.skins.owned][0]!;
    expect(acc.equip(cat.skinClass(first)!, first)).toBe(true);
    const back = roundTrip(acc);
    expect(serializeSkinAccount(back)).toEqual(serializeSkinAccount(acc));
    expect(back.boxes).toBe(acc.boxes);
    expect([...back.skins.owned]).toEqual([...acc.skins.owned]);
    expect(Array.from(back.ach.unlocked)).toEqual(Array.from(acc.ach.unlocked));
  });

  it('reload never rerolls: the next box is the same with or without a save/load in between', () => {
    const a = fakeAccount(['bouncy', 'burning', 'drill'], 55);
    a.skins.boxes = 10;
    for (let k = 0; k < 4; k++) a.openBox(10);
    const b = roundTrip(a);
    const c = roundTrip(b); // re-applying the same save
    const ra = a.openBox(10);
    expect(ra).not.toBeNull();
    expect(b.openBox(10)).toEqual(ra);
    expect(c.openBox(10)).toEqual(ra);
    expect([...b.skins.owned]).toEqual([...a.skins.owned]);
  });

  it('boxes = 3 still shows 3 after reload', () => {
    const acc = fakeAccount();
    acc.skins.boxes = 3;
    expect(roundTrip(acc).boxes).toBe(3);
  });

  it('corrupted values follow D5', () => {
    const acc = new SkinAccount(cat, unlockedAll, 0);
    const ok = applySkinSave(acc, {
      v: SKIN_SAVE_VERSION,
      skins: {
        boxSeed: 'x',
        boxes: -4,
        shards: 99,
        tutorialBoxGiven: true,
        tutorialBoxPending: 'yes',
        boxesOpened: Infinity,
        owned: [fakeId('basic', 'rare', 0), 'unknown_skin', 42, 'default', 'heavy.ach-titan'],
        equipped: { basic: 'unknown_skin', bouncy: fakeId('basic', 'rare', 0), heavy: 'heavy.ach-titan', drill: 7 },
        pity: { sinceRare: 50, sinceEpic: -1, sinceLegendary: NaN },
      },
      achievements: {
        unlocked: ['pixels_1k', 'nope'],
        crits: -3,
        bossesBeaten: '2',
        minis: 12.7,
        pixelsBroken: 2000,
        pixelsByClass: { basic: 5, bogus: 9, bouncy: -1 },
        summonsByClass: null,
      },
    });
    expect(ok).toBe(true);
    const s = acc.skins;
    expect(s.boxSeed).toBe(0);
    expect(s.boxes).toBe(0);
    expect(s.shards).toBe(7);
    expect(s.tutorialBoxPending).toBe(false);
    expect(s.boxesOpened).toBe(0);
    expect([...s.owned].sort()).toEqual([fakeId('basic', 'rare', 0), 'basic.ach-first-cracks', 'heavy.ach-titan'].sort());
    expect(s.equipped.basic).toBe('default');
    expect(s.equipped.bouncy).toBe('default'); // owned, but another class
    expect(s.equipped.heavy).toBe('heavy.ach-titan');
    expect(s.equipped.drill).toBe('default');
    expect(s.pity).toEqual({ sinceRare: 3, sinceEpic: 0, sinceLegendary: 0 });
    expect(acc.ach.isUnlocked('pixels_1k')).toBe(true);
    expect(acc.ach.events).toBe(0);
    expect(acc.counters[C_CRITS]).toBe(0);
    expect(acc.counters[C_BOSSES]).toBe(0);
    expect(acc.counters[C_PIXELS]).toBe(2000);
    expect(acc.counters[C_PIXELS_BY_CLASS + SKIN_CLASSES.indexOf('basic')]).toBe(5);
    expect(acc.counters[C_PIXELS_BY_CLASS + SKIN_CLASSES.indexOf('bouncy')]).toBe(0);
  });

  it('waiting boxes are clamped to MAX_SAVED_BOXES on load (D5); a normal count is kept', () => {
    for (const [stored, want] of [
      [1e12, MAX_SAVED_BOXES],
      [MAX_SAVED_BOXES + 1, MAX_SAVED_BOXES],
      [MAX_SAVED_BOXES, MAX_SAVED_BOXES],
      [12, 12],
      [Number.MAX_VALUE, MAX_SAVED_BOXES],
    ] as const) {
      const acc = new SkinAccount(cat, unlockedAll, 0);
      expect(applySkinSave(acc, { v: SKIN_SAVE_VERSION, skins: { boxes: stored } })).toBe(true);
      expect(acc.skins.boxes).toBe(want);
    }
    expect(MAX_SAVED_BOXES).toBe(999);
  });

  it('missing or foreign data is not a skins section (caller migrates)', () => {
    const acc = fakeAccount();
    for (const raw of [null, undefined, 5, 'x', [], {}, { v: 99, skins: {} }, { v: 1 }]) expect(applySkinSave(acc, raw)).toBe(false);
  });
});

describe('migration from old slot saves (D6 #16, Lead update)', () => {
  it('tier 13, runsFailed 2, pixelsBroken 30,000 → 4 boxes, bossesBeaten 1; first check unlocks 4 achievements', () => {
    const store = new MemorySkinStore();
    const acc = loadSkinAccount(store, cat, () => false, 9, () => [{ tier: 13, pixelsBroken: 30_000, bombsLaunched: 0, runsFailed: 2 }]);
    expect(acc.skins.tutorialBoxGiven && acc.skins.tutorialBoxPending).toBe(true);
    expect(acc.counters[C_BOSSES]).toBe(1);
    for (const id of ['pixels_1k', 'first_fail', 'first_boss', 'pixels_25k']) expect(acc.ach.isUnlocked(id)).toBe(true);
    expect(acc.ach.events).toBe(4);
    for (const id of ['basic.ach-first-cracks', 'basic.ach-band-aid', 'bouncy.ach-champion', 'drill.ach-wrecking']) {
      expect(acc.skins.owned.has(id)).toBe(true);
    }
    // 1 tutorial + min(3, 4) back-pay = 4, plus one box per achievement unlocked by the first check.
    expect(acc.boxes).toBe(4 + 4 * ACHIEVEMENT_BOX);
    expect(acc.shards).toBe(0); // no shard back-pay
    // Saved right away: a reload neither migrates again nor re-grants.
    const again = loadSkinAccount(store, cat, () => false, 9, () => {
      throw new Error('must not migrate twice');
    });
    expect(again.boxes).toBe(acc.boxes);
    expect(again.ach.events).toBe(0);
  });

  it('a present but unusable section (newer v: 2, wrong type) is backed up, not lost', () => {
    const slots = (): { tier: number; pixelsBroken: number; bombsLaunched: number; runsFailed: number }[] => [{ tier: 4, pixelsBroken: 0, bombsLaunched: 0, runsFailed: 0 }];
    const newer = { v: 2, skins: { boxes: 50, owned: ['x'] }, achievements: { unlocked: ['pixels_1k'] } };
    const store = new MemorySkinStore();
    store.save(newer);
    loadSkinAccount(store, cat, () => false, 9, slots);
    expect(JSON.parse(store.backupJson!)).toEqual(newer);
    expect((store.load() as { v: number }).v).toBe(SKIN_SAVE_VERSION);

    const odd = new MemorySkinStore();
    odd.save('garbage');
    loadSkinAccount(odd, cat, () => false, 9, slots);
    expect(JSON.parse(odd.backupJson!)).toBe('garbage');

    // A store that cannot back up is left as it is (the account runs in memory).
    const raw = JSON.stringify(newer);
    const plain = { json: raw, saved: 0, load: () => JSON.parse(raw) as unknown, save: (): void => void plain.saved++ };
    const acc = loadSkinAccount(plain, cat, () => false, 9, slots);
    expect(plain.saved).toBe(0);
    expect(acc.skins.tutorialBoxGiven).toBe(true);

    // Missing: migrates and saves, nothing to back up.
    const empty = new MemorySkinStore();
    loadSkinAccount(empty, cat, () => false, 9, slots);
    expect(empty.backupJson).toBeNull();
    expect(empty.json).not.toBeNull();
  });

  it('migration before the check gives exactly 4 boxes', () => {
    const acc = fakeAccount();
    initFromOldSaves(acc, [{ tier: 13, pixelsBroken: 30_000, bombsLaunched: 0, runsFailed: 2 }], 1);
    expect(acc.boxes).toBe(4);
  });

  it('a tier-0 old save gets 0 boxes (the tutorial box comes on its clear)', () => {
    const acc = fakeAccount();
    initFromOldSaves(acc, [{ tier: 0, pixelsBroken: 10, bombsLaunched: 0, runsFailed: 0 }], 1);
    expect(acc.boxes).toBe(0);
    expect(acc.skins.tutorialBoxGiven).toBe(false);
  });

  it('several slots: highest tier for boxes and bosses, stats summed', () => {
    const acc = fakeAccount();
    initFromOldSaves(
      acc,
      [
        { tier: 4, pixelsBroken: 100, bombsLaunched: 3, runsFailed: 1 },
        { tier: 20, pixelsBroken: 200, bombsLaunched: 4, runsFailed: 0 },
      ],
      1,
    );
    expect(acc.boxes).toBe(1 + 3);
    expect(acc.counters[C_BOSSES]).toBe(bossesBeforeTier(20));
    expect(bossesBeforeTier(20)).toBe(3); // Levels 4, 5, 6 (boss tiers 12, 15, 18)
    expect(bossesBeforeTier(12)).toBe(0);
    expect(acc.counters[C_PIXELS]).toBe(300);
    expect(acc.counters[C_RUNS_FAILED]).toBe(1);
  });
});
