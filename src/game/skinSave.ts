/**
 * Save / load of the account-wide skins + achievements (docs/specs/skins.md D5 + Lead update).
 * One JSON-safe object `{ v, skins, achievements }` with its own version and migrations, stored
 * through `SkinStore` (real: the menu's meta section 'skins'; tests: MemorySkinStore). The per-slot
 * game save is untouched.
 */
import { ACHIEVEMENTS, BOX_PITY, DEFAULT_SKIN_ID, OLD_SAVE_BACKPAY_MAX, SHARDS_PER_BOX, SKIN_CLASSES, type SkinClassKey } from '../config/skins';
import { BOSS_FROM_LEVEL, TIERS_PER_MAP } from '../config/balance';
import { achievementIndex } from './achievements';
import { SkinAccount } from './skinAccount';
import {
  C_BOMBS,
  C_BOSSES,
  C_CRITS,
  C_MINIS,
  C_PIXELS,
  C_PIXELS_BY_CLASS,
  C_RUNS_FAILED,
  C_SUMMONS_BY_CLASS,
} from './skinCounters';
import { freshSkinState, type SkinCatalog } from './skinState';

/** Version of the skins section. Bump + add a migration when the shape changes. */
export const SKIN_SAVE_VERSION = 1;

/** Waiting boxes kept on load (D5: a corrupt or edited save can't hand out endless boxes). */
export const MAX_SAVED_BOXES = 999;

/**
 * Where the section lives. Real one (one line): `{ load: () => meta.getSection('skins'), save: (o) => meta.setSection('skins', o) }`.
 * load() returns null / undefined when nothing is stored yet.
 */
export interface SkinStore {
  load(): unknown;
  save(obj: unknown): void;
  /**
   * Keeps a stored section that is present but unusable (newer version, wrong type) before it is
   * replaced (real: `meta.setSection('skinsBackup', raw)`). Without it, such a section is never
   * overwritten: the account runs in memory only.
   */
  backup?(raw: unknown): void;
}

/** In-memory store (tests, `?nosave=1`). Stores a JSON copy, like localStorage would. */
export class MemorySkinStore implements SkinStore {
  json: string | null = null;
  /** Last backed-up section (JSON), or null. */
  backupJson: string | null = null;
  backup(raw: unknown): void {
    this.backupJson = JSON.stringify(raw);
  }
  load(): unknown {
    return this.json === null ? null : (JSON.parse(this.json) as unknown);
  }
  save(obj: unknown): void {
    this.json = JSON.stringify(obj);
  }
}

export interface SkinSaveData {
  v: number;
  skins: {
    boxSeed: number;
    boxes: number;
    shards: number;
    tutorialBoxGiven: boolean;
    tutorialBoxPending: boolean;
    boxesOpened: number;
    owned: string[];
    equipped: Record<SkinClassKey, string>;
    pity: { sinceRare: number; sinceEpic: number; sinceLegendary: number };
  };
  achievements: {
    unlocked: string[];
    crits: number;
    bossesBeaten: number;
    minis: number;
    /** Account-wide sums (per slot before skins; summed over slots on migration). */
    pixelsBroken: number;
    bombsLaunched: number;
    runsFailed: number;
    pixelsByClass: Record<SkinClassKey, number>;
    summonsByClass: Record<SkinClassKey, number>;
  };
}

/** Migrations: MIGRATIONS[k] turns a version k + 1 object into version k + 2. None yet. */
const MIGRATIONS: ReadonlyArray<(o: Record<string, unknown>) => Record<string, unknown>> = [];

function perClass(c: Float64Array, base: number): Record<SkinClassKey, number> {
  const out = {} as Record<SkinClassKey, number>;
  SKIN_CLASSES.forEach((k, i) => (out[k] = c[base + i]!));
  return out;
}

