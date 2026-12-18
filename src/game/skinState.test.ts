import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS,
  BOX_ODDS,
  BOX_PITY,
  BOX_RNG_DRAWS,
  BOX_SKINS_PER_CLASS,
  RARITIES,
  SHARDS_PER_BOX,
  SKIN_CLASSES,
  type Rarity,
  type SkinClassKey,
} from '../config/skins';
import { Rng } from '../core/rng';
import { runPoints } from './economy';
import { fakeAccount, fakeCatalog, fakeId } from './skinTesting';
import {
  addShards,
  boxRng,
  equip,
  freshSkinState,
  grantTierBox,
  grantTutorialBox,
  openBox,
  pityFloor,
  rollRarity,
  updatePity,
  type BoxRules,
  type SkinState,
} from './skinState';

const cat = fakeCatalog();
const all = (): boolean => true;
const basicOnly = (): boolean => false;
const achIds = new Set(ACHIEVEMENTS.map((a) => a.rewardSkinId));
const NO_PITY: BoxRules = { odds: BOX_ODDS, pity: [] };

function ownAll(s: SkinState, cls: SkinClassKey, r: Rarity): void {
  for (let i = 0; i < BOX_SKINS_PER_CLASS[r]; i++) s.owned.add(fakeId(cls, r, i));
}

describe('config (D6 #1)', () => {
  it('odds, counts, pity order and achievements are consistent', () => {
    expect(Math.abs(RARITIES.reduce((a, r) => a + BOX_ODDS[r], 0) - 1)).toBeLessThan(1e-9);
    expect(RARITIES.reduce((a, r) => a + BOX_SKINS_PER_CLASS[r], 0)).toBe(20);
    expect(BOX_PITY.map((p) => p.rarity)).toEqual(['legendary', 'epic', 'rare']);
    expect(BOX_PITY.map((p) => p.every)).toEqual([12, 8, 4]);
    expect(ACHIEVEMENTS).toHaveLength(19);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(19);
    expect(achIds.size).toBe(19);
    for (const c of SKIN_CLASSES) expect(ACHIEVEMENTS.some((a) => a.rewardClass === c)).toBe(true);
    for (const a of ACHIEVEMENTS) expect(a.draftName.length).toBeLessThanOrEqual(18);
  });
});

describe('fresh state and box sources (D6 #2, #3)', () => {
  it('fresh state: nothing owned, defaults equipped, pity 0', () => {
    const s = freshSkinState(7);
    expect(s.boxes).toBe(0);
    expect(s.shards).toBe(0);
    expect(s.tutorialBoxGiven).toBe(false);
    expect(s.tutorialBoxPending).toBe(false);
    expect(s.boxesOpened).toBe(0);
    expect(s.owned.size).toBe(0);
    for (const c of SKIN_CLASSES) expect(s.equipped[c]).toBe('default');
    expect(s.pity).toEqual({ sinceRare: 0, sinceEpic: 0, sinceLegendary: 0 });
  });

  it('tutorial box once; tier boxes only on Tier 3s', () => {
    const s = freshSkinState(1);
    expect(grantTutorialBox(s)).toBe(true);
    expect(s.boxes).toBe(1);
    expect(s.tutorialBoxGiven && s.tutorialBoxPending).toBe(true);
    expect(grantTutorialBox(s)).toBe(false);
    expect(s.boxes).toBe(1);
    for (const t of [3, 6, 9, 12, 33]) expect(grantTierBox(s, t)).toBe(true);
    for (const t of [0, 1, 2, 4, 5]) expect(grantTierBox(s, t)).toBe(false);
    expect(s.boxes).toBe(6);
  });

  it('shards: 8 make a box at once, leftover kept', () => {
    const s = freshSkinState(1);
    for (let k = 0; k < SHARDS_PER_BOX - 1; k++) expect(addShards(s, 1)).toBe(0);
    expect(s.shards).toBe(SHARDS_PER_BOX - 1);
    expect(addShards(s, 1)).toBe(1);
    expect(s.boxes).toBe(1);
    expect(s.shards).toBe(0);
    expect(addShards(s, SHARDS_PER_BOX * 2 + 3)).toBe(2);
    expect(s.shards).toBe(3);
  });
});

