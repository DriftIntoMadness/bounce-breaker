import type { BallClass } from '../game/economy';
import { formatNumber } from '../game/format';
import type { Game } from '../game/game';
import { STR } from '../text/strings';
import { button, el, place, setText, show } from './dom';
import type { GameLayout } from './layout';

export interface HudHandlers {
  onPause(): void;
  onTree(): void;
  onSelect(cls: BallClass): void;
}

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
 * HTML HUD over the canvas: top bar (coins, progress, pause), bottom bar
 * (ball chips, tree button with dot), the first-launch hint and the clear
 * banner. Positioned from the computed layout; updated every frame but only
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
  private readonly pause: HTMLButtonElement;
  private readonly tree: HTMLButtonElement;
  private readonly treeDot: HTMLElement;
  private readonly chips: Chip[];
  private readonly hint: HTMLElement;
  private readonly banner: HTMLElement;
  private readonly bannerBonus: HTMLElement;

  private lastCoins = -1;
  private lastPct = -1;
  private lastTier = -1;
  private lastBonus = -1;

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
    this.progressText = el('div', 'progress-text', this.progress);
    this.progressText.id = 'progress-text';
    const track = el('div', 'progress-track', this.progress);
    this.progressFill = el('div', 'progress-fill', track);

    this.pause = button('icon-btn pause-btn', root, '', handlers.onPause);
    this.pause.id = 'btn-pause';
    this.pause.setAttribute('aria-label', STR.pauseLabel);
    el('span', 'pause-icon', this.pause);

    this.tree = button('icon-btn tree-btn', root, '', handlers.onTree);
    this.tree.id = 'btn-tree';
    this.tree.setAttribute('aria-label', STR.treeLabel);
    this.tree.innerHTML =
      '<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true">' +
      '<path d="M12 19V12M12 12L6 7M12 12L18 7" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>' +
      '<circle cx="12" cy="19" r="2.6" fill="currentColor"/><circle cx="6" cy="6" r="2.6" fill="currentColor"/>' +
      '<circle cx="18" cy="6" r="2.6" fill="currentColor"/></svg>';
    this.treeDot = el('span', 'tree-dot', this.tree);
    this.treeDot.id = 'tree-dot';
    this.treeDot.hidden = true;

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

    this.hint = el('div', 'hint', parent, STR.hint);
    this.hint.id = 'hint';
    this.banner = el('div', 'banner', parent);
    this.banner.id = 'banner';
    el('div', 'banner-title', this.banner, STR.cleared);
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
    place(this.tree, l.buttons.tree);
    place(this.chips[0]!.root, l.buttons.chipBasic);
    if (l.buttons.chipHeavy) place(this.chips[1]!.root, l.buttons.chipHeavy);
    place(this.hint, { x: l.playArea.x, y: l.bottomBar.y - 44, w: l.playArea.w, h: 36 });
    place(this.banner, { x: l.grid.x, y: l.grid.y + l.grid.h / 2 - 60, w: l.grid.w, h: 120 });
  }

  update(game: Game): void {
    const coins = Math.floor(game.coins);
    if (coins !== this.lastCoins) {
      this.lastCoins = coins;
      setText(this.coinsText, formatNumber(coins));
    }

    const pct = Math.floor(game.progress);
    const tier = game.tier;
    if (pct !== this.lastPct || tier !== this.lastTier) {
      this.lastPct = pct;
      this.lastTier = tier;
      setText(this.progressText, STR.progress(pct, tier));
      this.progressFill.style.transform = `scaleX(${pct / 100})`;
    }

    for (const chip of this.chips) {
      const heavy = chip.cls === 'heavy';
      if (heavy) show(chip.root, game.heavyUnlocked);
      if (heavy && !game.heavyUnlocked) continue;
      const count = game.owned[heavy ? 1 : 0]!;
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

    show(this.treeDot, game.anyNodeAffordable());
    show(this.hint, !game.hintDone);

    const banner = game.bannerVisible;
    show(this.banner, banner);
    if (banner && game.bannerBonus !== this.lastBonus) {
      this.lastBonus = game.bannerBonus;
      setText(this.bannerBonus, STR.clearBonus(formatNumber(game.bannerBonus)));
    }
  }

  /** Forget cached values so the next update rewrites everything (after reset or load). */
  invalidate(): void {
    this.lastCoins = -1;
    this.lastPct = -1;
    this.lastTier = -1;
    this.lastBonus = -1;
    for (const c of this.chips) {
      c.lastCount = -1;
      c.lastPrice = undefined;
      c.lastState = null;
      c.lastSelected = null;
      c.lastNew = null;
    }
  }
}
