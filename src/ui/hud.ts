import { COLLAPSE_THRESHOLD } from '../config/balance';
import type { BallClass } from '../game/economy';
import { formatNumber } from '../game/format';
import type { BombState } from '../game/game';
import { STR } from '../text/strings';
import type { Camera } from './camera';
import { button, el, place, setText, show } from './dom';
import type { GameLayout, Rect } from './layout';
import { bannerTitle, progressLabel } from './runText';
import type { RunPhase, RunView } from './runView';
import type { TapMessages } from './tapMessages';

export interface HudHandlers {
  onPause(): void;
  onSelect(cls: BallClass): void;
  onZoom(): void;
}

/** What the HUD reads from the game: the phase 2c run API plus existing Game members. */
export interface HudView extends Pick<RunView, 'runPhase' | 'tier' | 'mapId' | 'coins' | 'autoSpeed' | 'run' | 'ballsAlive'> {
  readonly progress: number;
  readonly selected: BallClass;
  readonly heavyUnlocked: boolean;
  readonly seenHeavy: boolean;
  readonly bombState: BombState;
  readonly bomb: { readonly cooldown: number; readonly cooldownTotal: number };
  nextPrice(cls: BallClass): number | null;
}

/**
 * The HUD progress text with line breaks allowed only after the " - " separators
 * ("37% · Level 14 -" / "Skull - Tier 1"), so a wrapped name never splits a word
 * group or starts a line with a dash. Allocates: call only when the text changed.
 */
export function wrapFriendly(text: string): string {
  return text.replace(/ /g, '\u00a0').replace(/\u00a0-\u00a0/g, '\u00a0- ');
}

/** Position of the progress bar marker (the collapse point, 90%), in %. */
export const COLLAPSE_MARK_PCT = Math.round((1 - COLLAPSE_THRESHOLD) * 1000) / 10;

/** Price label of a chip: "FREE", a number or "MAX". */
export function priceLabel(price: number | null): string {
  if (price === null) return '';
  if (price < 0) return STR.max;
  if (price === 0) return STR.free;
  return formatNumber(price);
}

/** Colour state of a chip price (`data-state` on `.chip-price`): bright when free or affordable, dimmed otherwise. */
export type PriceState = '' | 'free' | 'affordable' | 'unaffordable' | 'max';

export function priceState(price: number | null, coins: number): PriceState {
  if (price === null) return '';
  if (price < 0) return 'max';
  if (price === 0) return 'free';
  return coins >= price ? 'affordable' : 'unaffordable';
}

interface Chip {
  cls: BallClass;
  root: HTMLButtonElement;
  count: HTMLElement;
  price: HTMLElement;
  badge: HTMLElement;
  lastCount: number;
  lastPrice: number | null | undefined;
  lastState: PriceState | null;
  lastSelected: boolean | null;
  lastNew: boolean | null;
}

