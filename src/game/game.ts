import {
  AUTO_SPEEDS,
  AUTO_SUMMON_INTERVAL_S,
  AUTO_SUMMON_MAX,
  BALL_CLASSES,
  BOUNCY_SPEED_PER_BOUNCE,
  BOMB_HALF_SIZE,
  BOMB_SPEED_MULT,
  GAME_RNG_SEED,
  GOLD_COIN_MULT,
  CLEAR_BANNER_S,
  COLLAPSE_RATE,
  HP_EPSILON,
  MAX_BALLS,
  MAX_MINIS,
  MAX_TIER,
  OUT_OF_BALLS_BANNER_S,
  RUN_START_COINS,
  STEP_HZ,
  TUTORIAL_BALL_HP,
  TUTORIAL_MAP,
  TUTORIAL_WEAR,
  OPENING_HP_FLOOR_FRAC,
} from '../config/balance';
import { BallPool } from './balls';
import { Rng } from '../core/rng';
import { critChance, critMult, makeCritFx, writeCritFx, type CritFx } from './crit';
import {
  BlastQueue,
  makeSpecialFx,
  placeSpecials,
  SpawnQueue,
  SPECIAL_BALL,
  SPECIAL_BOMB,
  SPECIAL_GOLD,
  SPECIAL_NONE,
  writeSpecialFx,
  type SpecialFx,
} from './specials';
import { Board } from './board';
import { Bomb, BOMB_EXPLODED, stepBomb } from './bomb';
import { directionScreenAngle, makeDirection, regroupDirection, summonDirection } from './direction';
import {
  ballPrice,
  CLASS_COUNT,
  CLASS_NAMES,
  classId,
  CLS_BASIC,
  CLS_BOUNCY,
  CLS_BURNING,
  CLS_EXPLOSIVE,
  CLS_DRILL,
  CLS_HEAVY,
  CLS_MIDAS,
  CLS_MINI,
  CLS_SEEKER,
  CLS_SPLITTER,
  HALF_SIZE,
  WEAR_MULT,
  makeHitResult,
  pixelCoins,
  resolveHit,
  runPoints,
  type BallClass,
} from './economy';
import { BurnField } from './burn';
import { SkinCounters } from './skinCounters';
import { computeSpawnChance, makeSpawnFx, rollClass, writeSpawnFx, type SpawnFx } from './spawn';
import { HIT_BROKE, HIT_DAMAGED, HIT_KIND_BOMB, isBallKind, STEP_S, stepBalls, type ClassStats, type HitSink } from './physics';
import type { Picture } from './picture';
import { budget, levelNumber, mapIdForTier, mapIndexForTier, tierInLevel, tierPriceScale } from './tiers';
import {
  classHpMult,
  computeDerived,
  freshTreeLevels,
  isNodeMaxed,
  isNodeUnlocked,
  makeDerived,
  nextNodeCost,
  isAutoPermanent,
  NODE_AUTO_SUMMON,
  NODE_BALL_PIXEL_UNLOCK,
  NODE_BOMB_PIXEL_UNLOCK,
  NODE_COUNT,
  NODE_GOLD_PIXEL_UNLOCK,
  NODE_ROOT,
  nodeIndex,
  nodeState,
  type DerivedStats,
  type NodeState,
} from './tree';

/** Result of a summon attempt. 'locked' if no run is being played (or, for buyBall, the class is locked). */
export type SummonResult = 'bought' | 'too-poor' | 'max' | 'locked';
/** Result of pressing the Bomb button. */
export type BombLaunchResult = 'launched' | 'locked' | 'flying' | 'cooling' | 'blocked';
/** Bomb button state: not unlocked, ready, in flight, recharging, or no pixels left. */
export type BombState = 'locked' | 'ready' | 'flying' | 'cooling' | 'blocked';
/**
 * Phase 4c §9 Auto Summon state: not bought; levels 1–9 ready / active (summoning by itself) / cooling (recharge);
 * level 10 (permanent) on / off (the player's toggle).
 */
export type AutoSummonState = 'locked' | 'ready' | 'active' | 'cooling' | 'on' | 'off';
/** Run state machine ('tree' is a UI-only screen on top of 'summary'). */
export type RunPhase = 'playing' | 'won-banner' | 'fail-banner' | 'summary';

/** Player settings (saved; kept by Reset progress). */
export interface GameSettings {
  sound: boolean;
  /** Screen shake (phase 3). */
  shake: boolean;
  /** Vibration on big moments (phase 3). */
  haptics: boolean;
}

/** The run in progress (or the one just finished, while in 'summary'). */
export interface RunState {
  /** Coins earned this run, for the summary; already in `coins`. */
  earned: number;
  /** Skill points this run paid (0 until the run ends; set with lastRun, already in `skillPoints`). */
  pointsEarned: number;
  /** Free basic balls left this run. */
  freeLeft: number;
  /** Paid basic / heavy balls bought this run (stats; views of bought[0] / bought[1]). */
  boughtBasic: number;
  boughtHeavy: number;
  /** [LOGIC A] Paid balls bought this run per class id (stats / summary; their sum `paidBalls` is the shared price ladder step). */
  bought: Int32Array;
  /** Valid in won-banner / summary. */
  won: boolean;
  /** Progress % at run end. */
  endProgress: number;
  /** True when no living balls but a ball is affordable (Summon pulses). */
  summonPulse: boolean;
  /** True once the run's first ball (paid or free) was launched; `realSince` counts from then. */
  launched: boolean;
  /**
   * Real-time-equivalent seconds since the run's first ball launch:
   * += STEP_S / autoSpeed per fixed step while playing (drives `autoSpeed`).
   */
  realSince: number;
  /**
   * Phase 4b opening (timer): real-time-equivalent seconds left of the opening. Starts at game.openingSeconds,
   * counts down like realSince from the run's first ball. While > 0 hits can't take a pixel below
   * OPENING_HP_FLOOR_FRAC × its max HP (nothing breaks) and balls don't wear. Saved (missing = 0).
   */
  openingLeft: number;
  /** Phase 4b: the opening is over (openingLeft ≤ 0). */
  readonly opened: boolean;
}

/** Result of the last finished run (summary screen; saved so a reload reopens it). */
export interface LastRunResult {
  tier: number;
  mapId: string;
  won: boolean;
  endProgress: number;
  /** Best progress on that tier after the run. */
  bestProgress: number;
  earned: number;
  /** Skill points the run paid (phase 3b). */
  pointsEarned: number;
  /** `skillPoints` after the run (incl. pointsEarned). */
  pointsAfter: number;
  /** [LOGIC B] True when the player ended the run (pause menu "End run"): summary says "Run ended". Saved; missing = false. */
  endedByPlayer: boolean;
}

/** [LOGIC B] Between-runs screen hint (UI sets it; saved, missing = 'summary') so a reload reopens the tree. */
export type BetweenRunsScreen = 'tree' | 'summary';

/** Lifetime stats (saved). */
export interface GameStats {
  pixelsBroken: number;
  coinsEarned: number;
  picturesCleared: number;
  ballsBought: number;
  ballsBroken: number;
  bombsLaunched: number;
  runs: number;
  runsFailed: number;
  taps: number;
  playSeconds: number;
}

/**
 * Counters that only ever go up during a session, so the app can detect
 * events without callbacks.
 */
export interface GameEvents {
  /** Balls and tree levels bought. */
  purchases: number;
  /** Pictures cleared (the moment the last pixel broke). */
  clears: number;
  /** A new picture was built (every run start): camera intro, save. */
  rebuilds: number;
  /** Safety rescues (ball found inside a solid cell). Should stay 0. */
  rescues: number;
  /** Ball hits that damaged a pixel without breaking it (all classes). */
  hits: number;
  /** The heavy-ball part of `hits`. */
  heavyHits: number;
  /** Pixels broken (ball, bomb or collapse). */
  breaks: number;
  /** Bomb explosions. */
  explosions: number;
  /** Balls broken by wear. */
  ballsBroken: number;
  /** Runs ended (win or fail): the summary starts, the app saves. */
  runEnds: number;
  /** [LOGIC A: splitter] Mini balls spawned by Splitters. */
  splits: number;
  /** Phase 4c §9: balls bought by Auto Summon (not in stats.taps). */
  autoSummons: number;
}

