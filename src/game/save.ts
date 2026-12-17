import { HP_EPSILON, MAX_BALLS, MAX_TIER, TREE_NODES } from '../config/balance';
import type { BallClass } from './economy';
import type { Game, GameStats, LastRunResult } from './game';
import { freshTreeLevels, NODE_ROOT, nodeIndex } from './tree';

/** localStorage key of the save (namespaced: all of the account's Pages sites share one origin). */
export const SAVE_KEY = 'bounce-breaker:save';
/** Current save format version. */
export const SAVE_VERSION = 3;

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

/** The run in progress (save v3), or null between runs. */
export interface SavedRun {
  mapId: string;
  tier: number;
  hp: number[];
  wallet: number;
  earned: number;
  freeLeft: number;
  boughtBasic: number;
  boughtHeavy: number;
  /** [class id, ball HP left] per living ball. */
  balls: Array<[number, number]>;
  bombCooldown: number;
}

/** Save format version 3 (docs/specs/phase2c-runs-economy.md "Save v3"). */
export interface SaveDataV3 {
  v: 3;
  savedAt: number;
  bank: number;
  /** Highest unlocked tier = the tier of the next run. */
  tier: number;
  /** Best progress % on that tier. */
  best: number;
  tree: Record<string, number>;
  run: SavedRun | null;
  selected: BallClass;
  seenHeavy: boolean;
  hintDone: boolean;
  hintWearDone: boolean;
  hint90Done: boolean;
  /** Result shown on the summary (null while playing or before the first run end). */
  lastRun?: LastRunResult | null;
  stats: GameStats;
  settings: { sound: boolean };
}

/** Pixel HP rounded to 7 significant digits for a smaller save (0 stays exactly 0). */
export function roundHp(v: number): number {
  return v === 0 ? 0 : Number(v.toPrecision(7));
}

/** A saved lastRun, or null if missing or malformed. */
function parseLastRun(o: unknown): LastRunResult | null {
  if (!isObj(o) || typeof o.mapId !== 'string' || typeof o.won !== 'boolean') return null;
  const tier = o.tier;
  if (typeof tier !== 'number' || !Number.isInteger(tier) || tier < 0) return null;
  return {
    tier,
    mapId: o.mapId,
    won: o.won,
    endProgress: Math.min(100, nonNeg(o.endProgress)),
    bestProgress: Math.min(100, nonNeg(o.bestProgress)),
    earned: nonNeg(o.earned),
    clearBonus: nonNeg(o.clearBonus),
    bankAfter: nonNeg(o.bankAfter),
  };
}

/**
 * Snapshot of the game as save data. `now` = ms timestamp (Date.now()).
 * A run in its win / fail banner is saved as finished (bank, tier and best
 * already applied, run null), so loading it shows the summary.
 */