describe('opening (D6 #4, #8, #9, #10, #11)', () => {
  it('tutorial box: Basic uncommon for 1,000 seeds, pity untouched', () => {
    for (let seed = 0; seed < 1000; seed++) {
      const s = freshSkinState(seed * 2654435761);
      grantTutorialBox(s);
      const r = openBox(s, { catalog: cat, isUnlocked: all, tier: 1 })!;
      expect(r.cls).toBe('basic');
      expect(r.rarity).toBe('uncommon');
      expect(r.wasTutorial).toBe(true);
      expect(s.pity).toEqual({ sinceRare: 0, sinceEpic: 0, sinceLegendary: 0 });
      expect(s.boxesOpened).toBe(1);
      expect(s.boxes).toBe(0);
      expect(s.tutorialBoxPending).toBe(false);
    }
  });

  it('no box waiting → null', () => {
    expect(openBox(freshSkinState(1), { catalog: cat, isUnlocked: all, tier: 1 })).toBeNull();
  });

  it('determinism: same seed, count and collection give the same skin; each box draws exactly 3 numbers', () => {
    const a = freshSkinState(99);
    const b = freshSkinState(99);
    for (let k = 0; k < 30; k++) {
      a.boxes++;
      b.boxes++;
      expect(openBox(a, { catalog: cat, isUnlocked: all, tier: 5 })).toEqual(openBox(b, { catalog: cat, isUnlocked: all, tier: 5 }));
    }
    expect([...a.owned]).toEqual([...b.owned]);
    // Box n's Rng: the result only depends on the first BOX_RNG_DRAWS numbers of boxRng(seed, n).
    expect(BOX_RNG_DRAWS).toBe(3);
    const r1 = boxRng(5, 3);
    const r2 = new Rng((5 + Math.imul(4, 0x9e3779b1)) >>> 0);
    for (let k = 0; k < 3; k++) expect(r1.next()).toBe(r2.next());
  });

  it('never touches the game Rng (summon / crit rolls unchanged)', () => {
    const g1 = new Rng(42);
    const g2 = new Rng(42);
    const s = freshSkinState(3);
    s.boxes = 10;
    const seq1: number[] = [];
    const seq2: number[] = [];
    for (let k = 0; k < 10; k++) {
      seq1.push(g1.next());
      openBox(s, { catalog: cat, isUnlocked: all, tier: 4 });
      seq2.push(g2.next());
    }
    expect(seq1).toEqual(seq2);
  });

  it('class gate: Basic only gives Basic in 1,000 fresh openings; unlocking Bouncy works on the next box', () => {
    for (let seed = 0; seed < 1000; seed++) {
      const s = freshSkinState(seed);
      s.boxes = 1;
      expect(openBox(s, { catalog: cat, isUnlocked: basicOnly, tier: 4 })!.cls).toBe('basic');
    }
    const acc = fakeAccount([], 5);
    acc.skins.boxes = 2;
    expect(acc.openBox(4)!.cls).toBe('basic');
    acc.isUnlocked = (c) => c === 'bouncy';
    expect(acc.openBox(4)!.cls).toBe('bouncy'); // fresh-class rule: Bouncy owns 0
  });

  it('no duplicates: 20 boxes with Basic only give all 20 Basic skins once; the 21st gives points, pity unchanged', () => {
    const s = freshSkinState(11);
    grantTutorialBox(s);
    s.boxes += 20;
    const got: string[] = [];
    for (let k = 0; k < 20; k++) got.push(openBox(s, { catalog: cat, isUnlocked: basicOnly, tier: 13 })!.skinId!);
    const expected: string[] = [];
    for (const r of RARITIES) for (let i = 0; i < BOX_SKINS_PER_CLASS[r]; i++) expected.push(fakeId('basic', r, i));
    expect([...got].sort()).toEqual([...expected].sort());
    const pity = { ...s.pity };
    const r = openBox(s, { catalog: cat, isUnlocked: basicOnly, tier: 13 })!;
    expect(r.skinId).toBeNull();
    expect(r.points).toBe(Math.max(1, runPoints(12, 100, true)));
    expect(s.pity).toEqual(pity);
    expect(s.boxesOpened).toBe(21);
    s.boxes = 1;
    expect(openBox(s, { catalog: cat, isUnlocked: basicOnly, tier: 1 })!.points).toBe(Math.max(1, runPoints(1, 100, true)));
  });
});

