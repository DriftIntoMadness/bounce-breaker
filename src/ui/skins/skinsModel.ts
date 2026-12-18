/**
 * DOM-free wiring logic of the skins integration (docs/specs/skins.md pieces 2 + 4):
 * the real catalogue from the registry, old-slot stats for the migration, the
 * debug URL params, the 0.5 s check timer, the achievement toast queue, the
 * collection grid model and the odds line. Unit-tested (skinsModel.test.ts).
 */
import {
  ACHIEVEMENT_CHECK_INTERVAL_S,
  BOX_SKINS_PER_CLASS,
  ACHIEVEMENTS,
  BOX_ODDS,
  BOX_PITY,
  DEFAULT_SKIN_ID,
  RARITIES,
  SKIN_CLASSES,
  TUTORIAL_BOX_CLASS,
  type Rarity,
  type SkinClassKey,
} from '../../config/skins';
import { ACHIEVEMENT_RING, type AchievementTracker } from '../../game/achievements';
import { CLASS_NAMES, CLS_MINI } from '../../game/economy';
import { formatNumber } from '../../game/format';
import { parseSave } from '../../game/save';
import type { SkinAccount } from '../../game/skinAccount';
import type { OldSlotStats } from '../../game/skinSave';
import { makeSkinCatalog, type SkinCatalog, type SkinCatalogEntry } from '../../game/skinState';
import { ALL_SKINS, defaultSkinOf, EXAMPLE_SKINS, skinById } from '../../skins';
import type { SkinDef } from '../../skins/types';
import { STR } from '../../text/strings';
import { ACHIEVEMENT_TEXT, SKINS_STR } from '../../text/skinsUi';

// ------------------------------------------------------------------ catalogue

/**
 * Catalogue entries of every game skin that can be owned (box + achievement skins; Defaults are implicit).
 * `examples`: the artists' example skins join as Basic box skins (debug `exskins=1`, tests).
 */
export function catalogEntries(examples: boolean, skins: readonly SkinDef[] = ALL_SKINS): SkinCatalogEntry[] {
  const out: SkinCatalogEntry[] = [];
  for (const s of skins) {
    if (s.source === 'box' || s.source === 'achievement') out.push({ id: s.id, cls: s.cls, rarity: s.rarity, source: s.source });
  }
  if (examples) for (const s of EXAMPLE_SKINS) out.push({ id: s.id, cls: s.cls, rarity: s.rarity, source: 'box' });
  return out;
}

/** The real catalogue for SkinAccount. */
export function registryCatalog(examples: boolean): SkinCatalog {
  return makeSkinCatalog(catalogEntries(examples));
}

// ------------------------------------------------------------------ migration input

function nonNeg(x: unknown): number {
  return typeof x === 'number' && Number.isFinite(x) && x > 0 ? x : 0;
}

/** What the skins migration needs from one slot's raw save (any supported version); null when missing / unusable. */
export function oldSlotStats(raw: string | null): OldSlotStats | null {
  const p = parseSave(raw);
  if (p.status !== 'ok' || !p.data) return null;
  const d = p.data as Record<string, unknown>;
  const st = typeof d.stats === 'object' && d.stats !== null ? (d.stats as Record<string, unknown>) : {};
  return {
    tier: Math.floor(nonNeg(d.tier)),
    pixelsBroken: nonNeg(st.pixelsBroken),
    bombsLaunched: nonNeg(st.bombsLaunched),
    runsFailed: nonNeg(st.runsFailed),
  };
}

// ------------------------------------------------------------------ debug params

/**
 * Skins debug URL params:
 *   boxes=N     – sets the boxes waiting to N (on every load, so it is the same after a reload)
 *   allskins=1  – owns every box and achievement skin of the catalogue
 *   equip=<id>  – owns and equips that skin for its class (a comma list equips several: equip=heavy.a,drill.b)
 *   exskins=1   – the artists' example skins join the catalogue as Basic box skins (also on when equip= names one)
 */
export interface SkinParams {
  boxes: number | null;
  allSkins: boolean;
  /** Skin ids to own and equip (empty: none). */
  equip: string[];
  examples: boolean;
}

export function parseSkinParams(search: string): SkinParams {
  const p = new URLSearchParams(search);
  const raw = p.get('boxes');
  const n = raw === null || raw.trim() === '' ? NaN : Number(raw);
  const equip = (p.get('equip') ?? '')
    .split(',')
    .map((x) => x.trim())
    .filter((x) => x !== '');
  const isExample = equip.some((id) => EXAMPLE_SKINS.some((s) => s.id === id));
  return {
    boxes: Number.isFinite(n) && n >= 0 ? Math.min(999, Math.floor(n)) : null,
    allSkins: p.get('allskins') === '1',
    equip,
    examples: p.get('exskins') === '1' || isExample,
  };
}