export function serializeSave(game: Game, now: number): SaveDataV3 {
  const tree: Record<string, number> = {};
  for (let i = 0; i < TREE_NODES.length; i++) if (i !== NODE_ROOT) tree[TREE_NODES[i]!.id] = game.tree[i]!;
  let bank = game.bank;
  let tier = game.tier;
  let best = game.bestProgress;
  let run: SavedRun | null = null;
  let lastRun: LastRunResult | null = game.lastRun ? { ...game.lastRun } : null;
  const phase = game.runPhase;
  if (phase === 'won-banner' || phase === 'fail-banner') {
    const r = game.run;
    bank += r.earned;
    if (phase === 'won-banner') {
      tier += 1;
      best = 0;
    } else {
      best = Math.max(best, r.endProgress);
    }
    lastRun = {
      tier: game.tier,
      mapId: game.mapId,
      won: phase === 'won-banner',
      endProgress: r.endProgress,
      bestProgress: best,
      earned: r.earned,
      clearBonus: r.clearBonus,
      bankAfter: bank,
    };
  } else if (phase === 'playing') {
    const b = game.balls;
    const balls: Array<[number, number]> = [];
    for (let i = 0; i < b.count; i++) balls.push([b.cls[i]!, b.hp[i]!]);
    const r = game.run;
    run = {
      mapId: game.mapId,
      tier: game.tier,
      hp: Array.from(game.board.hp, roundHp),
      wallet: game.wallet,
      earned: r.earned,
      freeLeft: r.freeLeft,
      boughtBasic: r.boughtBasic,
      boughtHeavy: r.boughtHeavy,
      balls,
      bombCooldown: game.bomb.active ? 0 : game.bomb.cooldown,
    };
  }
  const stats = { ...game.stats };
  if (phase === 'won-banner' || phase === 'fail-banner') {
    stats.runs++;
    if (phase === 'fail-banner') stats.runsFailed++;
  }
  return {
    v: 3,
    savedAt: now,
    bank,
    tier,
    best,
    tree,
    run,
    selected: game.selected,
    seenHeavy: game.seenHeavy,
    hintDone: game.hintDone,
    hintWearDone: game.hintWearDone,
    hint90Done: game.hint90Done,
    lastRun: phase === 'playing' ? null : lastRun,
    stats,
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
  // v1 → v2 (phase 2b) added the level; v3 drops it anyway.
  1: (o) => ({ ...o, v: 2 }),
  // v2 → v3 (phase 2c runs): tree, stats, settings and hint flags kept; bank 0, tier 0, no run; coins and balls dropped.
  2: (o) => ({
    v: 3,
    savedAt: o.savedAt,
    bank: 0,
    tier: 0,
    best: 0,
    tree: o.tree,
    run: null,
    selected: o.selected,
    seenHeavy: o.seenHeavy,
    hintDone: o.hintDone,
    hintWearDone: false,
    hint90Done: false,
    stats: o.stats,
    settings: o.settings,
  }),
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
 * Second half of the loading rules (save v3): puts a parsed save into
 * `game`, field by field. Missing or bad fields take fresh defaults; unknown
 * tree ids are ignored; levels clamped to 0..max; a run whose tier, map or
 * hp length does not match is dropped (bank kept). Run null: tier 0 starts
 * the tutorial run; otherwise the game waits on the summary/tree. Never throws.
 */
export function applySave(game: Game, data: Obj): void {
  game.reset();

  // Tree first: derived values (ball HP, free balls, prices) depend on it.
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

  game.bank = nonNeg(data.bank);
  const tierRaw = data.tier;
  game.tier = typeof tierRaw === 'number' && Number.isInteger(tierRaw) && tierRaw >= 0 ? Math.min(tierRaw, MAX_TIER) : 0;
  game.bestProgress = Math.min(100, nonNeg(data.best));

  game.selected = 'basic';
  if (data.selected === 'heavy') game.select('heavy');
  game.seenHeavy = bool(data.seenHeavy);
  game.hintWearDone = bool(data.hintWearDone);
  game.hint90Done = bool(data.hint90Done);

  const st = isObj(data.stats) ? data.stats : {};
  const s = game.stats;
  s.pixelsBroken = nonNeg(st.pixelsBroken);
  s.coinsEarned = nonNeg(st.coinsEarned);
  s.picturesCleared = nonNeg(st.picturesCleared);
  s.ballsBought = nonNeg(st.ballsBought);
  s.ballsBroken = nonNeg(st.ballsBroken);
  s.bombsLaunched = nonNeg(st.bombsLaunched);
  s.runs = nonNeg(st.runs);
  s.runsFailed = nonNeg(st.runsFailed);
  s.taps = nonNeg(st.taps);
  s.playSeconds = nonNeg(st.playSeconds);

  const settings = isObj(data.settings) ? data.settings : {};
  game.settings = { sound: settings.sound !== false };

  // The run in progress.
  const run = isObj(data.run) ? data.run : null;
  const mapId = run && typeof run.mapId === 'string' ? run.mapId : '';
  const pic = game.pictures.get(mapId);
  const hp = run ? run.hp : null;
  const valid =
    run !== null &&
    run.tier === game.tier &&
    pic !== undefined &&
    mapId === game.mapIdFor(game.tier) &&
    Array.isArray(hp) &&
    hp.length === pic.width * pic.height &&
    hp.every((v) => typeof v === 'number' && Number.isFinite(v)) &&
    hp.some((v) => (v as number) > HP_EPSILON);
  if (!valid) {
    if (game.tier === 0) {
      game.startRun(); // fresh tutorial run
    } else {
      game.startRun();
      game.runPhase = 'summary'; // the summary (lastRun) or the tree is shown; Play starts a fresh run
      game.balls.clear();
      game.lastRun = parseLastRun(data.lastRun);
    }
    game.hintDone = bool(data.hintDone);
    return;
  }

  game.startRun();
  const board = game.board;
  const n = board.width * board.height;
  // Max HP for this tier on this map, to clamp the saved values.
  game.restoreRun(mapId, new Float64Array(n));
  const vals = new Float64Array(n);
  const arr = hp as number[];
  for (let i = 0; i < n; i++) {
    const max = game.board.maxHp[i]!;
    const v = arr[i]!;
    vals[i] = max === 0 || v <= HP_EPSILON ? 0 : Math.min(v, max);
  }
  game.board.loadHp(vals);
  game.wallet = nonNeg(run.wallet);
  const r = game.run;
  r.earned = Math.max(nonNeg(run.earned), 0);
  r.freeLeft = Math.min(game.derived.freeBalls, Math.floor(nonNeg(run.freeLeft)));
  r.boughtBasic = Math.floor(nonNeg(run.boughtBasic));
  r.boughtHeavy = Math.floor(nonNeg(run.boughtHeavy));
  const balls = Array.isArray(run.balls) ? run.balls : [];
  const maxHp = game.derived.ballHp;
  let added = 0;
  for (const b of balls) {
    if (added >= MAX_BALLS) break;
    if (!Array.isArray(b)) continue;
    const cls = b[0] === 1 && game.derived.heavyUnlocked ? 1 : 0;
    const left = Math.max(1, Math.min(maxHp, Math.round(num(b[1], maxHp))));
    game.addLoadedBall(cls, left);
    added++;
  }
  game.regroup();
  if (game.derived.bombUnlocked) {
    const cd = Math.min(nonNeg(run.bombCooldown), game.derived.bombCooldown);
    game.bomb.startCooldown(cd);
    if (cd > 0) game.bomb.cooldownTotal = game.derived.bombCooldown;
  }
  game.hintDone = bool(data.hintDone) || added > 0;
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
