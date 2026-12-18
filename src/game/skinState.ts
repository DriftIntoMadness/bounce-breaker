/**
 * Account-wide ball skins and boxes (docs/specs/skins.md D1–D3 + Lead update). Headless, no DOM.
 * Shared by every save slot. The skin catalogue and "is this class unlocked (in any slot)" are
 * injected, so this file never imports the real catalogue (src/skins/) or the menu's meta.
 *
 * Box opening uses its own Rng per box (D1), never the game Rng.
 */
import { Rng } from '../core/rng';
import {
  BOX_ODDS,
  BOX_PITY,
  BOX_RNG_STRIDE,
  DEFAULT_SKIN_ID,
  FULL_COLLECTION_POINTS_MULT,
  RARITIES,
  SHARDS_PER_BOX,
  SKIN_CLASS_UNLOCK_LEVEL,
  SKIN_CLASSES,
  TUTORIAL_BOX_CLASS,
  TUTORIAL_BOX_RARITY,
  type Rarity,
  type SkinClassKey,
} from '../config/skins';
import { runPoints } from './economy';
import { runGivesTierBox } from './skinCounters';

/** The skin catalogue as the box logic needs it (the real one is src/skins/index.ts; tests use a fake). */
export interface SkinCatalog {
  /** Box skin ids of class `cls` and rarity `rarity`, in catalogue order (achievement skins never listed here). */
  boxSkins(cls: SkinClassKey, rarity: Rarity): readonly string[];
  /** Class of any known skin id (box or achievement skin); null = unknown id. Never called with 'default'. */
  skinClass(id: string): SkinClassKey | null;
}

/** One catalogue entry for `makeSkinCatalog`. */
export interface SkinCatalogEntry {
  readonly id: string;
  readonly cls: SkinClassKey;
  readonly rarity: Rarity;
  /** 'box' skins can come from boxes; 'achievement' skins only from their achievement. */
  readonly source: 'box' | 'achievement';
}

/** Builds a SkinCatalog from a flat list (keeps list order inside each class + rarity). */
export function makeSkinCatalog(entries: readonly SkinCatalogEntry[]): SkinCatalog {
  const box = new Map<string, string[]>();
  const cls = new Map<string, SkinClassKey>();
  for (const e of entries) {
    cls.set(e.id, e.cls);
    if (e.source !== 'box') continue;
    const k = `${e.cls}/${e.rarity}`;
    let list = box.get(k);
    if (!list) box.set(k, (list = []));
    list.push(e.id);
  }
  const none: readonly string[] = [];
  return {
    boxSkins: (c, r) => box.get(`${c}/${r}`) ?? none,
    skinClass: (id) => cls.get(id) ?? null,
  };
}

export interface PityCounters {
  sinceRare: number;
  sinceEpic: number;
  sinceLegendary: number;
}

/** Account-level skin state (D5 `skins` block, plus shards). */
export interface SkinState {
  /** uint32, set once when the state is created (D1). */
  boxSeed: number;
  /** Boxes waiting. */
  boxes: number;
  /** Box shards waiting (0 .. SHARDS_PER_BOX − 1). */
  shards: number;
  tutorialBoxGiven: boolean;
  /** The next box opened is the tutorial box (Basic uncommon). */
  tutorialBoxPending: boolean;
  /** Lifetime openings; also the n of the next box's Rng. */
  boxesOpened: number;
  /** Box + achievement skin ids (Defaults are implicit). Insertion order = order obtained. */
  owned: Set<string>;
  /** 'default' or an owned id of that class. */
  equipped: Record<SkinClassKey, string>;
  pity: PityCounters;
}

/** Odds and pity used by openBox (defaults = the config; tests may override, e.g. pity off). */
export interface BoxRules {
  readonly odds: Readonly<Record<Rarity, number>>;
  readonly pity: ReadonlyArray<{ readonly rarity: Rarity; readonly every: number }>;
}
export const DEFAULT_BOX_RULES: BoxRules = { odds: BOX_ODDS, pity: BOX_PITY };

/** What openBox needs from the outside. */
export interface OpenBoxContext {
  readonly catalog: SkinCatalog;
  /** Class unlocked (in any slot). Basic is always treated as unlocked. */
  isUnlocked(cls: SkinClassKey): boolean;
  /** Highest cleared tier + 1 (the current slot's tier) for the everything-owned points. */
  readonly tier: number;
  readonly rules?: BoxRules;
}

