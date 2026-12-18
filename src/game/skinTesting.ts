// Test helpers for skins (imported only by *.test.ts files).
import { ACHIEVEMENTS, BOX_SKINS_PER_CLASS, RARITIES, SKIN_CLASSES, type Rarity, type SkinClassKey } from '../config/skins';
import { SkinAccount } from './skinAccount';
import { makeSkinCatalog, type SkinCatalog, type SkinCatalogEntry } from './skinState';

/** Fake box skin id: `${cls}_${rarity}_${i}`. */
export function fakeId(cls: SkinClassKey, rarity: Rarity, i: number): string {
  return `${cls}_${rarity}_${i}`;
}

/** A catalogue with BOX_SKINS_PER_CLASS (8/5/4/2/1) box skins per class plus the 19 achievement skins. */
export function fakeCatalog(): SkinCatalog {
  const e: SkinCatalogEntry[] = [];
  for (const cls of SKIN_CLASSES)
    for (const r of RARITIES) for (let i = 0; i < BOX_SKINS_PER_CLASS[r]; i++) e.push({ id: fakeId(cls, r, i), cls, rarity: r, source: 'box' });
  for (const a of ACHIEVEMENTS) e.push({ id: a.rewardSkinId, cls: a.rewardClass, rarity: a.rewardRarity, source: 'achievement' });
  return makeSkinCatalog(e);
}

/** An account on the fake catalogue with the given classes unlocked (Basic always). */
export function fakeAccount(unlocked: readonly SkinClassKey[] = [], boxSeed = 1): SkinAccount {
  const set = new Set<SkinClassKey>(unlocked);
  return new SkinAccount(fakeCatalog(), (c) => set.has(c), boxSeed);
}