/** Ball break effects (shrinking ring), ring buffer of BREAK_FX_CAPACITY; write at head % capacity, then head++. */
export interface BallBreakFx {
  head: number;
  x: Float32Array;
  y: Float32Array;
  cls: Uint8Array;
  /** Game time of the break (Float64: Float32 loses milliseconds after a few hours of play). */
  time: Float64Array;
}
export const BREAK_FX_CAPACITY = 64;

/**
 * Pixel coin pop-ups ("+X"), ring buffer of COIN_FX_CAPACITY; write at head %
 * capacity, then head++. Written when a ball or the bomb breaks a pixel (not
 * the 90% collapse): cell centre (grid units), the coins that pixel generated
 * in total (pixelCoins(maxHp, coinMult) = all its damage coins + break bonus,
 * exactly what was credited for it), game time.
 */
export interface CoinFx {
  head: number;
  x: Float32Array;
  y: Float32Array;
  amount: Float64Array;
  time: Float64Array;
}
export const COIN_FX_CAPACITY = 128;

export interface BallSnapshot {
  cls: BallClass;
  x: number;
  y: number;
  vx: number;
  vy: number;
  nudges: number;
  hp: number;
}

/** [LOGIC A: splitter] Most mini balls queued per physics step. */
const SPLIT_QUEUE = 64;
const WIN_BANNER_STEPS = Math.round(CLEAR_BANNER_S * STEP_HZ);
const FAIL_BANNER_STEPS = Math.round(OUT_OF_BALLS_BANNER_S * STEP_HZ);

/**
 * The whole headless game: runs on tiers (tier 0 = tutorial, then MAPS with 3
 * tiers each, looping), ball wear, per-run coins (balls), persistent skill points (tree), the permanent
 * skill tree, auto speed-up.
 * No DOM, no canvas, no real time: call `step()` once per fixed step
 * (1/120 game s). See src/game/README.md and docs/specs/phase2c-api.md.
 */
export class Game implements HitSink {
  /** Every playable picture by id (tutorial + maps). */
  readonly pictures: ReadonlyMap<string, Picture>;
  /** Picture and board of the current tier's map. */
  picture: Picture;
  board: Board;
  readonly balls: BallPool;
  /** The Bomb skill (one bomb at most). */
  readonly bomb = new Bomb();
  /** Tree levels indexed like TREE_NODES (see tree.ts NODE_* constants). */
  readonly tree: Int32Array;
  /** Derived stats; updated in place whenever the tree changes. */
  readonly derived: DerivedStats;
  /** Living balls per class id (economy.ts CLS_*). */
  readonly owned: Int32Array;
  /** Living balls per class name (same numbers as `owned`). */
  readonly ballsAlive: Record<BallClass, number> = Object.fromEntries(CLASS_NAMES.map((k) => [k, 0])) as Record<BallClass, number>;
  /** [LOGIC A: burning] Burning pixels of the current board (burn.left[i] > 0 = burning; not saved). */
  readonly burn: BurnField;
  /** [LOGIC A: splitter] Mini balls spawned this session (summon-direction index of the next one). */
  minisSpawned = 0;
  private splitCount = 0;
  private readonly splitX = new Float64Array(SPLIT_QUEUE);
  private readonly splitY = new Float64Array(SPLIT_QUEUE);
  readonly stats: GameStats;
  /** Skins / achievements deltas (skinCounters.ts): the app drains them into the account-wide state. Not saved per slot. */
  readonly skinCounters = new SkinCounters();
  readonly events: GameEvents;
  /** Per-class physics stats (from `derived`). */
  readonly classStats: ClassStats;
  readonly ballBreakFx: BallBreakFx = {
    head: 0,
    x: new Float32Array(BREAK_FX_CAPACITY),
    y: new Float32Array(BREAK_FX_CAPACITY),
    cls: new Uint8Array(BREAK_FX_CAPACITY),
    time: new Float64Array(BREAK_FX_CAPACITY),
  };
  readonly coinFx: CoinFx = {
    head: 0,
    x: new Float32Array(COIN_FX_CAPACITY),
    y: new Float32Array(COIN_FX_CAPACITY),
    amount: new Float64Array(COIN_FX_CAPACITY),
    time: new Float64Array(COIN_FX_CAPACITY),
  };

  /** Current (highest unlocked) tier; 0 = tutorial. */
  tier = 0;
  runPhase: RunPhase = 'playing';
  readonly run: RunState = {
    earned: 0,
    pointsEarned: 0,
    freeLeft: 0,
    bought: new Int32Array(CLASS_COUNT),
    // [LOGIC A] views of bought[CLS_BASIC] / bought[CLS_HEAVY] (one source of truth).
    get boughtBasic(): number {
      return this.bought[CLS_BASIC]!;
    },
    set boughtBasic(v: number) {
      this.bought[CLS_BASIC] = v;
    },
    get boughtHeavy(): number {
      return this.bought[CLS_HEAVY]!;
    },
    set boughtHeavy(v: number) {
      this.bought[CLS_HEAVY] = v;
    },
    won: false,
    endProgress: 0,
    summonPulse: false,
    launched: false,
    realSince: 0,
    openingLeft: 0,
    get opened(): boolean {
      return this.openingLeft <= 0;
    },
  };
  /** Result of the last run while on its summary; null otherwise (cleared by startRun()). */
  lastRun: LastRunResult | null = null;
  /**
   * Coins of the current run (phase 3b): set to RUN_START_COINS at every run
   * start, earned from damage, spent only on balls (Summon). Saved with a run
   * in progress.
   */
  coins = 0;
  /**
   * Skill points (phase 3b): saved, persistent (only Reset progress zeroes
   * them). Each finished run adds run.pointsEarned; they pay the skill tree.
   */
  skillPoints = 0;
  /** Best progress % (0–100) on the current tier. */
  bestProgress = 0;
  /**
   * Phase 4c: spawn chance per class id (sums to 1; locked classes and the mini 0, Basic the rest), from the tree.
   * Recomputed in refreshDerived(). Paid summons roll their class from it (spawn.ts).
   */
  readonly spawnChance = new Float64Array(CLASS_COUNT);
  /** Phase 4c debug (URL `force=<class key>`): class id every Summon spawns instead of rolling; −1 = roll. Locked = roll. */
  forceClass = -1;
  /** Phase 4c: every ball Summon / buyBall spawned (paid or free; not minis or ball-pixel balls), ring buffer of 32. */
  readonly spawnFx: SpawnFx = makeSpawnFx();
  /** "Tap Summon!" done for this run. */
  hintDone = false;
  /** One-time hints (saved). */
  hintWearDone = false;
  hint90Done = false;
  /** Fixed steps run this session; gameTime = steps / 120. */
  steps = 0;
  /** Steps left of the win / fail banner. */
  bannerStepsLeft = 0;
  /** Tier the banner / summary is about. */
  bannerTier = 0;
  /** Player settings (saved; Reset progress keeps them). */
  settings: GameSettings = { sound: true, shake: true, haptics: true };
  /** Screen angle (degrees, counter-clockwise from right, after the clamp) of the last summon or bomb launch. */
  lastSummonAngleDeg = 0;
  /** Debug (?wear=0): balls never wear. */
  wearEnabled = true;
  /** Phase 4b: false = no weaker opening (every run starts opened). Tests / debug only; not saved. */
  weakOpening = true;
  /**
   * [LOGIC B] Between-runs screen hint ('tree' | 'summary'): the UI sets it when it
   * opens/closes the tree between runs; finishRun() sets 'summary'. Saved so a
   * reload reopens the same screen; ignored while playing.
   */
  screen: BetweenRunsScreen = 'summary';

