import { AUTOPLAY_TAP_INTERVAL_S, MAX_BALLS, STEP_HZ } from '../config/balance';
import { addTestCoinsButton, TEST_COINS_AMOUNT } from './testCoins';
import { parseDebugOptions } from '../core/debug';
import { FixedStepClock } from '../core/loop';
import { Rng } from '../core/rng';
import { AutosaveScheduler } from '../game/autosave';
import { botTap, makeBotAction } from '../game/bot';
import { formatNumber } from '../game/format';
import { Game } from '../game/game';
import { loadPicture } from '../game/picture';
import { loadGame, LocalSaveStore, MemorySaveStore, saveToJson, type SaveStore } from '../game/save';
import { picture1 } from '../levels/picture1';
import { STR } from '../text/strings';
import { watchCanvasSize } from './canvasSize';
import { createDebugApi, debugLayout, syncDebugApi, type LastTapResult } from './debugApi';
import { FrameStats } from './frameStats';
import { Hud } from './hud';
import { computeLayout, inPlayArea, type GameLayout, type Insets } from './layout';
import { Overlays, type Screen } from './overlays';
import { parseGameParams } from './params';
import { Renderer } from './renderer';
import { SafeArea } from './safeArea';
import { TapMessages } from './tapMessages';
import { TreeScreen } from './treeScreen';

const PAUSED_SCREENS: ReadonlySet<Screen> = new Set<Screen>(['pause', 'settings', 'confirm-reset']);
const BOT_TAP_EVERY = Math.round(AUTOPLAY_TAP_INTERVAL_S * STEP_HZ);

/**
 * The browser game: wires the headless game (src/game) to the canvas
 * renderer, the HTML HUD and screens, input, saving and the debug API.
 */
