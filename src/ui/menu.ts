import { MENU_STR } from '../text/menu';
import { button, el, setText, show } from './dom';

export interface MainMenuHandlers {
  onPlay(): void;
  onAchievements(): void;
  onSkins(): void;
  onGallery(): void;
  onDaily(): void;
  onSettings(): void;
}

/** The main menu (phase 4f §2): title and six buttons on an opaque screen (the game is paused and not drawn). */
export class MainMenu {
  readonly root: HTMLElement;
  readonly playBtn: HTMLButtonElement;
  private readonly badge: HTMLElement;

  constructor(parent: HTMLElement, h: MainMenuHandlers) {
    this.root = el('div', 'screen menu-screen', parent);
    this.root.id = 'menu-screen';
    this.root.hidden = true;
    const wrap = el('div', 'menu-wrap', this.root);
    const title = el('h1', 'menu-title', wrap);
    title.setAttribute('aria-label', MENU_STR.gameTitle);
    const [w1, w2] = MENU_STR.gameTitle.split(' ');
    el('span', 'menu-title-a', title, w1);
    el('span', 'menu-title-b', title, w2 ?? '');
    el('div', 'menu-ball', wrap).setAttribute('aria-hidden', 'true');
    const list = el('div', 'menu-list', wrap);
    this.playBtn = button('menu-btn primary menu-play', list, MENU_STR.play, h.onPlay);
    this.playBtn.id = 'menu-play';
    button('menu-btn', list, MENU_STR.achievements, h.onAchievements).id = 'menu-achievements';
    const skins = button('menu-btn', list, MENU_STR.skins, h.onSkins);
    skins.id = 'menu-skins';
    this.badge = el('span', 'menu-badge', skins);
    this.badge.id = 'menu-skins-badge';
    this.badge.hidden = true;
    button('menu-btn', list, MENU_STR.gallery, h.onGallery).id = 'menu-gallery';
    button('menu-btn', list, MENU_STR.dailyRewards, h.onDaily).id = 'menu-daily';
    button('menu-btn', list, MENU_STR.settings, h.onSettings).id = 'menu-settings';
  }

  /** Unopened boxes on the Skins button (0 hides the badge). */
  setBadge(n: number): void {
    show(this.badge, n > 0);
    if (n > 0) setText(this.badge, n > 99 ? '99+' : String(n));
  }

  show(on: boolean): void {
    this.root.hidden = !on;
  }
}

/** A "Coming soon" card (Achievements, Daily rewards) with a Back button. */
export class ComingSoon {
  readonly root: HTMLElement;
  private readonly title: HTMLElement;
  private readonly text: HTMLElement;

  constructor(parent: HTMLElement, onBack: () => void) {
    this.root = el('div', 'screen overlay menu-sub', parent);
    this.root.id = 'soon-screen';
    this.root.hidden = true;
    const card = el('div', 'card', this.root);
    this.title = el('h2', 'card-title', card);
    this.title.id = 'soon-title';
    el('div', 'soon-badge', card, MENU_STR.comingSoon);
    this.text = el('p', 'soon-text', card);
    button('menu-btn', card, MENU_STR.back, onBack).id = 'soon-back';
  }

  open(title: string, text: string): void {
    setText(this.title, title);
    setText(this.text, text);
    this.root.hidden = false;
  }

  close(): void {
    this.root.hidden = true;
  }
}
