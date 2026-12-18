import { STR } from '../text/strings';
import { button, el, setText, show } from './dom';
import { summaryModel, type PlayedRun } from './runText';
import type { RunView } from './runView';

export type SummaryView = Pick<RunView, 'run' | 'coins' | 'bestProgress' | 'anyNodeAffordable'>;

/** The saved result of the last run (game.lastRun, phase 2c API "Last run result"). */
export interface LastRunLike {
  won: boolean;
  endProgress: number;
  bestProgress: number;
  earned: number;
  clearBonus: number;
}

/** A summary source made from the saved last run (after a reload between runs); coins and dot stay live. */
export function summaryFromLastRun(last: LastRunLike, coins: () => number, anyAffordable: () => boolean): SummaryView {
  const run = {
    earned: last.earned,
    clearBonus: last.clearBonus,
    freeLeft: 0,
    boughtBasic: 0,
    boughtHeavy: 0,
    won: last.won,
    endProgress: last.endProgress,
    lastBombGrace: null,
    summonPulse: false,
  };
  return {
    run,
    get coins() {
      return coins();
    },
    bestProgress: last.bestProgress,
    anyNodeAffordable: anyAffordable,
  };
}

/**
 * Run summary overlay (spec phase 2c "Run summary"): title, map and tier,
 * this run's progress bar with "Broken a / b (p%)", Best % on a fail, coins
 * earned (+ clear bonus), the coin balance, and the Upgrade / Next tier (Try again)
 * buttons. It does not close on a tap outside the card.
 */
export class SummaryScreen {
  readonly root: HTMLElement;
  readonly upgradeBtn: HTMLButtonElement;
  readonly nextBtn: HTMLButtonElement;
  private readonly title: HTMLElement;
  private readonly mapLine: HTMLElement;
  private readonly fill: HTMLElement;
  private readonly broken: HTMLElement;
  private readonly best: HTMLElement;
  private readonly earned: HTMLElement;
  private readonly bonus: HTMLElement;
  private readonly balance: HTMLElement;
  private readonly note: HTMLElement;
  private readonly dot: HTMLElement;
  private lastCoins = NaN;
  private played: PlayedRun = { tier: 0, mapId: 'p0', pixelsTotal: 0, pixelsLeft: 0 };

  constructor(parent: HTMLElement, handlers: { onUpgrade(): void; onNext(): void }) {
    this.root = el('div', 'screen overlay summary-screen', parent);
    this.root.id = 'summary-screen';
    this.root.hidden = true;
    const card = el('div', 'card summary-card', this.root);
    this.title = el('h2', 'card-title', card);
    this.title.id = 'summary-title';
    this.mapLine = el('div', 'summary-map', card);
    this.mapLine.id = 'summary-map';
    const prog = el('div', 'summary-progress', card);
    const track = el('div', 'progress-track', prog);
    this.fill = el('div', 'progress-fill', track);
    el('div', 'progress-mark', track);
    this.broken = el('div', 'summary-line', prog);
    this.broken.id = 'summary-broken';
    this.best = el('div', 'summary-line muted', prog);
    this.best.id = 'summary-best';
    const coins = el('div', 'summary-coins', card);
    this.earned = el('div', 'summary-earned', coins);
    this.earned.id = 'summary-earned';
    this.bonus = el('div', 'summary-line muted', coins);
    this.bonus.id = 'summary-bonus';
    const balanceRow = el('div', 'coins summary-balance', card);
    el('span', 'coin-icon', balanceRow);
    this.balance = el('span', 'coins-text', balanceRow);
    this.balance.id = 'summary-balance';
    this.note = el('div', 'summary-line muted', card, STR.skillsStay);
    const row = el('div', 'btn-row summary-btns', card);
    this.upgradeBtn = button('menu-btn summary-btn', row, STR.upgrade, handlers.onUpgrade);
    this.upgradeBtn.id = 'btn-summary-upgrade';
    this.dot = el('span', 'tree-dot', this.upgradeBtn);
    this.dot.id = 'summary-upgrade-dot';
    this.nextBtn = button('menu-btn primary summary-btn', row, STR.nextTier, handlers.onNext);
    this.nextBtn.id = 'btn-summary-next';
  }

  /** Fills in the run that just ended (call when the summary opens). */
  open(v: SummaryView, played: PlayedRun): void {
    this.played = played;
    this.root.hidden = false;
    this.lastCoins = NaN;
    this.update(v);
  }

  close(): void {
    this.root.hidden = true;
  }

  /** Per frame while open: only rewrites text when the coins changed (test button, after the tree). */
  update(v: SummaryView): void {
    if (this.root.hidden) return;
    show(this.dot, v.anyNodeAffordable());
    if (v.coins === this.lastCoins) return;
    this.lastCoins = v.coins;
    const m = summaryModel(v, this.played);
    setText(this.title, m.title);
    setText(this.mapLine, m.mapLine);
    this.fill.style.transform = `scaleX(${m.fill})`;
    setText(this.broken, m.broken);
    show(this.best, m.best !== null);
    setText(this.best, m.best ?? '');
    setText(this.earned, m.earned);
    show(this.bonus, m.bonus !== null);
    setText(this.bonus, m.bonus ?? '');
    setText(this.balance, m.coins);
    show(this.note, !m.won);
    setText(this.nextBtn, m.next);
    this.root.dataset.result = m.won ? 'won' : 'failed';
  }
}