/** The account as a JSON-safe object. */
export function serializeSkinAccount(acc: SkinAccount): SkinSaveData {
  const s = acc.skins;
  const c = acc.ach.counters;
  return {
    v: SKIN_SAVE_VERSION,
    skins: {
      boxSeed: s.boxSeed,
      boxes: s.boxes,
      shards: s.shards,
      tutorialBoxGiven: s.tutorialBoxGiven,
      tutorialBoxPending: s.tutorialBoxPending,
      boxesOpened: s.boxesOpened,
      owned: [...s.owned],
      equipped: { ...s.equipped },
      pity: { ...s.pity },
    },
    achievements: {
      unlocked: ACHIEVEMENTS.filter((_, k) => acc.ach.unlocked[k] === 1).map((a) => a.id),
      crits: c[C_CRITS]!,
      bossesBeaten: c[C_BOSSES]!,
      minis: c[C_MINIS]!,
      pixelsBroken: c[C_PIXELS]!,
      bombsLaunched: c[C_BOMBS]!,
      runsFailed: c[C_RUNS_FAILED]!,
      pixelsByClass: perClass(c, C_PIXELS_BY_CLASS),
      summonsByClass: perClass(c, C_SUMMONS_BY_CLASS),
    },
  };
}

function isObj(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}
/** Non-negative finite integer, else 0. */
function num(x: unknown): number {
  return typeof x === 'number' && Number.isFinite(x) && x > 0 ? Math.floor(x) : 0;
}
function clamp(x: number, max: number): number {
  return x > max ? max : x;
}
function strings(x: unknown): string[] {
  return Array.isArray(x) ? x.filter((v): v is string => typeof v === 'string') : [];
}
function pityMax(rarity: string): number {
  const p = BOX_PITY.find((e) => e.rarity === rarity);
  return p ? p.every - 1 : 0;
}

/**
 * Loads a stored section into `acc` with D5's rules (unknown ids dropped against the catalogue,
 * bad numbers → 0, pity, shards and boxes clamped, bad equipped → 'default'). Returns false (acc untouched)
 * when `raw` is missing or not a skins section: the caller then migrates (initFromOldSaves).
 */
export function applySkinSave(acc: SkinAccount, raw: unknown, catalog: SkinCatalog = acc.catalog): boolean {
  if (!isObj(raw)) return false;
  let o: Record<string, unknown> = raw;
  let v = num(o.v);
  if (v < 1 || v > SKIN_SAVE_VERSION) return false;
  while (v < SKIN_SAVE_VERSION) o = MIGRATIONS[v++ - 1]!(o);
  if (!isObj(o.skins) && !isObj(o.achievements)) return false;
  const sk = isObj(o.skins) ? o.skins : {};
  const ac = isObj(o.achievements) ? o.achievements : {};

  const s = freshSkinState(typeof sk.boxSeed === 'number' && Number.isFinite(sk.boxSeed) ? sk.boxSeed >>> 0 : 0);
  s.boxes = clamp(num(sk.boxes), MAX_SAVED_BOXES);
  s.shards = clamp(num(sk.shards), SHARDS_PER_BOX - 1);
  s.tutorialBoxGiven = sk.tutorialBoxGiven === true;
  s.tutorialBoxPending = s.tutorialBoxGiven && sk.tutorialBoxPending === true;
  s.boxesOpened = num(sk.boxesOpened);
  for (const id of strings(sk.owned)) if (id !== DEFAULT_SKIN_ID && catalog.skinClass(id) !== null) s.owned.add(id);
  const eq = isObj(sk.equipped) ? sk.equipped : {};
  for (const cls of SKIN_CLASSES) {
    const id = eq[cls];
    s.equipped[cls] = typeof id === 'string' && s.owned.has(id) && catalog.skinClass(id) === cls ? id : DEFAULT_SKIN_ID;
  }
  const p = isObj(sk.pity) ? sk.pity : {};
  s.pity.sinceRare = clamp(num(p.sinceRare), pityMax('rare'));
  s.pity.sinceEpic = clamp(num(p.sinceEpic), pityMax('epic'));
  s.pity.sinceLegendary = clamp(num(p.sinceLegendary), pityMax('legendary'));

  const ach = acc.ach;
  ach.unlocked.fill(0);
  ach.counters.fill(0);
  for (const id of strings(ac.unlocked)) {
    const k = achievementIndex(id);
    if (k < 0) continue;
    ach.unlocked[k] = 1;
    // Repair: an unlocked achievement always owns its reward skin (if the catalogue knows it).
    const reward = ACHIEVEMENTS[k]!.rewardSkinId;
    if (catalog.skinClass(reward) !== null) s.owned.add(reward);
  }
  const c = ach.counters;
  c[C_CRITS] = num(ac.crits);
  c[C_BOSSES] = num(ac.bossesBeaten);
  c[C_MINIS] = num(ac.minis);
  c[C_PIXELS] = num(ac.pixelsBroken);
  c[C_BOMBS] = num(ac.bombsLaunched);
  c[C_RUNS_FAILED] = num(ac.runsFailed);
  const pbc = isObj(ac.pixelsByClass) ? ac.pixelsByClass : {};
  const sbc = isObj(ac.summonsByClass) ? ac.summonsByClass : {};
  SKIN_CLASSES.forEach((k, i) => {
    c[C_PIXELS_BY_CLASS + i] = num(pbc[k]);
    c[C_SUMMONS_BY_CLASS + i] = num(sbc[k]);
  });
  acc.skins = s;
  return true;
}