/** Result of one box opening. Either a skin (skinId, rarity, cls) or skill points (points > 0). */
export interface BoxResult {
  skinId: string | null;
  rarity: Rarity | null;
  cls: SkinClassKey | null;
  /** Skill points instead of a skin (everything owned); 0 for a skin. The app adds them to the current slot. */
  points: number;
  wasTutorial: boolean;
  /** 0-based number of this box (boxesOpened before it). */
  boxIndex: number;
}

function defaultEquipped(): Record<SkinClassKey, string> {
  const e = {} as Record<SkinClassKey, string>;
  for (const c of SKIN_CLASSES) e[c] = DEFAULT_SKIN_ID;
  return e;
}

/** A fresh account state (D6 #2). `boxSeed` comes from the same source as the game seed. */
export function freshSkinState(boxSeed: number): SkinState {
  return {
    boxSeed: boxSeed >>> 0,
    boxes: 0,
    shards: 0,
    tutorialBoxGiven: false,
    tutorialBoxPending: false,
    boxesOpened: 0,
    owned: new Set(),
    equipped: defaultEquipped(),
    pity: { sinceRare: 0, sinceEpic: 0, sinceLegendary: 0 },
  };
}

/** Tutorial won: one box, once ever (a second clear gives nothing). Returns true when a box was granted. */
export function grantTutorialBox(s: SkinState): boolean {
  if (s.tutorialBoxGiven) return false;
  s.tutorialBoxGiven = true;
  s.tutorialBoxPending = true;
  s.boxes += 1;
  return true;
}

/** A run won on `tier`: +1 box when tierInLevel(tier) = 3. Returns true when a box was granted. */
export function grantTierBox(s: SkinState, tier: number): boolean {
  if (!runGivesTierBox(tier, true)) return false;
  s.boxes += 1;
  return true;
}

/** Adds n shards; every SHARDS_PER_BOX turn into a box at once (leftover kept). Returns boxes made. */
export function addShards(s: SkinState, n: number): number {
  if (!(n > 0)) return 0;
  const total = s.shards + Math.floor(n);
  const made = Math.floor(total / SHARDS_PER_BOX);
  s.shards = total - made * SHARDS_PER_BOX;
  s.boxes += made;
  return made;
}

function rarityRank(r: Rarity): number {
  return RARITIES.indexOf(r);
}

/** Box skins of `cls` and `rarity` not owned yet. */
function notOwned(s: SkinState, cat: SkinCatalog, cls: SkinClassKey, r: Rarity): number {
  const list = cat.boxSkins(cls, r);
  let n = 0;
  for (const id of list) if (!s.owned.has(id)) n++;
  return n;
}

function notOwnedAll(s: SkinState, cat: SkinCatalog, cls: SkinClassKey): number {
  let n = 0;
  for (const r of RARITIES) n += notOwned(s, cat, cls, r);
  return n;
}

function ownedBoxCount(s: SkinState, cat: SkinCatalog, cls: SkinClassKey): number {
  let n = 0;
  for (const r of RARITIES) for (const id of cat.boxSkins(cls, r)) if (s.owned.has(id)) n++;
  return n;
}

/** The pity floor of the next rolled box (D1, checked from the top down). */
export function pityFloor(p: PityCounters, rules: BoxRules = DEFAULT_BOX_RULES): Rarity {
  let floor: Rarity = RARITIES[0]!;
  let best = -1;
  for (const e of rules.pity) {
    const since = sinceOf(p, e.rarity);
    if (since + 1 >= e.every && rarityRank(e.rarity) > best) {
      best = rarityRank(e.rarity);
      floor = e.rarity;
    }
  }
  return floor;
}

function sinceOf(p: PityCounters, r: Rarity): number {
  return r === 'rare' ? p.sinceRare : r === 'epic' ? p.sinceEpic : r === 'legendary' ? p.sinceLegendary : 0;
}

/** Rolls the rarity from the odds of the rarities at or above `floor`, renormalised, with u in [0, 1). */
export function rollRarity(u: number, floor: Rarity, odds: Readonly<Record<Rarity, number>> = BOX_ODDS): Rarity {
  const f = rarityRank(floor);
  let total = 0;
  for (let k = f; k < RARITIES.length; k++) total += odds[RARITIES[k]!];
  let x = u * total;
  for (let k = f; k < RARITIES.length; k++) {
    x -= odds[RARITIES[k]!];
    if (x < 0) return RARITIES[k]!;
  }
  return RARITIES[RARITIES.length - 1]!;
}

/** Updates the pity counters from a rolled box's final rarity (D1 "Updating"). */
export function updatePity(p: PityCounters, final: Rarity): void {
  const f = rarityRank(final);
  p.sinceRare = f >= rarityRank('rare') ? 0 : p.sinceRare + 1;
  p.sinceEpic = f >= rarityRank('epic') ? 0 : p.sinceEpic + 1;
  p.sinceLegendary = f >= rarityRank('legendary') ? 0 : p.sinceLegendary + 1;
}