  // ---- Phase 4c §9: Auto Summon
  /** Level 10 toggle (saved; default On, set On again when level 10 is bought). Ignored below level 10. */
  autoOn = true;
  /** Game seconds left of the active Auto Summon (levels 1–9); 0 = not active. Saved with a run. */
  autoTimeLeft = 0;
  /** Game seconds left of its recharge (levels 1–9); 0 = ready. Saved with a run. */
  autoCooldownLeft = 0;
  /** Real-time-equivalent seconds until the next auto summon attempt (STEP_S / autoSpeed per step, like the hold repeat). */
  private autoNext = 0;

  private readonly boards = new Map<string, Board>();
  private readonly dir = makeDirection();
  private readonly hit = makeHitResult();

  // ---- [LOGIC B: specials] special pixels (phase 4 §2, specials.ts)
  /** Special pixel breaks for the renderer (ring buffer of SPECIAL_FX_CAPACITY). */
  readonly specialFx: SpecialFx = makeSpecialFx();
  /** Free Basic balls spawned by ball pixels this run (also the summon-direction index of the next one). */
  specialBallsSpawned = 0;
  /** Coins earned this run from gold pixels (their whole coins, × GOLD_COIN_MULT included). Stats for the sim; not saved. */
  goldCoinsThisRun = 0;
  private blasts: BlastQueue = new BlastQueue(1);
  private readonly spawns = new SpawnQueue(16);

  // ---- [LOGIC B: crit] critical hits (phase 4 §3, crit.ts)
  /** The game Rng (seeded; setSeed() from the URL `seed`): crit rolls and (phase 4c) summon class rolls. */
  rng = new Rng(GAME_RNG_SEED);
  /** Crit chance (0..1) per direct ball hit, from Crit Chance; 0 = no rolls at all. */
  critChance = 0;
  /** Damage multiplier of a crit, from Crit Damage. */
  critMult = critMult(0);
  /** "CRIT!" pops (ring buffer of CRIT_FX_CAPACITY); head = crits this session. */
  readonly critFx: CritFx = makeCritFx();
  /** Phase 4b: opening length in real seconds (from First Break; 0 = breaks at once). See run.openingLeft. */
  get openingSeconds(): number {
    return this.derived.openingSeconds;
  }
  /** Cached tierPriceScale(priceScaleTier) (recomputed when the tier changes). */
  private priceScale = 1;
  private priceScaleTier = 0;

  /** One picture (tests: it is used for every tier) or every playable picture (`loadLevelPictures()`). */
  constructor(pictures: Picture | readonly Picture[]) {
    const list: readonly Picture[] = Array.isArray(pictures) ? pictures : [pictures as Picture];
    if (list.length === 0) throw new Error('Game needs at least one picture');
    const map = new Map<string, Picture>();
    for (const p of list) if (!map.has(p.id)) map.set(p.id, p);
    this.pictures = map;
    for (const p of map.values()) this.boards.set(p.id, new Board(p));
    let maxCells = 1; // [LOGIC B: specials]
    for (const b of this.boards.values()) maxCells = Math.max(maxCells, b.hp.length);
    this.blasts = new BlastQueue(maxCells);
    this.picture = list[0]!;
    this.board = this.boards.get(this.picture.id)!;
    this.balls = new BallPool(MAX_BALLS);
    this.tree = freshTreeLevels();
    this.derived = makeDerived();
    this.owned = new Int32Array(CLASS_COUNT);
    this.stats = {
      pixelsBroken: 0,
      coinsEarned: 0,
      picturesCleared: 0,
      ballsBought: 0,
      ballsBroken: 0,
      bombsLaunched: 0,
      runs: 0,
      runsFailed: 0,
      taps: 0,
      playSeconds: 0,
    };
    this.events = {
      purchases: 0,
      clears: 0,
      rebuilds: 0,
      rescues: 0,
      hits: 0,
      heavyHits: 0,
      breaks: 0,
      explosions: 0,
      ballsBroken: 0,
      runEnds: 0,
      splits: 0,
      autoSummons: 0,
    };
    this.classStats = {
      speed: new Float64Array(CLASS_COUNT),
      damage: new Float64Array(CLASS_COUNT),
      half: Float64Array.from(HALF_SIZE),
      plows: Uint8Array.from(BALL_CLASSES.map((c) => (c.plows ? 1 : 0))),
      wear: 1,
      wearMult: Float64Array.from(WEAR_MULT),
      frameWear: Uint8Array.from(BALL_CLASSES.map((c) => (c.id === CLS_BOUNCY ? 0 : 1))),
      splash: new Float64Array(CLASS_COUNT),
      splashRadius: 1,
      bounceBoost: new Float64Array(CLASS_COUNT),
      bounceCap: 1,
      burnFrac: new Float64Array(CLASS_COUNT),
      splitEvery: new Float64Array(CLASS_COUNT),
      drillDepth: new Float64Array(CLASS_COUNT),
      seekerTurn: new Float64Array(CLASS_COUNT),
      tick: 0,
    };
    let burnCells = 1; // [LOGIC A: burning]
    for (const b of this.boards.values()) burnCells = Math.max(burnCells, b.hp.length);
    this.burn = new BurnField(burnCells);
    this.reset();
  }

  /**
   * Fresh first-launch state: tier 0, 0 skill points, empty tree, a tutorial run in
   * progress (also "Reset progress"). Settings are kept. Session counters
   * (steps, events, bomb counters) keep counting.
   */
  reset(): void {
    this.screen = 'summary'; // [LOGIC B]
    this.autoOn = true;
    this.hintWearDone = false;
    this.hint90Done = false;
    this.coins = 0;
    this.skillPoints = 0;
    this.tier = 0;
    this.bestProgress = 0;
    this.tree.set(freshTreeLevels());
    const s = this.stats;
    s.pixelsBroken = 0;
    s.coinsEarned = 0;
    s.picturesCleared = 0;
    s.ballsBought = 0;
    s.ballsBroken = 0;
    s.bombsLaunched = 0;
    s.runs = 0;
    s.runsFailed = 0;
    s.taps = 0;
    s.playSeconds = 0;
    this.refreshDerived();
    this.startRun();
  }

  // ------------------------------------------------------------ maps and tiers

  /** Picture id of the map for tier T (missing maps skipped). */
  mapIdFor(tier: number): string {
    const has = (id: string): boolean => this.pictures.has(id);
    const id = mapIdForTier(tier, has);
    if (has(id)) return id;
    // Single-picture games (tests) or a missing tutorial: use the first picture.
    if (tier < 1 && has(TUTORIAL_MAP)) return TUTORIAL_MAP;
    return this.pictures.keys().next().value as string;
  }

  /** Picture id of the current tier's map. */
  get mapId(): string {
    return this.picture.id;
  }
  /** 0-based index into MAPS of the current tier (−1 on tier 0). */
  get mapIndex(): number {
    return mapIndexForTier(this.tier);
  }
  /** Total HP of the current tier (budget(T); tier 0: sum of base HP). */
  get budget(): number {
    return this.tier >= 1 ? budget(this.tier) : this.board.totalMaxHp;
  }

  private useMap(id: string): void {
    const b = this.boards.get(id) ?? this.boards.get(this.mapIdFor(this.tier))!;
    this.board = b;
    this.picture = b.picture;
  }

  // ------------------------------------------------------------ run state machine