/** What the migration needs from each existing slot save (missing slots left out). */
export interface OldSlotStats {
  tier: number;
  pixelsBroken: number;
  bombsLaunched: number;
  runsFailed: number;
}

/** Bosses beaten by a save at `tier` (D3): Levels L ≥ BOSS_FROM_LEVEL whose boss tier 3L < tier. */
export function bossesBeforeTier(tier: number): number {
  let n = 0;
  for (let L = BOSS_FROM_LEVEL; TIERS_PER_MAP * L < tier; L++) n++;
  return n;
}

/**
 * Lead update migration: the account has no skins section yet; build it from the slot saves.
 * Tutorial box if any slot has tier ≥ 1; D3 back-pay min(OLD_SAVE_BACKPAY_MAX, floor((maxTier − 1) / 3))
 * from the highest slot tier; bossesBeaten back-filled from the highest slot tier too; pixelsBroken,
 * bombsLaunched and runsFailed summed over the slots. No shard back-pay. Run `acc.check()` after.
 */
export function initFromOldSaves(acc: SkinAccount, slots: readonly OldSlotStats[], boxSeed: number): void {
  acc.skins = freshSkinState(boxSeed);
  acc.ach.unlocked.fill(0);
  acc.ach.counters.fill(0);
  let maxTier = 0;
  const c = acc.ach.counters;
  for (const sl of slots) {
    const t = num(sl.tier);
    if (t > maxTier) maxTier = t;
    c[C_PIXELS] = c[C_PIXELS]! + num(sl.pixelsBroken);
    c[C_BOMBS] = c[C_BOMBS]! + num(sl.bombsLaunched);
    c[C_RUNS_FAILED] = c[C_RUNS_FAILED]! + num(sl.runsFailed);
  }
  if (maxTier >= 1) {
    acc.grantTutorialBox();
    acc.skins.boxes += Math.min(OLD_SAVE_BACKPAY_MAX, Math.floor((maxTier - 1) / TIERS_PER_MAP));
  }
  c[C_BOSSES] = bossesBeforeTier(maxTier);
}

/**
 * Loads the account from `store`, or migrates from the slot saves when nothing valid is stored
 * (and saves the result). Runs the "once after load" achievement check. `oldSlots` is only called
 * when migrating. A section that is present but unusable (e.g. from a newer version of the game)
 * is backed up through `store.backup` before it is replaced; a store without `backup` is then left
 * as it is (the account is not saved here).
 */
export function loadSkinAccount(
  store: SkinStore,
  catalog: SkinCatalog,
  isUnlocked: (cls: SkinClassKey) => boolean,
  boxSeed: number,
  oldSlots: () => readonly OldSlotStats[],
): SkinAccount {
  const acc = new SkinAccount(catalog, isUnlocked, boxSeed);
  const raw = store.load();
  let save = true;
  if (!applySkinSave(acc, raw)) {
    if (raw !== null && raw !== undefined) {
      // Present but unusable: never lose it silently.
      if (store.backup) store.backup(raw);
      else save = false;
    }
    initFromOldSaves(acc, oldSlots(), boxSeed);
  }
  acc.check();
  if (save) store.save(serializeSkinAccount(acc));
  return acc;
}