/** The Rng of box number n (D1). */
export function boxRng(boxSeed: number, n: number): Rng {
  return new Rng((boxSeed + Math.imul(n + 1, BOX_RNG_STRIDE)) >>> 0);
}

/** Rarities to try for final rarity F (D2.3): R, R−1 … common, then R+1 … legendary. */
function fallbackOrder(r: Rarity): Rarity[] {
  const k = rarityRank(r);
  const out: Rarity[] = [];
  for (let i = k; i >= 0; i--) out.push(RARITIES[i]!);
  for (let i = k + 1; i < RARITIES.length; i++) out.push(RARITIES[i]!);
  return out;
}

/**
 * Opens one waiting box (D1/D2/D3). Returns null when no box is waiting. Applies the result to `s`
 * (owned, boxes, boxesOpened, pity, tutorialBoxPending); the caller saves right away and runs the
 * achievement check (boxesOpened changed).
 */
export function openBox(s: SkinState, ctx: OpenBoxContext): BoxResult | null {
  if (s.boxes <= 0) return null;
  const rules = ctx.rules ?? DEFAULT_BOX_RULES;
  const cat = ctx.catalog;
  const n = s.boxesOpened;
  const rng = boxRng(s.boxSeed, n);
  const u1 = rng.next();
  const u2 = rng.next();
  const u3 = rng.next();
  const tutorial = s.tutorialBoxPending;

  const unlocked: SkinClassKey[] = tutorial
    ? [TUTORIAL_BOX_CLASS]
    : SKIN_CLASSES.filter((c) => c === 'basic' || ctx.isUnlocked(c));
  const rolled: Rarity = tutorial ? TUTORIAL_BOX_RARITY : rollRarity(u1, pityFloor(s.pity, rules), rules.odds);

  let final: Rarity | null = null;
  let eligible: SkinClassKey[] = [];
  for (const r of fallbackOrder(rolled)) {
    eligible = unlocked.filter((c) => notOwned(s, cat, c, r) > 0);
    if (eligible.length > 0) {
      final = r;
      break;
    }
  }

  s.boxes -= 1;
  s.boxesOpened += 1;
  if (tutorial) s.tutorialBoxPending = false;
  const result: BoxResult = { skinId: null, rarity: null, cls: null, points: 0, wasTutorial: tutorial, boxIndex: n };

  if (final === null) {
    // Everything owned (D2.7): skill points; pity unchanged.
    const t = Math.max(1, ctx.tier - 1);
    result.points = Math.max(1, Math.round(FULL_COLLECTION_POINTS_MULT * runPoints(t, 100, true)));
    return result;
  }

  // Class: fresh-class rule (D2.4), else weighted by what is left (D2.5).
  let cls: SkinClassKey | null = null;
  for (const c of eligible) {
    if (ownedBoxCount(s, cat, c) === 0 && (cls === null || SKIN_CLASS_UNLOCK_LEVEL[c] >= SKIN_CLASS_UNLOCK_LEVEL[cls])) cls = c;
  }
  if (cls === null) {
    let total = 0;
    for (const c of eligible) total += notOwnedAll(s, cat, c);
    let x = u2 * total;
    cls = eligible[eligible.length - 1]!;
    for (const c of eligible) {
      x -= notOwnedAll(s, cat, c);
      if (x < 0) {
        cls = c;
        break;
      }
    }
  }

  // Skin: uniform among not-owned of F, catalogue order (D2.6).
  const free = cat.boxSkins(cls, final).filter((id) => !s.owned.has(id));
  const skinId = free[Math.min(free.length - 1, Math.floor(u3 * free.length))]!;
  s.owned.add(skinId);
  if (!tutorial) updatePity(s.pity, final);

  result.skinId = skinId;
  result.rarity = final;
  result.cls = cls;
  return result;
}

/**
 * Equips `id` ('default' or an owned skin of class `cls`). Returns false and changes nothing otherwise.
 * An owned skin of a locked class may be equipped (the UI decides whether to offer it).
 */
export function equip(s: SkinState, cat: SkinCatalog, cls: SkinClassKey, id: string): boolean {
  if (!(SKIN_CLASSES as readonly string[]).includes(cls)) return false;
  if (id !== DEFAULT_SKIN_ID && (!s.owned.has(id) || cat.skinClass(id) !== cls)) return false;
  s.equipped[cls] = id;
  return true;
}
