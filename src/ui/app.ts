import { AUTOPLAY_TAP_INTERVAL_S, BALL_CLASSES, MAX_BALLS, STEP_HZ } from '../config/balance';
import { addTestCoinsButton, TEST_COINS_AMOUNT, TEST_POINTS_AMOUNT } from './testCoins';
import { parseDebugOptions } from '../core/debug';
import { FixedStepClock } from '../core/loop';
import { AutosaveScheduler } from '../game/autosave';
import { botTurn, makeBotAction, treeBot } from '../game/bot';
import { formatNumber } from '../game/format';
import { COIN_FX_CAPACITY, Game } from '../game/game';
import { loadLevelPictures } from '../game/levels';
import { Meta, META_KEY, SLOT_COUNT, slotFacts, slotKey, unlockedClassKeys } from '../game/meta';
import { loadGame, LocalSaveStore, MemorySaveStore, saveToJson, type LoadOutcome, type SaveStore } from '../game/save';
import { newGameSkippingTutorial } from '../game/slots';
import { NODE_BOMB_UNLOCK, nodeIndex } from '../game/tree';
import { levelNumber, mapIdForTier, tierInLevel } from '../game/tiers';
import { LEVELS } from '../levels';
import { MENU_STR } from '../text/menu';
import { STR } from '../text/strings';
import { Camera } from './camera';
import { watchCanvasSize } from './canvasSize';
import { ComboTracker } from './combo';
import { createDebugApi, debugLayout, setScreenRects, syncDebugApi, syncPhase3Ui, syncPhase4cUi, type DebugGame, type LastSummonResult } from './debugApi';
import { place } from './dom';
import { FrameStats } from './frameStats';
import { R_LEGENDARY, R_UNCOMMON, revealRate } from './fx/spawnReveal';
import { findVibrate, Haptics } from './haptics';
import { HintScheduler } from './hints';
import { Hud } from './hud';
import { computeLayout, inPlayArea, inRect, type GameLayout, type Insets } from './layout';
import { OddsPanel } from './oddsPanel';
import { ComingSoon, MainMenu } from './menu';
import { GalleryScreen } from './galleryScreen';
import { SkinsScreen } from './skinsScreen';
import { SkinsApp } from './skins/skinsApp';
import { SlotsScreen, type SlotRow } from './slotsScreen';
import { menuHooks, setAppMeta } from './menuHooks';
import { MENU_SCREENS, Overlays, type Screen } from './overlays';
import { parseGameParams } from './params';
import { Renderer, type RenderGame } from './renderer';
import { playedTierFallback, type PlayedRun } from './runText';
import type { RunPhase } from './runView';
import { SafeArea } from './safeArea';
import { comboBreakRate, comboMilestoneRate, findAudioContext, SoundEngine } from './sound';
import { summaryFromLastRun, SummaryScreen, type SummaryView } from './summary';
import { SummonHold } from './summonHold';
import { TapMessages } from './tapMessages';
import { TreeScreen } from './treeScreen';

const PAUSED_SCREENS: ReadonlySet<Screen> = new Set<Screen>(['pause', 'settings', 'confirm-reset', 'confirm-end', 'odds', ...MENU_SCREENS]);
const BOT_TAP_EVERY = Math.round(AUTOPLAY_TAP_INTERVAL_S * STEP_HZ);

/**
 * The browser game: wires the headless game (src/game) to the camera,
 * canvas renderer, HTML HUD and screens, input (Summon, Bomb, zoom),
 * sound, saving and the debug API. Phase 2c: the game is a series of runs;
 * after each run the summary shows (Upgrade opens the tree, which is only
 * reachable between runs), and Next tier / Try again / Play starts the next.
 */
