import { HP_EPSILON, LEVELS, TREE_NODES } from '../config/balance';
import { CLS_BASIC, CLS_HEAVY, type BallClass } from './economy';
import { clampLevel, type Game, type GameStats } from './game';
import { freshTreeLevels, NODE_ROOT, nodeIndex } from './tree';

/** localStorage key of the save (namespaced: all of the account's Pages sites share one origin). */
export const SAVE_KEY = 'bounce-breaker:save';
/** Current save format version. */
export const SAVE_VERSION = 2;
/** Highest tier accepted from a save (keeps tier^TIER_HP_EXPONENT HP finite). */
const MAX_SAVED_TIER = 1e6;

/** Where the save JSON lives. Phase 2: localStorage; phase 5: Capacitor Preferences; phase 6: cloud. */
export interface SaveStore {
  /** The saved JSON, or null if there is none. Never throws for a missing/unreadable store. */
  load(): Promise<string | null>;
  save(json: string): Promise<void>;
  clear(): Promise<void>;
  /** Keeps a copy of an unusable save under "<key>-<suffix>" (e.g. "corrupt", "backup-v99"). */
  backup(suffix: string, raw: string): Promise<void>;
}

/** The subset of the Web Storage API LocalSaveStore needs (injectable for tests). */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** SaveStore on localStorage, key `bounce-breaker:save`; backups go to `bounce-breaker:save-<suffix>`. */
export class LocalSaveStore implements SaveStore {
  constructor(
    private readonly storage?: StorageLike,
    readonly key: string = SAVE_KEY,
  ) {}

  private get s(): StorageLike {
    return this.storage ?? globalThis.localStorage;
  }

  async load(): Promise<string | null> {
    try {
      return this.s.getItem(this.key);
    } catch {
      return null;
    }
  }
  async save(json: string): Promise<void> {
    this.s.setItem(this.key, json);
  }
  async clear(): Promise<void> {
    this.s.removeItem(this.key);
  }
  async backup(suffix: string, raw: string): Promise<void> {
    this.s.setItem(`${this.key}-${suffix}`, raw);
  }
}

/** In-memory SaveStore (tests, ?nosave=1). `items` holds the main key and backups. */
export class MemorySaveStore implements SaveStore {
  readonly items = new Map<string, string>();
  constructor(readonly key: string = SAVE_KEY) {}
  async load(): Promise<string | null> {
    return this.items.get(this.key) ?? null;
  }
  async save(json: string): Promise<void> {
    this.items.set(this.key, json);
  }
  async clear(): Promise<void> {
    this.items.delete(this.key);
  }
  async backup(suffix: string, raw: string): Promise<void> {
    this.items.set(`${this.key}-${suffix}`, raw);
  }
}

/** Save format version 2 (docs/specs/phase2b-camera-summon-levels-sound.md "Save v2"). */
export interface SaveDataV2 {
  v: 2;
  savedAt: number;
  coins: number;
  /** Index into LEVELS. */
  level: number;
  picture: { id: string; tier: number; hp: number[] };
  balls: { basic: number; heavy: number };
  selected: BallClass;
  seenHeavy: boolean;
  hintDone: boolean;
  tree: Record<string, number>;
  /** Game seconds until the Bomb is ready (a bomb in flight is not saved). */
  bomb: { cooldown: number };
  stats: GameStats;
  settings: { sound: boolean };
}

/** Snapshot of the game as save data. `now` = ms timestamp (Date.now()). */
export function serializeSave(game: Game, now: number): SaveDataV2 {
  const tree: Record<string, number> = {};
  for (let i = 0; i < TREE_NODES.length; i++) if (i !== NODE_ROOT) tree[TREE_NODES[i]!.id] = game.tree[i]!;
  return {
    v: 2,
    savedAt: now,
    coins: game.coins,
    level: game.level,
    picture: { id: game.picture.id, tier: game.board.tier, hp: Array.from(game.board.hp) },
    balls: { basic: game.owned[CLS_BASIC]!, heavy: game.owned[CLS_HEAVY]! },
    selected: game.selected,
    seenHeavy: game.seenHeavy,
    hintDone: game.hintDone,
    tree,
    bomb: { cooldown: game.bomb.active ? 0 : game.bomb.cooldown },
    stats: { ...game.stats },
    settings: { sound: game.settings.sound },
  };
}

