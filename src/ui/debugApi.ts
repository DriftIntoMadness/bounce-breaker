import { RARITIES, type Rarity, TREE_NODES, type TreeNodeId } from '../config/balance';
import { STR } from '../text/strings';
import { RANK_COLORS, type SpawnReveal } from './fx/spawnReveal';
import type { OddsPanel, OddsRow } from './oddsPanel';
import { CLASS_COUNT } from '../game/economy';
import type { AutoSummonState, BallSnapshot, BombState, Game } from '../game/game';
import type { Camera, CameraMode } from './camera';
import type { FrameStats } from './frameStats';
import type { GameLayout, Rect } from './layout';
import type { Screen } from './overlays';
import { levelOf, tierInLevelOf } from './runText';
import type { RunPhase, RunView } from './runView';
import type { AudioState, SoundEngine, SoundName } from './sound';
// phase 3 UI (screens engineer)
import type { ComboTracker } from './combo';
import type { Haptics, HapticKind } from './haptics';
// fx (effects engineer)
import { fxStats, type FxStats } from './fx/fxStats';

export type LastSummonResult = 'bought' | 'too-poor' | 'max' | null;

/** Run state as reported to tests: the game's run phase, or 'tree' while the tree screen is open. */
export type RunState = RunPhase | 'tree';

/** What the debug API reads: the Game plus the phase 2c run API and saved run stats. */
export type DebugGame = Game &
  RunView & {
    readonly balls: { readonly hp: Float32Array };
    readonly stats: { readonly runs: number; readonly runsFailed: number; readonly ballsBroken: number };
  };

