import { AUTOPLAY_TAP_INTERVAL_S, MAX_BALLS, STEP_HZ } from '../config/balance';
import { addTestCoinsButton, TEST_COINS_AMOUNT } from './testCoins';
import { parseDebugOptions } from '../core/debug';
import { FixedStepClock } from '../core/loop';
import { AutosaveScheduler } from '../game/autosave';
import { botTurn, makeBotAction } from '../game/bot';
import { formatNumber } from '../game/format';
import { Game } from '../game/game';
import { loadLevelPictures } from '../game/levels';
import { loadGame, LocalSaveStore, MemorySaveStore, saveToJson, type SaveStore } from '../game/save';
import { NODE_BOMB_UNLOCK } from '../game/tree';
import { STR } from '../text/strings';
import { Camera } from './camera';
import { watchCanvasSize } from './canvasSize';
import { createDebugApi, debugLayout, syncDebugApi, type LastSummonResult } from './debugApi';
import { FrameStats } from './frameStats';
import { Hud } from './hud';
import { computeLayout, inPlayArea, inRect, type GameLayout, type Insets } from './layout';
import { Overlays, type Screen } from './overlays';
import { parseGameParams } from './params';
import { Renderer } from './renderer';
import { SafeArea } from './safeArea';
import { findAudioContext, SoundEngine } from './sound';
import { SummonHold } from './summonHold';
import { TapMessages } from './tapMessages';
import { TreeScreen } from './treeScreen';

const PAUSED_SCREENS: ReadonlySet<Screen> = new Set<Screen>(['pause', 'settings', 'confirm-reset']);
const BOT_TAP_EVERY = Math.round(AUTOPLAY_TAP_INTERVAL_S * STEP_HZ);

/**
 * The browser game: wires the headless game (src/game) to the camera,
 * canvas renderer, HTML HUD and screens, input (Summon, Bomb, zoom),
 * sound, saving and the debug API.
 */