/** Applies the debug params to a loaded account. Returns true when something changed (save it). */
export function applySkinParams(acc: SkinAccount, prm: SkinParams, entries: readonly SkinCatalogEntry[]): boolean {
  let changed = false;
  if (prm.boxes !== null && acc.skins.boxes !== prm.boxes) {
    acc.skins.boxes = prm.boxes;
    changed = true;
  }
  if (prm.allSkins) {
    for (const e of entries) {
      if (!acc.skins.owned.has(e.id)) {
        acc.skins.owned.add(e.id);
        changed = true;
      }
    }
  }
  for (const id of prm.equip) {
    const cls = acc.catalog.skinClass(id);
    if (cls !== null) {
      if (!acc.skins.owned.has(id)) acc.skins.owned.add(id);
      if (acc.skins.equipped[cls] !== id) {
        acc.equip(cls, id);
        changed = true;
      }
    } else if (id.endsWith('.default')) {
      const c = id.slice(0, -'.default'.length) as SkinClassKey;
      if (SKIN_CLASSES.includes(c) && acc.skins.equipped[c] !== DEFAULT_SKIN_ID) {
        acc.equip(c, DEFAULT_SKIN_ID);
        changed = true;
      }
    }
  }
  return changed;
}

// ------------------------------------------------------------------ timing and toasts

/** "Every ACHIEVEMENT_CHECK_INTERVAL_S game seconds" (restarts when game time goes back, e.g. a new run). */
export class CheckTimer {
  private last = -Infinity;
  constructor(private readonly interval = ACHIEVEMENT_CHECK_INTERVAL_S) {}
  due(gameTime: number): boolean {
    if (gameTime < this.last) this.last = gameTime;
    if (gameTime - this.last < this.interval) return false;
    this.last = gameTime;
    return true;
  }
}

/** Queues achievement unlocks read from the tracker's ring buffer (no callbacks); the UI shows one at a time. */
export class ToastQueue {
  private read = 0;
  private readonly q = new Int16Array(64);
  private head = 0;
  private count = 0;

  /** Starts reading after the unlocks already there (the load check's unlocks still toast: call before it). */
  sync(t: AchievementTracker): void {
    this.read = t.events;
  }

  /** Takes new unlocks from the ring (at most ACHIEVEMENT_RING are kept between two polls). */
  poll(t: AchievementTracker): void {
    let from = this.read;
    if (t.events - from > ACHIEVEMENT_RING) from = t.events - ACHIEVEMENT_RING;
    for (let e = from; e < t.events; e++) {
      if (this.count >= this.q.length) break;
      this.q[(this.head + this.count) % this.q.length] = t.ring[e % ACHIEVEMENT_RING]!;
      this.count++;
    }
    this.read = t.events;
  }

  get size(): number {
    return this.count;
  }

  /** Next achievement index, or −1. */
  next(): number {
    if (this.count === 0) return -1;
    const k = this.q[this.head]!;
    this.head = (this.head + 1) % this.q.length;
    this.count--;
    return k;
  }
}

// ------------------------------------------------------------------ box guard

/** Box skins per class once a class's content is finished (20). */
const FULL_CLASS = RARITIES.reduce((n, r) => n + BOX_SKINS_PER_CLASS[r], 0);

/**
 * What opening the next box would do (lead, 2026-12-18: never waste a box while content is landing):
 * - 'skin': some unlocked class (the tutorial box: Basic only) has a not-owned box skin;
 * - 'wait': none has, and some unlocked class has fewer than 20 box skins in the catalogue (content not
 *   finished): the box stays waiting ("New skins coming soon");
 * - 'points': everything owned with every unlocked class complete: D2.7 skill points.
 */
export type BoxOutcome = 'skin' | 'wait' | 'points';

export function boxOutcome(acc: SkinAccount): BoxOutcome {
  const cat = acc.catalog;
  const classes: readonly SkinClassKey[] = acc.skins.tutorialBoxPending
    ? [TUTORIAL_BOX_CLASS]
    : SKIN_CLASSES.filter((c) => c === 'basic' || acc.isUnlocked(c));
  let incomplete = false;
  for (const c of classes) {
    let total = 0;
    for (const r of RARITIES) {
      for (const id of cat.boxSkins(c, r)) {
        total++;
        if (!acc.skins.owned.has(id)) return 'skin';
      }
    }
    if (total < FULL_CLASS) incomplete = true;
  }
  return incomplete ? 'wait' : 'points';
}

/** True when a waiting box may be opened now. */
export function canOpenBox(acc: SkinAccount): boolean {
  return acc.boxes > 0 && boxOutcome(acc) !== 'wait';
}

// ------------------------------------------------------------------ in-game skins

/** Skin def drawn for each game class id (CLASS_NAMES order; the mini gets the Splitter's); null = Default (the renderer's own look). */
export function renderDefs(equipped: Readonly<Record<SkinClassKey, string>>): (SkinDef | null)[] {
  return CLASS_NAMES.map((name, c) => {
    const key = (c === CLS_MINI ? 'splitter' : name) as SkinClassKey;
    const id = equipped[key];
    if (id === undefined || id === DEFAULT_SKIN_ID) return null;
    return skinById(id) ?? null;
  });
}

