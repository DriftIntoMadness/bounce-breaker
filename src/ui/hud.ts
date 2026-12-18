import { AUTO_SPEEDS, COLLAPSE_THRESHOLD } from '../config/balance';
import type { BallClass } from '../game/economy';
import { formatNumber } from '../game/format';
import type { AutoSummonState, BombState } from '../game/game';
import { STR } from '../text/strings';
import type { Camera } from './camera';
import { button, el, place, setText, show } from './dom';
import type { GameLayout, Rect } from './layout';
import { bannerTitle, progressLabel } from './runText';
import type { RunInfo, RunPhase, RunView } from './runView';
import type { TapMessages } from './tapMessages';

export interface HudHandlers {
  onPause(): void;
  onZoom(): void;
  /** Phase 4c: the "%" button beside Summon (opens the odds panel). */
  onOdds(): void;
  /** Phase 4c §9: the Auto button (use the skill, or flip the level 10 toggle). */
  onAuto(): void;
}

/** What the HUD reads from the game: the phase 2c run API plus existing Game members. */
export interface HudView extends Pick<RunView, 'runPhase' | 'tier' | 'mapId' | 'coins' | 'autoSpeed'> {
  /** Living balls per class key (phase 4: every class). */
  readonly ballsAlive: Readonly<Record<BallClass, number>>;
  /** The run, incl. the auto speed-up clock (`launched`, `realSince`; Game has both). */
  readonly run: Readonly<RunInfo> & { readonly launched: boolean; readonly realSince: number };
  readonly progress: number;
  readonly bombState: BombState;
  readonly bomb: { readonly cooldown: number; readonly cooldownTotal: number; readonly launched: number };
  /** Phase 4c: price of the next Summon (−1 at max balls, 0 free); the class is rolled. */
  readonly summonPrice: number;
  /** Phase 4c §9 Auto Summon: state, seconds left of the active time / recharge, and their full lengths. */
  readonly autoSummon: AutoSummonState;
  readonly autoTimeLeft: number;
  readonly autoCooldownLeft: number;
  readonly autoDuration: number;
  readonly autoCooldown: number;
}

/**
 * Auto button bar fill 0..1 (phase 4c §9): draining while active (time left / duration), refilling while cooling
 * (1 − recharge left / recharge), empty otherwise (ready, the level 10 toggle, locked).
 */
export function autoFill(v: Pick<HudView, 'autoSummon' | 'autoTimeLeft' | 'autoCooldownLeft' | 'autoDuration' | 'autoCooldown'>): number {
  const s = v.autoSummon;
  if (s === 'active') return v.autoDuration > 0 ? Math.max(0, Math.min(1, v.autoTimeLeft / v.autoDuration)) : 0;
  if (s === 'cooling') return v.autoCooldown > 0 ? Math.max(0, Math.min(1, 1 - v.autoCooldownLeft / v.autoCooldown)) : 0;
  return 0;
}

/** State line of the Auto button: "Tap", "4s" (active or cooling), "ON" / "OFF". Allocates only on change (callers cache by key). */
export function autoSubText(state: AutoSummonState, secs: number): string {
  if (state === 'ready') return STR.autoReady;
  if (state === 'active' || state === 'cooling') return STR.autoSeconds(secs);
  if (state === 'on') return STR.autoOn;
  if (state === 'off') return STR.autoOff;
  return '';
}

/**
 * The HUD progress text with line breaks allowed only after the " - " separators
 * ("37% · Level 14 -" / "Skull - Tier 1"), so a wrapped name never splits a word
 * group or starts a line with a dash. Allocates: call only when the text changed.
 */
export function wrapFriendly(text: string): string {
  return text.replace(/ /g, '\u00a0').replace(/\u00a0-\u00a0/g, '\u00a0- ');
}

/** Min real time between two coin counter bumps (one bump animation is 220 ms). */
export const COIN_BUMP_GAP_MS = 260;

/**
 * Next auto speed-up (owner request, phase 3): index into AUTO_SPEEDS of the next
 * threshold after `realSince` real seconds of the run, or −1 when there is none left.
 */
export function nextSpeedUpIndex(realSince: number): number {
  for (let k = 0; k < AUTO_SPEEDS.length; k++) if (realSince < AUTO_SPEEDS[k]!.at) return k;
  return -1;
}

