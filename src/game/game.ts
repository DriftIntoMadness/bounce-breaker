import { CLEAR_BANNER_S, COLLAPSE_RATE, HP_EPSILON, MAX_BALLS, STEP_HZ } from '../config/balance';
import { BallPool } from './balls';
import { Board } from './board';
import { launchDirection, makeDirection, regroupDirection } from './direction';
import {
  ballPrice,
  CLASS_COUNT,
  CLASS_NAMES,
  classId,
  clearBonus,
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

/** Result of a play-area tap. 'locked' only if the selected class is not unlocked (should not happen). */
export type TapResult = 'bought' | 'too-poor' | 'max' | 'locked';
/** Result of buying a tree node level. */
export type NodeBuyResult = 'bought' | 'too-poor' | 'max' | 'locked';

/** Lifetime stats (saved). */
export interface GameStats {
  pixelsBroken: number;
  coinsEarned: number;
  picturesCleared: number;
  ballsBought: number;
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

/**
 * The whole headless game state and rules for one picture. No DOM, no
 * canvas, no real time: call `step()` once per fixed step (1/120 game s).
 * See src/game/README.md.
 */
export class Game implements HitSink {
  readonly picture: Picture;
  readonly board: Board;
  readonly balls: BallPool;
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
  /** Player settings (saved as-is; empty in the first build). */
  settings: Record<string, unknown> = {};

  private readonly dir = makeDirection();
  private readonly hit = makeHitResult();

  constructor(picture: Picture) {
    this.picture = picture;
    this.board = new Board(picture);
    this.balls = new BallPool(MAX_BALLS);
    this.tree = freshTreeLevels();
    this.derived = makeDerived();
    this.owned = new Int32Array(CLASS_COUNT);
    this.stats = { pixelsBroken: 0, coinsEarned: 0, picturesCleared: 0, ballsBought: 0, taps: 0, playSeconds: 0 };
    this.events = { purchases: 0, clears: 0, rebuilds: 0, rescues: 0 };
    this.classStats = {
      speed: new Float64Array(CLASS_COUNT),
      damage: new Float64Array(CLASS_COUNT),
      half: Float64Array.from(HALF_SIZE),
      plows: Uint8Array.from([0, 1]),
    };
    this.reset();
  }

  /** Fresh first-launch state (also "Reset progress"). Session counters (steps, events) keep counting. */
  reset(): void {
    this.coins = 0;
    this.selected = 'basic';
    this.seenHeavy = false;
    this.hintDone = false;
    this.bannerStepsLeft = 0;
    this.bannerBonus = 0;
    this.settings = {};
    this.tree.set(freshTreeLevels());
    this.owned.fill(0);
    this.balls.clear();
    const s = this.stats;
    s.pixelsBroken = 0;
    s.coinsEarned = 0;
    s.picturesCleared = 0;
    s.ballsBought = 0;
    s.taps = 0;
    s.playSeconds = 0;
    this.board.rebuild(1);
    this.refreshDerived();
  }

  // ------------------------------------------------------------ read-only views

  get gameTime(): number {
    return this.steps * STEP_S;
  }
  get tier(): number {
    return this.board.tier;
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
      if (this.bannerStepsLeft === 0) this.rebuildNextTier();
    }
    stepBalls(this.balls, this.board, this.classStats, this);
    if (this.board.collapsing) this.collapseStep();
    this.stats.playSeconds += STEP_S;
  }

  /** HitSink: a ball hits pixel cell i. */
  hitCell(i: number, damage: number): number {
    const board = this.board;
    const r = resolveHit(board.hp[i]!, board.maxHp[i]!, damage, this.derived.coinMult, this.hit);
    board.hp[i] = r.hpAfter;
    board.lastHit[i] = this.gameTime;
    board.markDirty(i);
    this.earn(r.coins);
    let flags = r.removed >= HP_EPSILON ? HIT_DAMAGED : 0;
    if (r.broke) {
      flags |= HIT_BROKE;
      this.pixelBroke();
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
      if (r.broke) this.pixelBroke();
    }
  }

  private earn(coins: number): void {
    this.coins += coins;
    this.stats.coinsEarned += coins;
  }

  private pixelBroke(): void {
    const board = this.board;
    board.pixelsLeft--;
    this.stats.pixelsBroken++;
    if (board.pixelsLeft === 0) this.onClear();
  }

  private onClear(): void {
    const bonus = clearBonus(this.board.totalMaxHp, this.derived.coinMult);
    this.earn(bonus);
    this.bannerBonus = bonus;
    this.bannerStepsLeft = BANNER_STEPS;
    this.stats.picturesCleared++;
    this.events.clears++;
  }

  /** Tier + 1, all pixels at full HP, balls regroup. The app should save after this (events.rebuilds). */
  rebuildNextTier(): void {
    this.bannerStepsLeft = 0;
    this.board.rebuild(this.board.tier + 1);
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

  /** Counts one play-area tap (stats.taps). tapBuy does this itself; the bot calls it directly. */
  noteTap(): void {
    this.stats.taps++;
  }

  /** A play-area tap at grid point (gx, gy): counts the tap and buys one ball of the selected class. */
  tapBuy(gx: number, gy: number): TapResult {
    this.noteTap();
    return this.buyBall(this.selected, gx, gy);
  }

  /** Buys one ball of `cls` aimed at grid point (gx, gy), if affordable and below the maximum. */
  buyBall(cls: BallClass, gx: number, gy: number): TapResult {
    const c = classId(cls);
    if (c === CLS_HEAVY && !this.derived.heavyUnlocked) return 'locked';
    if (this.balls.count >= MAX_BALLS) return 'max';
    const price = ballPrice(c, this.owned[c]!, this.derived.priceMult);
    if (this.coins < price) return 'too-poor';
    this.coins -= price;
    const board = this.board;
    launchDirection(board.startX, board.startY, gx, gy, this.dir);
    this.balls.add(c, board.startX, board.startY, this.dir);
    this.owned[c] = this.owned[c]! + 1;
    this.stats.ballsBought++;
    this.events.purchases++;
    this.hintDone = true;
    return 'bought';
  }

  /** Selects the class that taps buy. Heavy only once unlocked; selecting it clears "NEW". */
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

  /** Debug (?tier=N): picture at tier N with full HP, balls regroup. Clears any banner. */
  setTier(tier: number): void {
    this.bannerStepsLeft = 0;
    this.board.rebuild(Math.max(1, Math.floor(tier) || 1));
    this.regroup();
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