  /**
   * Builds a fresh run on `tier`: full HP, no balls, coins = RUN_START_COINS, free balls =
   * 1 + Extra Ball, ball prices reset, Bomb ready, autoSpeed 1. Camera intro
   * and save follow (events.rebuilds).
   */
  startRun(): void {
    this.useMap(this.mapIdFor(this.tier));
    this.board.rebuild(this.tier);
    placeSpecials(this.board, this.tier, this.derived); // [LOGIC B: specials] shares from the tree (phase 4c §8)
    this.goldCoinsThisRun = 0;
    this.specialBallsSpawned = 0;
    this.spawns.count = 0;
    this.blasts.clear();
    this.balls.clear();
    this.owned.fill(0);
    this.syncAlive();
    this.bomb.clear();
    const r = this.run;
    this.coins = RUN_START_COINS;
    r.earned = 0;
    r.pointsEarned = 0;
    r.freeLeft = this.derived.freeBalls;
    r.bought.fill(0);
    this.burn.clear();
    r.won = false;
    r.endProgress = 0;
    r.summonPulse = false;
    r.launched = false;
    r.realSince = 0;
    r.openingLeft = this.weakOpening ? this.derived.openingSeconds : 0; // First Break maxed: 0 = no opening
    // Phase 4b (owner): the Bomb starts each run on a full recharge; it counts down from the first ball (see step()).
    if (this.derived.bombUnlocked) this.bomb.startCooldown(this.derived.bombCooldown);
    // Phase 4c §9: Auto Summon is ready at every run start (the level 10 toggle is kept).
    this.autoTimeLeft = 0;
    this.autoCooldownLeft = 0;
    this.autoNext = 0;
    this.bannerStepsLeft = 0;
    this.bannerTier = this.tier;
    this.hintDone = false;
    this.lastRun = null;
    this.runPhase = 'playing';
    this.applyWear();
    this.events.rebuilds++;
  }

  /** Pause menu "End run": fail at once, no banner, → 'summary'. No-op on tier 0 or when not playing. */
  endRunNow(): void {
    if (this.tier === 0 || this.runPhase !== 'playing') return;
    this.run.won = false;
    this.run.endProgress = this.progress;
    this.finishRun(true);
  }

  /** Debug (?tier=N): sets the highest tier to N and starts a fresh run there. */
  setTier(tier: number): void {
    this.tier = Math.min(MAX_TIER, Math.max(0, Math.floor(tier) || 0));
    this.bestProgress = 0;
    this.startRun();
  }

  /** Debug (?coins=N): sets this run's `coins`. */
  setCoins(n: number): void {
    this.coins = Math.max(0, Number.isFinite(n) ? n : 0);
  }
  /** Debug: sets `skillPoints`. */
  setSkillPoints(n: number): void {
    this.skillPoints = Math.max(0, Number.isFinite(n) ? n : 0);
  }

  /** Debug (?wear=0): balls never wear when false. */
  setWear(on: boolean): void {
    this.wearEnabled = on;
    this.applyWear();
  }

  /** Tests / debug: false turns the weaker opening off (the current run counts as opened; later runs start opened). */
  setWeakOpening(on: boolean): void {
    this.weakOpening = on;
    if (!on) this.setOpeningLeft(0);
  }

  /** Phase 4b: sets run.openingLeft (save load, tests); balls wear again once it is 0. */
  setOpeningLeft(s: number): void {
    this.run.openingLeft = Number.isFinite(s) && s > 0 ? s : 0;
    this.applyWear();
  }

  /** Test button: adds to this run's `coins` in any phase. */
  addCoins(n: number): void {
    if (Number.isFinite(n) && n > 0) this.coins += n;
  }
  /** Test button: adds to `skillPoints` in any phase. */
  addSkillPoints(n: number): void {
    if (Number.isFinite(n) && n > 0) this.skillPoints += n;
  }

  /** One-time hints: the UI calls this once the hint was shown. */
  markHint(name: 'wear' | '90'): void {
    if (name === 'wear') this.hintWearDone = true;
    else this.hint90Done = true;
  }

  private applyWear(): void {
    // Phase 4b: no wear during the opening (the tutorial ball survives it).
    this.classStats.wear = this.wearEnabled && (this.tier >= 1 || TUTORIAL_WEAR) && this.run.openingLeft <= 0 ? 1 : 0;
  }

  /**
   * End of a run (win or fail): skill points credited once (runPoints), tier /
   * best updated, → 'summary'. Coins were credited as earned.
   */
  private finishRun(endedByPlayer = false): void {
    const r = this.run;
    this.stats.runs++;
    r.pointsEarned = runPoints(this.tier, r.endProgress, r.won);
    this.skillPoints += r.pointsEarned;
    this.bannerStepsLeft = 0;
    this.bannerTier = this.tier;
    this.skinCounters.runEnd(this.tier, r.won, r.endProgress);
    if (r.won) {
      this.tier++;
      this.bestProgress = 0;
    } else {
      this.stats.runsFailed++;
      if (r.endProgress > this.bestProgress) this.bestProgress = r.endProgress;
    }
    r.summonPulse = false;
    this.balls.clear();
    this.owned.fill(0);
    this.syncAlive();
    this.bomb.clear();
    this.burn.clear(); // [LOGIC A: burning]
    this.lastRun = {
      tier: this.bannerTier,
      mapId: this.mapId,
      won: r.won,
      endProgress: r.endProgress,
      bestProgress: this.bestProgress,
      earned: r.earned,
      pointsEarned: r.pointsEarned,
      pointsAfter: this.skillPoints,
      endedByPlayer,
    };
    this.screen = 'summary';
    this.runPhase = 'summary';
    this.events.runEnds++;
  }

  private startFail(): void {
    this.run.won = false;
    this.run.endProgress = this.progress;
    this.runPhase = 'fail-banner';
    this.bannerStepsLeft = FAIL_BANNER_STEPS;
  }

  /** Price of the next summon this run ignoring MAX_BALLS (0 with a free ball left). */
  private cheapestPrice(): number {
    if (this.run.freeLeft > 0) return 0;
    return ballPrice(this.paidBalls, this.ballPriceMult);
  }

  /**
   * Out-of-balls check (spec "Fail"): only while playing, not collapsing,
   * pixels left. The tutorial (tier 0) cannot be lost: it grants one free
   * ball instead (Summon shows FREE).
   */
  private checkOutOfBalls(): void {
    const r = this.run;
    if (this.tier === 0 && this.balls.count === 0 && r.freeLeft === 0 && !this.bomb.active && this.coins < this.cheapestPrice()) {
      r.freeLeft = 1;
    }
    const affordable = this.coins >= this.cheapestPrice();
    const noBalls = this.balls.count === 0;
    r.summonPulse = noBalls && affordable;
    if (this.board.collapsing || this.board.pixelsLeft === 0) {
      return;
    }
    // [LOGIC B: fail check] Phase 4: no living balls, no free balls, coins < cheapest, no bomb flying → fail.
    // A ready bomb no longer matters (it never fires with no ball in play).
    // [LOGIC A: burning] burning pixels may still earn the coins for a ball: no fail while any burn is left.
    if (noBalls && !affordable && !this.bomb.active && this.burn.count === 0) this.startFail();
  }

  // ------------------------------------------------------------ read-only views