/** Fill 0..1 of the speed-up bar: from the previous threshold (or the first ball) to threshold `k`. */
export function speedUpFill(realSince: number, k: number): number {
  const at = AUTO_SPEEDS[k]!.at;
  const from = k > 0 ? AUTO_SPEEDS[k - 1]!.at : 0;
  return Math.max(0, Math.min(1, (realSince - from) / Math.max(1e-9, at - from)));
}

/** Position of the progress bar marker (the collapse point, 90%), in %. */
export const COLLAPSE_MARK_PCT = Math.round((1 - COLLAPSE_THRESHOLD) * 1000) / 10;

/** Price label of Summon: "FREE", a number or "MAX" (null: empty). */
export function priceLabel(price: number | null): string {
  if (price === null) return '';
  if (price < 0) return STR.max;
  if (price === 0) return STR.free;
  return formatNumber(price);
}

/** Colour state of a price: bright when free or affordable, dimmed otherwise. */
export type PriceState = '' | 'free' | 'affordable' | 'unaffordable' | 'max';

export function priceState(price: number | null, coins: number): PriceState {
  if (price === null) return '';
  if (price < 0) return 'max';
  if (price === 0) return 'free';
  return coins >= price ? 'affordable' : 'unaffordable';
}

/**
 * HTML HUD over the canvas during a run: top bar (coins, progress with the ×3/×5 auto speed badge with the
 * 90% marker, pause), bottom bar (Summon, the odds "%" button, Bomb), the hint
 * above Summon, and the win / fail banner. The Bomb is a recharge indicator (it fires by itself, phase 3). Positioned from the computed layout; updated every frame but only
 * touches the DOM when a shown value changes.
 */
export class Hud {
  private readonly topBg: HTMLElement;
  private readonly bottomBg: HTMLElement;
  private readonly coins: HTMLElement;
  private readonly coinsText: HTMLElement;
  private readonly progress: HTMLElement;
  private readonly progressFill: HTMLElement;
  private readonly progressText: HTMLElement;
  private readonly speedBadge: HTMLElement;
  private readonly pause: HTMLButtonElement;
  private readonly hint: HTMLElement;
  private readonly banner: HTMLElement;
  private readonly bannerTitle: HTMLElement;
  /** Summon and Bomb buttons (the app attaches pointer handlers). */
  readonly summon: HTMLButtonElement;
  private readonly summonPrice: HTMLElement;
  /** Phase 4c: "%" button that opens the odds panel. */
  readonly odds: HTMLButtonElement;
  /** Bomb recharge indicator (not tappable since phase 3: the bomb fires by itself). */
  readonly bomb: HTMLElement;
  private readonly bombSub: HTMLElement;
  private readonly bombFill: HTMLElement;
  /** Phase 4c §9: Auto Summon button (hidden until bought). */
  readonly auto: HTMLButtonElement;
  private readonly autoSub: HTMLElement;
  private readonly autoFillEl: HTMLElement;
  private lastAutoState: AutoSummonState | null = null;
  private lastAutoSecs = -1;
  private lastAutoFill = -1;
  readonly zoom: HTMLButtonElement;
  private readonly message: HTMLElement;
  /** "×3 in 42s" with a thin bar filling toward the next auto speed-up (phase 3). */
  private readonly speedUp: HTMLElement;
  private readonly speedUpText: HTMLElement;
  private readonly speedUpFill: HTMLElement;
  private lastSpeedUpKey = -2;
  /** Combo milestone pop-up "x5!" under the progress bar (phase 3). */
  private readonly comboPop: HTMLElement;
  private layoutRef: GameLayout | null = null;

  private lastCoins = -1;
  private lastBumpMs = -1e9;
  private bumpFlip = false;
  /** Coin counter bumps so far (tests). */
  bumps = 0;
  private lastSpeed = -1;
  /** The progress text needs two lines at the current width (re-measured on text or layout change). */
  private progressTwoLine = false;
  private lastProgress = '';
  private lastPct = -1;
  private lastSummonPrice: number | undefined = undefined;
  private lastPoor: boolean | null = null;
  private lastBombState: BombState | null = null;
  private lastBombSecs = -1;
  private lastBombFill = -1;
  private lastZoom: string | null | undefined = undefined;
  private lastMessage = '';
  private lastMessageX = NaN;
  private lastMapId = '';
  private lastTier = -1;
  private lastBannerPhase: RunPhase | '' = '';
  private lastHint = '\u0000';
  private lastMsgUp = false;
  private lastSummonPulse: boolean | null = null;
  private bombFlip = false;
  private lastBombLaunched = -1;
  /** Auto-fire flashes of the Bomb indicator so far (tests). */
  bombFlashes = 0;

