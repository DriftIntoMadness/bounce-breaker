/**
 * Account-wide data shared by every save slot (phase 4f, docs/specs/phase4f-menu.md §6):
 * tutorial done, settings, gallery (beaten picture ids), classes unlocked in
 * any slot, the last slot played. Stored under META_KEY through a SaveStore.
 * Unknown top-level fields (e.g. the skins session's `skins` section) are kept
 * untouched. Headless: no DOM.
 */
import { BALL_CLASSES, MAPS, TIERS_PER_MAP, TUTORIAL_MAP, type BallClassKey } from '../config/balance';
import type { GameSettings } from './game';
import { parseSave, SAVE_KEY, type SaveStore } from './save';
import { mapIdForTier } from './tiers';

export const META_KEY = 'bounce-breaker:meta';
export const META_VERSION = 1;
/** Number of save slots. */
export const SLOT_COUNT = 3;

/** localStorage key of save slot n (1-based). Slot 1 keeps the pre-4f key, so old saves are slot 1. */
export function slotKey(n: number): string {
  return n <= 1 ? SAVE_KEY : `${SAVE_KEY}:${n}`;
}

export interface MetaData {
  v: number;
  tutorialDone: boolean;
  settings: GameSettings;
  /** Picture ids beaten in any slot (Tier 3 cleared; the tutorial heart once cleared), in no particular order. */
  gallery: string[];
  /** Ball classes unlocked in any slot ('basic' always). */
  unlockedClasses: BallClassKey[];
  /** Slot played last (1..SLOT_COUNT). */
  lastSlot: number;
  [extra: string]: unknown;
}

const isObj = (o: unknown): o is Record<string, unknown> => typeof o === 'object' && o !== null && !Array.isArray(o);

const CLASS_KEYS: ReadonlySet<string> = new Set(BALL_CLASSES.filter((c) => c.buyable).map((c) => c.key));

function freshMeta(settings: GameSettings): MetaData {
  return { v: META_VERSION, tutorialDone: false, settings: { ...settings }, gallery: [], unlockedClasses: ['basic'], lastSlot: 1 };
}

/**
 * Meta from its JSON (or a fresh one when missing or unusable). Never throws.
 * `backupSuffix` (like parseSave's): when set, the raw string must be copied to
 * "<key>-<suffix>" before anything writes the meta. Unreadable JSON → 'corrupt'
 * (starts fresh); a meta written by a newer build (v > META_VERSION, e.g. after a
 * rolled-back deploy) → 'backup-v<N>', and it is still used: every section kept,
 * its `v` kept so the newer build does not migrate its own data again.
 */
export function parseMeta(raw: string | null, defaults: GameSettings): { meta: MetaData; fresh: boolean; backupSuffix: string | null } {
  let o: unknown = null;
  if (raw !== null) {
    try {
      o = JSON.parse(raw);
    } catch {
      o = null;
    }
  }
  if (raw === null) return { meta: freshMeta(defaults), fresh: true, backupSuffix: null };
  if (!isObj(o) || typeof o.v !== 'number' || !Number.isFinite(o.v)) return { meta: freshMeta(defaults), fresh: true, backupSuffix: 'corrupt' };
  const newer = o.v > META_VERSION;
  const s = isObj(o.settings) ? o.settings : {};
  const bool = (v: unknown, d: boolean): boolean => (typeof v === 'boolean' ? v : d);
  const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  const classes = strings(o.unlockedClasses).filter((k) => CLASS_KEYS.has(k)) as BallClassKey[];
  if (!classes.includes('basic')) classes.unshift('basic');
  const slot = typeof o.lastSlot === 'number' && Number.isInteger(o.lastSlot) && o.lastSlot >= 1 && o.lastSlot <= SLOT_COUNT ? o.lastSlot : 1;
  const meta: MetaData = {
    ...o, // unknown fields (other sections) kept as they are
    v: newer ? o.v : META_VERSION,
    tutorialDone: bool(o.tutorialDone, false),
    settings: { sound: bool(s.sound, defaults.sound), shake: bool(s.shake, defaults.shake), haptics: bool(s.haptics, defaults.haptics) },
    gallery: [...new Set(strings(o.gallery))],
    unlockedClasses: [...new Set(classes)],
    lastSlot: slot,
  };
  return { meta, fresh: false, backupSuffix: newer ? `backup-v${o.v}` : null };
}

/** Buyable ball classes unlocked by a tree (`level(nodeId)` = that node's level); Basic always. */
export function unlockedClassKeys(level: (nodeId: string) => number): BallClassKey[] {
  const out: BallClassKey[] = [];
  for (const c of BALL_CLASSES) if (c.buyable && (c.unlockNode === null || level(c.unlockNode) >= 1)) out.push(c.key);
  return out;
}

/** What a slot's save says about the account: its tier, unlocked classes, settings. Null when missing/unusable. */
export interface SlotFacts {
  tier: number;
  skillPoints: number;
  /** A run is in progress (Continue resumes it). */
  inRun: boolean;
  /** Ball classes this slot has unlocked ('basic' always). */
  classes: BallClassKey[];
  settings: Partial<GameSettings>;
}