  get gameTime(): number {
    return this.steps * STEP_S;
  }
  /**
   * Game speed factor of the auto speed-up (AUTO_SPEEDS): 1, then 3 once
   * run.realSince ≥ 60, then 5 once ≥ 120. Always 1 outside 'playing'
   * (banners, summary). The UI runs its clock at debugSpeed × autoSpeed.
   */
  get autoSpeed(): number {
    if (this.runPhase !== 'playing') return 1;
    const t = this.run.realSince;
    let speed = 1;
    for (let k = 0; k < AUTO_SPEEDS.length; k++) {
      const a = AUTO_SPEEDS[k]!;
      if (t >= a.at) speed = a.speed;
    }
    return speed;
  }
  /** Display level of the current tier ("Level L"): floor((T − 1) / 3) + 1; 0 on the tutorial. */
  get levelNumber(): number {
    return levelNumber(this.tier);
  }
  /** Tier within the level, 1..3; 0 on the tutorial. */
  get tierInLevel(): number {
    return tierInLevel(this.tier);
  }
  /** [LOGIC A] Paid summons this run, every class (the price ladder's step; free balls and minis do not count). */
  get paidBalls(): number {
    const b = this.run.bought;
    let n = 0;
    for (let c = 0; c < b.length; c++) n += b[c]!;
    return n;
  }
  /** Price multiplier of every ball this tier: Cheaper Balls discount × tierPriceScale(tier). */
  get ballPriceMult(): number {
    if (this.priceScaleTier !== this.tier) {
      this.priceScaleTier = this.tier;
      this.priceScale = tierPriceScale(this.tier);
    }
    return this.derived.priceMult * this.priceScale;
  }
  /** Ball HP of a newly summoned ball: TUTORIAL_BALL_HP on tier 0, else the Toughness-based HP. */
  /** [LOGIC A] Ball HP of a new ball of class id `cls`: tier 0 TUTORIAL_BALL_HP × the class HP factor (≥ 1), else derived.classBallHp. */
  newBallHpFor(cls: number): number {
    if (cls === CLS_MINI) return this.derived.miniHp;
    if (this.tier === 0) return Math.max(1, Math.round(TUTORIAL_BALL_HP * classHpMult(cls, this.derived)));
    return this.derived.classBallHp[cls] ?? this.derived.ballHp;
  }
  /** [LOGIC A] True when class `cls` can be bought (buyable and unlocked in the tree). */
  isClassUnlocked(cls: BallClass): boolean {
    const c = classId(cls);
    return c >= 0 && this.derived.classUnlocked[c] === 1;
  }
  get newBallHp(): number {
    return this.tier === 0 ? TUTORIAL_BALL_HP : this.derived.ballHp;
  }
  get pixelsTotal(): number {
    return this.board.pixelsTotal;
  }
  get pixelsLeft(): number {
    return this.board.pixelsLeft;
  }
  /** 0–100, by pixel count. */
  get progress(): number {
    return (100 * (this.board.pixelsTotal - this.board.pixelsLeft)) / this.board.pixelsTotal;
  }
  get collapsing(): boolean {
    return this.board.collapsing;
  }
  get bannerVisible(): boolean {
    return this.runPhase === 'won-banner' || this.runPhase === 'fail-banner';
  }
  /** Living balls. */
  get totalBalls(): number {
    return this.balls.count;
  }
  get heavyUnlocked(): boolean {
    return this.derived.heavyUnlocked;
  }
  /** Current HP of cell (col, row); 0 if empty or outside. */
  pixelHp(col: number, row: number): number {
    return this.board.cellHp(col, row);
  }

  private syncAlive(): void {
    const a = this.ballsAlive;
    for (let c = 0; c < CLASS_COUNT; c++) a[CLASS_NAMES[c]!] = this.owned[c]!;
  }

  // ------------------------------------------------------------ simulation

  /** Runs one fixed step (1/120 game second). Allocation-free. */
  step(): void {
    this.steps++;
    this.stats.playSeconds += STEP_S;
    const phase = this.runPhase;
    if (phase === 'summary') return;
    if (phase === 'playing' && this.run.launched) this.run.realSince += STEP_S / this.autoSpeed;
    // Phase 4b opening timer: real time (like realSince) from the first ball (also debug balls placed without a
    // launch, ?balls=N); at 0 the run is opened and balls wear again.
    if (this.run.openingLeft > 0 && phase === 'playing' && (this.run.launched || this.balls.count > 0)) {
      this.run.openingLeft -= STEP_S / this.autoSpeed;
      if (this.run.openingLeft < 1e-9) this.setOpeningLeft(0);
    }
    if (phase === 'fail-banner') {
      // The run is over: nothing moves or earns; only the banner counts down.
      if (--this.bannerStepsLeft <= 0) this.finishRun();
      return;
    }
    // [LOGIC A: burning] before the balls, so a fire lit this step ticks exactly BURN_TICK_S later.
    if (this.burn.count > 0) this.burn.step(this.board, this, STEP_S);
    this.classStats.tick = this.steps;
    stepBalls(this.balls, this.board, this.classStats, this);
    if (this.splitCount > 0) this.spawnMinis(); // [LOGIC A: splitter]
    const bomb = this.bomb;
    if (bomb.active) {
      const d = this.derived;
      const r = stepBomb(
        bomb,
        this.board,
        this,
        d.speedBasic * BOMB_SPEED_MULT,
        BOMB_HALF_SIZE,
        d.bombDamage,
        d.bombRadius,
        d.bombCooldown,
        this.gameTime,
      );
      if (r === BOMB_EXPLODED) this.events.explosions++;
    } else if (bomb.cooldown > 0 && this.run.launched) {
      // Phase 4b: the recharge only runs once the run's first ball is out.
      bomb.cooldown -= STEP_S;
      if (bomb.cooldown < 1e-9) bomb.cooldown = 0;
    }
    // [LOGIC B: bomb rule] Auto-fire (phase 3/4, owner): the bomb launches by itself as soon as it is ready,
    // only while playing, after the run's first ball, and with at least one living ball (phase 4: never with no ball in play).
    if (this.runPhase === 'playing' && this.run.launched && this.balls.count > 0 && this.bombState === 'ready') this.launchBomb();
    if (this.board.collapsing) this.collapseStep();
    if (this.spawns.count > 0) this.spawnSpecialBalls(); // [LOGIC B: specials]
    if (this.runPhase === 'playing' && this.derived.autoLevel > 0) this.autoStep(); // phase 4c §9
    // The clear (set inside the hits above) wins over the out-of-balls check.
    if (this.runPhase === 'playing') {
      this.checkOutOfBalls();
    } else if (this.bannerStepsLeft > 0 && phase !== 'playing') {
      this.bannerStepsLeft--;
      if (this.bannerStepsLeft === 0) this.finishRun();
    }
  }

  /** HitSink / BombSink: pixel cell i takes `damage`. kind: a ball class id (direct ball hit) or physics.ts HIT_KIND_BOMB / _BURN / _SPLASH. */
  hitCell(i: number, damage: number, kind: number): number {
    const board = this.board;
    // [LOGIC B: crit] direct ball hits only; no roll at all without Crit Chance.
    if (this.critChance > 0 && isBallKind(kind) && this.rng.next() < this.critChance) {
      damage *= this.critMult;
      this.skinCounters.crit();
      const w = board.width;
      writeCritFx(this.critFx, (i % w) + 0.5, ((i / w) | 0) + 0.5, this.gameTime);
    }
    // Phase 4b opening: every hit kind (after the crit) stops at the HP floor, so nothing breaks yet.
    if (this.run.openingLeft > 0) {
      const room = board.hp[i]! - board.maxHp[i]! * OPENING_HP_FLOOR_FRAC;
      if (damage > room) damage = room > 0 ? room : 0;
    }
    // [LOGIC A: midas] coins from pixels a Midas ball damages directly × midasCoinMult.
    const coinMult = kind === CLS_MIDAS ? this.cellCoinMult(i) * this.derived.midasCoinMult : this.cellCoinMult(i);
    const r = resolveHit(board.hp[i]!, board.maxHp[i]!, damage, coinMult, this.hit);
    board.hp[i] = r.hpAfter;
    board.lastHit[i] = this.gameTime;
    board.markDirty(i);
    this.earn(r.coins);
    if (board.special[i] === SPECIAL_GOLD) this.goldCoinsThisRun += r.coins;
    let flags = r.removed >= HP_EPSILON ? HIT_DAMAGED : 0;
    if (r.broke) {
      flags |= HIT_BROKE;
      this.writeCoinFx(i);
      this.skinCounters.pixelHit(kind);
      this.pixelBroke(i, damage);
    } else if (flags !== 0 && isBallKind(kind)) {
      this.events.hits++;
      if (kind === CLS_HEAVY) this.events.heavyHits++;
    }
    return flags;
  }

  /** HitSink ([LOGIC A: burning]): a Burning ball hit live pixel i: it burns (BurnField). */
  ignite(i: number, tickDamage: number): void {
    this.burn.ignite(i, tickDamage);
  }