  constructor(parent: HTMLElement, handlers: HudHandlers) {
    const root = el('div', 'hud', parent);
    root.id = 'hud';
    this.topBg = el('div', 'bar-bg top', root);
    this.bottomBg = el('div', 'bar-bg bottom', root);

    this.coins = el('div', 'coins', root);
    this.coins.id = 'coins';
    el('span', 'coin-icon', this.coins);
    this.coinsText = el('span', 'coins-text', this.coins, '0');

    this.progress = el('div', 'progress', root);
    const row = el('div', 'progress-row', this.progress);
    this.progressText = el('div', 'progress-text', row);
    this.progressText.id = 'progress-text';
    this.speedBadge = el('span', 'speed-badge', row);
    this.speedBadge.id = 'speed-badge';
    this.speedBadge.hidden = true;
    const track = el('div', 'progress-track', this.progress);
    this.progressFill = el('div', 'progress-fill', track);
    const mark = el('div', 'progress-mark', track);
    mark.id = 'progress-mark';
    mark.style.left = `${COLLAPSE_MARK_PCT}%`;

    this.pause = button('icon-btn pause-btn', root, '', handlers.onPause);
    this.pause.id = 'btn-pause';
    this.pause.setAttribute('aria-label', STR.pauseLabel);
    el('span', 'pause-icon', this.pause);

    this.summon = el('button', 'summon-btn', root);
    this.summon.type = 'button';
    this.summon.id = 'btn-summon';
    el('span', 'summon-title', this.summon, STR.summon);
    const sub = el('span', 'summon-sub', this.summon);
    el('span', 'summon-dot', sub); // phase 4c: neutral ball icon (the class is rolled)
    this.summonPrice = el('span', 'summon-price', sub);
    this.summonPrice.id = 'summon-price';

    this.odds = button('odds-btn', root, STR.oddsButton, handlers.onOdds);
    this.odds.id = 'btn-odds';
    this.odds.setAttribute('aria-label', STR.oddsLabel);

    this.bomb = el('div', 'bomb-btn bomb-gauge', root);
    this.bomb.id = 'btn-bomb';
    this.bomb.setAttribute('role', 'status');
    el('span', 'bomb-title', this.bomb, STR.bomb);
    this.bombSub = el('span', 'bomb-sub', this.bomb);
    this.bombSub.id = 'bomb-sub';
    this.bombFill = el('span', 'bomb-fill', this.bomb);
    this.bombFill.id = 'bomb-fill';
    this.bomb.hidden = true;

    this.auto = button('auto-btn', root, '', handlers.onAuto);
    this.auto.id = 'btn-auto';
    this.auto.setAttribute('aria-label', STR.autoLabel);
    el('span', 'auto-title', this.auto, STR.auto);
    this.autoSub = el('span', 'auto-sub', this.auto);
    this.autoSub.id = 'auto-sub';
    this.autoFillEl = el('span', 'auto-fill', this.auto);
    this.autoFillEl.id = 'auto-fill';
    this.auto.hidden = true;

    this.zoom = button('zoom-btn', root, STR.showAll, handlers.onZoom);
    this.zoom.id = 'btn-zoom';
    this.zoom.hidden = true;

    this.message = el('div', 'message', parent);
    this.message.id = 'message';
    this.message.hidden = true;


    this.speedUp = el('div', 'speedup', root);
    this.speedUp.id = 'speedup';
    this.speedUpText = el('div', 'speedup-text', this.speedUp);
    this.speedUpText.id = 'speedup-text';
    const sTrack = el('div', 'speedup-track', this.speedUp);
    this.speedUpFill = el('div', 'speedup-fill', sTrack);
    this.speedUpFill.id = 'speedup-fill';
    this.speedUp.hidden = true;

    this.comboPop = el('div', 'combo-pop', parent);
    this.comboPop.id = 'combo-pop';
    this.comboPop.setAttribute('aria-hidden', 'true');

    this.hint = el('div', 'hint', parent, STR.hint);
    this.hint.id = 'hint';
    el('span', 'hint-arrow', this.hint, '▼');
    this.banner = el('div', 'banner', parent);
    this.banner.id = 'banner';
    this.bannerTitle = el('div', 'banner-title', this.banner);
    this.bannerTitle.id = 'banner-title';
    this.banner.hidden = true;
  }