describe('rarity rolls (D6 #6, #7)', () => {
  it('100,000 rolled boxes without pity match 50 / 28 / 14 / 6 / 2 within ±0.5 points', () => {
    const N = 100_000;
    const s = freshSkinState(12345);
    const count: Record<string, number> = {};
    for (let k = 0; k < N; k++) {
      s.boxes = 1;
      const r = openBox(s, { catalog: cat, isUnlocked: all, tier: 4, rules: NO_PITY })!;
      count[r.rarity!] = (count[r.rarity!] ?? 0) + 1;
      s.owned.delete(r.skinId!); // a pool that never runs out
    }
    for (const r of RARITIES) expect(Math.abs((count[r] ?? 0) / N - BOX_ODDS[r])).toBeLessThan(0.005);
  });

  it('pity: 10,000 sequences of 30 boxes keep the 4 / 8 / 12 guarantees; first legendary averages 9.5–10.5', () => {
    // Unlimited pool: the rarity of a rolled box is exactly pity floor + rollRarity(u1), as in openBox.
    const rank = (r: Rarity): number => RARITIES.indexOf(r);
    let firstSum = 0;
    let violations = 0;
    for (let seq = 0; seq < 10_000; seq++) {
      const seed = Math.imul(seq + 1, 2246822519) >>> 0;
      const p = { sinceRare: 0, sinceEpic: 0, sinceLegendary: 0 };
      let lastRare = -1;
      let lastEpic = -1;
      let lastLeg = -1;
      let first = -1;
      for (let n = 0; n < 30; n++) {
        const r = rollRarity(boxRng(seed, n).next(), pityFloor(p));
        updatePity(p, r);
        if (rank(r) >= rank('rare')) lastRare = n;
        if (rank(r) >= rank('epic')) lastEpic = n;
        if (r === 'legendary') {
          lastLeg = n;
          if (first < 0) first = n + 1;
        }
        if (n - lastRare >= 4 || n - lastEpic >= 8 || n - lastLeg >= 12) violations++;
      }
      firstSum += first;
    }
    expect(violations).toBe(0);
    const avg = firstSum / 10_000;
    expect(avg).toBeGreaterThanOrEqual(9.5);
    expect(avg).toBeLessThanOrEqual(10.5);
  });

  it('the full openBox path keeps the guarantees too (500 sequences of 30, all classes)', () => {
    const rank = (r: Rarity): number => RARITIES.indexOf(r);
    for (let seq = 0; seq < 500; seq++) {
      const s = freshSkinState(seq * 7919);
      s.boxes = 30;
      let lastRare = -1;
      for (let n = 0; n < 30; n++) {
        const r = openBox(s, { catalog: cat, isUnlocked: all, tier: 4 })!;
        if (rank(r.rarity!) >= rank('rare')) lastRare = n;
        expect(n - lastRare).toBeLessThan(4);
      }
    }
  });
});