export function saveToJson(game: Game, now: number): string {
  return JSON.stringify(serializeSave(game, now));
}

type Obj = Record<string, unknown>;

/** MIGRATIONS[n] turns a version-n save object into version n+1. */
export type Migrations = Readonly<Record<number, (o: Obj) => Obj>>;

/**
 * Migrations: MIGRATIONS[n] turns a version-n object into version n+1
 * (it must set `v` to n + 1). Add one per format change and bump
 * SAVE_VERSION; never break old saves. See save.test.ts "migrations" for the
 * pattern.
 */
const MIGRATIONS: Migrations = {
  // v1 was always on the gift (p1): land on its level; levels before it count as done.
  1: (o) => ({ ...o, v: 2, level: Math.max(0, LEVELS.findIndex((l) => l.id === 'p1')) }),
};

export type ParseStatus = 'missing' | 'ok' | 'corrupt' | 'too-new';

export interface ParsedSave {
  status: ParseStatus;
  /** Current-version object when status = 'ok' (fields not yet validated; applySave does that). */
  data: Obj | null;
  /** When set, the raw string must be copied to backup key "<key>-<suffix>" before starting fresh. */
  backupSuffix: string | null;
}

function isObj(x: unknown): x is Obj {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

/**
 * First half of the loading rules: JSON, version check, migrations. Never throws.
 * `migrations` / `version` are injectable for tests only.
 */
export function parseSave(raw: string | null, migrations: Migrations = MIGRATIONS, version: number = SAVE_VERSION): ParsedSave {
  if (raw === null) return { status: 'missing', data: null, backupSuffix: null };
  let o: unknown;
  try {
    o = JSON.parse(raw);
  } catch {
    return { status: 'corrupt', data: null, backupSuffix: 'corrupt' };
  }
  if (!isObj(o) || typeof o.v !== 'number' || !Number.isInteger(o.v) || o.v < 1) {
    return { status: 'corrupt', data: null, backupSuffix: 'corrupt' };
  }
  if (o.v > version) return { status: 'too-new', data: null, backupSuffix: `backup-v${o.v}` };
  let cur: Obj = o;
  try {
    while ((cur.v as number) < version) {
      const from = cur.v as number;
      const m = migrations[from];
      if (!m) return { status: 'corrupt', data: null, backupSuffix: 'corrupt' };
      const next: unknown = m(cur);
      // A migration that does not move the version forward would loop forever: treat as corrupt.
      if (!isObj(next) || typeof next.v !== 'number' || !Number.isInteger(next.v) || next.v <= from || next.v > version) {
        return { status: 'corrupt', data: null, backupSuffix: 'corrupt' };
      }
      cur = next;
    }
  } catch {
    return { status: 'corrupt', data: null, backupSuffix: 'corrupt' };
  }
  return { status: 'ok', data: cur, backupSuffix: null };
}

function num(x: unknown, fallback: number): number {
  return typeof x === 'number' && Number.isFinite(x) ? x : fallback;
}
function nonNeg(x: unknown): number {
  const v = num(x, 0);
  return v > 0 ? v : 0;
}
function bool(x: unknown): boolean {
  return x === true;
}

/**
 * Second half of the loading rules: puts a parsed (current-version) save
 * into `game`, field by field. Missing or bad fields take fresh defaults;
 * unknown tree ids are ignored; levels clamped to 0..max; ball counts
 * clamped to a 300 total; bad coins → 0; level clamped; picture id not the
 * level's, or wrong hp length → picture rebuilt at the saved tier (tier 1
 * except on the last level). Balls regroup. A save with 0
 * pixels left is rebuilt one tier higher immediately. Never throws.
 */
export function applySave(game: Game, data: Obj): void {
  game.reset();

  // Tree first: the selected class and prices depend on it.
  const levels = freshTreeLevels();
  const tree = isObj(data.tree) ? data.tree : {};
  for (const id of Object.keys(tree)) {
    const i = nodeIndex(id);
    if (i < 0 || i === NODE_ROOT) continue;
    const lv = Math.floor(num(tree[id], 0));
    levels[i] = Math.max(0, Math.min(TREE_NODES[i]!.max, lv));
  }
  game.tree.set(levels);
  game.refreshDerived();

  game.coins = nonNeg(data.coins);

  // Level and picture. Only the last level is played above tier 1.
  game.selectLevelForLoad(clampLevel(data.level, game.levelCount));
  const board = game.board;
  const pic = isObj(data.picture) ? data.picture : {};
  const tierRaw = Math.floor(num(pic.tier, 1));
  const tier = !game.onLastLevel ? 1 : tierRaw >= 1 ? Math.min(tierRaw, MAX_SAVED_TIER) : 1;
  const hp = pic.hp;
  const n = board.width * board.height;
  if (
    pic.id === game.picture.id &&
    Array.isArray(hp) &&
    hp.length === n &&
    hp.every((v) => typeof v === 'number' && Number.isFinite(v))
  ) {
    board.setTier(tier);
    const vals = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const max = board.maxHp[i]!;
      const v = hp[i] as number;
      vals[i] = max === 0 || v <= HP_EPSILON ? 0 : Math.min(v, max);
    }
    board.loadHp(vals);
  } else {
    board.rebuild(tier);
  }

  // Balls (counts only; they regroup).
  const balls = isObj(data.balls) ? data.balls : {};
  game.setBallCounts(nonNeg(balls.basic), nonNeg(balls.heavy));

  game.selected = 'basic';
  if (data.selected === 'heavy') game.select('heavy');
  game.seenHeavy = bool(data.seenHeavy);
  game.hintDone = bool(data.hintDone) || game.balls.count > 0;

  const st = isObj(data.stats) ? data.stats : {};
  const s = game.stats;
  s.pixelsBroken = nonNeg(st.pixelsBroken);
  s.coinsEarned = nonNeg(st.coinsEarned);
  s.picturesCleared = nonNeg(st.picturesCleared);
  s.ballsBought = nonNeg(st.ballsBought);
  s.bombsLaunched = nonNeg(st.bombsLaunched);
  s.taps = nonNeg(st.taps);
  s.playSeconds = nonNeg(st.playSeconds);

  const settings = isObj(data.settings) ? data.settings : {};
  game.settings = { sound: settings.sound !== false };

  // Bomb: a bomb in flight is not saved, so it is ready or recharging.
  const bomb = isObj(data.bomb) ? data.bomb : {};
  if (game.derived.bombUnlocked) {
    const cd = Math.min(nonNeg(bomb.cooldown), game.derived.bombCooldown);
    game.bomb.startCooldown(cd);
    if (cd > 0) game.bomb.cooldownTotal = game.derived.bombCooldown;
  }

  if (board.pixelsLeft === 0) game.startNextPicture();
}

export type LoadOutcome = ParseStatus;

/**
 * Loads the save from `store` into `game` following every loading rule.
 * Unusable saves are copied to a backup key first, then the game starts
 * fresh. Never throws; returns what happened.
 */
export async function loadGame(store: SaveStore, game: Game): Promise<LoadOutcome> {
  let raw: string | null;
  try {
    raw = await store.load();
  } catch {
    raw = null;
  }
  const parsed = parseSave(raw);
  if (parsed.backupSuffix !== null && raw !== null) {
    try {
      await store.backup(parsed.backupSuffix, raw);
    } catch {
      // Storage full or unavailable: still start fresh, never crash.
    }
  }
  if (parsed.status === 'ok' && parsed.data) {
    try {
      applySave(game, parsed.data);
    } catch {
      // Keep the only copy before starting fresh: the next autosave overwrites the main key.
      try {
        await store.backup('corrupt', raw!);
      } catch {
        // Storage full or unavailable: still start fresh, never crash.
      }
      game.reset();
      return 'corrupt';
    }
  } else {
    game.reset();
  }
  return parsed.status;
}