export interface DebugLayout {
  cssWidth: number;
  cssHeight: number;
  dpr: number;
  playArea: Rect;
  /** Strip at the top of the play area with the zoom and test buttons; the picture is never drawn there. */
  toolRow: Rect;
  /** The camera view (play area below the tool row). */
  view: Rect;
  topBar: Rect;
  bottomBar: Rect;
  buttons: {
    pause: Rect;
    /** No tree button during runs since phase 2c (the tree opens from the summary). */
    tree: Rect | null;
    summon: Rect;
    /** Phase 4c: the "%" button beside Summon. */
    odds: Rect;
    bomb: Rect | null;
    /** Phase 4c §9: the Auto Summon button (null until bought). */
    auto: Rect | null;
    zoom: Rect | null;
    /** TEMPORARY "+100D (test)" button (in the tool row). */
    testCoins: Rect | null;
    /** Summary Upgrade / Next tier (Try again); null while the summary is not shown. */
    summaryUpgrade: Rect | null;
    summaryNext: Rect | null;
    /** Tree screen "Play Tier T"; null while the tree is not shown. */
    treePlay: Rect | null;
    /** Pause menu "End run"; null while the pause menu is not shown and on tier 0. */
    endRun: Rect | null;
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
  runState: RunState;
  /** This run's coins (phase 3b: reset every run start, spent on balls). */
  coins: number;
  /** Auto speed-up of the run: 1, 3 or 5 (phase 2d §4). */
  autoSpeed: number;
  /** Level number (tier 0: 0) and tier within the level, 1–3 (phase 2d §5). */
  levelNumber: number;
  tierInLevel: number;
  /** Writes to the game's coin pop-up buffer so far, and the UI's pop-ups (phase 2d §3). */
  coinFxHead: number;
  coinPops: { count: number; spawned: number; skipped: number };
  /** Best progress % on the current tier. */
  best: number;
  balls: number;
  /** Living balls per class (same as ballsAlive). */
  ballsByClass: { basic: number; heavy: number };
  ballsAlive: { basic: number; heavy: number };
  /** Max HP of new balls this run. */
  ballHp: number;
  /** Total HP of the current tier's picture. */
  budget: number;
  run: {
    earned: number;
    freeLeft: number;
    boughtBasic: number;
    boughtHeavy: number;
    alive: number;
  };
  events: { ballsBroken: number; runEnds: number };
  stats: { runs: number; runsFailed: number; ballsBroken: number };
  /** Phase 4c: price of the next Summon (−1 at max balls, 0 free). */
  summonPrice: number;
  /** Phase 4c: spawn chance per class id (sums to 1). */
  spawnChance: number[];
  /** Phase 4c: game.forceClass (−1 = roll; URL `force=<key>`). */
  forceClass: number;
  /** Phase 4c: game.spawnFx.head (balls spawned by Summon this session). */
  spawnFxHead: number;
  mapId: string;
  mapIndex: number;
  /** Alias of mapId (phase 2b name). */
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
    damage: number;
    ballHp: number;
    freeBalls: number;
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
  /** Phase 4c §9 Auto Summon: node level, state, seconds left (active / recharge), full lengths, balls it summoned. */
  auto: {
    level: number;
    state: AutoSummonState;
    timeLeft: number;
    cooldownLeft: number;
    duration: number;
    cooldown: number;
    on: boolean;
    summons: number;
  };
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
  // phase 3 UI (screens engineer) – begin
  /** Combo chain (breaks within 0.5 s), haptics and the shake/vibration settings. */
  combo: { count: number; best: number; milestones: number; lastPop: number };
  haptics: { supported: boolean; enabled: boolean; fired: Record<HapticKind, number> };
  settings: { sound: boolean; shake: boolean; haptics: boolean };
  /** HUD coin counter bumps so far. */
  coinBumps: number;
  /** Skill points (persistent, pay the tree; phase 3b). `coins` is this run's coins. */
  skillPoints: number;
  /** Skill points the current / last run paid (0 until the run ends). */
  pointsEarned: number;
  /** Bomb indicator flashes (one per automatic launch). */
  bombFlashes: number;
  // phase 3 UI – end
  // phase 4c UI (screens engineer) – begin
  /** Spawn reveal: rarity of the last summoned ball ('' none yet), the label on screen ('' none) and its colour, counts. */
  reveal: {
    last: Rarity | '';
    label: string;
    labelRarity: Rarity | '';
    labelColor: string;
    counts: Record<Rarity, number>;
    labels: number;
    rings: number;
    ringsSkipped: number;
    kicks: number;
  };
  /** Odds panel: open, and the rows it showed when it last opened. */
  odds: { open: boolean; rows: OddsRow[] };
  /** Skill tree node press: a press / a hold (2 s buy max) in progress. */
  treePress: { pressing: boolean; holding: boolean };
  // phase 4c UI – end
  // fx (effects engineer) – begin
  /** Effect counters (particles, breaks/hits seen, shake, cracks); the renderer updates this object in place. */
  fx: FxStats;
  /** Adds n living balls of class id `cls` at the start cell with full HP, then regroups (e2e of the class looks). */
  fxAddBalls(cls: number, n: number): void;
  // fx – end
  ballsSnapshot(): BallSnapshot[];
  /** HP left of every living ball (allocates; tests only). */
  ballHpLeft(): number[];
  pixelHp(col: number, row: number): number;
  debugPinch(factor: number): void;
}

export function createDebugApi(game: DebugGame, seed: number, sound: SoundEngine, pinch: (f: number) => void): DebugApi {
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
    runState: 'playing',
    coins: 0,
    autoSpeed: 1,
    levelNumber: 0,
    tierInLevel: 0,
    coinFxHead: 0,
    coinPops: { count: 0, spawned: 0, skipped: 0 },
    best: 0,
    balls: 0,
    ballsByClass: { basic: 0, heavy: 0 },
    ballsAlive: { basic: 0, heavy: 0 },
    ballHp: 0,
    budget: 0,
    run: { earned: 0, freeLeft: 0, boughtBasic: 0, boughtHeavy: 0, alive: 0 },
    events: { ballsBroken: 0, runEnds: 0 },
    stats: { runs: 0, runsFailed: 0, ballsBroken: 0 },
    summonPrice: 0,
    spawnChance: new Array<number>(CLASS_COUNT).fill(0),
    forceClass: -1,
    spawnFxHead: 0,
    mapId: '',
    mapIndex: -1,
    levelId: '',
    tier: 0,
    picturesCleared: 0,
    pixelsTotal: 0,
    pixelsLeft: 0,
    progress: 0,
    collapsing: false,
    bannerVisible: false,
    tree,
    derived: {
      damage: 0,
      ballHp: 0,
      freeBalls: 0,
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
    auto: { level: 0, state: 'locked', timeLeft: 0, cooldownLeft: 0, duration: 0, cooldown: 0, on: true, summons: 0 },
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
    // phase 3 UI (screens engineer) – begin
    combo: { count: 0, best: 0, milestones: 0, lastPop: 0 },
    haptics: { supported: false, enabled: true, fired: { bomb: 0, ballBreak: 0, combo: 0, clear: 0, legendary: 0 } },
    settings: { sound: true, shake: true, haptics: true },
    coinBumps: 0,
    skillPoints: 0,
    pointsEarned: 0,
    bombFlashes: 0,
    // phase 3 UI – end
    reveal: {
      last: '',
      label: '',
      labelRarity: '',
      labelColor: '',
      counts: { common: 0, uncommon: 0, rare: 0, epic: 0, legendary: 0 },
      labels: 0,
      rings: 0,
      ringsSkipped: 0,
      kicks: 0,
    },
    odds: { open: false, rows: [] },
    treePress: { pressing: false, holding: false },
    // fx (effects engineer) – begin
    fx: fxStats,
    fxAddBalls: (cls, n) => {
      for (let i = 0; i < n; i++) game.addLoadedBall(cls, game.newBallHpFor(cls));
      game.regroup();
    },
    // fx – end
    ballsSnapshot: () => game.ballsSnapshot(),
    ballHpLeft: () => Array.from(game.balls.hp.subarray(0, game.balls.count)),
    pixelHp: (col, row) => game.pixelHp(col, row),
    debugPinch: pinch,
  };
}

/** Copies the game, camera and audio state into the API object (no allocations). */
export function syncDebugApi(api: DebugApi, game: DebugGame, stats: FrameStats, camera: Camera, sound: SoundEngine): void {
  api.fps = stats.fps;
  api.frames = stats.frames;
  api.frameMs = stats.frameMs;
  api.gameTime = game.gameTime;
  api.steps = game.steps;
  api.runState = api.screen === 'tree' ? 'tree' : game.runPhase;
  api.coins = game.coins;
  api.autoSpeed = game.autoSpeed;
  api.levelNumber = levelOf(game.tier);
  api.tierInLevel = tierInLevelOf(game.tier);
  api.coinFxHead = game.coinFx.head;
  api.best = game.bestProgress;
  api.balls = game.balls.count;
  const alive = game.ballsAlive;
  api.ballsByClass.basic = alive.basic;
  api.ballsByClass.heavy = alive.heavy;
  api.ballsAlive.basic = alive.basic;
  api.ballsAlive.heavy = alive.heavy;
  api.ballHp = game.newBallHp;
  api.budget = game.budget;
  const run = game.run;
  const ar = api.run;
  ar.earned = run.earned;
  ar.freeLeft = run.freeLeft;
  ar.boughtBasic = run.boughtBasic;
  ar.boughtHeavy = run.boughtHeavy;
  ar.alive = game.totalBalls;
  api.events.ballsBroken = game.events.ballsBroken;
  api.events.runEnds = game.events.runEnds;
  api.stats.runs = game.stats.runs;
  api.stats.runsFailed = game.stats.runsFailed;
  api.stats.ballsBroken = game.stats.ballsBroken;
  api.summonPrice = game.summonPrice;
  for (let c = 0; c < CLASS_COUNT; c++) api.spawnChance[c] = game.spawnChance[c]!;
  api.forceClass = game.forceClass;
  api.spawnFxHead = game.spawnFx.head;
  api.mapId = game.mapId;
  api.mapIndex = game.mapIndex;
  api.levelId = game.mapId;
  api.tier = game.tier;
  api.picturesCleared = game.stats.picturesCleared;
  api.pixelsTotal = game.pixelsTotal;
  api.pixelsLeft = game.pixelsLeft;
  api.progress = game.progress;
  api.collapsing = game.collapsing;
  api.bannerVisible = game.runPhase === 'won-banner' || game.runPhase === 'fail-banner';
  for (let i = 0; i < TREE_NODES.length; i++) {
    const id = TREE_NODES[i]!.id;
    if (id !== 'root') api.tree[id] = game.tree[i]!;
  }
  const d = game.derived;
  const ad = api.derived;
  ad.damage = d.damage;
  ad.ballHp = d.ballHp;
  ad.freeBalls = d.freeBalls;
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

  const au = api.auto;
  au.level = game.autoLevel;
  au.state = game.autoSummon;
  au.timeLeft = game.autoTimeLeft;
  au.cooldownLeft = game.autoCooldownLeft;
  au.duration = game.autoDuration;
  au.cooldown = game.autoCooldown;
  au.on = game.autoOn;
  au.summons = game.events.autoSummons;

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

/** Layout as reported to tests (made on resize only; the screen buttons are filled by setScreenRects). */
export function debugLayout(l: GameLayout): DebugLayout {
  zoomRect = l.buttons.zoom;
  return {
    cssWidth: l.cssWidth,
    cssHeight: l.cssHeight,
    dpr: l.dpr,
    playArea: l.playArea,
    toolRow: l.toolRow,
    view: l.view,
    topBar: l.topBar,
    bottomBar: l.bottomBar,
    buttons: { ...l.buttons, tree: null, summaryUpgrade: null, summaryNext: null, treePlay: null, endRun: null },
    messageRect: l.messageRect,
    bombMessageRect: l.bombMessageRect,
  };
}

/** CSS-px rect of a shown element, or null when it (or a parent) is hidden. Allocates: screen changes and resizes only. */
export function measure(e: HTMLElement): Rect | null {
  if (e.hidden || e.getClientRects().length === 0) return null;
  const r = e.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return null;
  return { x: r.x, y: r.y, w: r.width, h: r.height };
}

/** Elements behind the screen buttons in `layout.buttons`. */
export interface ScreenButtons {
  summaryUpgrade: HTMLElement;
  summaryNext: HTMLElement;
  treePlay: HTMLElement;
  endRun: HTMLElement;
}

/** Re-measures the summary / tree / pause buttons (call after a screen change or resize). */
export function setScreenRects(api: DebugApi, els: ScreenButtons): void {
  const b = api.layout?.buttons;
  if (!b) return;
  b.summaryUpgrade = measure(els.summaryUpgrade);
  b.summaryNext = measure(els.summaryNext);
  b.treePlay = measure(els.treePlay);
  b.endRun = measure(els.endRun);
}

// phase 3 UI (screens engineer) – begin
/** Copies combo, haptics and settings state into the API (no allocations). */
export function syncPhase3Ui(api: DebugApi, game: DebugGame, combo: ComboTracker, haptics: Haptics, coinBumps: number, bombFlashes: number): void {
  api.coinBumps = coinBumps;
  api.skillPoints = game.skillPoints;
  api.pointsEarned = game.run.pointsEarned;
  api.bombFlashes = bombFlashes;
  const c = api.combo;
  c.count = combo.count;
  c.best = combo.best;
  c.milestones = combo.milestones;
  const h = api.haptics;
  h.supported = haptics.supported;
  h.enabled = haptics.enabled;
  h.fired.bomb = haptics.fired.bomb;
  h.fired.ballBreak = haptics.fired.ballBreak;
  h.fired.combo = haptics.fired.combo;
  h.fired.clear = haptics.fired.clear;
  h.fired.legendary = haptics.fired.legendary;
  const st = game.settings;
  api.settings.sound = st.sound;
  api.settings.shake = st.shake;
  api.settings.haptics = st.haptics;
}
// phase 3 UI – end

// phase 4c UI (screens engineer) – begin
const REVEAL_LABEL_TEXT: readonly string[] = ['', '', STR.revealLabels.rare, STR.revealLabels.epic, STR.revealLabels.legendary];

/** Copies the spawn reveal, odds panel and tree press state into the API (no allocations). */
export function syncPhase4cUi(api: DebugApi, reveal: SpawnReveal, odds: OddsPanel, tree: { readonly pressing: boolean; readonly holding: boolean }): void {
  const r = api.reveal;
  r.last = reveal.lastRank >= 0 ? RARITIES[reveal.lastRank]! : '';
  const lr = reveal.labelRank;
  r.label = lr >= 0 ? REVEAL_LABEL_TEXT[lr]! : '';
  r.labelRarity = lr >= 0 ? RARITIES[lr]! : '';
  r.labelColor = lr >= 0 ? RANK_COLORS[lr]! : '';
  for (let k = 0; k < RARITIES.length; k++) r.counts[RARITIES[k]!] = reveal.counts[k]!;
  r.labels = reveal.labels;
  r.rings = reveal.rings;
  r.ringsSkipped = reveal.ringsSkipped;
  r.kicks = reveal.kicks;
  api.odds.open = odds.isOpen;
  api.odds.rows = odds.shown;
  api.treePress.pressing = tree.pressing;
  api.treePress.holding = tree.holding;
}
// phase 4c UI – end