  /** HitSink ([LOGIC A: splitter]): queue a mini ball at (x, y); spawned after the physics step. */
  onSplit(_b: number, x: number, y: number): void {
    if (this.splitCount >= SPLIT_QUEUE) return;
    this.splitX[this.splitCount] = x;
    this.splitY[this.splitCount] = y;
    this.splitCount++;
  }

  /** [LOGIC A: splitter] Spawns the queued mini balls (free, own HP, summon-direction rule), up to MAX_BALLS and MAX_MINIS alive, while playing. */
  private spawnMinis(): void {
    const hp = this.newBallHpFor(CLS_MINI);
    for (let k = 0; k < this.splitCount; k++) {
      if (this.runPhase !== 'playing' || this.balls.count >= MAX_BALLS || this.owned[CLS_MINI]! >= MAX_MINIS) break;
      summonDirection(this.minisSpawned, this.board.sectorCount, this.dir);
      if (this.balls.add(CLS_MINI, this.splitX[k]!, this.splitY[k]!, this.dir, hp) < 0) break;
      this.owned[CLS_MINI] = this.owned[CLS_MINI]! + 1;
      this.minisSpawned++;
      this.skinCounters.mini();
      this.events.splits++;
    }
    this.splitCount = 0;
    this.syncAlive();
  }

  /** HitSink: safety rescue happened. */
  onRescue(): void {
    this.events.rescues++;
  }

  /** HitSink: ball i wore out (removed after this step's physics). */
  onBallBroken(_i: number, x: number, y: number, cls: number): void {
    const fx = this.ballBreakFx;
    const k = fx.head % BREAK_FX_CAPACITY;
    fx.x[k] = x;
    fx.y[k] = y;
    fx.cls[k] = cls;
    fx.time[k] = this.gameTime;
    fx.head++;
    this.owned[cls] = this.owned[cls]! - 1;
    this.syncAlive();
    this.stats.ballsBroken++;
    this.events.ballsBroken++;
  }

  private collapseStep(): void {
    const board = this.board;
    const hp = board.hp;
    const maxHp = board.maxHp;
    const rate = COLLAPSE_RATE * STEP_S;
    for (let i = 0; i < hp.length; i++) {
      if (!(hp[i]! > 0)) continue;
      const r = resolveHit(hp[i]!, maxHp[i]!, maxHp[i]! * rate, this.cellCoinMult(i), this.hit);
      hp[i] = r.hpAfter;
      board.markDirty(i);
      this.earn(r.coins);
      if (board.special[i] === SPECIAL_GOLD) this.goldCoinsThisRun += r.coins;
      if (r.broke) {
        this.skinCounters.pixelPlain();
        this.pixelBroke(i);
      }
    }
  }

  /** Coin pop-up for pixel i (ball or bomb break). Allocation-free. */
  private writeCoinFx(i: number): void {
    const fx = this.coinFx;
    const w = this.board.width;
    const k = fx.head % COIN_FX_CAPACITY;
    fx.x[k] = (i % w) + 0.5;
    fx.y[k] = ((i / w) | 0) + 0.5;
    fx.amount[k] = pixelCoins(this.board.maxHp[i]!, this.cellCoinMult(i));
    fx.time[k] = this.gameTime;
    fx.head++;
  }

  private earn(coins: number): void {
    this.coins += coins;
    this.run.earned += coins;
    this.stats.coinsEarned += coins;
  }

  /** Pixel i broke; `damage` = the breaking hit's damage (0 for the collapse: no bomb-pixel blast). */
  private pixelBroke(i: number, damage = 0): void {
    const board = this.board;
    board.pixelsLeft--;
    board.noteBroken(i);
    this.stats.pixelsBroken++;
    this.events.breaks++;
    if (board.pixelsLeft === 0) this.onClear();
    if (board.special[i] !== SPECIAL_NONE) this.specialBroke(i, damage); // [LOGIC B: specials]
  }

  // ------------------------------------------------------------ [LOGIC B: specials] special pixels (phase 4 §2)

  /** Coin multiplier of cell i: the tree's coinMult, × GOLD_COIN_MULT on a gold pixel. */
  cellCoinMult(i: number): number {
    const m = this.derived.coinMult;
    return this.board.special[i] === SPECIAL_GOLD ? m * GOLD_COIN_MULT : m;
  }

  /** A special pixel broke: effect + its action (ball spawn after the physics, or a bomb-pixel blast). */
  private specialBroke(i: number, damage: number): void {
    const board = this.board;
    const kind = board.special[i]!;
    board.special[i] = SPECIAL_NONE;
    const w = board.width;
    const x = (i % w) + 0.5;
    const y = ((i / w) | 0) + 0.5;
    writeSpecialFx(this.specialFx, x, y, kind, this.gameTime);
    if (kind === SPECIAL_BALL) {
      this.spawns.push(x, y);
    } else if (kind === SPECIAL_BOMB && damage > 0) {
      const q = this.blasts;
      q.push(i, damage);
      if (!q.draining) this.drainBlasts();
    }
  }

  /** Bomb-pixel blasts: each deals its damage to the 8 neighbours; chained bomb pixels enqueue (no recursion). */
  private drainBlasts(): void {
    const q = this.blasts;
    const board = this.board;
    const hp = board.hp;
    const w = board.width;
    const h = board.height;
    q.draining = true;
    while (q.size > 0) {
      const i = q.peekCell();
      const d = q.peekDamage();
      q.pop();
      const c = i % w;
      const r = (i / w) | 0;
      for (let dr = -1; dr <= 1; dr++) {
        const rr = r + dr;
        if (rr < 0 || rr >= h) continue;
        for (let dc = -1; dc <= 1; dc++) {
          const cc = c + dc;
          if ((dr === 0 && dc === 0) || cc < 0 || cc >= w) continue;
          const j = rr * w + cc;
          if (hp[j]! > 0) this.hitCell(j, d, HIT_KIND_BOMB); // [LOGIC A] kind 2 is now the Explosive class id
        }
      }
    }
    q.draining = false;
  }

  /** Ball pixels broken this step: one free Basic ball each at the cell (summon-direction rule), up to MAX_BALLS. */
  private spawnSpecialBalls(): void {
    const s = this.spawns;
    const board = this.board;
    for (let k = 0; k < s.count; k++) {
      if (this.runPhase !== 'playing' || this.balls.count >= MAX_BALLS) break;
      summonDirection(this.specialBallsSpawned, board.sectorCount, this.dir);
      if (this.balls.add(CLS_BASIC, s.x[k]!, s.y[k]!, this.dir, this.newBallHp) < 0) break;
      this.owned[CLS_BASIC] = this.owned[CLS_BASIC]! + 1;
      this.specialBallsSpawned++;
      this.skinCounters.summon(CLS_BASIC);
    }
    s.count = 0;
    this.syncAlive();
  }

  /** The last pixel broke: → 'won-banner'. No coin bonus (phase 3b): the clear pays skill points at the run end. */
  private onClear(): void {
    if (this.runPhase !== 'playing') return;
    const r = this.run;
    r.won = true;
    r.endProgress = 100;
    r.summonPulse = false;
    this.runPhase = 'won-banner';
    this.bannerTier = this.tier;
    this.bannerStepsLeft = WIN_BANNER_STEPS;
    this.stats.picturesCleared++;
    this.events.clears++;
  }

  /** Every ball to the start-cell centre; ball i at i × 137.508° (clamped). Keeps ball HP. */
  regroup(): void {
    const b = this.balls;
    for (let i = 0; i < b.count; i++) {
      regroupDirection(i, this.dir);
      b.place(i, this.board.startX, this.board.startY, this.dir);
    }
  }

  // ------------------------------------------------------------ balls

