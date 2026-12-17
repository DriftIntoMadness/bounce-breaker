import {
  BOMB_HALF_SIZE,
  BOMB_SPEED_MULT,
  CLEAR_BANNER_S,
  CLEAR_BONUS_FRACTION,
  COLLAPSE_RATE,
  HP_EPSILON,
  LEVELS,
  MAX_BALLS,
  STEP_HZ,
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
  makeHitResult,
  resolveHit,
  type BallClass,
} from './economy';
import { HIT_BROKE, HIT_DAMAGED, STEP_S, stepBalls, type ClassStats, type HitSink } from './physics';
import type { Picture } from './picture';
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

/** Result of a summon attempt. 'locked' only if the selected class is not unlocked (should not happen). */
export type SummonResult = 'bought' | 'too-poor' | 'max' | 'locked';
/** Result of pressing the Bomb button. */
export type BombLaunchResult = 'launched' | 'locked' | 'flying' | 'cooling' | 'blocked';
/** Bomb button state: not unlocked, ready, in flight, recharging, or no pixels left. */
export type BombState = 'locked' | 'ready' | 'flying' | 'cooling' | 'blocked';

/** Player settings (saved; kept by Reset progress). */
export interface GameSettings {
  sound: boolean;
}

/** One level of the game: its picture, the board (allocated once) and its clear bonus fraction. */
export interface GameLevel {
  picture: Picture;
  board: Board;
  clearBonusFraction: number;
}
/** Result of buying a tree node level. */
export type NodeBuyResult = 'bought' | 'too-poor' | 'max' | 'locked';

/** Lifetime stats (saved). */
export interface GameStats {
  pixelsBroken: number;
  coinsEarned: number;
  picturesCleared: number;
  ballsBought: number;
  bombsLaunched: number;
  taps: number;
  playSeconds: number;
}

/**
 * Counters that only ever go up during a session, so the app can detect
 * events without callbacks: e.g. save when `purchases` or `rebuilds` changed.
 */
export interface GameEvents {
  /** Balls and tree levels bought. */
  purchases: number;
  /** Pictures cleared (the moment the last pixel broke). */
  clears: number;
  /** Picture rebuilds after the banner (and on load of a cleared save). */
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
}

export interface BallSnapshot {
  cls: BallClass;
  x: number;
  y: number;
  vx: number;
  vy: number;
  nudges: number;
}

const BANNER_STEPS = Math.round(CLEAR_BANNER_S * STEP_HZ);

/** Clear bonus fraction of a picture id from LEVELS in balance.ts (default CLEAR_BONUS_FRACTION). */
function bonusFractionOf(id: string): number {
  const def = LEVELS.find((l) => l.id === id);
  return def ? def.clearBonusFraction : CLEAR_BONUS_FRACTION;
}

/**
 * The whole headless game state and rules: a sequence of levels (pictures),
 * the last of which repeats at higher tiers. No DOM, no canvas, no real
 * time: call `step()` once per fixed step (1/120 game s).
 * See src/game/README.md.
 */
export class Game implements HitSink {
  /** Levels in play order. */
  readonly levels: readonly GameLevel[];
  /** Current level index (0-based). */
  level = 0;
  /** Picture and board of the current level (change on level change). */
  picture: Picture;
  board: Board;
  readonly balls: BallPool;
  /** The Bomb skill (one bomb at most). */
  readonly bomb = new Bomb();
  /** Tree levels indexed like TREE_NODES (see tree.ts NODE_* constants). */
  readonly tree: Int32Array;
  /** Derived stats; updated in place whenever the tree changes. */
  readonly derived: DerivedStats;
  /** Balls owned per class id (CLS_BASIC, CLS_HEAVY). */
  readonly owned: Int32Array;
  readonly stats: GameStats;
  readonly events: GameEvents;
  /** Per-class physics stats (from `derived`). */
  readonly classStats: ClassStats;

  coins = 0;
  selected: BallClass = 'basic';
  /** False until the Heavy chip has been selected once ("NEW" label). */
  seenHeavy = false;
  /** True once the first ball was bought (hint hidden for good). */
  hintDone = false;
  /** Fixed steps run this session; gameTime = steps / 120. */
  steps = 0;
  /** Steps left until the rebuild; > 0 while the "Picture cleared!" banner shows. */
  bannerStepsLeft = 0;
  /** Bonus shown on the banner ("+<bonus>"). */
  bannerBonus = 0;
  /** Level and tier the banner is about. */
  bannerLevel = 0;
  bannerTier = 1;
  /** Player settings (saved; Reset progress keeps them). */
  settings: GameSettings = { sound: true };
  /** Screen angle (degrees, counter-clockwise from right, after the clamp) of the last summon or bomb launch. */
  lastSummonAngleDeg = 0;

  private readonly dir = makeDirection();
  private readonly hit = makeHitResult();

