import { HP_EPSILON, MAX_BALLS, MAX_TIER, TIERS_PER_MAP, TREE_NODES, V4_COINS_PER_CLEAR_BUDGETS } from '../config/balance';
import { CLASS_COUNT, CLS_MINI, runPoints } from './economy';
import type { BetweenRunsScreen, Game, GameStats, LastRunResult } from './game';
import { budget, levelNumber } from './tiers';
import { freshTreeLevels, isNodeMaxed, isNodeUnlocked, nextNodeCost, NODE_COUNT, NODE_ROOT, nodeIndex } from './tree';

/** localStorage key of the save (namespaced: all of the account's Pages sites share one origin). */
export const SAVE_KEY = 'bounce-breaker:save';
/** Current save format version. */
export const SAVE_VERSION = 7;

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

/** The run in progress (save v4–v7), or null between runs. */
export interface SavedRun {
  mapId: string;
  tier: number;
  hp: number[];
  earned: number;
  freeLeft: number;
  boughtBasic: number;
  boughtHeavy: number;
  /** v6: paid balls bought this run per class id (index = id); missing (v5) = from boughtBasic / boughtHeavy. */
  bought?: number[];
  /** [class id, ball HP left] per living ball (v6: any class id; a locked or unknown class loads as Basic). */
  balls: Array<[number, number]>;
  bombCooldown: number;
  /** The run's first ball was launched (auto speed-up clock running). */
  launched: boolean;
  /** run.realSince (auto speed-up clock, real-time-equivalent seconds). */
  realSince: number;
  /** Phase 4b: run.openingLeft (opening timer, real seconds); missing (older saves, incl. the old `opened` flag) = 0 = opened. */
  openingLeft?: number;
  /** Phase 4c §9: Auto Summon active seconds / recharge seconds left (game s); missing = 0 (ready). */
  autoLeft?: number;
  autoCooldown?: number;
}

/**
 * Save format version 7 (phase 4c, docs/specs/phase4c-random-spawns.md §5): v6
 * (phase 4: class tree nodes, `run.bought` per class, run balls of any class,
 * `lastRun.endedByPlayer`, `screen` hint) without `selected` / `seenHeavy` (the
 * class picker is gone: they are ignored when loading older saves and no longer
 * written) + the 8 Chance tree nodes (missing = 0). Burns, special pixels, fx
 * and `forceClass` are not saved.
 */
export interface SaveDataV7 {
  v: 7;
  savedAt: number;
  /** Coins of the run in progress (a fresh run starts at RUN_START_COINS anyway). */
  coins: number;
  /** Persistent skill points (pay the tree). */
  skillPoints: number;
  /** Highest unlocked tier = the tier of the next run. */
  tier: number;
  /** Best progress % on that tier. */
  best: number;
  tree: Record<string, number>;
  run: SavedRun | null;
  hintDone: boolean;
  hintWearDone: boolean;
  hint90Done: boolean;
  /** Result shown on the summary (null while playing or before the first run end). */
  lastRun?: LastRunResult | null;
  /** [LOGIC B] Between-runs screen hint; missing = 'summary'. */
  screen?: BetweenRunsScreen;
  stats: GameStats;
  /** shake/haptics added in phase 3; missing in older saves = on. */
  settings: { sound: boolean; shake?: boolean; haptics?: boolean };
  /** Phase 4c §9: the Auto Summon On/Off toggle (used at level 10); missing = On. */
  autoOn?: boolean;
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
    pointsEarned: nonNeg(o.pointsEarned),
    pointsAfter: nonNeg(o.pointsAfter),
    endedByPlayer: o.endedByPlayer === true, // [LOGIC B] missing = false
  };
}

/**
 * Snapshot of the game as save data. `now` = ms timestamp (Date.now()).
 * A run in its win / fail banner is saved as finished (tier and best already
 * applied, run null, its skill points credited), so loading it shows the
 * summary. Coins already hold everything earned.
 */
