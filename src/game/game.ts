import {
  AUTO_SPEEDS,
  BOMB_HALF_SIZE,
  BOMB_SPEED_MULT,
  CLEAR_BANNER_S,
  CLEAR_BONUS_FRACTION,
  COLLAPSE_RATE,
  HP_EPSILON,
  MAX_BALLS,
  MAX_TIER,
  OUT_OF_BALLS_BANNER_S,
  RUN_START_COINS,
  STEP_HZ,
  TUTORIAL_BALL_HP,
  TUTORIAL_CLEAR_BONUS_FRACTION,
  TUTORIAL_MAP,
  TUTORIAL_WEAR,
} from '../config/balance';
import { BallPool } from './balls';
import { Board } from './board';
import { Bomb, BOMB_EXPLODED, stepBomb } from './bomb';
import { directionScreenAngle, makeDirection, regroupDirection, summonDirection } from './direction';
import {
  ballPrice,
  CLASS_COUNT,
  CLASS_NAMES,
  classId,
  CLS_BASIC,
  CLS_HEAVY,
  HALF_SIZE,
  WEAR_MULT,
  makeHitResult,
  pixelCoins,
  resolveHit,
  runPoints,
  type BallClass,
} from './economy';
import { HIT_BROKE, HIT_DAMAGED, STEP_S, stepBalls, type ClassStats, type HitSink } from './physics';
import type { Picture } from './picture';
import { budget, levelNumber, mapIdForTier, mapIndexForTier, tierInLevel, tierPriceScale } from './tiers';
import {
  computeDerived,
  freshTreeLevels,
  isNodeMaxed,
  isNodeUnlocked,
  makeDerived,
  nextNodeCost,
  NODE_COUNT,
  NODE_ROOT,
  nodeIndex,
  nodeState,
  type DerivedStats,
  type NodeState,
} from './tree';