export async function startApp(canvas: HTMLCanvasElement, uiRoot: HTMLElement, buildTime: string): Promise<void> {
  const search = window.location.search;
  const debug = parseDebugOptions(search, (Math.random() * 2 ** 32) >>> 0);
  const params = parseGameParams(search);
  const botAction = makeBotAction();

  const game = new Game(loadLevelPictures());
  const store: SaveStore = params.nosave ? new MemorySaveStore() : new LocalSaveStore();
  const clock = new FixedStepClock();
  const stats = new FrameStats();
  const messages = new TapMessages();
  const camera = new Camera();
  const sound = new SoundEngine(findAudioContext(window));
  const hold = new SummonHold();
  const api = createDebugApi(game, debug.seed, sound, (f) => debugPinch(f));
  (window as unknown as { __game: typeof api }).__game = api;

  let screen: Screen = 'game';
  let hidden = document.visibilityState === 'hidden';
  let savedWhileHidden = false;
  let started = false;
  let botCounter = 0;
  let lastSummonResult: LastSummonResult = null;
  /** Real-time origin of the next frame, and "forget the time away" after the page was hidden. */
  let last = performance.now();
  let resync = false;

  // Two touch pointers that both started inside the play area form a pinch; more fingers are ignored.
  const pinchId = new Int32Array([-1, -1]);
  const pinchX = new Float64Array(2);
  const pinchY = new Float64Array(2);
  let pinchD0 = 0;

  function endPinch(): void {
    pinchId[0] = -1;
    pinchId[1] = -1;
    camera.pinchEnd();
  }

  function debugPinch(factor: number): void {
    camera.pinchStart();
    camera.pinch(factor);
    camera.pinchEnd();
  }

  // ------------------------------------------------------------ sound

  const click = (): void => {
    sound.play('click', performance.now());
  };
  const updateMute = (): void => {
    sound.setMuted(hidden || PAUSED_SCREENS.has(screen));
  };
  // Audio unlocks on the first gesture anywhere (mobile autoplay rules).
  const unlockAudio = (): void => {
    sound.unlock();
    sound.setEnabled(game.settings.sound);
    updateMute();
  };
  window.addEventListener('pointerdown', unlockAudio, true);
  window.addEventListener('keydown', unlockAudio, true);

  // ------------------------------------------------------------ screens and HUD

  const setScreen = (s: Screen): void => {
    screen = s;
    overlays.show(s);
    if (s === 'tree') treeScreen.open();
    else treeScreen.close();
    api.screen = s;
    api.paused = PAUSED_SCREENS.has(s);
    if (api.paused) hold.cancel();
    updateMute();
  };

  const hud = new Hud(uiRoot, {
    onPause: () => {
      click();
      setScreen('pause');
    },
    onTree: () => {
      click();
      setScreen('tree');
    },
    onSelect: (cls) => {
      click();
      game.select(cls);
      api.selected = game.selected;
    },
    onZoom: () => {
      click();
      camera.pressZoomButton();
    },
  });
  // TEMPORARY test button; see src/ui/testCoins.ts.
  addTestCoinsButton(uiRoot, () => {
    game.coins += TEST_COINS_AMOUNT;
    autosave.request();
  });
  const treeScreen = new TreeScreen(uiRoot, game, {
    onClose: () => {
      click();
      setScreen('game');
    },
    onBuy: (id) => {
      // The purchase sound comes from the purchase counter; a failed Buy is "denied".
      if (game.buyNode(id) !== 'bought') sound.play('denied', performance.now());
      treeScreen.update();
      syncDebugApi(api, game, stats, camera, sound);
    },
    onNode: click,
  });
  const overlays = new Overlays(uiRoot, STR.buildLine(buildTime), {
    onResume: () => {
      click();
      setScreen('game');
    },
    onSettings: () => {
      click();
      setScreen('settings');
    },
    onBack: () => {
      click();
      setScreen('pause');
    },
    onReset: () => {
      click();
      setScreen('confirm-reset');
    },
    onCancelReset: () => {
      click();
      setScreen('settings');
    },
    onDelete: () => {
      click();
      resetProgress();
    },
    onSound: () => {
      game.settings.sound = !game.settings.sound;
      sound.setEnabled(game.settings.sound);
      overlays.setSound(game.settings.sound);
      click();
      autosave.request();
    },
  });

  // ------------------------------------------------------------ layout

  const renderer = new Renderer(canvas, game, camera);
  const safeArea = new SafeArea();
  const insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
  let devW = 0;
  let devH = 0;
  let cssW = 0;
  let cssH = 0;
  let layout: GameLayout | null = null;
  let layoutHeavy = false;
  let layoutBomb = false;
  let gridBoard = game.board;

  const syncGrid = (): void => {
    const b = game.board;
    gridBoard = b;
    camera.setGrid(b.width, b.height, b.picture.startCol, b.picture.startRow);
    camera.setOpen(b.openMinCol, b.openMaxCol, b.openMinRow, b.openMaxRow);
  };

  const relayout = (): void => {
    if (devW <= 0 || cssW <= 0) return;
    safeArea.read(insets);
    layoutHeavy = game.heavyUnlocked;
    layoutBomb = game.derived.bombUnlocked;
    layout = computeLayout({ cssWidth: cssW, cssHeight: cssH, dpr: devW / cssW, insets, heavyChip: layoutHeavy, bombButton: layoutBomb });
    const p = layout.playArea;
    const dpr = layout.dpr;
    const x0 = Math.round(p.x * dpr);
    const y0 = Math.round(p.y * dpr);
    const w = Math.round((p.x + p.w) * dpr) - x0;
    const h = Math.round((p.y + p.h) * dpr) - y0;
    syncGrid();
    // Only a real change of the view resets the camera (not a new button appearing).
    if (x0 !== camera.playX || y0 !== camera.playY || w !== camera.playW || h !== camera.playH || dpr !== camera.dpr) {
      endPinch();
      camera.setView(x0, y0, w, h, dpr);
      syncGrid();
      camera.snap();
    }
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
    if (started) renderer.render(clock.alpha);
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
    hold.cancel();
    lastSummonResult = null;
    hud.invalidate();
    treeScreen.resetView();
    lastPurchases = game.events.purchases;
    lastRebuilds = game.events.rebuilds;
    saveNow();
    setScreen('game');
    relayout();
    camera.startIntro();
    syncDebugApi(api, game, stats, camera, sound);
    api.lastSummonResult = null;
    api.messageText = '';
  };

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      hidden = true;
      hold.cancel();
      if (started) {
        saveNow();
        savedWhileHidden = true;
      }
    } else {
      hidden = false;
      savedWhileHidden = false;
      resync = true;
    }
    updateMute();
  });
  // Restored from the back/forward cache: no visibilitychange may fire, so re-read it and forget the time away.
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    hidden = document.visibilityState === 'hidden';
    if (!hidden) savedWhileHidden = false;
    resync = true;
    updateMute();
  });
  window.addEventListener('pagehide', () => {
    // The game does not run while hidden, so a save made on hide is still current.
    if (started && !savedWhileHidden) saveNow();
  });

  // ------------------------------------------------------------ Summon and Bomb

  const nowMs = (): number => performance.now();

  /** One summon attempt (press, hold repeat). Shows "Need <price>" / "Max balls" above the button. */
  const summonAttempt = (): void => {
    const result = game.summon();
    lastSummonResult = result === 'locked' ? null : result;
    if (result === 'too-poor' || result === 'max') {
      const r = layout?.messageRect;
      const text = result === 'max' ? STR.maxBalls : STR.need(formatNumber(game.nextPrice(game.selected) ?? 0));
      if (r) messages.add(text, r.x, r.y, r.w, r.h);
      sound.play('denied', nowMs());
    }
    api.lastSummonResult = lastSummonResult;
    api.messageText = messages.latestText;
    api.taps = game.stats.taps;
    syncDebugApi(api, game, stats, camera, sound);
  };

  const summonBtn = hud.summon;
  summonBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (!started || screen !== 'game' || (e.pointerType === 'mouse' && e.button !== 0)) return;
    // Release the implicit touch capture so leaving the button can be detected.
    if (summonBtn.hasPointerCapture(e.pointerId)) summonBtn.releasePointerCapture(e.pointerId);
    if (hold.press(e.pointerId, nowMs())) summonAttempt();
  });
  const endHold = (e: PointerEvent): void => hold.release(e.pointerId);
  summonBtn.addEventListener('pointerup', endHold);
  summonBtn.addEventListener('pointercancel', endHold);
  summonBtn.addEventListener('pointerleave', endHold);
  window.addEventListener('pointerup', endHold);
  window.addEventListener('pointercancel', endHold);
  window.addEventListener('pointermove', (e) => {
    if (e.pointerId !== hold.pointerId || !layout) return;
    if (!inRect(layout.buttons.summon, e.clientX, e.clientY)) hold.release(e.pointerId);
  });

  hud.bomb.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (!started || screen !== 'game' || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const r = game.launchBomb();
    if (r !== 'launched') {
      sound.play('denied', nowMs());
      const mr = layout?.bombMessageRect;
      if (r === 'cooling' && mr) messages.add(STR.readyIn(Math.ceil(game.bomb.cooldown)), mr.x, mr.y, mr.w, mr.h);
    }
    api.messageText = messages.latestText;
    syncDebugApi(api, game, stats, camera, sound);
  });

  // ------------------------------------------------------------ play area: pinch and wheel (taps buy nothing)

  const pinchDist = (): number => Math.hypot(pinchX[0]! - pinchX[1]!, pinchY[0]! - pinchY[1]!);

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (!started || screen !== 'game' || !layout || e.pointerType !== 'touch') return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (!inPlayArea(layout, x, y)) return;
    const k = pinchId[0] === -1 ? 0 : pinchId[1] === -1 ? 1 : -1;
    if (k < 0) return;
    pinchId[k] = e.pointerId;
    pinchX[k] = x;
    pinchY[k] = y;
    if (pinchId[0] !== -1 && pinchId[1] !== -1) {
      pinchD0 = Math.max(1, pinchDist());
      camera.pinchStart();
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    const k = e.pointerId === pinchId[0] ? 0 : e.pointerId === pinchId[1] ? 1 : -1;
    if (k < 0) return;
    const rect = canvas.getBoundingClientRect();
    pinchX[k] = e.clientX - rect.left;
    pinchY[k] = e.clientY - rect.top;
    if (camera.isPinching && pinchId[0] !== -1 && pinchId[1] !== -1) camera.pinch(pinchDist() / pinchD0);
  });
  const pinchUp = (e: PointerEvent): void => {
    const k = e.pointerId === pinchId[0] ? 0 : e.pointerId === pinchId[1] ? 1 : -1;
    if (k < 0) return;
    pinchId[k] = -1;
    camera.pinchEnd();
  };
  canvas.addEventListener('pointerup', pinchUp);
  canvas.addEventListener('pointercancel', pinchUp);
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      if (!started || screen !== 'game') return;
      camera.wheel(e.deltaY);
    },
    { passive: false },
  );
  // Touch events are only blocked so the page never scrolls or zooms.
  const blockTouch = (e: TouchEvent): void => e.preventDefault();
  canvas.addEventListener('touchstart', blockTouch, { passive: false });
  canvas.addEventListener('touchmove', blockTouch, { passive: false });
  canvas.addEventListener('touchend', blockTouch, { passive: false });
  document.addEventListener('contextmenu', (e) => e.preventDefault());

  // ------------------------------------------------------------ load

  let outcome = 'missing';
  if (!params.nosave) outcome = await loadGame(store, game);
  let intro = outcome !== 'ok';
  if (params.level !== null) {
    game.setLevel(params.level);
    intro = true;
  }
  if (params.tier !== null) {
    game.setTier(params.tier);
    intro = true;
  }
  if (params.bomb && game.tree[NODE_BOMB_UNLOCK] === 0) {
    game.tree[NODE_BOMB_UNLOCK] = 1;
    game.refreshDerived();
  }
  if (params.balls !== null) {
    const heavy = game.owned[1]!;
    game.setBallCounts(Math.min(params.balls, MAX_BALLS - heavy), heavy);
    // Same rule as loading a save: owning balls means the first-launch hint is done.
    if (game.balls.count > 0) game.hintDone = true;
  }
  if (params.coins !== null) game.coins = params.coins;
  overlays.setSound(game.settings.sound);
  sound.setEnabled(game.settings.sound);
  lastPurchases = game.events.purchases;
  lastRebuilds = game.events.rebuilds;
  hud.invalidate();
  relayout();
  if (intro) camera.startIntro();
  else camera.snap();
  syncDebugApi(api, game, stats, camera, sound);

  // ------------------------------------------------------------ frame loop

  // Sound triggers: counters that only go up, compared with last frame's values.
  const ev = game.events;
  let sHits = ev.hits;
  let sHeavy = ev.heavyHits;
  let sBreaks = ev.breaks;
  let sExpl = ev.explosions;
  let sClears = ev.clears;
  let sBalls = game.stats.ballsBought;
  let sBombs = game.bomb.launched;
  let sPurchases = ev.purchases;

  const playEvents = (now: number): void => {
    if (ev.hits !== sHits) {
      const all = ev.hits - sHits;
      const heavy = ev.heavyHits - sHeavy;
      sound.play('hit', now, heavy * 2 >= all ? 0.5 : 1);
    }
    if (ev.breaks !== sBreaks) sound.play('break', now);
    if (ev.explosions !== sExpl) sound.play('explosion', now);
    if (ev.clears !== sClears) sound.play('clear', now);
    const balls = game.stats.ballsBought;
    if (balls > sBalls) sound.play('summon', now);
    if (game.bomb.launched !== sBombs) sound.play('bomb', now, 0.7);
    // Tree purchases = all purchases minus balls bought.
    if (ev.purchases - sPurchases > balls - sBalls && balls >= sBalls) sound.play('purchase', now);
    sHits = ev.hits;
    sHeavy = ev.heavyHits;
    sBreaks = ev.breaks;
    sExpl = ev.explosions;
    sClears = ev.clears;
    sBalls = balls;
    sBombs = game.bomb.launched;
    sPurchases = ev.purchases;
  };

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
    const running = !hidden && !PAUSED_SCREENS.has(screen);

    // Hold-to-repeat on Summon (real time).
    if (running && screen === 'game' && hold.due(t0)) summonAttempt();

    if (running) {
      const steps = clock.advance(dt, debug.speed);
      for (let i = 0; i < steps; i++) {
        if (debug.autoplay) {
          if (botCounter % BOT_TAP_EVERY === 0) botTurn(game, botAction);
          botCounter++;
        }
        game.step();
      }
    }

    if (ev.rebuilds !== lastRebuilds) {
      // A new picture started (level change or tier rebuild): save and play the intro.
      lastRebuilds = ev.rebuilds;
      autosave.request();
      if (game.board !== gridBoard) syncGrid();
      camera.startIntro();
    }
    if (ev.purchases !== lastPurchases) {
      lastPurchases = ev.purchases;
      autosave.request();
    }
    if (!hidden && autosave.due(performance.now())) saveNow();

    playEvents(t0);
    messages.update(Math.min(dt, 0.25));
    if (game.heavyUnlocked !== layoutHeavy || game.derived.bombUnlocked !== layoutBomb) relayout();

    const b = game.board;
    if (b !== gridBoard) syncGrid();
    camera.setOpen(b.openMinCol, b.openMaxCol, b.openMinRow, b.openMaxRow);
    camera.update(Math.min(dt, 0.25));

    renderer.render(clock.alpha);
    hud.update(game, camera, messages);
    if (screen === 'tree') treeScreen.update();

    api.taps = game.stats.taps;
    api.lastSummonResult = lastSummonResult;
    api.messageText = messages.latestText;
    syncDebugApi(api, game, stats, camera, sound);
    stats.record(now, performance.now() - t0);
  };

  started = true;
  requestAnimationFrame(frame);
}
