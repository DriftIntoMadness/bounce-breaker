import { formatNumber } from '../game/format';
import { MENU_STR } from '../text/menu';
import { STR } from '../text/strings';
import { button, el, setText, show } from './dom';
import { summaryModel, type PlayedRun } from './runText';
import type { RunView } from './runView';

export type SummaryView = Pick<RunView, 'run' | 'skillPoints' | 'bestProgress' | 'anyNodeAffordable'>;

/** The saved result of the last run (game.lastRun, phase 2c API "Last run result"; points since phase 3b). */
export interface LastRunLike {
  won: boolean;
  endProgress: number;
  bestProgress: number;
  earned: number;
  pointsEarned: number;
  /** Ended with End run (phase 4; missing in older saves = false). */
  endedByPlayer?: boolean;
}

/** A summary source made from the saved last run (after a reload between runs); skill points and dot stay live. */
export function summaryFromLastRun(last: LastRunLike, points: () => number, anyAffordable: () => boolean): SummaryView {
  const run = {
    earned: last.earned,
    pointsEarned: last.pointsEarned,
    freeLeft: 0,
    boughtBasic: 0,
    boughtHeavy: 0,
    won: last.won,
    endProgress: last.endProgress,
    summonPulse: false,
  };
  return {
    run,
    get skillPoints() {
      return points();
    },
    bestProgress: last.bestProgress,
    anyNodeAffordable: anyAffordable,
  };
}

/** Duration of the summary count-up (real ms). */
export const COUNT_UP_MS = 1200;

/** Count-up value from `from` to `to` after `elapsedMs` of `durationMs` (ease-out cubic; exactly `to` at the end). */
export function countUp(from: number, to: number, elapsedMs: number, durationMs = COUNT_UP_MS): number {
  if (elapsedMs >= durationMs || durationMs <= 0) return to;
  const t = Math.max(0, elapsedMs) / durationMs;
  const e = 1 - (1 - t) ** 3;
  return from + (to - from) * e;
}

/** The player asked the system for less motion (count-ups then show the final numbers at once). */
function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Run summary overlay (spec phase 2c "Run summary", phase 3b points): title, map and tier,
 * this run's progress bar with "Broken a / b (p%)", Best % on a fail, coins
 * earned this run, the skill points the run paid (highlighted) and
 * the point total, and the Upgrade / Next tier (Try again) buttons. It does not close on a tap outside the card.
 */
export class SummaryScreen {
  readonly root: HTMLElement;
  readonly upgradeBtn: HTMLButtonElement;
  readonly nextBtn: HTMLButtonElement;
  /** Phase 4f "Menu" (only when an onMenu handler is given). */
  readonly menuBtn: HTMLButtonElement | null = null;
  private readonly title: HTMLElement;
  private readonly mapLine: HTMLElement;
  private readonly fill: HTMLElement;
  private readonly broken: HTMLElement;
  private readonly best: HTMLElement;
  private readonly earned: HTMLElement;
  private readonly points: HTMLElement;
  private readonly balance: HTMLElement;
  private readonly dot: HTMLElement;
  private lastCoins = NaN;
  /** Count-up start (real ms), or −1 when not counting. */
  private countStart = -1;
  /** Point total the count-up starts from (before this run's points). */
  private countFrom = 0;
  private lastShownEarned = NaN;
  private lastShownBalance = NaN;
  private played: PlayedRun = { tier: 0, mapId: 'p0', pixelsTotal: 0, pixelsLeft: 0, endedByPlayer: false };