/** Facts from a slot's raw save JSON (any supported version; migrated in memory, never written). */
export function slotFacts(raw: string | null): SlotFacts | null {
  const parsed = parseSave(raw);
  const d = parsed.status === 'ok' ? parsed.data : null;
  if (!d) return null;
  const tier = typeof d.tier === 'number' && Number.isFinite(d.tier) && d.tier >= 0 ? Math.floor(d.tier) : 0;
  const skillPoints = typeof d.skillPoints === 'number' && Number.isFinite(d.skillPoints) ? Math.max(0, d.skillPoints) : 0;
  const tree = isObj(d.tree) ? d.tree : {};
  const classes = unlockedClassKeys((id) => {
    const v = tree[id];
    return typeof v === 'number' ? v : 0;
  });
  const s = isObj(d.settings) ? d.settings : {};
  const settings: Partial<GameSettings> = {};
  if (typeof s.sound === 'boolean') settings.sound = s.sound;
  if (typeof s.shake === 'boolean') settings.shake = s.shake;
  if (typeof s.haptics === 'boolean') settings.haptics = s.haptics;
  return { tier, skillPoints, inRun: isObj(d.run), classes, settings };
}

/**
 * Picture ids beaten by a game whose highest unlocked tier is `tier`: the tutorial
 * heart once tier ≥ 1, and every map whose Tier 3 (tiers 3, 6, 9, …) is below `tier`.
 */
export function beatenPictures(tier: number, has: (id: string) => boolean = () => true): string[] {
  const out: string[] = [];
  if (tier >= 1) out.push(TUTORIAL_MAP);
  const loop = MAPS.length * TIERS_PER_MAP;
  const last = Math.min(tier - 1, loop);
  for (let t = TIERS_PER_MAP; t <= last; t += TIERS_PER_MAP) out.push(mapIdForTier(t, has));
  return [...new Set(out)];
}

/**
 * The account-wide meta: load once, change through the methods, `save()` writes it.
 * The skins session keeps its data in `getSection('skins')` / `setSection('skins', …)`.
 */
export class Meta {
  private listeners: Array<() => void> = [];

  constructor(
    private readonly store: SaveStore,
    public data: MetaData,
  ) {}

  /**
   * Loads META_KEY from `store` (fresh when missing; `defaults` = settings for a fresh meta).
   * An unreadable or newer-build meta is copied to its backup key before this returns,
   * so no later save can lose it.
   */
  static async load(store: SaveStore, defaults: GameSettings): Promise<{ meta: Meta; fresh: boolean }> {
    let raw: string | null;
    try {
      raw = await store.load();
    } catch {
      raw = null;
    }
    const { meta, fresh, backupSuffix } = parseMeta(raw, defaults);
    if (backupSuffix !== null && raw !== null) {
      try {
        await store.backup(backupSuffix, raw);
      } catch {
        // storage full or blocked: nothing more can be done here
      }
    }
    return { meta: new Meta(store, meta), fresh };
  }

  get tutorialDone(): boolean {
    return this.data.tutorialDone;
  }
  get unlockedClasses(): readonly BallClassKey[] {
    return this.data.unlockedClasses;
  }
  get gallery(): readonly string[] {
    return this.data.gallery;
  }

  /** Writes the meta (errors ignored: storage full or blocked, the next save tries again). */
  save(): void {
    this.store.save(JSON.stringify(this.data)).catch(() => {});
  }

  /** A section owned by another feature (e.g. 'skins'); undefined when missing. */
  getSection(name: string): unknown {
    return this.data[name];
  }
  /** Replaces a section and saves. */
  setSection(name: string, value: unknown): void {
    if (name in RESERVED) throw new Error(`meta section '${name}' is reserved`);
    this.data[name] = value;
    this.save();
  }

  /** Called after any change merged by `noteSlot` (class unlocked, picture beaten, tutorial done). */
  onChange(fn: () => void): void {
    this.listeners.push(fn);
  }

  /** Merges what a slot has reached (tier, unlocked classes). Returns true (and notifies) when something new was added. */
  noteSlot(tier: number, classes: readonly BallClassKey[], has?: (id: string) => boolean): boolean {
    let changed = false;
    if (tier >= 1 && !this.data.tutorialDone) {
      this.data.tutorialDone = true;
      changed = true;
    }
    for (const id of beatenPictures(tier, has)) {
      if (!this.data.gallery.includes(id)) {
        this.data.gallery.push(id);
        changed = true;
      }
    }
    for (const k of classes) {
      if (!this.data.unlockedClasses.includes(k)) {
        this.data.unlockedClasses.push(k);
        changed = true;
      }
    }
    if (changed) for (const fn of this.listeners) fn();
    return changed;
  }
}

const RESERVED: Readonly<Record<string, true>> = { v: true, tutorialDone: true, settings: true, gallery: true, unlockedClasses: true, lastSlot: true };