// ------------------------------------------------------------------ collection

export type GridKind = 'default' | 'box' | 'achievement';

export interface GridItem {
  /** Skin id ('default' for the Default). */
  id: string;
  /** The skin (the Default's def for 'default'); null for an achievement skin not drawn yet. */
  def: SkinDef | null;
  rarity: Rarity;
  kind: GridKind;
  owned: boolean;
  equipped: boolean;
  /** ACHIEVEMENTS index for an achievement skin, else −1. */
  ach: number;
}

/** Box skins of a class in the collection (registry order, plus examples when they are in the catalogue). */
function boxDefs(cls: SkinClassKey, examples: boolean): SkinDef[] {
  const out = ALL_SKINS.filter((s) => s.cls === cls && s.source === 'box');
  if (examples) for (const s of EXAMPLE_SKINS) if (s.cls === cls) out.push(s);
  return out;
}

/** The collection grid of a class: Default, box skins, then its achievement skins (ACHIEVEMENTS order). */
export function collectionGrid(acc: SkinAccount, cls: SkinClassKey, examples: boolean): GridItem[] {
  const owned = acc.skins.owned;
  const eq = acc.skins.equipped[cls];
  const items: GridItem[] = [
    { id: DEFAULT_SKIN_ID, def: defaultSkinOf(cls), rarity: 'common', kind: 'default', owned: true, equipped: eq === DEFAULT_SKIN_ID, ach: -1 },
  ];
  for (const s of boxDefs(cls, examples)) {
    items.push({ id: s.id, def: s, rarity: s.rarity, kind: 'box', owned: owned.has(s.id), equipped: eq === s.id, ach: -1 });
  }
  ACHIEVEMENTS.forEach((a, k) => {
    if (a.rewardClass !== cls) return;
    const def = skinById(a.rewardSkinId) ?? null;
    // Owned only when the catalogue knows it (an achievement skin not drawn yet cannot be equipped).
    const has = owned.has(a.rewardSkinId) && acc.catalog.skinClass(a.rewardSkinId) === cls;
    items.push({ id: a.rewardSkinId, def, rarity: a.rewardRarity, kind: 'achievement', owned: has, equipped: eq === a.rewardSkinId, ach: k });
  });
  return items;
}

/** Owned and total of a grid. */
export function gridCount(items: readonly GridItem[]): { owned: number; total: number } {
  let o = 0;
  for (const it of items) if (it.owned) o++;
  return { owned: o, total: items.length };
}

/** Owned / total over every class. */
export function totalCount(acc: SkinAccount, examples: boolean): { owned: number; total: number } {
  let o = 0;
  let t = 0;
  for (const c of SKIN_CLASSES) {
    const n = gridCount(collectionGrid(acc, c, examples));
    o += n.owned;
    t += n.total;
  }
  return { owned: o, total: t };
}

// ------------------------------------------------------------------ text helpers

/** "Common 50% · Uncommon 28% · …" from BOX_ODDS. */
export function oddsLine(): string {
  return SKINS_STR.oddsLine(RARITIES.map((r) => SKINS_STR.oddsPart(STR.rarityNames[r], `${Math.round(BOX_ODDS[r] * 1000) / 10}%`)));
}

/** "Rare+ at least every 4 boxes, …" from BOX_PITY. */
export function pityLine(): string {
  const every = (r: Rarity): number => BOX_PITY.find((p) => p.rarity === r)?.every ?? 0;
  return SKINS_STR.pityLine(every('rare'), every('epic'), every('legendary'));
}

/** Achievement name (writer's text, else the draft name). */
export function achievementName(k: number): string {
  const a = ACHIEVEMENTS[k]!;
  return ACHIEVEMENT_TEXT[a.id]?.name ?? a.draftName;
}

/** Achievement condition line. */
export function achievementCondition(k: number): string {
  const a = ACHIEVEMENTS[k]!;
  return ACHIEVEMENT_TEXT[a.id]?.condition ?? `${a.counter} ≥ ${a.threshold}`;
}

/** A counter for progress lines: "1,000" up to a million, then the game's short format. */
export function countText(n: number): string {
  const v = Math.floor(Math.max(0, n));
  return v < 1e6 ? v.toLocaleString('en-US') : formatNumber(v);
}

/** A skin's display name: its text, else a name made from the id slug ("basic.moon-blink" → "Moon Blink"). */
export function skinName(id: string, name: string | undefined): string {
  if (name) return name;
  const slug = id.includes('.') ? id.slice(id.indexOf('.') + 1) : id;
  return slug
    .replace(/^ach-/, '')
    .split('-')
    .filter((w) => w.length > 0)
    .map((w) => w[0]!.toUpperCase() + w.slice(1))
    .join(' ');
}

/** Number of reveal-burst particles and chime steps by rarity (rarer = bigger). */
export const BURST_PARTICLES: Readonly<Record<Rarity, number>> = { common: 24, uncommon: 36, rare: 56, epic: 84, legendary: 120 };