  constructor(parent: HTMLElement, handlers: { onUpgrade(): void; onNext(): void; onMenu?(): void }) {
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
    this.points = el('div', 'summary-points', card);
    this.points.id = 'summary-points';
    const balanceRow = el('div', 'coins summary-balance', card);
    el('span', 'point-icon', balanceRow);
    this.balance = el('span', 'coins-text points-text', balanceRow);
    this.balance.id = 'summary-balance';
    el('div', 'summary-line muted', card, STR.skillsStay).id = 'summary-note';
    const row = el('div', 'btn-row summary-btns', card);
    this.upgradeBtn = button('menu-btn summary-btn', row, STR.upgrade, handlers.onUpgrade);
    this.upgradeBtn.id = 'btn-summary-upgrade';
    this.dot = el('span', 'tree-dot', this.upgradeBtn);
    this.dot.id = 'summary-upgrade-dot';
    this.nextBtn = button('menu-btn primary summary-btn', row, STR.nextTier, handlers.onNext);
    this.nextBtn.id = 'btn-summary-next';
    // Phase 4f: back to the main menu (small, under the main buttons).
    if (handlers.onMenu) this.menuBtn = button('text-btn summary-menu', card, MENU_STR.mainMenu, handlers.onMenu);
    if (this.menuBtn) this.menuBtn.id = 'btn-summary-menu';
  }

  /**
   * Fills in the run that just ended (call when the summary opens). With `animate` (a run that just
   * ended, not a reload or a return from the tree) the coins earned, the skill
   * points and the point total count up over COUNT_UP_MS of real time.
   */
  open(v: SummaryView, played: PlayedRun, animate = false, nowMs = 0): void {
    this.played = played;
    this.root.hidden = false;
    this.lastCoins = NaN;
    this.countStart = animate && !reducedMotion() && (v.run.earned > 0 || v.run.pointsEarned > 0) ? nowMs : -1;
    this.countFrom = v.skillPoints - v.run.pointsEarned;
    this.lastShownEarned = NaN;
    this.lastShownBalance = NaN;
    this.update(v, nowMs);
  }

  close(): void {
    this.root.hidden = true;
    this.countStart = -1;
    delete this.root.dataset.counting;
  }

  /** Per frame while open: only rewrites text when the points changed (test button, after the tree) or while counting up. */
  update(v: SummaryView, nowMs = 0): void {
    if (this.root.hidden) return;
    show(this.dot, v.anyNodeAffordable());
    if (this.countStart >= 0) {
      const dt = nowMs - this.countStart;
      if (v.skillPoints !== this.lastCoins) {
        this.lastCoins = NaN;
        this.writeAll(v);
        this.lastCoins = v.skillPoints;
        this.lastShownEarned = NaN;
        this.lastShownBalance = NaN;
      }
      if (dt < COUNT_UP_MS) {
        this.root.dataset.counting = '1';
        this.writeCounts(v, dt);
        return;
      }
      // Done: show the exact final text.
      this.countStart = -1;
      delete this.root.dataset.counting;
      this.lastCoins = NaN;
    }
    if (v.skillPoints === this.lastCoins) return;
    this.lastCoins = v.skillPoints;
    this.writeAll(v);
  }

  /** Counting numbers (text only changes when the shown number changes). */
  private writeCounts(v: SummaryView, dt: number): void {
    const run = v.run;
    const earned = Math.floor(countUp(0, run.earned, dt));
    if (earned !== this.lastShownEarned) {
      this.lastShownEarned = earned;
      setText(this.earned, STR.summaryEarned(formatNumber(earned)));
    }
    const bal = Math.floor(countUp(this.countFrom, v.skillPoints, dt));
    if (bal !== this.lastShownBalance) {
      this.lastShownBalance = bal;
      setText(this.points, STR.summaryPoints(formatNumber(bal - this.countFrom)));
      setText(this.balance, STR.pointsLine(formatNumber(bal)));
    }
  }

  private writeAll(v: SummaryView): void {
    this.lastCoins = v.skillPoints;
    const m = summaryModel(v, this.played);
    setText(this.title, m.title);
    setText(this.mapLine, m.mapLine);
    this.fill.style.transform = `scaleX(${m.fill})`;
    setText(this.broken, m.broken);
    show(this.best, m.best !== null);
    setText(this.best, m.best ?? '');
    setText(this.earned, m.earned);
    setText(this.points, m.points);
    setText(this.balance, m.pointsTotal);
    setText(this.nextBtn, m.next);
    this.root.dataset.result = m.won ? 'won' : 'failed';
  }
}