export async function startApp(canvas: HTMLCanvasElement, uiRoot: HTMLElement, buildTime: string): Promise<void> {
  const search = window.location.search;
  const debug = parseDebugOptions(search, (Math.random() * 2 ** 32) >>> 0);
  const params = parseGameParams(search);
  const botAction = makeBotAction();

  const game = new Game(loadLevelPictures());
  // Phase 4: the game Rng (crit rolls) uses the URL seed, so runs are reproducible.
  game.setSeed(debug.seed);
  /** The same game, typed with the phase 2c run API (docs/specs/phase2c-api.md). */
  const g: DebugGame & RenderGame = game;
  /** Phase 4f: one store per save slot (slot 1 = the pre-4f key) and the account-wide meta. */
  const slotStores: SaveStore[] = [];
  for (let n = 1; n <= SLOT_COUNT; n++) slotStores.push(params.nosave ? new MemorySaveStore(slotKey(n)) : new LocalSaveStore(undefined, slotKey(n)));
  const metaStore: SaveStore = params.nosave ? new MemorySaveStore(META_KEY) : new LocalSaveStore(undefined, META_KEY);
  const { meta, fresh: metaFresh } = await Meta.load(metaStore, game.settings);
  setAppMeta(meta);
  /** The slot loaded into `game` (1..SLOT_COUNT), or 0 while none is (the menu after a launch). */
  let slot = 0;
  let store: SaveStore = slotStores[0]!;
  /** Debug / tests: skip the main menu and play a slot directly (menu=0, tier=N, autoplay=1). */
  const direct = !params.menu || params.tier !== null || debug.autoplay;
  const clock = new FixedStepClock();
  const stats = new FrameStats();
  const messages = new TapMessages();
  const camera = new Camera();
  const sound = new SoundEngine(findAudioContext(window));
  const hold = new SummonHold();
  const hints = new HintScheduler();
  const combo = new ComboTracker();
  const haptics = new Haptics(findVibrate(navigator));
  const api = createDebugApi(g, debug.seed, sound, (f) => debugPinch(f));
  (window as unknown as { __game: typeof api }).__game = api;

  let screen: Screen = 'game';
  /** Where Settings' Back returns to (the pause menu or the main menu). */
  let settingsFrom: Screen = 'pause';
  let hidden = document.visibilityState === 'hidden';
  let savedWhileHidden = false;
  let started = false;
  let botCounter = 0;
  let lastSummonResult: LastSummonResult = null;
  /** The run on screen (recorded every frame until it ends; a win moves `tier` on before the summary). */
  const played: PlayedRun = { tier: 0, mapId: 'p0', pixelsTotal: 0, pixelsLeft: 0, endedByPlayer: false };
  /** A run ended in this session, so the summary has real content (after a reload only the tree is shown). */
  let summaryValid = false;
  /** What the summary shows: the live game, or after a reload the saved last-run result. */
  let summarySrc: SummaryView = g;
  /** A run just ended: the next summary opening counts its coins up (not after a reload or from the tree). */
  let summaryFresh = false;
  let lastPhase: RunPhase = 'playing';
  /** Real-time origin of the next frame, and "forget the time away" after the page was hidden. */
  let last = performance.now();
  let resync = false;
  /** Ball skins, boxes and achievements (account-wide; created once the meta and slots are read). */
  let skins: SkinsApp | null = null;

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
  // Vibration is allowed only after a real tap (browsers block and log it otherwise).
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (e.isTrusted) haptics.armed = true;
    },
    true,
  );

  // ------------------------------------------------------------ screens and HUD

  const setScreen = (s: Screen): void => {
    const was = screen;
    screen = s;
    if (s === 'pause') {
      overlays.setEndRunVisible(g.tier > 0 && g.runPhase === 'playing');
      // Phase 4f: the first tutorial leads to the menu by itself, so it has no Menu button.
      overlays.mainMenuBtn.hidden = !meta.tutorialDone;
    }
    if (s === 'settings') {
      overlays.setResetVisible(settingsFrom !== 'menu');
      overlays.setSettingsOverMenu(settingsFrom === 'menu');
    }
    overlays.show(s);
    mainMenu.show(s === 'menu');
    slotsScreen.show(s === 'slots' || s === 'confirm-slot');
    if (s !== 'confirm-slot') slotsScreen.showConfirm(0);
    if (s === 'menu') mainMenu.setBadge(menuHooks().skinsBadgeCount());
    if (s !== 'soon') soon.close();
    if (s !== 'skins') skinsScreen.close();
    if (s !== 'gallery') galleryScreen.close();
    oddsPanel.show(s === 'odds', game);
    if (s !== 'game') hud.clearCombo();
    // Phase 4: the speed-up countdown never shows between runs (the HUD does not update there).
    if (s === 'summary' || s === 'tree') hud.hideSpeedUp();
    // Phase 4: remember which between-runs screen is open, so a reload reopens it (saved).
    if ((s === 'summary' || s === 'tree') && g.runPhase === 'summary' && game.screen !== s) {
      game.screen = s;
      if (started) saveNow();
    }
    if (s === 'tree') treeScreen.open();
    else treeScreen.close();
    if (s === 'summary') {
      skins?.summaryShown();
      if (was !== 'summary') summary.open(summarySrc, played, summaryFresh, performance.now());
      summaryFresh = false;
    } else {
      summary.close();
    }
    treeScreen.setCloseVisible(summaryValid);
    placeTestButton();
    api.screen = s;
    api.paused = PAUSED_SCREENS.has(s);
    if (api.paused || s === 'summary' || s === 'tree') hold.cancel();
    updateMute();
    measureScreenButtons();
  };

  /** TEMPORARY test button: in the tool row above the picture, or next to Play while the tree is open. */
  const placeTestButton = (): void => {
    if (!testBtn) return;
    // Phase 4f: not on the menu screens.
    testBtn.hidden = MENU_SCREENS.has(screen);
    if (screen === 'tree') {
      treeScreen.adoptIntoFoot(testBtn);
      testBtn.classList.add('in-foot');
      testBtn.removeAttribute('style');
    } else {
      if (testBtn.parentElement !== uiRoot) uiRoot.appendChild(testBtn);
      testBtn.classList.remove('in-foot');
      // On the run summary it sits above the dim, in the tool row the summary card leaves free.
      testBtn.classList.toggle('over-summary', screen === 'summary');
      if (layout) place(testBtn, layout.buttons.testCoins);
    }
  };

  const measureScreenButtons = (): void => {
    setScreenRects(api, {
      summaryUpgrade: summary.upgradeBtn,
      summaryNext: summary.nextBtn,
      treePlay: treeScreen.playBtn,
      endRun: overlays.endRunBtn,
    });
  };

  /** Starts the next run on the current tier (summary Next tier / Try again, tree Play, autoplay). */
  const startNextRun = (): void => {
    g.startRun();
    skins?.runStarted();
    hints.reset();
    messages.clear();
    hold.cancel();
    lastSummonResult = null;
    combo.clear();
    hud.clearCombo();
    hud.invalidate();
    checkPhase();
    setScreen('game');
    relayout();
    camera.startIntro();
    autosave.request();
    syncDebugApi(api, g, stats, camera, sound);
  };

  /** Notices run phase changes; when a run has ended: save and show the summary. */
  const checkPhase = (): void => {
    const phase = g.runPhase;
    if (phase !== 'summary') {
      played.tier = g.tier;
      played.mapId = g.mapId;
      played.pixelsTotal = game.pixelsTotal;
      played.pixelsLeft = game.pixelsLeft;
      played.endedByPlayer = false;
    }
    if (phase === lastPhase) return;
    lastPhase = phase;
    if (phase === 'summary') {
      played.endedByPlayer = game.lastRun?.endedByPlayer === true;
      summaryValid = true;
      summarySrc = g;
      summaryFresh = true;
      hold.cancel();
      messages.clear();
      // Skins: the run's counters, tutorial / Tier 3 box, shard and boss go to the account first.
      skins?.runEnded();
      // Phase 4f §1: the very first tutorial clear opens the tutorial box, then the main menu (not the summary).
      const firstTutorial = !direct && !meta.tutorialDone && played.tier === 0;
      if (firstTutorial) game.screen = 'tree'; // Play → slot 1 then opens the tree with the tutorial's points
      saveNow();
      if (firstTutorial) {
        setScreen('external');
        menuHooks().openTutorialBox(() => setScreen('menu'));
      } else if (screen !== 'summary' && screen !== 'tree') setScreen('summary');
    }
  };

  const hud = new Hud(uiRoot, {
    onPause: () => {
      click();
      setScreen('pause');
    },
    onZoom: () => {
      click();
      camera.pressZoomButton();
    },
    onOdds: () => {
      // Phase 4c: the odds panel opens over a run (it pauses the game like the pause menu).
      if (!started || screen !== 'game') return;
      click();
      setScreen('odds');
    },
    onAuto: () => {
      // Phase 4c §9: levels 1–9 start the skill (when ready); level 10 flips the On/Off toggle (saved).
      if (!started || screen !== 'game') return;
      const st = game.autoSummon;
      if (st === 'on' || st === 'off') {
        game.setAutoSummon(st === 'off');
        click();
        autosave.request();
      } else if (st === 'ready') {
        if (game.useAutoSummon()) click();
      } else if (st === 'cooling') {
        const r = layout?.autoMessageRect;
        if (r) messages.add(STR.readyIn(Math.ceil(game.autoCooldownLeft)), r.x, r.y, r.w, r.h);
        sound.play('denied', performance.now());
      }
    },
  });
  const oddsPanel = new OddsPanel(uiRoot, () => {
    click();
    setScreen('game');
  });
  // TEMPORARY test button; see src/ui/testCoins.ts.
  const testBtn = addTestCoinsButton(uiRoot, () => {
    // Coins for this run and skill points for the tree (phase 3b).
    game.addCoins(TEST_COINS_AMOUNT);
    game.addSkillPoints(TEST_POINTS_AMOUNT);
    autosave.request();
  });
  const summary = new SummaryScreen(uiRoot, {
    onUpgrade: () => {
      click();
      setScreen('tree');
    },
    onNext: () => {
      click();
      startNextRun();
    },
    onMenu: () => {
      click();
      goToMenu();
    },
  });
  const treeScreen = new TreeScreen(uiRoot, g, {
    onClose: () => {
      click();
      setScreen('summary');
    },
    onBuy: (id) => {
      if (g.buyNode(id)) {
        // The chime rises a little with the node's new level (phase 3).
        sound.play('purchase', performance.now(), 2 ** (Math.min(12, g.nodeLevel(id) - 1) / 24));
        treeScreen.flashBought(id);
        saveNow();
      } else {
        sound.play('denied', performance.now());
      }
      treeScreen.update();
      syncDebugApi(api, g, stats, camera, sound);
    },
    onPlay: () => {
      click();
      startNextRun();
    },
    onNode: click,
    onMenu: () => {
      click();
      goToMenu();
    },
  });
  const overlays = new Overlays(uiRoot, STR.buildLine(buildTime), {
    onResume: () => {
      click();
      setScreen('game');
    },
    onSettings: () => {
      click();
      settingsFrom = 'pause';
      setScreen('settings');
    },
    onBack: () => {
      click();
      setScreen(settingsFrom);
    },
    onMainMenu: () => {
      click();
      goToMenu();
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
    onEndRun: () => {
      click();
      setScreen('confirm-end');
    },
    onCancelEnd: () => {
      click();
      setScreen('pause');
    },
    onConfirmEnd: () => {
      click();
      g.endRunNow();
      checkPhase();
      if (g.runPhase !== 'summary') setScreen('game');
    },
    onSound: () => {
      game.settings.sound = !game.settings.sound;
      sound.setEnabled(game.settings.sound);
      overlays.setSound(game.settings.sound);
      click();
      saveSettings();
    },
    onShake: () => {
      game.settings.shake = !game.settings.shake;
      overlays.setShake(game.settings.shake);
      click();
      saveSettings();
    },
    onHaptics: () => {
      game.settings.haptics = !game.settings.haptics;
      haptics.enabled = game.settings.haptics;
      overlays.setHaptics(game.settings.haptics);
      click();
      // A short buzz confirms that vibration is on.
      if (game.settings.haptics) haptics.play('combo', performance.now());
      saveSettings();
    },
  });

  // ------------------------------------------------------------ main menu (phase 4f)

  const mainMenu = new MainMenu(uiRoot, {
    onPlay: () => {
      click();
      void openSlots();
    },
    onAchievements: () => {
      click();
      const open = menuHooks().openAchievements;
      if (open) {
        setScreen('external');
        open(() => setScreen('menu'));
      } else {
        setScreen('soon');
        soon.open(MENU_STR.achievements, MENU_STR.achievementsSoon);
      }
    },
    onSkins: () => {
      click();
      openSkins();
    },
    onGallery: () => {
      click();
      saveNow(); // the slot in play counts its newest clears
      setScreen('gallery');
      galleryScreen.open(meta.gallery);
    },
    onDaily: () => {
      click();
      setScreen('soon');
      soon.open(MENU_STR.dailyRewards, MENU_STR.dailySoon);
    },
    onSettings: () => {
      click();
      settingsFrom = 'menu';
      setScreen('settings');
    },
  });
  const soon = new ComingSoon(uiRoot, () => {
    click();
    setScreen('menu');
  });

  /** The Gallery (phase 4f §5): pictures beaten in any slot. */
  const galleryScreen = new GalleryScreen(uiRoot, LEVELS, () => {
    click();
    setScreen('menu');
  });

  /** The Skins screen (phase 4f §4): classes unlocked in any slot. */
  const skinsScreen = new SkinsScreen(uiRoot, {
    onBack: () => {
      click();
      setScreen('menu');
    },
    onClass: (key) => {
      const open = menuHooks().openSkinCollection;
      if (!open || !meta.unlockedClasses.includes(key)) return;
      click();
      setScreen('external');
      open(key, () => openSkins());
    },
  });

  const openSkins = (): void => {
    saveNow(); // the slot in play counts its newest unlocks
    setScreen('skins');
    skinsScreen.open(meta.unlockedClasses, menuHooks().openSkinCollection !== null);
  };

  /** The Play screen (phase 4f §3). */
  const slotsScreen = new SlotsScreen(uiRoot, SLOT_COUNT, {
    onPlay: (n) => {
      click();
      void enterSlot(n);
    },
    onDelete: (n) => {
      click();
      setScreen('confirm-slot');
      slotsScreen.showConfirm(n);
    },
    onCancelDelete: () => {
      click();
      setScreen('slots');
    },
    onConfirmDelete: (n) => {
      click();
      void deleteSlot(n);
    },
    onBack: () => {
      click();
      setScreen('menu');
    },
  });

  /** Reads every slot's save and fills the Play screen. */
  const refreshSlots = async (): Promise<void> => {
    const rows: SlotRow[] = [];
    for (let n = 1; n <= SLOT_COUNT; n++) {
      let raw: string | null;
      try {
        raw = await slotStores[n - 1]!.load();
      } catch {
        raw = null;
      }
      const facts = slotFacts(raw);
      let place = '';
      if (facts) {
        const mapId = mapIdForTier(Math.max(1, facts.tier), (id) => game.pictures.has(id));
        place = STR.levelName(levelNumber(facts.tier), STR.mapName(mapId), tierInLevel(facts.tier));
      }
      rows.push({ facts, place });
    }
    slotsScreen.fill(rows);
  };

  const openSlots = async (): Promise<void> => {
    saveNow(); // the slot in play is shown as it is now
    await refreshSlots();
    setScreen('slots');
  };

  /** Deletes save slot n for good (the account-wide gallery and unlocked classes stay). */
  const deleteSlot = async (n: number): Promise<void> => {
    try {
      await slotStores[n - 1]!.clear();
    } catch {
      // Storage blocked: the slot stays as it was.
    }
    if (slot === n) {
      // It was loaded: forget it, so nothing writes it back.
      slot = 0;
      game.reset();
      summaryValid = false;
      lastPhase = g.runPhase;
    }
    await refreshSlots();
    setScreen('slots');
  };

  /** Settings are account-wide (phase 4f): kept in the meta, copied into the loaded slot's game. */
  const saveSettings = (): void => {
    meta.data.settings = { ...game.settings };
    meta.save();
    autosave.request();
  };

  const applySettings = (): void => {
    game.settings = { ...meta.data.settings };
    overlays.setSound(game.settings.sound);
    overlays.setShake(game.settings.shake);
    overlays.setHaptics(game.settings.haptics);
    haptics.enabled = game.settings.haptics;
    sound.setEnabled(game.settings.sound);
  };

  /**
   * Skill points from a box opened when every skin is owned: to the slot in play, or (in the menu, no slot
   * loaded) to the last slot played, written straight into its save.
   */
  const addSkinPoints = async (n: number): Promise<void> => {
    if (slot !== 0) {
      game.addSkillPoints(n);
      saveNow();
      return;
    }
    const st = slotStores[meta.data.lastSlot - 1] ?? slotStores[0]!;
    try {
      const raw = await st.load();
      const o: unknown = raw === null ? null : JSON.parse(raw);
      if (typeof o === 'object' && o !== null && typeof (o as { skillPoints?: unknown }).skillPoints === 'number') {
        (o as { skillPoints: number }).skillPoints += n;
        await st.save(JSON.stringify(o));
      }
    } catch {
      // Unreadable save: the points are lost (rare: only boxes opened from the menu with everything owned).
    }
  };

  /** Saves the slot in play (a run in progress is kept exactly) and opens the main menu. */
  const goToMenu = (): void => {
    hold.cancel();
    saveNow();
    setScreen('menu');
  };

  // ------------------------------------------------------------ layout

  const renderer = new Renderer(canvas, g, camera);
  const safeArea = new SafeArea();
  const insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
  let devW = 0;
  let devH = 0;
  let cssW = 0;
  let cssH = 0;
  let layout: GameLayout | null = null;
  let layoutBomb = false;
  let layoutAuto = false;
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
    layoutBomb = game.derived.bombUnlocked;
    layoutAuto = game.autoLevel > 0;
    layout = computeLayout({ cssWidth: cssW, cssHeight: cssH, dpr: devW / cssW, insets, bombButton: layoutBomb, autoButton: layoutAuto });
    // The camera sees the play area below the tool row (zoom and test buttons).
    const p = layout.view;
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
    placeTestButton();
    api.layout = debugLayout(layout);
    measureScreenButtons();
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

  const saveNow = (): void => {
    // Phase 4f: nothing to save while no slot is loaded (the menu right after a launch).
    if (slot === 0) return;
    // Account-wide: tutorial done, beaten pictures and unlocked classes (saved only when something is new).
    if (meta.noteSlot(game.tier, unlockedClassKeys((id) => game.tree[nodeIndex(id)] ?? 0))) meta.save();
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
    skins?.persistIfDirty();
    api.saves++;
    api.lastSaveAt = now;
    autosave.noteSaved(performance.now());
  };

  const resetProgress = (): void => {
    store.clear().catch(() => {});
    game.reset();
    // Phase 4f: once the tutorial is done, a reset slot starts like a new slot (Level 1 Tier 1, the tree open).
    if (meta.tutorialDone && !direct) newGameSkippingTutorial(game);
    messages.clear();
    hold.cancel();
    hints.reset();
    lastSummonResult = null;
    combo.resync();
    hud.clearCombo();
    summaryValid = false;
    lastPhase = g.runPhase;
    hud.invalidate();
    treeScreen.resetView();
    saveNow();
    checkPhase();
    setScreen(g.runPhase === 'summary' ? 'tree' : 'game');
    relayout();
    camera.startIntro();
    syncDebugApi(api, g, stats, camera, sound);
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
      const text = result === 'max' ? STR.maxBalls : STR.need(formatNumber(Math.max(0, game.summonPrice)));
      if (r) messages.add(text, r.x, r.y, r.w, r.h);
      sound.play('denied', nowMs());
    }
    api.lastSummonResult = lastSummonResult;
    api.messageText = messages.latestText;
    api.taps = game.stats.taps;
    syncDebugApi(api, g, stats, camera, sound);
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

  // The Bomb fires by itself whenever it is ready (phase 3): its button is only a recharge indicator.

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

  /**
   * Phase 4f: loads save slot `n` into the game (or resumes it when it is already loaded) and shows where it
   * stopped: the run, its summary or the tree. `debugSetup` applies the URL debug params (direct play only).
   */
  const enterSlot = async (n: number, debugSetup = false): Promise<void> => {
    if (n === slot) {
      // Already loaded: resume where it stopped.
      setScreen(g.runPhase === 'summary' ? (summaryValid && game.screen !== 'tree' ? 'summary' : 'tree') : 'game');
      relayout();
      if (g.runPhase !== 'summary') camera.startIntro();
      return;
    }
    if (slot !== 0) saveNow();
    slot = n;
    store = slotStores[n - 1]!;
    if (meta.data.lastSlot !== n) {
      meta.data.lastSlot = n;
      meta.save();
    }
    const outcome: LoadOutcome = await loadGame(store, game);
    // A brand-new slot after the tutorial skips it (Level 1 Tier 1, the tree open with the tutorial's points).
    if (outcome !== 'ok' && meta.tutorialDone && !direct) newGameSkippingTutorial(game);
    applySettings();
    messages.clear();
    hold.cancel();
    hints.reset();
    lastSummonResult = null;
    combo.resync();
    hud.clearCombo();
    summaryValid = false;
    summarySrc = g;
    summaryFresh = false;
    treeScreen.resetView();
    // Phase 2d §7: every first load shows the whole picture for 1 s, then zooms in (also mid-run).
    let intro = outcome !== 'ok' || g.runPhase !== 'summary';
    if (debugSetup) intro = applyDebugParams() || intro;
    hud.invalidate();
    // Between runs after a reload: the summary of the saved last run, or the tree with Play if there is none.
    const lastRun = g.runPhase === 'summary' ? game.lastRun : null;
    if (lastRun) {
      const total = game.pictures.get(lastRun.mapId)?.pixelCount ?? 0;
      played.tier = lastRun.tier;
      played.mapId = lastRun.mapId;
      played.pixelsTotal = total;
      played.pixelsLeft = total - Math.round((Math.min(100, Math.max(0, lastRun.endProgress)) / 100) * total);
      played.endedByPlayer = lastRun.endedByPlayer === true;
      summarySrc = summaryFromLastRun(lastRun, () => g.skillPoints, () => game.anyNodeAffordable());
      summaryValid = true;
    } else if (g.runPhase === 'summary') {
      played.tier = playedTierFallback(g);
      played.mapId = game.board.picture.id;
      played.pixelsTotal = game.pixelsTotal;
      played.pixelsLeft = game.pixelsLeft;
    }
    lastPhase = g.runPhase;
    // Phase 4: a reload on the tree reopens the tree (saved screen hint).
    setScreen(g.runPhase === 'summary' ? (lastRun && game.screen !== 'tree' ? 'summary' : 'tree') : 'game');
    relayout();
    if (intro) camera.startIntro();
    else camera.snap();
    syncDebugApi(api, g, stats, camera, sound);
    skins?.runStarted();
    // A new or reset slot is written at once, so the Play screen shows it.
    if (outcome !== 'ok') saveNow();
  };

  /** URL debug params on the loaded slot (direct play); true when they started a fresh run (intro). */
  const applyDebugParams = (): boolean => {
    let intro = false;
    if (params.bomb && game.tree[NODE_BOMB_UNLOCK] === 0) {
      game.tree[NODE_BOMB_UNLOCK] = 1;
      game.refreshDerived();
    }
    if (params.tier !== null) {
      // A fresh run on tier N (also sets the highest tier to N).
      game.setTier(params.tier);
      intro = true;
    }
    // Phase 4c preview 3 debug: ?specials=1 owns the three special pixel Unlock nodes (and places them now).
    if (new URLSearchParams(search).get('specials') === '1') game.debugUnlockSpecials();
    if (!params.wear) game.setWear(false);
    // ?bank=N sets the skill points, ?coins=N this run's coins (phase 3b).
    if (params.bank !== null) game.setSkillPoints(params.bank);
    // Skins debug: ?unlock=all (or ?unlock=heavy,drill) owns those classes' Unlock nodes (and nothing else).
    const unlock = new URLSearchParams(search).get('unlock');
    if (unlock !== null && unlock !== '') {
      const want = unlock.split(',').map((k) => k.trim());
      for (const c of BALL_CLASSES) {
        if (c.unlockNode === null || !(want.includes('all') || want.includes(c.key))) continue;
        const ni = nodeIndex(c.unlockNode);
        if ((game.tree[ni] ?? 0) < 1) game.tree[ni] = 1;
      }
      game.refreshDerived();
    }
    // Phase 4c debug: ?force=<class key> makes every Summon spawn that class (applied only while it is unlocked).
    const force = new URLSearchParams(search).get('force');
    const forced = force !== null ? game.setForceClass(force) : -1;
    if (params.balls !== null && g.runPhase === 'playing') {
      if (forced >= 0 && game.isClassUnlocked(BALL_CLASSES[forced]!.key)) {
        // ?force=<class>&balls=N: N balls of that class (skin checks in real play).
        game.setBallCounts(0, 0);
        const n = Math.min(params.balls, MAX_BALLS);
        for (let i = 0; i < n; i++) game.addLoadedBall(forced, game.newBallHpFor(forced));
        game.regroup();
      } else {
        const heavy = g.ballsAlive.heavy;
        game.setBallCounts(Math.min(params.balls, MAX_BALLS - heavy), heavy);
      }
    }
    if (params.coins !== null) game.setCoins(params.coins);
    // Phase 4c §9 debug: ?auto=N sets the Auto Summon level (0–10).
    if (params.auto !== null) game.setAutoLevel(params.auto);
    return intro;
  };

  // Phase 4f: account-wide facts from every slot (old saves count for the gallery and unlocked classes);
  // a fresh meta takes its settings from slot 1 (players from before the menu keep theirs).
  if (!params.nosave) {
    let changed = false;
    for (let n = 1; n <= SLOT_COUNT; n++) {
      let raw: string | null;
      try {
        raw = await slotStores[n - 1]!.load();
      } catch {
        raw = null;
      }
      const facts = slotFacts(raw);
      if (!facts) continue;
      if (meta.noteSlot(facts.tier, facts.classes)) changed = true;
      if (n === 1 && metaFresh) {
        meta.data.settings = { ...meta.data.settings, ...facts.settings };
        changed = true;
      }
    }
    if (changed || metaFresh) meta.save();
  }

  // Skins (docs/specs/skins.md): the account from the meta's 'skins' section, or migrated from the slot saves.
  {
    const slotRaws: (string | null)[] = [];
    for (let n = 1; n <= SLOT_COUNT; n++) {
      try {
        slotRaws.push(await slotStores[n - 1]!.load());
      } catch {
        slotRaws.push(null);
      }
    }
    skins = new SkinsApp({
      uiRoot,
      meta,
      search,
      seed: debug.seed,
      slotRaws,
      game,
      renderer,
      addPoints: (n) => void addSkinPoints(n),
      slotLoaded: () => slot !== 0,
      click,
      play: (name, rate) => sound.play(name, performance.now(), rate),
      unmute: () => sound.setMuted(hidden),
      restoreMute: updateMute,
      haptics,
      vibrate: typeof navigator.vibrate === 'function' ? (p) => navigator.vibrate(p) : null,
      summaryCard: summary.root.querySelector<HTMLElement>('.summary-card'),
    });
  }

  if (direct) {
    // Debug / tests: straight into a slot, like before the menu existed.
    await enterSlot(params.slot ?? 1, true);
  } else if (!meta.tutorialDone) {
    // First launch (or a tutorial not finished yet): the tutorial in slot 1, no menu first.
    await enterSlot(1);
  } else {
    applySettings();
    setScreen('menu');
    syncDebugApi(api, g, stats, camera, sound);
  }

  // ------------------------------------------------------------ frame loop

  // Sound triggers: counters that only go up, compared with last frame's values.
  const ev = game.events;
  let sHits = ev.hits;
  let sHeavy = ev.heavyHits;
  let sBreaks = ev.breaks;
  let sExpl = ev.explosions;
  let sClears = ev.clears;
  let sBalls = game.stats.ballsBought;
  let sAuto = ev.autoSummons;
  let sBombs = game.bomb.launched;
  let sBallBreaks = g.events.ballsBroken;

  const playEvents = (now: number): void => {
    // Combo (phase 3): pixel breaks from the coin pop-up buffer (the collapse writes none).
    combo.read(game.coinFx, COIN_FX_CAPACITY);
    combo.tick(game.gameTime);
    const milestone = combo.takeMilestone();
    if (milestone > 0 && screen === 'game') {
      hud.popCombo(milestone);
      api.combo.lastPop = milestone;
      sound.play('combo', now, comboMilestoneRate(combo.milestoneIndex));
      haptics.play('combo', now);
    }
    if (ev.hits !== sHits) {
      const all = ev.hits - sHits;
      const heavy = ev.heavyHits - sHeavy;
      sound.play('hit', now, heavy * 2 >= all ? 0.5 : 1);
    }
    if (ev.breaks !== sBreaks) sound.play('break', now, comboBreakRate(combo.count));
    if (ev.explosions !== sExpl) {
      sound.play('explosion', now);
      haptics.play('bomb', now);
    }
    if (ev.clears !== sClears) {
      sound.play('clear', now);
      haptics.play('clear', now);
    }
    const balls = game.stats.ballsBought;
    if (balls > sBalls) {
      sound.play('summon', now);
      // Ball purchases save within 1 s (autosave rule of phase 2). Auto Summon buys don't: at level 10 they
      // never stop, so they ride on the 10 s interval and the page-hide save instead of a save every second.
      if (balls - sBalls > ev.autoSummons - sAuto) autosave.request();
    }
    if (game.bomb.launched !== sBombs) sound.play('bomb', now, 0.7);
    if (g.events.ballsBroken > sBallBreaks) {
      sound.play('ballBreak', now);
      haptics.play('ballBreak', now);
    }
    sHits = ev.hits;
    sHeavy = ev.heavyHits;
    sBreaks = ev.breaks;
    sExpl = ev.explosions;
    sClears = ev.clears;
    sBalls = balls;
    sAuto = ev.autoSummons;
    sBombs = game.bomb.launched;
    sBallBreaks = g.events.ballsBroken;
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
      // Auto speed-up (phase 2d §4): ×3 after 60 s of a run, ×5 after 120 s, on top of the debug speed.
      const auto = g.autoSpeed;
      const phase0 = g.runPhase;
      const steps = clock.advance(dt, debug.speed * auto);
      for (let i = 0; i < steps; i++) {
        if (debug.autoplay && g.runPhase !== 'summary') {
          if (botCounter % BOT_TAP_EVERY === 0) botTurn(game, botAction);
          botCounter++;
        }
        game.step();
        skins?.tick(game.gameTime);
        // The auto speed or the run phase changed (×3 starts, a banner begins or ends): the rest of this
        // frame's steps were counted at the old speed, so drop them (at most one frame). Every banner thus
        // starts on a frame boundary and lasts its full time.
        if (g.autoSpeed !== auto || g.runPhase !== phase0) {
          clock.reset();
          break;
        }
      }
    }
    checkPhase();
    // Autoplay between runs: tree bot, then Next tier / Try again (spec section 6).
    if (debug.autoplay && !hidden && (screen === 'summary' || screen === 'tree')) {
      treeBot(game);
      startNextRun();
    }

    if (!hidden && autosave.due(performance.now())) saveNow();

    playEvents(t0);
    skins?.frame(t0);
    messages.update(Math.min(dt, 0.25));
    if (game.derived.bombUnlocked !== layoutBomb || game.autoLevel > 0 !== layoutAuto) relayout();

    const b = game.board;
    if (b !== gridBoard) syncGrid();
    camera.setOpen(b.openMinCol, b.openMaxCol, b.openMinRow, b.openMaxRow);
    camera.update(Math.min(dt, 0.25));

    // Phase 4f: nothing of the game is drawn under the (opaque) menu screens.
    const inMenu = MENU_SCREENS.has(screen);
    if (!inMenu) renderer.render(clock.alpha, t0 / 1000);
    // Phase 4c spawn reveal: one chime per frame for the best rarity summoned (uncommon and up), rising with
    // rarity; a legendary also vibrates (the renderer drew the rings and label and kicked the shake).
    const best = renderer.reveal.frameBest;
    if (!inMenu && best >= R_UNCOMMON) {
      sound.play('reveal', t0, revealRate(best));
      if (best === R_LEGENDARY) haptics.play('legendary', t0);
    }
    // Between runs the HUD keeps showing how the run ended (the tier has already moved on after a win).
    if (screen === 'tree') treeScreen.update();
    else if (screen === 'summary') summary.update(summarySrc, t0);
    else if (!inMenu) hud.update(g, camera, messages, hints.update(g, game.gameTime), t0);

    api.taps = game.stats.taps;
    api.lastSummonResult = lastSummonResult;
    api.messageText = messages.latestText;
    syncDebugApi(api, g, stats, camera, sound);
    syncPhase3Ui(api, g, combo, haptics, hud.bumps, hud.bombFlashes);
    syncPhase4cUi(api, renderer.reveal, oddsPanel, treeScreen);
    const pops = renderer.pops;
    api.coinPops.count = pops.count;
    api.coinPops.spawned = pops.spawned;
    api.coinPops.skipped = pops.skipped;
    stats.record(now, performance.now() - t0);
  };

  started = true;
  requestAnimationFrame(frame);
}
