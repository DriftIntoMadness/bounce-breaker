import { TREE_NODES, type TreeNodeId } from '../config/balance';
import type { BallClass } from '../game/economy';
import type { BallSnapshot, BombState, Game } from '../game/game';
import type { Camera, CameraMode } from './camera';
import type { FrameStats } from './frameStats';
import type { GameLayout, Rect } from './layout';
import type { Screen } from './overlays';
import type { AudioState, SoundEngine, SoundName } from './sound';

export type LastSummonResult = 'bought' | 'too-poor' | 'max' | null;

export interface DebugLayout {
  cssWidth: number;
  cssHeight: number;
  dpr: number;
  playArea: Rect;
  topBar: Rect;
  bottomBar: Rect;
  buttons: {
    pause: Rect;
    tree: Rect;
    chipBasic: Rect;
    chipHeavy: Rect | null;
    summon: Rect;
    bomb: Rect | null;
    zoom: Rect | null;
  };
  messageRect: Rect;
  bombMessageRect: Rect | null;
}

export interface DebugCamera {
  cellPx: number;
  z: number;
  cx: number;
  cy: number;
  mode: CameraMode;
  fitCellPx: number;
  startCellPx: number;
  autoCellPx: number;
  manualCellPx: number;
  visibleCols: number;
  visibleRows: number;
  originX: number;
  originY: number;
}

/** `window.__game`: read by the e2e tests (phase 2 + phase 2b specs). Updated in place every frame. */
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
  level: number;
  levelCount: number;
  levelId: string;
  tier: number;
  picturesCleared: number;
  pixelsTotal: number;
  pixelsLeft: number;
  progress: number;
  collapsing: boolean;
  bannerVisible: boolean;
  tree: Record<Exclude<TreeNodeId, 'root'>, number>;
  derived: {
    damageBasic: number;
    damageHeavy: number;
    speedBasic: number;
    speedHeavy: number;
    coinMult: number;
    priceMult: number;
    bombDamage: number;
    bombRadius: number;
    bombCooldown: number;
  };
  lastSummonResult: LastSummonResult;
  lastSummonAngleDeg: number;
  messageText: string;
  saves: number;
  lastSaveAt: number;
  rescues: number;
  frameMs: number;
  camera: DebugCamera;
  open: { minCol: number; maxCol: number; minRow: number; maxRow: number };
  sectorCounts: number[];
  bomb: {
    unlocked: boolean;
    state: BombState;
    cooldownLeft: number;
    cooldownTotal: number;
    x: number;
    y: number;
    launched: number;
    exploded: number;
    fizzled: number;
    lastExplosionCells: number;
  };
  audio: { state: AudioState; voices: number; dropped: number; played: Record<SoundName, number> };
  layout: DebugLayout | null;
  ballsSnapshot(): BallSnapshot[];
  pixelHp(col: number, row: number): number;
  debugPinch(factor: number): void;
}

export function createDebugApi(game: Game, seed: number, sound: SoundEngine, pinch: (f: number) => void): DebugApi {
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
    level: 0,
    levelCount: game.levelCount,
    levelId: '',
    tier: 1,
    picturesCleared: 0,
    pixelsTotal: 0,
    pixelsLeft: 0,
    progress: 0,
    collapsing: false,
    bannerVisible: false,
    tree,
    derived: {
      damageBasic: 0,
      damageHeavy: 0,
      speedBasic: 0,
      speedHeavy: 0,
      coinMult: 0,
      priceMult: 0,
      bombDamage: 0,
      bombRadius: 0,
      bombCooldown: 0,
    },
    lastSummonResult: null,
    lastSummonAngleDeg: 0,
    messageText: '',
    saves: 0,
    lastSaveAt: 0,
    rescues: 0,
    frameMs: 0,
    camera: {
      cellPx: 1,
      z: 1,
      cx: 0,
      cy: 0,
      mode: 'auto',
      fitCellPx: 1,
      startCellPx: 1,
      autoCellPx: 1,
      manualCellPx: 1,
      visibleCols: 0,
      visibleRows: 0,
      originX: 0,
      originY: 0,
    },
    open: { minCol: 0, maxCol: 0, minRow: 0, maxRow: 0 },
    sectorCounts: new Array<number>(16).fill(0),
    bomb: {
      unlocked: false,
      state: 'locked',
      cooldownLeft: 0,
      cooldownTotal: 0,
      x: 0,
      y: 0,
      launched: 0,
      exploded: 0,
      fizzled: 0,
      lastExplosionCells: 0,
    },
    audio: { state: sound.state, voices: 0, dropped: 0, played: sound.played },
    layout: null,
    ballsSnapshot: () => game.ballsSnapshot(),
    pixelHp: (col, row) => game.pixelHp(col, row),
    debugPinch: pinch,
  };
}