  layout(l: GameLayout): void {
    place(this.topBg, { x: 0, y: 0, w: l.cssWidth, h: l.topBar.y + l.topBar.h });
    const by = l.bottomBar.y;
    place(this.bottomBg, { x: 0, y: by, w: l.cssWidth, h: l.cssHeight - by });
    place(this.coins, l.coins);
    place(this.progress, l.progress);
    place(this.pause, l.buttons.pause);
    place(this.summon, l.buttons.summon);
    place(this.odds, l.buttons.odds);
    if (l.buttons.bomb) place(this.bomb, l.buttons.bomb);
    if (l.buttons.auto) place(this.auto, l.buttons.auto);
    place(this.zoom, l.buttons.zoom);
    place(this.hint, l.hint);
    // Speed-up timer: in the tool row, between the (test) button on the left and the zoom button.
    const tr = l.toolRow;
    const sx = Math.max(l.buttons.testCoins.x + l.buttons.testCoins.w, tr.x) + 8;
    const sr = l.buttons.zoom.x - 8;
    place(this.speedUp, { x: sx, y: tr.y + 8, w: Math.max(0, sr - sx), h: Math.max(0, tr.h - 16) });
    place(this.comboPop, { x: l.progress.x, y: tr.y + tr.h - 4, w: l.progress.w, h: 40 });
    const p = l.playArea;
    place(this.banner, { x: p.x, y: p.y + p.h / 2 - 60, w: p.w, h: 120 });
    this.layoutRef = l;
    this.lastMessage = '';
    this.fitProgressText();
  }

  /**
   * One line when "37% · Level 1 - Gift - Tier 1" fits the progress area, else
   * two smaller lines (phase 2d §5: must fit at 360 px). Measures the DOM, so it
   * only runs when the text, the badge or the layout changed.
   */
  private fitProgressText(): void {
    const t = this.progressText;
    if (this.progressTwoLine) t.classList.remove('two-line');
    const two = t.scrollWidth > t.clientWidth + 1;
    this.progressTwoLine = two;
    if (two) t.classList.add('two-line');
    this.progress.classList.toggle('two-line', two);
  }

  /**
   * Pops "x<n>!" under the progress bar (a combo milestone). Restarts the CSS
   * animation; allocates the label once per milestone (rare), never per frame.
   */
  popCombo(n: number): void {
    const e = this.comboPop;
    setText(e, STR.combo(n));
    e.classList.toggle('big', n >= 50);
    e.classList.toggle('huge', n >= 250);
    e.classList.remove('pop');
    void e.offsetWidth; // restart the animation
    e.classList.add('pop');
  }

  /** Hides a combo pop-up in progress (run start, reset). */
  clearCombo(): void {
    this.comboPop.classList.remove('pop');
  }

  /** Where the message for the given button goes. */
  messageRect(bomb: boolean): Rect | null {
    const l = this.layoutRef;
    if (!l) return null;
    return bomb ? l.bombMessageRect : l.messageRect;
  }

  /** Phase 4c §9: Auto button state, line and bar; touches the DOM only on change. */
  private updateAuto(game: HudView): void {
    const st = game.autoSummon;
    const shown = st !== 'locked' && this.layoutRef?.buttons.auto != null;
    show(this.auto, shown);
    if (!shown) {
      this.lastAutoState = null;
      return;
    }
    const secs = st === 'active' ? Math.ceil(game.autoTimeLeft) : st === 'cooling' ? Math.ceil(game.autoCooldownLeft) : 0;
    if (st !== this.lastAutoState || secs !== this.lastAutoSecs) {
      if (st !== this.lastAutoState) {
        this.auto.dataset.state = st;
        this.auto.setAttribute('aria-pressed', st === 'on' || st === 'active' ? 'true' : 'false');
      }
      this.lastAutoState = st;
      this.lastAutoSecs = secs;
      setText(this.autoSub, autoSubText(st, secs));
    }
    const fill = Math.round(autoFill(game) * 200) / 200;
    if (fill !== this.lastAutoFill) {
      this.lastAutoFill = fill;
      this.autoFillEl.style.transform = `scaleX(${fill})`;
    }
  }