  /** One picture (tests) or every level's picture in play order. */
  constructor(pictures: Picture | readonly Picture[]) {
    const list: readonly Picture[] = Array.isArray(pictures) ? pictures : [pictures as Picture];
    if (list.length === 0) throw new Error('Game needs at least one picture');
    this.levels = list.map((p) => ({ picture: p, board: new Board(p), clearBonusFraction: bonusFractionOf(p.id) }));
    this.picture = list[0]!;
    this.board = this.levels[0]!.board;
    this.balls = new BallPool(MAX_BALLS);
    this.tree = freshTreeLevels();
    this.derived = makeDerived();
    this.owned = new Int32Array(CLASS_COUNT);
    this.stats = {
      pixelsBroken: 0,
      coinsEarned: 0,
      picturesCleared: 0,
      ballsBought: 0,
      bombsLaunched: 0,
      taps: 0,
      playSeconds: 0,
    };
    this.events = { purchases: 0, clears: 0, rebuilds: 0, rescues: 0, hits: 0, heavyHits: 0, breaks: 0, explosions: 0 };
    this.classStats = {
      speed: new Float64Array(CLASS_COUNT),
      damage: new Float64Array(CLASS_COUNT),
      half: Float64Array.from(HALF_SIZE),
      plows: Uint8Array.from([0, 1]),
    };
    this.reset();
  }

  /**
   * Fresh first-launch state at level 0, tier 1 (also "Reset progress").
   * Settings are kept. Session counters (steps, events, bomb counters) keep counting.
   */
  reset(): void {
    this.coins = 0;
    this.selected = 'basic';
    this.seenHeavy = false;
    this.hintDone = false;
    this.bannerStepsLeft = 0;
    this.bannerBonus = 0;
    this.tree.set(freshTreeLevels());
    this.owned.fill(0);
    this.balls.clear();
    this.bomb.clear();
    const s = this.stats;
    s.pixelsBroken = 0;
    s.coinsEarned = 0;
    s.picturesCleared = 0;
    s.ballsBought = 0;
    s.bombsLaunched = 0;
    s.taps = 0;
    s.playSeconds = 0;
    this.useLevel(0);
    this.board.rebuild(1);
    this.refreshDerived();
  }

  private useLevel(i: number): void {
    this.level = i;
    const l = this.levels[i]!;
    this.picture = l.picture;
    this.board = l.board;
  }

  // ------------------------------------------------------------ read-only views

  get gameTime(): number {
    return this.steps * STEP_S;
  }
  get tier(): number {
    return this.board.tier;
  }
  get levelCount(): number {
    return this.levels.length;
  }
  get levelId(): string {
    return this.picture.id;
  }
  /** True on the last level (the one that repeats at higher tiers). */
  get onLastLevel(): boolean {
    return this.level === this.levels.length - 1;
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
    return this.bannerStepsLeft > 0;
  }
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

  // ------------------------------------------------------------ simulation