export async function startApp(canvas: HTMLCanvasElement, uiRoot: HTMLElement, buildTime: string): Promise<void> {
  const search = window.location.search;
  const debug = parseDebugOptions(search, (Math.random() * 2 ** 32) >>> 0);
  const params = parseGameParams(search);
  const rng = new Rng(debug.seed);
  const botAction = makeBotAction();

  const game = new Game(loadPicture(picture1));
  const store: SaveStore = params.nosave ? new MemorySaveStore() : new LocalSaveStore();
  const clock = new FixedStepClock();
  const stats = new FrameStats();
  const messages = new TapMessages();
  const api = createDebugApi(game, debug.seed);
  (window as unknown as { __game: typeof api }).__game = api;

  let screen: Screen = 'game';
  let hidden = document.visibilityState === 'hidden';
  let savedWhileHidden = false;
  let started = false;
  let sessionTaps = 0;
  let botCounter = 0;
  let lastTapResult: LastTapResult = null;
  /** Real-time origin of the next frame, and "forget the time away" after the page was hidden. */
  let last = performance.now();
  let resync = false;

  // ------------------------------------------------------------ screens and HUD

  const setScreen = (s: Screen): void => {
    screen = s;
    overlays.show(s);
    if (s === 'tree') treeScreen.open();
    else treeScreen.close();
    api.screen = s;
    api.paused = PAUSED_SCREENS.has(s);
  };

  const hud = new Hud(uiRoot, {
    onPause: () => setScreen('pause'),
    onTree: () => setScreen('tree'),
    onSelect: (cls) => {
      game.select(cls);
      api.selected = game.selected;
    },
  });
  // TEMPORARY test button (+1B coins); see src/ui/testCoins.ts.
  addTestCoinsButton(uiRoot, () => {
    game.coins += TEST_COINS_AMOUNT;
    autosave.request();
  });
  const treeScreen = new TreeScreen(uiRoot, game, {
    onClose: () => setScreen('game'),
    onBuy: (id) => {
      game.buyNode(id);
      treeScreen.update();
      syncDebugApi(api, game, stats);
    },
  });
  const overlays = new Overlays(uiRoot, STR.buildLine(buildTime), {
    onResume: () => setScreen('game'),
    onSettings: () => setScreen('settings'),
    onBack: () => setScreen('pause'),
    onReset: () => setScreen('confirm-reset'),
    onCancelReset: () => setScreen('settings'),
    onDelete: () => resetProgress(),
  });

  // ------------------------------------------------------------ layout

  const renderer = new Renderer(canvas, game);
  const safeArea = new SafeArea();
  const insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
  let devW = 0;
  let devH = 0;
  let cssW = 0;
  let cssH = 0;
  let layout: GameLayout | null = null;
  let layoutHeavy = false;

  const relayout = (): void => {
    if (devW <= 0 || cssW <= 0) return;
    safeArea.read(insets);
    layoutHeavy = game.heavyUnlocked;
    layout = computeLayout({
      cssWidth: cssW,
      cssHeight: cssH,
      dpr: devW / cssW,
      insets,
      gridW: game.board.width,
      gridH: game.board.height,
      startCol: game.picture.startCol,
      startRow: game.picture.startRow,
      heavyChip: layoutHeavy,
    });
    renderer.resize(devW, devH, layout);
    hud.layout(layout);
    api.layout = debugLayout(layout);
  };
  watchCanvasSize(canvas, (w, h, cw, ch) => {
    devW = w;
    devH = h;
    cssW = cw;
    cssH = ch;
    relayout();
    // Draw right away so a resize never shows a stretched or blank frame.
    if (started) renderer.render(clock.alpha, messages);
  });
  // Safe-area variables can change without a canvas resize (rotation, tests).
  window.addEventListener('resize', relayout);

  // ------------------------------------------------------------ saving

  const autosave = new AutosaveScheduler(performance.now());
  let lastPurchases = 0;
  let lastRebuilds = 0;

  const saveNow = (): void => {
    const now = Date.now();
    let json: string;
    try {
      json = saveToJson(game, now);
    } catch {
      return;
    }
    store.save(json).catch(() => {
      // Storage full or blocked: keep playing; the next save tries again.
    });
    api.saves++;
    api.lastSaveAt = now;
    autosave.noteSaved(performance.now());
  };

  const resetProgress = (): void => {
    store.clear().catch(() => {});
    game.reset();
    messages.clear();
    lastTapResult = null;
    hud.invalidate();
    treeScreen.resetView();
    lastPurchases = game.events.purchases;
    lastRebuilds = game.events.rebuilds;
    saveNow();
    setScreen('game');
    relayout();
    syncDebugApi(api, game, stats);
    api.lastTapResult = null;
    api.messageText = '';
  };

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      hidden = true;
      if (started) {
        saveNow();
        savedWhileHidden = true;
      }
    } else {
      hidden = false;
      savedWhileHidden = false;
      resync = true;
    }
  });
  // Restored from the back/forward cache: no visibilitychange may fire, so re-read it and forget the time away.
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    hidden = document.visibilityState === 'hidden';
    if (!hidden) savedWhileHidden = false;
    resync = true;
  });
  window.addEventListener('pagehide', () => {
    // The game does not run while hidden, so a save made on hide is still current.
    if (started && !savedWhileHidden) saveNow();
  });

  // ------------------------------------------------------------ input

  // One input path for touch, pen and mouse: every pointerdown is one tap
  // (two fingers = two taps), handled immediately and in order.
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (e.button !== 0 || !started || screen !== 'game' || !layout) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (!inPlayArea(layout, x, y)) return;
    const gx = (x * layout.dpr - layout.gridDevX) / layout.cellPx;
    const gy = (y * layout.dpr - layout.gridDevY) / layout.cellPx;
    sessionTaps++;
    const result = game.tapBuy(gx, gy);
    lastTapResult = result === 'locked' ? null : result;
    if (result === 'too-poor') {
      const price = game.nextPrice(game.selected);
      messages.add(STR.need(formatNumber(price ?? 0)), x, y);
    } else if (result === 'max') {
      messages.add(STR.maxBalls, x, y);
    }
    api.taps = sessionTaps;
    api.lastTapResult = lastTapResult;
    api.messageText = messages.latestText;
    syncDebugApi(api, game, stats);
  });
  // Touch events are only blocked so the page never scrolls or zooms.
  const blockTouch = (e: TouchEvent): void => e.preventDefault();
  canvas.addEventListener('touchstart', blockTouch, { passive: false });
  canvas.addEventListener('touchmove', blockTouch, { passive: false });
  canvas.addEventListener('touchend', blockTouch, { passive: false });
  document.addEventListener('contextmenu', (e) => e.preventDefault());

  // ------------------------------------------------------------ load

  if (!params.nosave) await loadGame(store, game);
  if (params.tier !== null) game.setTier(params.tier);
  if (params.balls !== null) {
    const heavy = game.owned[1]!;
    game.setBallCounts(Math.min(params.balls, MAX_BALLS - heavy), heavy);
    // Same rule as loading a save: owning balls means the first-launch hint is done.
    if (game.balls.count > 0) game.hintDone = true;
  }
  if (params.coins !== null) game.coins = params.coins;
  lastPurchases = game.events.purchases;
  lastRebuilds = game.events.rebuilds;
  hud.invalidate();
  relayout();
  syncDebugApi(api, game, stats);

  // ------------------------------------------------------------ frame loop

  last = performance.now();
  /** Messages of errors already logged (each distinct one is logged once, not every frame). */
  const loggedErrors = new Set<string>();
  const frame = (now: number): void => {
    // Schedule first: an exception below must never stop the loop for good.
    requestAnimationFrame(frame);
    try {
      runFrame(now);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!loggedErrors.has(msg)) {
        loggedErrors.add(msg);
        console.error('Frame error:', err);
      }
    }
  };
  const runFrame = (now: number): void => {
    const t0 = performance.now();
    if (resync) {
      // Back from the background: forget the time away (no catch-up).
      resync = false;
      last = now;
      clock.reset();
      stats.restartWindow(now);
    }
    const dt = Math.max(0, (now - last) / 1000);
    last = now;

    if (!hidden && !PAUSED_SCREENS.has(screen)) {
      const steps = clock.advance(dt, debug.speed);
      for (let i = 0; i < steps; i++) {
        if (debug.autoplay) {
          if (botCounter % BOT_TAP_EVERY === 0) {
            botTap(game, rng, botAction);
            sessionTaps++;
          }
          botCounter++;
        }
        game.step();
      }
    }

    const ev = game.events;
    if (ev.purchases !== lastPurchases || ev.rebuilds !== lastRebuilds) {
      lastPurchases = ev.purchases;
      lastRebuilds = ev.rebuilds;
      autosave.request();
    }
    if (!hidden && autosave.due(performance.now())) saveNow();

    messages.update(Math.min(dt, 0.25));
    if (game.heavyUnlocked !== layoutHeavy) relayout();

    renderer.render(clock.alpha, messages);
    hud.update(game);
    if (screen === 'tree') treeScreen.update();

    api.taps = sessionTaps;
    api.lastTapResult = lastTapResult;
    api.messageText = messages.latestText;
    syncDebugApi(api, game, stats);
    stats.record(now, performance.now() - t0);
  };

  started = true;
  requestAnimationFrame(frame);
}