export function serializeSave(game: Game, now: number): SaveDataV7 {
  const tree: Record<string, number> = {};
  for (let i = 0; i < TREE_NODES.length; i++) if (i !== NODE_ROOT) tree[TREE_NODES[i]!.id] = game.tree[i]!;
  const coins = game.coins;
  let skillPoints = game.skillPoints;
  let tier = game.tier;
  let best = game.bestProgress;
  let run: SavedRun | null = null;
  let lastRun: LastRunResult | null = game.lastRun ? { ...game.lastRun } : null;
  const phase = game.runPhase;
  if (phase === 'won-banner' || phase === 'fail-banner') {
    const r = game.run;
    const won = phase === 'won-banner';
    if (won) {
      tier += 1;
      best = 0;
    } else {
      best = Math.max(best, r.endProgress);
    }
    const pointsEarned = runPoints(game.tier, r.endProgress, won);
    skillPoints += pointsEarned;
    lastRun = {
      tier: game.tier,
      mapId: game.mapId,
      won: phase === 'won-banner',
      endProgress: r.endProgress,
      bestProgress: best,
      earned: r.earned,
      pointsEarned,
      pointsAfter: skillPoints,
      endedByPlayer: false, // [LOGIC B] a banner is never a player's End run
    };
  } else if (phase === 'playing') {
    const b = game.balls;
    const balls: Array<[number, number]> = [];
    // Mini balls (splitter children) are not saved: they are short-lived bonus balls.
    for (let i = 0; i < b.count; i++) if (b.cls[i] !== CLS_MINI) balls.push([b.cls[i]!, b.hp[i]!]);
    const r = game.run;
    run = {
      mapId: game.mapId,
      tier: game.tier,
      hp: Array.from(game.board.hp, roundHp),
      earned: r.earned,
      freeLeft: r.freeLeft,
      boughtBasic: r.boughtBasic,
      boughtHeavy: r.boughtHeavy,
      bought: Array.from(r.bought),
      balls,
      bombCooldown: game.bomb.active ? 0 : game.bomb.cooldown,
      launched: r.launched,
      realSince: r.realSince,
      openingLeft: r.openingLeft,
      autoLeft: game.autoTimeLeft,
      autoCooldown: game.autoCooldownLeft,
    };
  }
  const stats = { ...game.stats };
  if (phase === 'won-banner' || phase === 'fail-banner') {
    stats.runs++;
    if (phase === 'fail-banner') stats.runsFailed++;
  }
  return {
    v: 7,
    savedAt: now,
    coins,
    skillPoints,
    tier,
    best,
    tree,
    run,
    hintDone: game.hintDone,
    hintWearDone: game.hintWearDone,
    hint90Done: game.hint90Done,
    lastRun: phase === 'playing' ? null : lastRun,
    screen: phase === 'summary' ? game.screen : 'summary', // [LOGIC B]
    stats,
    settings: { sound: game.settings.sound, shake: game.settings.shake, haptics: game.settings.haptics },
    autoOn: game.autoOn,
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
  // v3 → v4 (phase 2d): coins = bank + run.earned of a saved mid-run (v3 banked every earned coin at
  // the run end, whatever the wallet spent on balls); 2 tiers per map → 3 (tier T ≥ 1 on
  // map m = ceil(T / 2) → tier (m − 1) × 3 + 1); the run, best and lastRun are dropped (the game opens
  // on the summary/tree of the new tier); tree (clamped by applySave), stats, settings, hints kept.
  3: (o) => migrateV3(o),
  // v4 → v5 (phase 3b): skill points = a fair conversion of the v4 coins (see migrateV4).
  4: (o) => migrateV4(o),
  // v5 → v6 (phase 4): lossless. New tree nodes default to 0, run.bought is rebuilt from boughtBasic/boughtHeavy,
  // lastRun.endedByPlayer missing = false, screen missing = 'summary' (applySave handles every default).
  5: (o) => ({ ...o, v: 6 }),
  // v6 → v7 (phase 4c random spawns): the class picker is gone: `selected` and `seenHeavy` are dropped; the new
  // Chance nodes default to 0 (applySave). Everything else (tree incl. owned unlocks, run, balls) is kept.
  6: (o) => migrateV6(o),
};

/** v6 → v7: drops `selected` / `seenHeavy` (no class picker any more); lossless otherwise. */
export function migrateV6(o: Obj): Obj {
  const next: Obj = { ...o, v: 7 };
  delete next.selected;
  delete next.seenHeavy;
  return next;
}

/**
 * v4 → v5: skillPoints = round(runPoints(T, 100, won) × coins / (V4_COINS_PER_CLEAR_BUDGETS × budget(T)))
 * with T = max(1, saved tier): the coins count as that many tier-T clears' worth
 * of points. If coins > 0, at least the cheapest node the saved tree can buy next.
 * Coins kept (they are the run's coins if a run is in progress); tree, tier, run,
 * lastRun and everything else kept.
 */
export function migrateV4(o: Obj): Obj {
  const coins = nonNeg(o.coins);
  const t = o.tier;
  const tier = typeof t === 'number' && Number.isInteger(t) && t >= 1 ? Math.min(t, MAX_TIER) : 1;
  let points = 0;
  if (coins > 0) {
    const clears = coins / (V4_COINS_PER_CLEAR_BUDGETS * budget(tier));
    points = Math.round(runPoints(tier, 100, true) * clears);
    points = Math.max(points, cheapestNodeCost(o.tree, levelNumber(tier)));
  }
  const lastRun = isObj(o.lastRun) ? { ...o.lastRun, pointsEarned: 0, pointsAfter: points } : null;
  return { ...o, v: 5, coins, skillPoints: points, lastRun };
}

/** Cheapest next level among the buyable nodes of a saved tree record (levels clamped) at a level reached; 0 if none. */
function cheapestNodeCost(tree: unknown, reachedLevel: number): number {
  const levels = freshTreeLevels();
  const rec = isObj(tree) ? tree : {};
  for (const id of Object.keys(rec)) {
    const i = nodeIndex(id);
    if (i < 0 || i === NODE_ROOT) continue;
    levels[i] = Math.max(0, Math.min(TREE_NODES[i]!.max, Math.floor(num(rec[id], 0))));
  }
  let best = 0;
  for (let i = 0; i < NODE_COUNT; i++) {
    if (i === NODE_ROOT || !isNodeUnlocked(levels, i, reachedLevel) || isNodeMaxed(levels, i)) continue;
    const c = nextNodeCost(levels, i);
    if (best === 0 || c < best) best = c;
  }
  return best;
}

/** Tiers per map in save v3. */
const V3_TIERS_PER_MAP = 2;

function migrateV3(o: Obj): Obj {
  const run = isObj(o.run) ? o.run : null;
  const coins = nonNeg(o.bank) + (run ? nonNeg(run.earned) : 0);
  const t = o.tier;
  let tier = 0;
  if (typeof t === 'number' && Number.isInteger(t) && t >= 1) {
    const m = Math.ceil(Math.min(t, MAX_TIER) / V3_TIERS_PER_MAP);
    tier = Math.min(MAX_TIER, (m - 1) * TIERS_PER_MAP + 1);
  }
  return {
    v: 4,
    savedAt: o.savedAt,
    coins,
    tier,
    best: 0,
    tree: o.tree,
    run: null,
    selected: o.selected,
    seenHeavy: o.seenHeavy,
    hintDone: o.hintDone,
    hintWearDone: o.hintWearDone,
    hint90Done: o.hint90Done,
    lastRun: null,
    stats: o.stats,
    settings: o.settings,
  };
}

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
 * Second half of the loading rules (save v7): puts a parsed save into
 * `game`, field by field. Missing or bad fields take fresh defaults; unknown
 * tree ids are ignored; levels clamped to 0..max; a run whose tier, map or
 * hp length does not match is dropped with its coins (skill points kept). Run null: tier 0 starts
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

  game.skillPoints = nonNeg(data.skillPoints);
  const savedCoins = nonNeg(data.coins);
  const tierRaw = data.tier;
  game.tier = typeof tierRaw === 'number' && Number.isInteger(tierRaw) && tierRaw >= 0 ? Math.min(tierRaw, MAX_TIER) : 0;
  game.bestProgress = Math.min(100, nonNeg(data.best));

  // v7: `selected` / `seenHeavy` of older saves are ignored (phase 4c: no class picker).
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
  game.settings = { sound: settings.sound !== false, shake: settings.shake !== false, haptics: settings.haptics !== false };
  game.autoOn = data.autoOn !== false; // phase 4c §9: missing = On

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
      game.screen = data.screen === 'tree' ? 'tree' : 'summary'; // [LOGIC B] missing / unknown = summary
    }
    game.hintDone = bool(data.hintDone);
    return;
  }
  // From here on the saved run is restored: its coins are kept for it.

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
  game.coins = savedCoins;
  const r = game.run;
  r.earned = Math.max(nonNeg(run.earned), 0);
  r.freeLeft = Math.min(game.derived.freeBalls, Math.floor(nonNeg(run.freeLeft)));
  const bought = Array.isArray(run.bought) ? run.bought : [];
  for (let c = 0; c < CLASS_COUNT; c++) r.bought[c] = Math.floor(nonNeg(bought[c]));
  if (!Array.isArray(run.bought)) {
    // v5 run: only Basic / Heavy existed.
    r.boughtBasic = Math.floor(nonNeg(run.boughtBasic));
    r.boughtHeavy = Math.floor(nonNeg(run.boughtHeavy));
  }
  const balls = Array.isArray(run.balls) ? run.balls : [];
  let added = 0;
  for (const b of balls) {
    if (added >= MAX_BALLS) break;
    if (!Array.isArray(b)) continue;
    // A class that is unknown, not sold (mini) or locked loads as Basic.
    const raw = b[0];
    const cls = typeof raw === 'number' && Number.isInteger(raw) && raw >= 0 && raw < CLASS_COUNT && game.derived.classUnlocked[raw] === 1 ? raw : 0;
    const maxHp = game.newBallHpFor(cls);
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
  r.realSince = nonNeg(run.realSince);
  r.launched = bool(run.launched) || added > 0 || r.realSince > 0;
  game.setOpeningLeft(Math.min(nonNeg(run.openingLeft), game.openingSeconds)); // phase 4b: missing = 0 (never re-weaken a running game)
  // Phase 4b: a run whose first ball was never launched starts its Bomb on a full recharge, as a fresh run does.
  if (!r.launched && game.derived.bombUnlocked) game.bomb.startCooldown(game.derived.bombCooldown);
  game.restoreAutoTimers(nonNeg(run.autoLeft), nonNeg(run.autoCooldown)); // phase 4c §9: missing = ready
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