  /**
   * Phase 4c: price of the next Summon: −1 at MAX_BALLS living balls, 0 for a free ball (always Basic),
   * otherwise the one price of every paid summon (economy.ts ballPrice).
   */
  get summonPrice(): number {
    if (this.balls.count >= MAX_BALLS) return -1;
    if (this.run.freeLeft > 0) return 0;
    return ballPrice(this.paidBalls, this.ballPriceMult);
  }

  /**
   * One Summon attempt (button press, hold repeat or bot): counts it in stats.taps. A free ball is Basic;
   * a paid one costs `summonPrice` and rolls its class from `spawnChance` with the game Rng
   * (or `forceClass` when that class is unlocked). 'locked' when no run is being played.
   */
  summon(): SummonResult {
    this.stats.taps++;
    return this.trySummon();
  }

  /** One summon attempt without counting a tap (Summon and Auto Summon share it). */
  private trySummon(): SummonResult {
    if (this.runPhase !== 'playing') return 'locked';
    if (this.balls.count >= MAX_BALLS) return 'max';
    if (this.run.freeLeft > 0) return this.spawnBall(CLS_BASIC, 0);
    const price = ballPrice(this.paidBalls, this.ballPriceMult);
    if (this.coins < price) return 'too-poor';
    return this.spawnBall(this.rollSummonClass(), price);
  }

  /** Class of the next paid summon: `forceClass` if set and unlocked, else a roll of the game Rng over `spawnChance`. */
  private rollSummonClass(): number {
    const f = this.forceClass;
    if (f >= 0 && this.derived.classUnlocked[f] === 1) return f;
    return rollClass(this.spawnChance, this.rng.next());
  }

  /**
   * Tests / debug: buys one ball of `cls` without rolling (free balls first, as Basic; then the summon price).
   * Does not count a tap. 'locked' for a locked or unknown class or outside 'playing'.
   */
  buyBall(cls: BallClass): SummonResult {
    const c = classId(cls);
    if (this.runPhase !== 'playing') return 'locked';
    if (c < 0 || this.derived.classUnlocked[c] !== 1) return 'locked';
    if (this.balls.count >= MAX_BALLS) return 'max';
    if (this.run.freeLeft > 0) return this.spawnBall(CLS_BASIC, 0);
    const price = ballPrice(this.paidBalls, this.ballPriceMult);
    if (this.coins < price) return 'too-poor';
    return this.spawnBall(c, price);
  }

  /** Puts one ball of class id `c` at the start cell (summon direction). price 0 = a free ball (uses run.freeLeft). */
  private spawnBall(c: number, price: number): SummonResult {
    const r = this.run;
    if (price === 0) {
      r.freeLeft--;
    } else {
      this.coins -= price;
      r.bought[c] = r.bought[c]! + 1;
    }
    const board = this.board;
    summonDirection(this.stats.ballsBought, board.sectorCount, this.dir);
    this.lastSummonAngleDeg = directionScreenAngle(this.dir);
    this.balls.add(c, board.startX, board.startY, this.dir, this.newBallHpFor(c));
    this.owned[c] = this.owned[c]! + 1;
    this.syncAlive();
    writeSpawnFx(this.spawnFx, c, this.gameTime);
    this.skinCounters.summon(c);
    this.stats.ballsBought++;
    this.events.purchases++;
    this.hintDone = true;
    r.summonPulse = false;
    r.launched = true;
    return 'bought';
  }

  /**
   * Debug (URL `specials=1`, phase 4c preview 3): owns the three special pixel Unlock nodes (at least level 1, Chance
   * levels kept) and places the special pixels on the current picture now (live pixels only). Returns pixels placed.
   */
  debugUnlockSpecials(): number {
    for (const i of [NODE_GOLD_PIXEL_UNLOCK, NODE_BALL_PIXEL_UNLOCK, NODE_BOMB_PIXEL_UNLOCK]) if (this.tree[i]! < 1) this.tree[i] = 1;
    this.refreshDerived();
    placeSpecials(this.board, this.tier, this.derived);
    const b = this.board;
    for (let i = 0; i < b.special.length; i++) if (!(b.hp[i]! > 0)) b.special[i] = SPECIAL_NONE;
    b.markAllChanged(); // the renderer's special list keys on board.version
    let n = 0;
    for (let i = 0; i < b.special.length; i++) if (b.special[i] !== SPECIAL_NONE) n++;
    return n;
  }

  /** Debug (URL `force=<key>`): every Summon spawns this class while it is unlocked; null / unknown = roll. Returns the id set (−1 = roll). */
  setForceClass(cls: string | null): number {
    const c = cls === null ? -1 : classId(cls);
    this.forceClass = c >= 0 && BALL_CLASSES[c]!.buyable ? c : -1;
    return this.forceClass;
  }

  // ------------------------------------------------------------ Auto Summon (phase 4c §9)

  /** Auto Summon node level (0 = not bought, AUTO_SUMMON_MAX = always on). */
  get autoLevel(): number {
    return this.derived.autoLevel;
  }
  /** Active time of one use at the current level (game s; 0 when locked or permanent). */
  get autoDuration(): number {
    return this.derived.autoDuration;
  }
  /** Recharge after a use at the current level (game s; 0 when locked or permanent). */
  get autoCooldown(): number {
    return this.derived.autoCooldown;
  }
  /** Button state: 'locked' (not bought), 'ready' / 'active' / 'cooling' (levels 1–9), 'on' / 'off' (level 10). */
  get autoSummon(): AutoSummonState {
    const lv = this.derived.autoLevel;
    if (lv < 1) return 'locked';
    if (isAutoPermanent(lv)) return this.autoOn ? 'on' : 'off';
    if (this.autoTimeLeft > 0) return 'active';
    if (this.autoCooldownLeft > 0) return 'cooling';
    return 'ready';
  }

  /**
   * Auto button (levels 1–9): starts `autoDuration` game seconds of summoning by itself (first attempt now, then one
   * every AUTO_SUMMON_INTERVAL_S real seconds while coins allow), then `autoCooldown`. Only while playing and ready.
   */
  useAutoSummon(): boolean {
    if (this.runPhase !== 'playing' || this.autoSummon !== 'ready') return false;
    this.autoTimeLeft = this.derived.autoDuration;
    this.autoNext = 0;
    this.autoAttempt();
    return true;
  }

  /** Level 10 toggle: On summons whenever affordable while playing. Returns false (no change) below level 10. */
  setAutoSummon(on: boolean): boolean {
    if (!isAutoPermanent(this.derived.autoLevel)) return false;
    if (on && !this.autoOn) this.autoNext = 0;
    this.autoOn = on;
    return true;
  }

  /** Debug (URL `auto=N`): sets the Auto Summon level (0..max); the current run's timers start over (ready). */
  setAutoLevel(n: number): void {
    this.tree[NODE_AUTO_SUMMON] = Math.max(0, Math.min(AUTO_SUMMON_MAX, Math.floor(n) || 0));
    this.refreshDerived();
    this.autoTimeLeft = 0;
    this.autoCooldownLeft = 0;
    this.autoNext = 0;
  }

  /** Loading: restores the timers of a saved run (clamped to the current level's values). */
  restoreAutoTimers(timeLeft: number, cooldownLeft: number): void {
    const d = this.derived;
    const t = Number.isFinite(timeLeft) && timeLeft > 0 ? Math.min(timeLeft, d.autoDuration) : 0;
    const c = Number.isFinite(cooldownLeft) && cooldownLeft > 0 ? Math.min(cooldownLeft, d.autoCooldown) : 0;
    this.autoTimeLeft = t;
    this.autoCooldownLeft = t > 0 ? 0 : c;
    this.autoNext = 0;
  }

