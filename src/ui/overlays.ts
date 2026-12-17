import { STR } from '../text/strings';
import { button, el } from './dom';

/** UI screens. 'summary' and 'tree' are between runs; the rest are over a run. */
export type Screen = 'game' | 'pause' | 'settings' | 'confirm-reset' | 'confirm-end' | 'summary' | 'tree';

export interface OverlayHandlers {
  onResume(): void;
  onSettings(): void;
  onBack(): void;
  onReset(): void;
  onCancelReset(): void;
  onDelete(): void;
  onSound(): void;
  onEndRun(): void;
  onConfirmEnd(): void;
  onCancelEnd(): void;
}

/** Pause (with End run), Settings and the reset / end-run confirmations: HTML cards over a dimmed screen. */
export class Overlays {
  private readonly pause: HTMLElement;
  private readonly confirmEnd: HTMLElement;
  /** Pause menu "End run" (hidden on tier 0). */
  readonly endRunBtn: HTMLButtonElement;
  private readonly settings: HTMLElement;
  private readonly confirm: HTMLElement;
  private readonly soundBtn: HTMLButtonElement;

  constructor(parent: HTMLElement, buildLine: string, h: OverlayHandlers) {
    this.pause = this.card(parent, 'pause-screen', STR.paused);
    const pc = this.pause.firstElementChild as HTMLElement;
    button('menu-btn primary', pc, STR.resume, h.onResume).id = 'btn-resume';
    this.endRunBtn = button('menu-btn danger', pc, STR.endRun, h.onEndRun);
    this.endRunBtn.id = 'btn-end-run';
    button('menu-btn', pc, STR.settings, h.onSettings).id = 'btn-settings';
    el('div', 'build-line', pc, buildLine).id = 'build-line';

    this.settings = this.card(parent, 'settings-screen', STR.settings);
    const sc = this.settings.firstElementChild as HTMLElement;
    this.soundBtn = button('menu-btn', sc, STR.sound(true), h.onSound);
    this.soundBtn.id = 'btn-sound';
    button('menu-btn danger', sc, STR.resetProgress, h.onReset).id = 'btn-reset';
    button('menu-btn', sc, STR.back, h.onBack).id = 'btn-back';

    this.confirm = this.card(parent, 'confirm-screen', '');
    const cc = this.confirm.firstElementChild as HTMLElement;
    el('p', 'confirm-text', cc, STR.confirmReset);
    const row = el('div', 'btn-row', cc);
    button('menu-btn', row, STR.cancel, h.onCancelReset).id = 'btn-cancel';
    button('menu-btn danger', row, STR.delete, h.onDelete).id = 'btn-delete';

    this.confirmEnd = this.card(parent, 'confirm-end-screen', '');
    const ec = this.confirmEnd.firstElementChild as HTMLElement;
    el('p', 'confirm-text', ec, STR.confirmEndRun);
    const erow = el('div', 'btn-row', ec);
    button('menu-btn', erow, STR.cancel, h.onCancelEnd).id = 'btn-cancel-end';
    button('menu-btn danger', erow, STR.endRun, h.onConfirmEnd).id = 'btn-confirm-end';
  }

  /** End run exists only on tiers ≥ 1 (the tutorial cannot be ended). */
  setEndRunVisible(on: boolean): void {
    if (this.endRunBtn.hidden === on) this.endRunBtn.hidden = !on;
  }

  private card(parent: HTMLElement, id: string, title: string): HTMLElement {
    const screen = el('div', 'screen overlay', parent);
    screen.id = id;
    screen.hidden = true;
    const card = el('div', 'card', screen);
    if (title) el('h2', 'card-title', card, title);
    return screen;
  }

  /** Label of the Sound toggle. */
  setSound(on: boolean): void {
    const t = STR.sound(on);
    if (this.soundBtn.textContent !== t) this.soundBtn.textContent = t;
    this.soundBtn.setAttribute('aria-pressed', String(on));
  }

  show(screen: Screen): void {
    this.pause.hidden = screen !== 'pause';
    this.settings.hidden = screen !== 'settings';
    this.confirm.hidden = screen !== 'confirm-reset';
    this.confirmEnd.hidden = screen !== 'confirm-end';
  }
}
