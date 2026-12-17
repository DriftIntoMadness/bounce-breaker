import { STR } from '../text/strings';
import { button, el } from './dom';

export type Screen = 'game' | 'tree' | 'pause' | 'settings' | 'confirm-reset';

export interface OverlayHandlers {
  onResume(): void;
  onSettings(): void;
  onBack(): void;
  onReset(): void;
  onCancelReset(): void;
  onDelete(): void;
  onSound(): void;
}

/** Pause, Settings and the reset confirmation: HTML cards over a dimmed screen. */
export class Overlays {
  private readonly pause: HTMLElement;
  private readonly settings: HTMLElement;
  private readonly confirm: HTMLElement;
  private readonly soundBtn: HTMLButtonElement;

  constructor(parent: HTMLElement, buildLine: string, h: OverlayHandlers) {
    this.pause = this.card(parent, 'pause-screen', STR.paused);
    const pc = this.pause.firstElementChild as HTMLElement;
    button('menu-btn primary', pc, STR.resume, h.onResume).id = 'btn-resume';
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
  }
}
