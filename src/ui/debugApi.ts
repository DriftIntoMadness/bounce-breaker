import { TREE_NODES, type TreeNodeId } from '../config/balance';
import type { BallClass } from '../game/economy';
import type { BallSnapshot, Game } from '../game/game';
import type { FrameStats } from './frameStats';
import type { GameLayout, Rect } from './layout';
import type { Screen } from './overlays';

export type LastTapResult = 'bought' | 'too-poor' | 'max' | null;

export interface DebugLayout {
  cssWidth: number;
  cssHeight: number;
  dpr: number;
  cellPx: number;
  grid: Rect;
  frame: Rect;
  playArea: Rect;
  startCell: { col: number; row: number };
  topBar: Rect;
  bottomBar: Rect;
  buttons: { pause: Rect; tree: Rect; chipBasic: Rect; chipHeavy: Rect | null };
}

/** `window.__game`: read by the e2e tests (docs/specs/phase2-core.md). Updated in place every frame. */
export interface DebugApi {
  fps: number;
  frames: number;
  taps: number;
  seed: number;
  gameTime: number;
  steps: number;
  paused: boolean;
  screen: Screen;
  coins: number;
  balls: number;
  ballsByClass: { basic: number; heavy: number };
  selected: BallClass;
  nextPrice: { basic: number | null; heavy: number | null };
  tier: number;
  picturesCleared: number;
  pixelsTotal: number;
  pixelsLeft: number;
  progress: number;
  collapsing: boolean;
  bannerVisible: boolean;
  tree: Record<Exclude<TreeNodeId, 'root'>, number>;
  derived: { damageBasic: number; damageHeavy: number; speedBasic: number; speedHeavy: number; coinMult: number; priceMult: number };
  lastTapResult: LastTapResult;
  messageText: string;
  saves: number;
  lastSaveAt: number;
  rescues: number;
  frameMs: number;
  layout: DebugLayout | null;
  ballsSnapshot(): BallSnapshot[];
  pixelHp(col: number, row: number): number;
}

export function createDebugApi(game: Game, seed: number): DebugApi {
  const tree = {} as DebugApi['tree'];
  for (const n of TREE_NODES) if (n.id !== 'root') tree[n.id] = 0;
  return {
    fps: 0,
    frames: 0,
    taps: 0,
    seed,
    gameTime: 0,
    steps: 0,
    paused: false,
    screen: 'game',
    coins: 0,
    balls: 0,
    ballsByClass: { basic: 0, heavy: 0 },
    selected: 'basic',
    nextPrice: { basic: 0, heavy: null },
    tier: 1,
    picturesCleared: 0,
    pixelsTotal: 0,
    pixelsLeft: 0,
    progress: 0,
    collapsing: false,
    bannerVisible: false,
    tree,
    derived: { damageBasic: 0, damageHeavy: 0, speedBasic: 0, speedHeavy: 0, coinMult: 0, priceMult: 0 },
    lastTapResult: null,
    messageText: '',
    saves: 0,
    lastSaveAt: 0,
    rescues: 0,
    frameMs: 0,
    layout: null,
    ballsSnapshot: () => game.ballsSnapshot(),
    pixelHp: (col, row) => game.pixelHp(col, row),
  };
}

/** Copies the game state into the API object (no allocations). */
export function syncDebugApi(api: DebugApi, game: Game, stats: FrameStats): void {
  api.fps = stats.fps;
  api.frames = stats.frames;
  api.frameMs = stats.frameMs;
  api.gameTime = game.gameTime;
  api.steps = game.steps;
  api.coins = game.coins;
  api.balls = game.balls.count;
  api.ballsByClass.basic = game.owned[0]!;
  api.ballsByClass.heavy = game.owned[1]!;
  api.selected = game.selected;
  api.nextPrice.basic = game.nextPrice('basic');
  api.nextPrice.heavy = game.nextPrice('heavy');
  api.tier = game.tier;
  api.picturesCleared = game.stats.picturesCleared;
  api.pixelsTotal = game.pixelsTotal;
  api.pixelsLeft = game.pixelsLeft;
  api.progress = game.progress;
  api.collapsing = game.collapsing;
  api.bannerVisible = game.bannerVisible;
  for (let i = 0; i < TREE_NODES.length; i++) {
    const id = TREE_NODES[i]!.id;
    if (id !== 'root') api.tree[id] = game.tree[i]!;
  }
  const d = game.derived;
  api.derived.damageBasic = d.damageBasic;
  api.derived.damageHeavy = d.damageHeavy;
  api.derived.speedBasic = d.speedBasic;
  api.derived.speedHeavy = d.speedHeavy;
  api.derived.coinMult = d.coinMult;
  api.derived.priceMult = d.priceMult;
  api.rescues = game.events.rescues;
}

/** Layout as reported to tests (made on resize only). */
export function debugLayout(l: GameLayout): DebugLayout {
  return {
    cssWidth: l.cssWidth,
    cssHeight: l.cssHeight,
    dpr: l.dpr,
    cellPx: l.cellPx,
    grid: l.grid,
    frame: l.frame,
    playArea: l.playArea,
    startCell: l.startCell,
    topBar: l.topBar,
    bottomBar: l.bottomBar,
    buttons: l.buttons,
  };
}