  /** Per frame during a run. `hint` is the text above Summon ('' = none, see hints.ts). */
  update(game: HudView, camera: Camera, messages: TapMessages, hint: string, nowMs = 0): void {
    const coins = Math.floor(game.coins);
    if (coins !== this.lastCoins) {
      // Coins arrived: the counter bumps (at most every COIN_BUMP_GAP_MS, so hundreds of balls don't make it shake).
      if (coins > this.lastCoins && this.lastCoins >= 0 && nowMs - this.lastBumpMs >= COIN_BUMP_GAP_MS) {
        this.lastBumpMs = nowMs;
        this.bumpFlip = !this.bumpFlip;
        // Two classes with the same animation: swapping them restarts it without forcing a layout.
        this.coins.classList.toggle('bump-a', this.bumpFlip);
        this.coins.classList.toggle('bump-b', !this.bumpFlip);
        this.bumps++;
      }
      this.lastCoins = coins;
      setText(this.coinsText, formatNumber(coins));
    }

    const pct = Math.floor(game.progress);
    if (pct !== this.lastPct || game.mapId !== this.lastMapId || game.tier !== this.lastTier) {
      this.lastPct = pct;
      this.lastMapId = game.mapId;
      this.lastTier = game.tier;
      const text = progressLabel(game.tier, game.mapId, game.progress);
      if (text !== this.lastProgress) {
        this.lastProgress = text;
        setText(this.progressText, wrapFriendly(text));
        this.fitProgressText();
      }
      this.progressFill.style.transform = `scaleX(${pct / 100})`;
    }

    // Auto speed-up badge "×3" / "×5" beside the progress text (phase 2d §4).
    const speed = game.autoSpeed;
    if (speed !== this.lastSpeed) {
      this.lastSpeed = speed;
      const on = speed > 1;
      show(this.speedBadge, on);
      if (on) setText(this.speedBadge, STR.speedBadge(speed));
      this.fitProgressText();
    }

    // Speed-up timer: shown from the first ball until the last threshold, only while playing.
    // Rewritten only when the whole second changes (key = threshold × 10000 + seconds left).
    const run = game.run;
    const k = game.runPhase === 'playing' && run.launched ? nextSpeedUpIndex(run.realSince) : -1;
    const left = k >= 0 ? Math.ceil(AUTO_SPEEDS[k]!.at - run.realSince) : 0;
    const key = k < 0 ? -1 : k * 10000 + left;
    if (key !== this.lastSpeedUpKey) {
      this.lastSpeedUpKey = key;
      show(this.speedUp, k >= 0);
      if (k >= 0) {
        setText(this.speedUpText, STR.speedUpIn(AUTO_SPEEDS[k]!.speed, left));
        this.speedUpFill.style.transform = `scaleX(${Math.round(speedUpFill(run.realSince, k) * 100) / 100})`;
      }
    }

    // The hint and a tap message ("Need N", "Max balls", "Ready in Ns") share the space above the
    // buttons: while a message shows, the hint steps aside (it comes back when the message ends).
    const msgUp = messages.latestText !== '';
    if (hint !== this.lastHint || msgUp !== this.lastMsgUp) {
      this.lastHint = hint;
      this.lastMsgUp = msgUp;
      show(this.hint, hint !== '' && !msgUp);
      // The text node comes first; the arrow span stays.
      if (hint !== '' && this.hint.firstChild) this.hint.firstChild.nodeValue = hint;
    }

    // Win / fail banner: "Level 1 - Tier 2 cleared!" or "Out of balls!".
    const phase = game.runPhase;
    const banner = phase === 'won-banner' || phase === 'fail-banner';
    show(this.banner, banner);
    if (banner) {
      if (phase !== this.lastBannerPhase) {
        this.lastBannerPhase = phase;
        setText(this.bannerTitle, bannerTitle(phase, game.tier));
      }
    } else {
      this.lastBannerPhase = '';
    }

    // Summon: the next summon's price (phase 4c: one price, the class is rolled); 60% opacity when not affordable.
    const price = game.summonPrice;
    if (price !== this.lastSummonPrice) {
      this.lastSummonPrice = price;
      setText(this.summonPrice, priceLabel(price));
    }
    const poor = price < 0 || price > game.coins;
    if (poor !== this.lastPoor) {
      this.lastPoor = poor;
      this.summon.classList.toggle('poor', poor);
    }
    // Summon pulses when no ball is alive but one is affordable.
    const pulse = game.run.summonPulse;
    if (pulse !== this.lastSummonPulse) {
      this.lastSummonPulse = pulse;
      this.summon.classList.toggle('pulse', pulse);
    }

    // Bomb.
    const bs = game.bombState;
    show(this.bomb, bs !== 'locked');
    // It just fired by itself: a flash (two alternating classes restart the animation without a layout).
    const launched = game.bomb.launched;
    if (launched !== this.lastBombLaunched) {
      if (launched > this.lastBombLaunched && this.lastBombLaunched >= 0) {
        this.bombFlip = !this.bombFlip;
        this.bomb.classList.toggle('fire-a', this.bombFlip);
        this.bomb.classList.toggle('fire-b', !this.bombFlip);
        this.bombFlashes++;
      }
      this.lastBombLaunched = launched;
    }
    if (bs !== this.lastBombState) {
      this.lastBombState = bs;
      this.bomb.dataset.state = bs;
      if (bs !== 'cooling') {
        setText(this.bombSub, bs === 'flying' ? '…' : bs === 'ready' ? STR.bombAuto : '');
        this.lastBombSecs = -1;
        this.lastBombFill = -1;
        this.bombFill.style.transform = 'scaleX(0)';
      }
    }
    if (bs === 'cooling') {
      const left = game.bomb.cooldown;
      const secs = Math.ceil(left);
      if (secs !== this.lastBombSecs) {
        this.lastBombSecs = secs;
        setText(this.bombSub, STR.bombSeconds(secs));
      }
      const total = game.bomb.cooldownTotal > 0 ? game.bomb.cooldownTotal : 1;
      const fill = Math.round((1 - left / total) * 200) / 200;
      if (fill !== this.lastBombFill) {
        this.lastBombFill = fill;
        this.bombFill.style.transform = `scaleX(${fill})`;
      }
    }

    this.updateAuto(game);

    // Zoom button.
    const z = camera.zoomButton;
    if (z !== this.lastZoom) {
      this.lastZoom = z;
      show(this.zoom, z !== null);
      if (z !== null) setText(this.zoom, z === 'follow' ? STR.follow : STR.showAll);
    }

    // Summon / Bomb message.
    const text = messages.latestText;
    if (text !== this.lastMessage || (text !== '' && messages.x[0] !== this.lastMessageX)) {
      this.lastMessage = text;
      this.lastMessageX = messages.x[0]!;
      show(this.message, text !== '');
      if (text !== '') {
        setText(this.message, text);
        place(this.message, { x: messages.x[0]!, y: messages.y[0]!, w: messages.w, h: messages.h });
      }
    }
  }

  /**
   * Hides the speed-up countdown (phase 4: never shown when not playing, e.g. under the summary or
   * the tree, where `update` does not run); the next `update` re-evaluates it.
   */
  hideSpeedUp(): void {
    this.speedUp.hidden = true;
    this.lastSpeedUpKey = -1;
  }

  /** Forget cached values so the next update rewrites everything (after reset or load). */
  invalidate(): void {
    this.lastCoins = -1;
    this.lastSpeed = -1;
    this.lastSpeedUpKey = -2;
    this.lastProgress = '';
    this.lastPct = -1;
    this.lastTier = -1;
    this.lastMapId = '';
    this.lastBannerPhase = '';
    this.lastHint = '\u0000';
    this.lastSummonPulse = null;
    this.lastSummonPrice = undefined;
    this.lastPoor = null;
    this.lastBombState = null;
    this.lastAutoState = null;
    this.lastAutoFill = -1;
    this.lastZoom = undefined;
    this.lastMessage = '';
  }
}