describe('fallback, fresh class, weighting (D6 #12–#15)', () => {
  it('forced legendary with Basic legendaries owned gives epic; sinceLegendary 12; next box after an unlock is legendary', () => {
    const s = freshSkinState(4);
    ownAll(s, 'basic', 'legendary');
    s.pity.sinceLegendary = 11;
    s.boxes = 2;
    const r = openBox(s, { catalog: cat, isUnlocked: basicOnly, tier: 4 })!;
    expect(r.rarity).toBe('epic');
    expect(r.cls).toBe('basic');
    expect(s.pity.sinceLegendary).toBe(12);
    const r2 = openBox(s, { catalog: cat, isUnlocked: (c) => c === 'bouncy', tier: 4 })!;
    expect(r2.rarity).toBe('legendary');
    expect(r2.cls).toBe('bouncy');
    expect(s.pity.sinceLegendary).toBe(0);
  });

  it('common rolled with all Basic commons owned → uncommon; with commons and uncommons owned → rare', () => {
    // Find box numbers whose u1 rolls common at pity 0.
    const seed = 77;
    const commons: number[] = [];
    for (let n = 0; commons.length < 20; n++) if (rollRarity(boxRng(seed, n).next(), 'common') === 'common') commons.push(n);
    for (const n of commons) {
      const s = freshSkinState(seed);
      s.boxesOpened = n;
      s.boxes = 1;
      ownAll(s, 'basic', 'common');
      expect(openBox(s, { catalog: cat, isUnlocked: basicOnly, tier: 4 })!.rarity).toBe('uncommon');
      const t = freshSkinState(seed);
      t.boxesOpened = n;
      t.boxes = 1;
      ownAll(t, 'basic', 'common');
      ownAll(t, 'basic', 'uncommon');
      expect(openBox(t, { catalog: cat, isUnlocked: basicOnly, tier: 4 })!.rarity).toBe('rare');
    }
  });

  it('fresh-class rule: a 0-owned class wins; the newest of several wins', () => {
    for (let seed = 0; seed < 300; seed++) {
      const s = freshSkinState(seed);
      for (let i = 0; i < 5; i++) s.owned.add(fakeId('basic', 'common', i));
      s.boxes = 1;
      expect(openBox(s, { catalog: cat, isUnlocked: (c) => c === 'bouncy', tier: 7 })!.cls).toBe('bouncy');
      const t = freshSkinState(seed);
      for (let i = 0; i < 5; i++) t.owned.add(fakeId('basic', 'common', i));
      t.boxes = 1;
      const three = new Set<SkinClassKey>(['bouncy', 'burning', 'drill']);
      expect(openBox(t, { catalog: cat, isUnlocked: (c) => three.has(c), tier: 13 })!.cls).toBe('drill');
    }
  });

  it('weighted pick: Basic 15 left vs Bouncy 5 left → Bouncy 25% ± 1 point over 100,000 trials', () => {
    const s = freshSkinState(2024);
    const own = (cls: SkinClassKey, counts: Record<Rarity, number>): void => {
      for (const r of RARITIES) for (let i = 0; i < counts[r]; i++) s.owned.add(fakeId(cls, r, i));
    };
    own('basic', { common: 3, uncommon: 2, rare: 0, epic: 0, legendary: 0 }); // 15 left, every rarity
    own('bouncy', { common: 7, uncommon: 4, rare: 3, epic: 1, legendary: 0 }); // 5 left, one of each
    const N = 100_000;
    let bouncy = 0;
    for (let k = 0; k < N; k++) {
      s.boxes = 1;
      s.pity.sinceRare = s.pity.sinceEpic = s.pity.sinceLegendary = 0;
      const r = openBox(s, { catalog: cat, isUnlocked: (c) => c === 'bouncy', tier: 7 })!;
      if (r.cls === 'bouncy') bouncy++;
      s.owned.delete(r.skinId!);
    }
    expect(Math.abs(bouncy / N - 0.25)).toBeLessThan(0.01);
  });

  it('never an achievement skin, a locked class or a duplicate (long random sequences)', () => {
    const rng = new Rng(9);
    for (let seq = 0; seq < 20; seq++) {
      const unlocked = new Set<SkinClassKey>(SKIN_CLASSES.filter(() => rng.next() < 0.5));
      const s = freshSkinState(seq + 100);
      s.owned.add(ACHIEVEMENTS[0]!.rewardSkinId);
      s.boxes = 200;
      for (let k = 0; k < 200; k++) {
        const before = new Set(s.owned);
        const r = openBox(s, { catalog: cat, isUnlocked: (c) => unlocked.has(c), tier: 30 })!;
        if (r.skinId === null) continue;
        expect(achIds.has(r.skinId)).toBe(false);
        expect(r.cls === 'basic' || unlocked.has(r.cls!)).toBe(true);
        expect(before.has(r.skinId)).toBe(false);
        expect(cat.skinClass(r.skinId)).toBe(r.cls);
      }
    }
  });
});

describe('equip (D6 #21)', () => {
  it('only an owned skin of that class, or default', () => {
    const s = freshSkinState(1);
    const id = fakeId('basic', 'common', 0);
    expect(equip(s, cat, 'basic', id)).toBe(false);
    s.owned.add(id);
    expect(equip(s, cat, 'bouncy', id)).toBe(false);
    expect(s.equipped.bouncy).toBe('default');
    expect(equip(s, cat, 'basic', id)).toBe(true);
    expect(s.equipped.basic).toBe(id);
    expect(equip(s, cat, 'basic', 'nope')).toBe(false);
    expect(s.equipped.basic).toBe(id);
    expect(equip(s, cat, 'basic', 'default')).toBe(true);
    expect(s.equipped.basic).toBe('default');
  });
});