/** Copies the game, camera and audio state into the API object (no allocations). */
export function syncDebugApi(api: DebugApi, game: Game, stats: FrameStats, camera: Camera, sound: SoundEngine): void {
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
  api.level = game.level;
  api.levelId = game.levelId;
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
  const ad = api.derived;
  ad.damageBasic = d.damageBasic;
  ad.damageHeavy = d.damageHeavy;
  ad.speedBasic = d.speedBasic;
  ad.speedHeavy = d.speedHeavy;
  ad.coinMult = d.coinMult;
  ad.priceMult = d.priceMult;
  ad.bombDamage = d.bombDamage;
  ad.bombRadius = d.bombRadius;
  ad.bombCooldown = d.bombCooldown;
  api.rescues = game.events.rescues;
  api.lastSummonAngleDeg = game.lastSummonAngleDeg;

  const c = api.camera;
  c.cellPx = camera.cellPx;
  c.z = camera.z;
  c.cx = camera.viewCx;
  c.cy = camera.viewCy;
  c.mode = camera.mode;
  c.fitCellPx = camera.fitCellPx;
  c.startCellPx = camera.startCellPx;
  c.autoCellPx = camera.autoCellPx;
  c.manualCellPx = camera.manualCellPx;
  c.visibleCols = camera.visibleCols;
  c.visibleRows = camera.visibleRows;
  c.originX = camera.originX;
  c.originY = camera.originY;

  const b = game.board;
  api.open.minCol = b.openMinCol;
  api.open.maxCol = b.openMaxCol;
  api.open.minRow = b.openMinRow;
  api.open.maxRow = b.openMaxRow;
  for (let k = 0; k < api.sectorCounts.length; k++) api.sectorCounts[k] = b.sectorCount[k]!;

  const bomb = game.bomb;
  const ab = api.bomb;
  ab.unlocked = d.bombUnlocked;
  ab.state = game.bombState;
  ab.cooldownLeft = bomb.cooldown;
  ab.cooldownTotal = bomb.cooldownTotal;
  ab.x = bomb.x;
  ab.y = bomb.y;
  ab.launched = bomb.launched;
  ab.exploded = bomb.exploded;
  ab.fizzled = bomb.fizzled;
  ab.lastExplosionCells = bomb.lastExplosionCells;

  api.audio.state = sound.state;
  api.audio.voices = sound.voices;
  api.audio.dropped = sound.dropped;

  const l = api.layout;
  if (l) l.buttons.zoom = camera.zoomButton === null ? null : zoomRect;
}

/** The zoom button rect of the current layout (shown or not). */
let zoomRect: Rect | null = null;

/** Layout as reported to tests (made on resize only). */
export function debugLayout(l: GameLayout): DebugLayout {
  zoomRect = l.buttons.zoom;
  return {
    cssWidth: l.cssWidth,
    cssHeight: l.cssHeight,
    dpr: l.dpr,
    playArea: l.playArea,
    topBar: l.topBar,
    bottomBar: l.bottomBar,
    buttons: { ...l.buttons },
    messageRect: l.messageRect,
    bombMessageRect: l.bombMessageRect,
  };
}