  /** One playing step of Auto Summon (allocation-free): summons while active / on, runs the active time and the recharge. */
  private autoStep(): void {
    const d = this.derived;
    if (isAutoPermanent(d.autoLevel)) {
      if (this.autoOn) this.autoTick();
      return;
    }
    if (this.autoTimeLeft > 0) {
      this.autoTick();
      this.autoTimeLeft -= STEP_S;
      if (this.autoTimeLeft < 1e-9) {
        this.autoTimeLeft = 0;
        this.autoCooldownLeft = d.autoCooldown;
      }
    } else if (this.autoCooldownLeft > 0) {
      this.autoCooldownLeft -= STEP_S;
      if (this.autoCooldownLeft < 1e-9) this.autoCooldownLeft = 0;
    }
  }

  /** Counts down to the next attempt in real-time-equivalent seconds (the hold-to-repeat rate), then tries one summon. */
  private autoTick(): void {
    this.autoNext -= STEP_S / this.autoSpeed;
    if (this.autoNext > 1e-9) return;
    this.autoNext += AUTO_SUMMON_INTERVAL_S;
    if (this.autoNext <= 0) this.autoNext = AUTO_SUMMON_INTERVAL_S; // far behind: no burst
    this.autoAttempt();
  }

  private autoAttempt(): void {
    if (this.autoNext <= 0) this.autoNext = AUTO_SUMMON_INTERVAL_S;
    if (this.trySummon() === 'bought') this.events.autoSummons++;
  }

  // ------------------------------------------------------------ bomb

  get bombState(): BombState {
    if (!this.derived.bombUnlocked) return 'locked';
    if (this.bomb.active) return 'flying';
    if (this.bomb.cooldown > 0) return 'cooling';
    if (this.board.pixelsLeft === 0 || this.runPhase === 'summary' || this.runPhase === 'fail-banner') return 'blocked';
    return 'ready';
  }

  /** Bomb button: launches the bomb from the start-cell centre in the summon direction for n = bombsLaunched. */
  launchBomb(): BombLaunchResult {
    const state = this.bombState;
    if (state === 'locked') return 'locked';
    if (state !== 'ready') return state;
    const board = this.board;
    summonDirection(this.stats.bombsLaunched, board.sectorCount, this.dir);
    this.lastSummonAngleDeg = directionScreenAngle(this.dir);
    this.bomb.launch(board.startX, board.startY, this.dir);
    this.stats.bombsLaunched++;
    this.skinCounters.bomb();
    return 'launched';
  }

  /**
   * Replaces all living balls by `basic` + `heavy` balls at full ball HP
   * (clamped to 300 total), then regroups. For loading and ?balls=N.
   */
  setBallCounts(basic: number, heavy: number): void {
    const nb = Math.max(0, Math.min(MAX_BALLS, Math.floor(basic) || 0));
    const nh = Math.max(0, Math.min(MAX_BALLS - nb, Math.floor(heavy) || 0));
    const hp = this.newBallHp;
    this.balls.clear();
    for (let i = 0; i < nb; i++) this.balls.add(CLS_BASIC, this.board.startX, this.board.startY, this.dir, hp);
    for (let i = 0; i < nh; i++) this.balls.add(CLS_HEAVY, this.board.startX, this.board.startY, this.dir, hp);
    this.owned[CLS_BASIC] = nb;
    this.owned[CLS_HEAVY] = nh;
    this.syncAlive();
    this.regroup();
  }

  /** Loading: adds one living ball with `hp` ball HP left (call regroup() after). */
  addLoadedBall(cls: number, hp: number): void {
    if (this.balls.add(cls, this.board.startX, this.board.startY, this.dir, hp) < 0) return;
    this.owned[cls] = this.owned[cls]! + 1;
    this.syncAlive();
  }

  /** Loading: restores a saved run in progress on `mapId` with the given HP array (already validated). */
  restoreRun(mapId: string, hp: ArrayLike<number>): void {
    this.startRun();
    this.useMap(mapId);
    this.board.setTier(this.tier);
    placeSpecials(this.board, this.tier, this.derived); // [LOGIC B: specials] recomputed (same tree as at run start), not saved
    this.board.loadHp(hp);
  }

  // ------------------------------------------------------------ tree (paid from skill points)

  /** Recompute derived and per-class physics stats from the tree. Call after changing `tree` directly. */
  refreshDerived(): void {
    const d = computeDerived(this.tree, this.derived);
    const cs = this.classStats;
    cs.speed.set(d.classSpeed);
    cs.damage.set(d.classDamage);
    cs.splash[CLS_EXPLOSIVE] = d.explosiveSplash;
    cs.splashRadius = d.explosiveRadius;
    cs.bounceBoost[CLS_BOUNCY] = BOUNCY_SPEED_PER_BOUNCE;
    cs.bounceCap = d.bouncyCap;
    cs.burnFrac[CLS_BURNING] = d.burnFrac;
    cs.splitEvery[CLS_SPLITTER] = d.splitEvery;
    cs.drillDepth[CLS_DRILL] = d.drillDepth;
    cs.seekerTurn[CLS_SEEKER] = d.seekerTurnDeg * (Math.PI / 180);
    computeSpawnChance(this.tree, this.spawnChance); // phase 4c
    if (!d.bombUnlocked) this.bomb.clear();
    this.critChance = critChance(this.nodeLevel('critChance')); // [LOGIC B: crit]
    this.critMult = critMult(this.nodeLevel('critDamage'));
  }

  /** [LOGIC B: crit] Reseeds the game Rng (UI: URL `seed`; sim: per-seed runs). */
  setSeed(seed: number): void {
    this.rng = new Rng(seed);
  }

  nodeLevel(id: string): number {
    const i = nodeIndex(id);
    return i < 0 ? 0 : this.tree[i]!;
  }

  /** Cost of the next level, or −1 if maxed / root / unknown. */
  nodeCost(id: string): number {
    const i = nodeIndex(id);
    return i < 0 ? -1 : nextNodeCost(this.tree, i);
  }

  /** Node state against `skillPoints`. */
  nodeState(id: string): NodeState {
    const i = nodeIndex(id);
    return i < 0 ? 'locked' : nodeState(this.tree, i, this.skillPoints, this.levelNumber);
  }

  /** True when some available, non-maxed node is affordable from `skillPoints`. */
  anyNodeAffordable(): boolean {
    for (let i = 0; i < NODE_COUNT; i++) {
      if (i !== NODE_ROOT && nodeState(this.tree, i, this.skillPoints, this.levelNumber) === 'affordable') return true;
    }
    return false;
  }

  /** Buys the next level of a node from `skillPoints`. Only between runs ('summary'). Effects apply to the next run. */
  buyNode(id: string): boolean {
    if (this.runPhase !== 'summary') return false;
    const i = nodeIndex(id);
    if (i < 0 || i === NODE_ROOT || !isNodeUnlocked(this.tree, i, this.levelNumber) || isNodeMaxed(this.tree, i)) return false;
    const cost = nextNodeCost(this.tree, i);
    if (this.skillPoints < cost) return false;
    this.skillPoints -= cost;
    this.tree[i] = this.tree[i]! + 1;
    if (i === NODE_AUTO_SUMMON && isAutoPermanent(this.tree[i]!)) this.autoOn = true; // phase 4c §9: default On
    this.refreshDerived();
    this.events.purchases++;
    return true;
  }

  // ------------------------------------------------------------ tests / debugging

  /** New array of every living ball's state, grid units (tests only; allocates). */
  ballsSnapshot(): BallSnapshot[] {
    const b = this.balls;
    const out: BallSnapshot[] = [];
    for (let i = 0; i < b.count; i++) {
      const c = b.cls[i]!;
      const speed = this.classStats.speed[c]!;
      out.push({
        cls: CLASS_NAMES[c]!,
        x: b.x[i]!,
        y: b.y[i]!,
        vx: b.sx[i]! * b.cos[i]! * speed,
        vy: b.sy[i]! * b.sin[i]! * speed,
        nudges: b.nudges[i]!,
        hp: b.hp[i]!,
      });
    }
    return out;
  }

  /** Ball HP left of every living ball (tests only; allocates). */
  ballHpLeft(): number[] {
    return Array.from(this.balls.hp.subarray(0, this.balls.count));
  }
}