/** Result of a summon attempt. 'locked' if the class is locked or no run is being played. */
export type SummonResult = 'bought' | 'too-poor' | 'max' | 'locked';
/** Result of pressing the Bomb button. */
export type BombLaunchResult = 'launched' | 'locked' | 'flying' | 'cooling' | 'blocked';
/** Bomb button state: not unlocked, ready, in flight, recharging, or no pixels left. */
export type BombState = 'locked' | 'ready' | 'flying' | 'cooling' | 'blocked';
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
  /** Coins earned this run (incl. clear bonus), for the summary; already in `coins`. */
  earned: number;
  /** Skill points this run paid (0 until the run ends; set with lastRun, already in `skillPoints`). */
  pointsEarned: number;
  /** Clear bonus (0 unless won). */
  clearBonus: number;
  /** Free basic balls left this run. */
  freeLeft: number;
  /** Paid basic / heavy balls bought this run (prices depend on these). */
  boughtBasic: number;
  boughtHeavy: number;
  /** Valid in won-banner / summary. */
  won: boolean;
  /** Progress % at run end. */
  endProgress: number;
  /**
   * @deprecated Always null since phase 3 (the bomb auto-fires, so there is no
   * "Last bomb!" grace). Kept so old code and saves still type-check/load.
   */
  lastBombGrace: number | null;
  /** True when no living balls but a ball is affordable (Summon pulses). */
  summonPulse: boolean;
  /** True once the run's first ball (paid or free) was launched; `realSince` counts from then. */
  launched: boolean;
  /**
   * Real-time-equivalent seconds since the run's first ball launch:
   * += STEP_S / autoSpeed per fixed step while playing (drives `autoSpeed`).
   */
  realSince: number;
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
  clearBonus: number;
  /** Skill points the run paid (phase 3b). */
  pointsEarned: number;
  /** `skillPoints` after the run (incl. pointsEarned). */
  pointsAfter: number;
}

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
  /** Living balls per class id (CLS_BASIC, CLS_HEAVY). */
  readonly owned: Int32Array;
  /** Living balls per class name (same numbers as `owned`). */
  readonly ballsAlive = { basic: 0, heavy: 0 };
  readonly stats: GameStats;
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
    clearBonus: 0,
    freeLeft: 0,
    boughtBasic: 0,
    boughtHeavy: 0,
    won: false,
    endProgress: 0,
    lastBombGrace: null,
    summonPulse: false,
    launched: false,
    realSince: 0,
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
  selected: BallClass = 'basic';
  /** False until the Heavy chip has been selected once ("NEW" label). */
  seenHeavy = false;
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

  private readonly boards = new Map<string, Board>();
  private readonly dir = makeDirection();
  private readonly hit = makeHitResult();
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
    };
    this.classStats = {
      speed: new Float64Array(CLASS_COUNT),
      damage: new Float64Array(CLASS_COUNT),
      half: Float64Array.from(HALF_SIZE),
      plows: Uint8Array.from([0, 1]),
      wear: 1,
      wearMult: Float64Array.from(WEAR_MULT),
    };
    this.reset();
  }

  /**
   * Fresh first-launch state: tier 0, 0 skill points, empty tree, a tutorial run in
   * progress (also "Reset progress"). Settings are kept. Session counters
   * (steps, events, bomb counters) keep counting.
   */
  reset(): void {
    this.selected = 'basic';
    this.seenHeavy = false;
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
    this.balls.clear();
    this.owned.fill(0);
    this.syncAlive();
    this.bomb.clear();
    const r = this.run;
    this.coins = RUN_START_COINS;
    r.earned = 0;
    r.pointsEarned = 0;
    r.clearBonus = 0;
    r.freeLeft = this.derived.freeBalls;
    r.boughtBasic = 0;
    r.boughtHeavy = 0;
    r.won = false;
    r.endProgress = 0;
    r.lastBombGrace = null;
    r.summonPulse = false;
    r.launched = false;
    r.realSince = 0;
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
    this.finishRun();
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

  /** Test button: adds to this run's `coins` in any phase. */
  addCoins(n: number): void {
    if (Number.isFinite(n) && n > 0) this.coins += n;
  }
  /** @deprecated Alias of addCoins, kept only because src/ui/runView.ts still declares it. */
  addBank(n: number): void {
    this.addCoins(n);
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
    this.classStats.wear = this.wearEnabled && (this.tier >= 1 || TUTORIAL_WEAR) ? 1 : 0;
  }

  /**
   * End of a run (win or fail): skill points credited once (runPoints), tier /
   * best updated, → 'summary'. Coins were credited as earned.
   */
  private finishRun(): void {
    const r = this.run;
    this.stats.runs++;
    r.pointsEarned = runPoints(this.tier, r.endProgress, r.won);
    this.skillPoints += r.pointsEarned;
    this.bannerStepsLeft = 0;
    this.bannerTier = this.tier;
    if (r.won) {
      this.tier++;
      this.bestProgress = 0;
    } else {
      this.stats.runsFailed++;
      if (r.endProgress > this.bestProgress) this.bestProgress = r.endProgress;
    }
    r.lastBombGrace = null;
    r.summonPulse = false;
    this.balls.clear();
    this.owned.fill(0);
    this.syncAlive();
    this.bomb.clear();
    this.lastRun = {
      tier: this.bannerTier,
      mapId: this.mapId,
      won: r.won,
      endProgress: r.endProgress,
      bestProgress: this.bestProgress,
      earned: r.earned,
      clearBonus: r.clearBonus,
      pointsEarned: r.pointsEarned,
      pointsAfter: this.skillPoints,
    };
    this.runPhase = 'summary';
    this.events.runEnds++;
  }

  private startFail(): void {
    this.run.won = false;
    this.run.endProgress = this.progress;
    this.run.lastBombGrace = null;
    this.runPhase = 'fail-banner';
    this.bannerStepsLeft = FAIL_BANNER_STEPS;
  }

  /** Cheapest next price among unlocked classes this run (0 with a free ball left). */
  private cheapestPrice(): number {
    if (this.run.freeLeft > 0) return 0;
    const pm = this.ballPriceMult;
    let p = ballPrice(CLS_BASIC, this.run.boughtBasic, pm);
    if (this.derived.heavyUnlocked) p = Math.min(p, ballPrice(CLS_HEAVY, this.run.boughtHeavy, pm));
    return p;
  }

  /**
   * With no living balls, if the selected class cannot be bought but the other
   * unlocked class can (incl. a free Basic ball), select that one so Summon
   * works. Does not clear the Heavy "NEW" label.
   */
  private selectAffordable(): void {
    const sel = this.nextPrice(this.selected);
    if (sel !== null && sel >= 0 && this.coins >= sel) return;
    const other: BallClass = this.selected === 'basic' ? 'heavy' : 'basic';
    const p = this.nextPrice(other);
    if (p !== null && p >= 0 && this.coins >= p) this.selected = other;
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
    if (noBalls && affordable) this.selectAffordable();
    r.summonPulse = noBalls && affordable;
    if (this.board.collapsing || this.board.pixelsLeft === 0) {
      r.lastBombGrace = null;
      return;
    }
    const out = noBalls && !affordable && !this.bomb.active;
    if (!out) {
      r.lastBombGrace = null;
      return;
    }
    if (this.bombState === 'ready') {
      // Auto-fire (phase 3): a ready bomb always flies before the run can fail.
      this.launchBomb();
      return;
    }
    this.startFail();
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
  /** Price multiplier of every ball this tier: Cheaper Balls discount × tierPriceScale(tier). */
  get ballPriceMult(): number {
    if (this.priceScaleTier !== this.tier) {
      this.priceScaleTier = this.tier;
      this.priceScale = tierPriceScale(this.tier);
    }
    return this.derived.priceMult * this.priceScale;
  }
  /** Ball HP of a newly summoned ball: TUTORIAL_BALL_HP on tier 0, else the Toughness-based HP. */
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
  /** Clear bonus of the run (banner "+<bonus>"). */
  get bannerBonus(): number {
    return this.run.clearBonus;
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
    this.ballsAlive.basic = this.owned[CLS_BASIC]!;
    this.ballsAlive.heavy = this.owned[CLS_HEAVY]!;
  }

  // ------------------------------------------------------------ simulation

  /** Runs one fixed step (1/120 game second). Allocation-free. */
  step(): void {
    this.steps++;
    this.stats.playSeconds += STEP_S;
    const phase = this.runPhase;
    if (phase === 'summary') return;
    if (phase === 'playing' && this.run.launched) this.run.realSince += STEP_S / this.autoSpeed;
    if (phase === 'fail-banner') {
      // The run is over: nothing moves or earns; only the banner counts down.
      if (--this.bannerStepsLeft <= 0) this.finishRun();
      return;
    }
    stepBalls(this.balls, this.board, this.classStats, this);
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
    } else if (bomb.cooldown > 0) {
      bomb.cooldown -= STEP_S;
      if (bomb.cooldown < 1e-9) bomb.cooldown = 0;
    }
    // Auto-fire (phase 3, owner): the bomb launches by itself as soon as it is ready, once the run's first ball is out.
    if (this.runPhase === 'playing' && this.run.launched && this.bombState === 'ready') this.launchBomb();
    if (this.board.collapsing) this.collapseStep();
    // The clear (set inside the hits above) wins over the out-of-balls check.
    if (this.runPhase === 'playing') {
      this.checkOutOfBalls();
    } else if (this.bannerStepsLeft > 0 && phase !== 'playing') {
      this.bannerStepsLeft--;
      if (this.bannerStepsLeft === 0) this.finishRun();
    }
  }

  /** HitSink / BombSink: pixel cell i takes `damage`. kind: 0 basic ball, 1 heavy ball, 2 bomb. */
  hitCell(i: number, damage: number, kind = 0): number {
    const board = this.board;
    const r = resolveHit(board.hp[i]!, board.maxHp[i]!, damage, this.derived.coinMult, this.hit);
    board.hp[i] = r.hpAfter;
    board.lastHit[i] = this.gameTime;
    board.markDirty(i);
    this.earn(r.coins);
    let flags = r.removed >= HP_EPSILON ? HIT_DAMAGED : 0;
    if (r.broke) {
      flags |= HIT_BROKE;
      this.writeCoinFx(i);
      this.pixelBroke(i);
    } else if (flags !== 0 && kind < 2) {
      this.events.hits++;
      if (kind === CLS_HEAVY) this.events.heavyHits++;
    }
    return flags;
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
    const mult = this.derived.coinMult;
    for (let i = 0; i < hp.length; i++) {
      if (!(hp[i]! > 0)) continue;
      const r = resolveHit(hp[i]!, maxHp[i]!, maxHp[i]! * rate, mult, this.hit);
      hp[i] = r.hpAfter;
      board.markDirty(i);
      this.earn(r.coins);
      if (r.broke) this.pixelBroke(i);
    }
  }

  /** Coin pop-up for pixel i (ball or bomb break). Allocation-free. */
  private writeCoinFx(i: number): void {
    const fx = this.coinFx;
    const w = this.board.width;
    const k = fx.head % COIN_FX_CAPACITY;
    fx.x[k] = (i % w) + 0.5;
    fx.y[k] = ((i / w) | 0) + 0.5;
    fx.amount[k] = pixelCoins(this.board.maxHp[i]!, this.derived.coinMult);
    fx.time[k] = this.gameTime;
    fx.head++;
  }

  private earn(coins: number): void {
    this.coins += coins;
    this.run.earned += coins;
    this.stats.coinsEarned += coins;
  }

  private pixelBroke(i: number): void {
    const board = this.board;
    board.pixelsLeft--;
    board.noteBroken(i);
    this.stats.pixelsBroken++;
    this.events.breaks++;
    if (board.pixelsLeft === 0) this.onClear();
  }

  /** Clear bonus of the current tier before the coin multiplier (tier 0: the tutorial fraction). */
  get clearBonusBase(): number {
    const f = this.tier === 0 ? TUTORIAL_CLEAR_BONUS_FRACTION : CLEAR_BONUS_FRACTION;
    return f * this.board.totalMaxHp;
  }

  private onClear(): void {
    if (this.runPhase !== 'playing') return;
    const bonus = this.clearBonusBase * this.derived.coinMult;
    this.earn(bonus);
    const r = this.run;
    r.clearBonus = bonus;
    r.won = true;
    r.endProgress = 100;
    r.lastBombGrace = null;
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
   * Price of the next ball of a class this run: null if the class is locked,
   * −1 at 300 living balls, 0 for a free basic ball, otherwise the price.
   */
  nextPrice(cls: BallClass): number | null {
    const c = classId(cls);
    if (c === CLS_HEAVY && !this.derived.heavyUnlocked) return null;
    if (this.balls.count >= MAX_BALLS) return -1;
    if (c === CLS_BASIC && this.run.freeLeft > 0) return 0;
    return ballPrice(c, c === CLS_BASIC ? this.run.boughtBasic : this.run.boughtHeavy, this.ballPriceMult);
  }

  /**
   * One Summon attempt (button press, hold repeat or bot): counts it in
   * stats.taps and buys one ball of the selected class.
   */
  summon(): SummonResult {
    this.stats.taps++;
    return this.buyBall(this.selected);
  }

  /** Buys one ball of `cls` with the summon direction (free basic balls first). Does not count a tap. */
  buyBall(cls: BallClass): SummonResult {
    const c = classId(cls);
    if (this.runPhase !== 'playing') return 'locked';
    if (c === CLS_HEAVY && !this.derived.heavyUnlocked) return 'locked';
    if (this.balls.count >= MAX_BALLS) return 'max';
    const price = this.nextPrice(cls)!;
    if (this.coins < price) return 'too-poor';
    const r = this.run;
    if (c === CLS_BASIC && r.freeLeft > 0) {
      r.freeLeft--;
    } else {
      this.coins -= price;
      if (c === CLS_BASIC) r.boughtBasic++;
      else r.boughtHeavy++;
    }
    const board = this.board;
    summonDirection(this.stats.ballsBought, board.sectorCount, this.dir);
    this.lastSummonAngleDeg = directionScreenAngle(this.dir);
    this.balls.add(c, board.startX, board.startY, this.dir, this.newBallHp);
    this.owned[c] = this.owned[c]! + 1;
    this.syncAlive();
    this.stats.ballsBought++;
    this.events.purchases++;
    this.hintDone = true;
    r.summonPulse = false;
    r.launched = true;
    return 'bought';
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
    this.run.lastBombGrace = null;
    return 'launched';
  }

  /** Selects the class that Summon buys. Heavy only once unlocked; selecting it clears "NEW". */
  select(cls: BallClass): boolean {
    if (cls === 'heavy' && !this.derived.heavyUnlocked) return false;
    this.selected = cls;
    if (cls === 'heavy') this.seenHeavy = true;
    return true;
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
    this.board.loadHp(hp);
  }

  // ------------------------------------------------------------ tree (paid from skill points)

  /** Recompute derived and per-class physics stats from the tree. Call after changing `tree` directly. */
  refreshDerived(): void {
    const d = computeDerived(this.tree, this.derived);
    const cs = this.classStats;
    cs.speed[CLS_BASIC] = d.speedBasic;
    cs.speed[CLS_HEAVY] = d.speedHeavy;
    cs.damage[CLS_BASIC] = d.damageBasic;
    cs.damage[CLS_HEAVY] = d.damageHeavy;
    if (!d.heavyUnlocked && this.selected === 'heavy') this.selected = 'basic';
    if (!d.bombUnlocked) this.bomb.clear();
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
    return i < 0 ? 'locked' : nodeState(this.tree, i, this.skillPoints);
  }

  /** True when some available, non-maxed node is affordable from `skillPoints`. */
  anyNodeAffordable(): boolean {
    for (let i = 0; i < NODE_COUNT; i++) {
      if (i !== NODE_ROOT && nodeState(this.tree, i, this.skillPoints) === 'affordable') return true;
    }
    return false;
  }

  /** Buys the next level of a node from `skillPoints`. Only between runs ('summary'). Effects apply to the next run. */
  buyNode(id: string): boolean {
    if (this.runPhase !== 'summary') return false;
    const i = nodeIndex(id);
    if (i < 0 || i === NODE_ROOT || !isNodeUnlocked(this.tree, i) || isNodeMaxed(this.tree, i)) return false;
    const cost = nextNodeCost(this.tree, i);
    if (this.skillPoints < cost) return false;
    this.skillPoints -= cost;
    this.tree[i] = this.tree[i]! + 1;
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