  /** Runs one fixed step (1/120 game second). Allocation-free. */
  step(): void {
    this.steps++;
    if (this.bannerStepsLeft > 0) {
      this.bannerStepsLeft--;
      if (this.bannerStepsLeft === 0) this.startNextPicture();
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
    if (this.board.collapsing) this.collapseStep();
    this.stats.playSeconds += STEP_S;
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

  private earn(coins: number): void {
    this.coins += coins;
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

  /** Clear bonus of the current level at its current tier, before the coin multiplier. */
  get clearBonusBase(): number {
    return this.levels[this.level]!.clearBonusFraction * this.board.totalMaxHp;
  }

  private onClear(): void {
    const bonus = this.clearBonusBase * this.derived.coinMult;
    this.earn(bonus);
    this.bannerBonus = bonus;
    this.bannerLevel = this.level;
    this.bannerTier = this.board.tier;
    this.bannerStepsLeft = BANNER_STEPS;
    this.stats.picturesCleared++;
    this.events.clears++;
  }

  /**
   * After a clear: the next level at tier 1, or (on the last level) the same
   * picture at tier + 1. Full HP, balls regroup at the new start cell, a bomb
   * in flight is removed (its cooldown starts). The app should save and play
   * the camera intro after this (events.rebuilds).
   */
  startNextPicture(): void {
    this.bannerStepsLeft = 0;
    if (this.onLastLevel) {
      this.board.rebuild(this.board.tier + 1);
    } else {
      this.useLevel(this.level + 1);
      this.board.rebuild(1);
    }
    this.newPictureStarted(true);
  }

  /** Common part of every picture change: balls regroup, the bomb in flight is removed. */
  private newPictureStarted(cooldown: boolean): void {
    if (this.bomb.active) {
      if (cooldown) this.bomb.remove(this.derived.bombCooldown);
      else this.bomb.active = false;
    }
    this.regroup();
    this.events.rebuilds++;
  }

  /** Every ball to the start-cell centre; ball i at i × 137.508° (clamped). */
  regroup(): void {
    const b = this.balls;
    for (let i = 0; i < b.count; i++) {
      regroupDirection(i, this.dir);
      b.place(i, this.board.startX, this.board.startY, this.dir);
    }
  }

  // ------------------------------------------------------------ balls

  /**
   * Price of the next ball of a class: null if the class is locked, −1 at the
   * ball maximum, otherwise the price (0 for the free first basic ball).
   */
  nextPrice(cls: BallClass): number | null {
    const c = classId(cls);
    if (c === CLS_HEAVY && !this.derived.heavyUnlocked) return null;
    if (this.balls.count >= MAX_BALLS) return -1;
    return ballPrice(c, this.owned[c]!, this.derived.priceMult);
  }

  /**
   * One Summon attempt (button press, hold repeat or bot): counts it in
   * stats.taps and buys one ball of the selected class, launched toward the
   * fullest direction sector (spec "Direction rule").
   */
  summon(): SummonResult {
    this.stats.taps++;
    return this.buyBall(this.selected);
  }

  /** Buys one ball of `cls` with the summon direction, if affordable and below the maximum. Does not count a tap. */
  buyBall(cls: BallClass): SummonResult {
    const c = classId(cls);
    if (c === CLS_HEAVY && !this.derived.heavyUnlocked) return 'locked';
    if (this.balls.count >= MAX_BALLS) return 'max';
    const price = ballPrice(c, this.owned[c]!, this.derived.priceMult);
    if (this.coins < price) return 'too-poor';
    this.coins -= price;
    const board = this.board;
    summonDirection(this.stats.ballsBought, board.sectorCount, this.dir);
    this.lastSummonAngleDeg = directionScreenAngle(this.dir);
    this.balls.add(c, board.startX, board.startY, this.dir);
    this.owned[c] = this.owned[c]! + 1;
    this.stats.ballsBought++;
    this.events.purchases++;
    this.hintDone = true;
    return 'bought';
  }

  // ------------------------------------------------------------ bomb

  get bombState(): BombState {
    if (!this.derived.bombUnlocked) return 'locked';
    if (this.bomb.active) return 'flying';
    if (this.bomb.cooldown > 0) return 'cooling';
    if (this.board.pixelsLeft === 0) return 'blocked';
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
   * Replaces all balls by `counts` per class id (basic first, then heavy),
   * clamped so the total is ≤ MAX_BALLS, then regroups. For loading and ?balls=N.
   */
  setBallCounts(basic: number, heavy: number): void {
    const nb = Math.max(0, Math.min(MAX_BALLS, Math.floor(basic) || 0));
    const nh = Math.max(0, Math.min(MAX_BALLS - nb, Math.floor(heavy) || 0));
    this.balls.clear();
    for (let i = 0; i < nb; i++) this.balls.add(CLS_BASIC, this.board.startX, this.board.startY, this.dir);
    for (let i = 0; i < nh; i++) this.balls.add(CLS_HEAVY, this.board.startX, this.board.startY, this.dir);
    this.owned[CLS_BASIC] = nb;
    this.owned[CLS_HEAVY] = nh;
    this.regroup();
  }

  /** Debug (?tier=N): current level's picture at tier N with full HP, balls regroup. Clears any banner. */
  setTier(tier: number): void {
    this.bannerStepsLeft = 0;
    this.board.rebuild(Math.max(1, Math.floor(tier) || 1));
    this.newPictureStarted(false);
  }

  /** Debug (?level=N) and loading: level N (clamped) with full HP at tier 1, balls regroup. Clears any banner. */
  setLevel(level: number): void {
    this.bannerStepsLeft = 0;
    this.useLevel(clampLevel(level, this.levels.length));
    this.board.rebuild(1);
    this.newPictureStarted(false);
  }

  /** Switches to level i without touching its board (loading only). */
  selectLevelForLoad(i: number): void {
    this.useLevel(clampLevel(i, this.levels.length));
  }

  // ------------------------------------------------------------ tree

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

  nodeState(id: string): NodeState {
    const i = nodeIndex(id);
    return i < 0 ? 'locked' : nodeState(this.tree, i, this.coins);
  }

  /** True when some available, non-maxed node is affordable (tree button dot). */
  anyNodeAffordable(): boolean {
    for (let i = 0; i < NODE_COUNT; i++) {
      if (i !== NODE_ROOT && nodeState(this.tree, i, this.coins) === 'affordable') return true;
    }
    return false;
  }

  /** Buys the next level of a node. Effects apply to all balls immediately. */
  buyNode(id: string): NodeBuyResult {
    const i = nodeIndex(id);
    if (i < 0 || i === NODE_ROOT || !isNodeUnlocked(this.tree, i)) return 'locked';
    if (isNodeMaxed(this.tree, i)) return 'max';
    const cost = nextNodeCost(this.tree, i);
    if (this.coins < cost) return 'too-poor';
    this.coins -= cost;
    this.tree[i] = this.tree[i]! + 1;
    this.refreshDerived();
    this.events.purchases++;
    return 'bought';
  }

  // ------------------------------------------------------------ tests / debugging

  /** New array of every ball's state, grid units (tests only; allocates). */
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
      });
    }
    return out;
  }
}

/** Level index clamped into 0..count−1 (non-numbers → 0, fractions floored). */
export function clampLevel(x: unknown, count: number): number {
  const v = typeof x === 'number' && Number.isFinite(x) ? Math.floor(x) : 0;
  return Math.max(0, Math.min(count - 1, v));
}