/**
 * HTML HUD over the canvas during a run: top bar (coins, progress with the ×3/×5 auto speed badge with the
 * 90% marker, pause), bottom bar (living-ball chips, Summon, Bomb), the hint
 * above Summon, "Last bomb!", and the win / fail banner. Positioned from the computed layout; updated every frame but only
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
  private readonly chips: Chip[];
  private readonly hint: HTMLElement;
  private readonly banner: HTMLElement;
  private readonly bannerTitle: HTMLElement;
  private readonly bannerBonus: HTMLElement;
  /** Summon and Bomb buttons (the app attaches pointer handlers). */
  readonly summon: HTMLButtonElement;
  private readonly summonDot: HTMLElement;
  private readonly summonPrice: HTMLElement;
  readonly bomb: HTMLButtonElement;
  private readonly bombSub: HTMLElement;
  private readonly bombFill: HTMLElement;
  readonly zoom: HTMLButtonElement;
  private readonly message: HTMLElement;
  private readonly lastBomb: HTMLElement;
  /** Combo milestone pop-up "x5!" under the progress bar (phase 3). */
  private readonly comboPop: HTMLElement;
  private layoutRef: GameLayout | null = null;

  private lastCoins = -1;
  private lastSpeed = -1;
  /** The progress text needs two lines at the current width (re-measured on text or layout change). */
  private progressTwoLine = false;
  private lastProgress = '';
  private lastPct = -1;
  private lastBonus = -1;
  private lastSummonPrice: number | null | undefined = undefined;
  private lastSummonCls = '';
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
  private lastBombGrace: boolean | null = null;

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

    this.chips = (['basic', 'heavy'] as const).map((cls) => {
      const b = button(`chip chip-${cls}`, root, '', () => handlers.onSelect(cls));
      b.id = cls === 'basic' ? 'chip-basic' : 'chip-heavy';
      el('span', `chip-dot ${cls}`, b);
      el('span', 'chip-name', b, STR.classNames[cls]);
      const count = el('span', 'chip-count', b, '0');
      const price = el('span', 'chip-price', b);
      const badge = el('span', 'chip-new', b, STR.newLabel);
      badge.hidden = true;
      b.hidden = cls === 'heavy';
      return { cls, root: b, count, price, badge, lastCount: -1, lastPrice: undefined, lastState: null, lastSelected: null, lastNew: null };
    });

    this.summon = el('button', 'summon-btn', root);
    this.summon.type = 'button';
    this.summon.id = 'btn-summon';
    el('span', 'summon-title', this.summon, STR.summon);
    const sub = el('span', 'summon-sub', this.summon);
    this.summonDot = el('span', 'summon-dot', sub);
    this.summonPrice = el('span', 'summon-price', sub);
    this.summonPrice.id = 'summon-price';

    this.bomb = el('button', 'bomb-btn', root);
    this.bomb.type = 'button';
    this.bomb.id = 'btn-bomb';
    el('span', 'bomb-title', this.bomb, STR.bomb);
    this.bombSub = el('span', 'bomb-sub', this.bomb);
    this.bombSub.id = 'bomb-sub';
    this.bombFill = el('span', 'bomb-fill', this.bomb);
    this.bombFill.id = 'bomb-fill';
    this.bomb.hidden = true;

    this.zoom = button('zoom-btn', root, STR.showAll, handlers.onZoom);
    this.zoom.id = 'btn-zoom';
    this.zoom.hidden = true;

    this.message = el('div', 'message', parent);
    this.message.id = 'message';
    this.message.hidden = true;

    this.lastBomb = el('div', 'message last-bomb', parent, STR.lastBomb);
    this.lastBomb.id = 'last-bomb';
    this.lastBomb.hidden = true;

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
    this.bannerBonus = el('div', 'banner-bonus', this.banner);
    this.banner.hidden = true;
  }

  layout(l: GameLayout): void {
    place(this.topBg, { x: 0, y: 0, w: l.cssWidth, h: l.topBar.y + l.topBar.h });
    const by = l.bottomBar.y;
    place(this.bottomBg, { x: 0, y: by, w: l.cssWidth, h: l.cssHeight - by });
    place(this.coins, l.coins);
    place(this.progress, l.progress);
    place(this.pause, l.buttons.pause);
    place(this.chips[0]!.root, l.buttons.chipBasic);
    if (l.buttons.chipHeavy) place(this.chips[1]!.root, l.buttons.chipHeavy);
    place(this.summon, l.buttons.summon);
    if (l.buttons.bomb) place(this.bomb, l.buttons.bomb);
    if (l.bombMessageRect) place(this.lastBomb, l.bombMessageRect);
    place(this.zoom, l.buttons.zoom);
    place(this.hint, l.hint);
    place(this.comboPop, { x: l.progress.x, y: l.topBar.y + l.topBar.h + 2, w: l.progress.w, h: 40 });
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

  /** Per frame during a run. `hint` is the text above Summon ('' = none, see hints.ts). */
  update(game: HudView, camera: Camera, messages: TapMessages, hint: string): void {
    const coins = Math.floor(game.coins);
    if (coins !== this.lastCoins) {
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

    for (const chip of this.chips) {
      const heavy = chip.cls === 'heavy';
      if (heavy) show(chip.root, game.heavyUnlocked);
      if (heavy && !game.heavyUnlocked) continue;
      const count = heavy ? game.ballsAlive.heavy : game.ballsAlive.basic;
      if (count !== chip.lastCount) {
        chip.lastCount = count;
        setText(chip.count, String(count));
      }
      const price = game.nextPrice(chip.cls);
      if (price !== chip.lastPrice) {
        chip.lastPrice = price;
        setText(chip.price, priceLabel(price));
      }
      const state = priceState(price, game.coins);
      if (state !== chip.lastState) {
        chip.lastState = state;
        chip.price.dataset.state = state;
      }
      const selected = game.selected === chip.cls;
      if (selected !== chip.lastSelected) {
        chip.lastSelected = selected;
        chip.root.classList.toggle('selected', selected);
        chip.root.setAttribute('aria-pressed', String(selected));
      }
      const isNew = heavy && !game.seenHeavy;
      if (isNew !== chip.lastNew) {
        chip.lastNew = isNew;
        show(chip.badge, isNew);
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

    // Win / fail banner: "Tier T cleared!" + clear bonus, or "Out of balls!".
    const phase = game.runPhase;
    const banner = phase === 'won-banner' || phase === 'fail-banner';
    show(this.banner, banner);
    if (banner) {
      if (phase !== this.lastBannerPhase) {
        this.lastBannerPhase = phase;
        setText(this.bannerTitle, bannerTitle(phase, game.tier));
      }
      const bonus = phase === 'won-banner' ? game.run.clearBonus : 0;
      if (bonus !== this.lastBonus) {
        this.lastBonus = bonus;
        setText(this.bannerBonus, bonus > 0 ? STR.clearBonus(formatNumber(bonus)) : '');
      }
    } else {
      this.lastBannerPhase = '';
    }

    // Summon: selected class dot + its next price; 60% opacity when not affordable.
    const price = game.nextPrice(game.selected);
    if (price !== this.lastSummonPrice) {
      this.lastSummonPrice = price;
      setText(this.summonPrice, priceLabel(price));
    }
    if (game.selected !== this.lastSummonCls) {
      this.lastSummonCls = game.selected;
      this.summonDot.classList.toggle('heavy', game.selected === 'heavy');
    }
    const poor = price !== null && (price < 0 || price > game.coins);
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
    if (bs !== this.lastBombState) {
      this.lastBombState = bs;
      this.bomb.dataset.state = bs;
      if (bs !== 'cooling') {
        setText(this.bombSub, bs === 'flying' ? '…' : '');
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

    // "Last bomb!" grace: the Bomb pulses with the label above it.
    const grace = game.run.lastBombGrace !== null && bs !== 'locked';
    if (grace !== this.lastBombGrace) {
      this.lastBombGrace = grace;
      this.bomb.classList.toggle('pulse', grace);
      show(this.lastBomb, grace);
    }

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

  /** Forget cached values so the next update rewrites everything (after reset or load). */
  invalidate(): void {
    this.lastCoins = -1;
    this.lastSpeed = -1;
    this.lastProgress = '';
    this.lastPct = -1;
    this.lastTier = -1;
    this.lastMapId = '';
    this.lastBonus = -1;
    this.lastBannerPhase = '';
    this.lastHint = '\u0000';
    this.lastSummonPulse = null;
    this.lastBombGrace = null;
    this.lastSummonPrice = undefined;
    this.lastSummonCls = '';
    this.lastPoor = null;
    this.lastBombState = null;
    this.lastZoom = undefined;
    this.lastMessage = '';
    for (const c of this.chips) {
      c.lastCount = -1;
      c.lastPrice = undefined;
      c.lastState = null;
      c.lastSelected = null;
      c.lastNew = null;
    }
  }
}
