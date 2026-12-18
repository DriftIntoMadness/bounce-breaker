import { BALL_CLASSES, TREE_NODES, type BallClassKey } from '../config/balance';
import { MENU_STR } from '../text/menu';
import { STR } from '../text/strings';
import { button, el, setText } from './dom';
import { ballLook, type BallLook } from './fx/ballLooks';

/** Ball classes in unlock order (phase 4f §4): Basic, then by the level their Unlock node needs. */
export function classesInUnlockOrder(): { key: BallClassKey; id: number; level: number }[] {
  const out: { key: BallClassKey; id: number; level: number }[] = [];
  for (const c of BALL_CLASSES) {
    if (!c.buyable) continue;
    const node = c.unlockNode === null ? null : TREE_NODES.find((n) => n.id === c.unlockNode);
    out.push({ key: c.key, id: c.id, level: node?.minLevel ?? 0 });
  }
  return out.sort((a, b) => a.level - b.level || a.id - b.id);
}

/** Size of a ball icon in pixel-art cells (drawn 1 px per cell, scaled up by CSS with crisp pixels). */
const ICON = 16;
const LOCKED_FILL = '#0b0912';
const LOCKED_RIM = '#3b3156';
const LOCK_COLOR = '#a99cc9';
const FUSE_SPARK = '#ffe36a';
const EYE_WHITE = '#f4fbff';
/** A 6 × 7 padlock. */
const LOCK_ART = ['.XXXX.', 'X....X', 'X....X', 'XXXXXX', 'XX..XX', 'XX..XX', 'XXXXXX'];

/** Draws a ball class icon (its current look) or, when locked, a black ball with a lock. */
export function drawBallIcon(canvas: HTMLCanvasElement, look: BallLook, locked: boolean): void {
  canvas.width = ICON;
  canvas.height = ICON;
  const g = canvas.getContext('2d');
  if (!g) return;
  g.clearRect(0, 0, ICON, ICON);
  // Radius from the class's drawn size, so a Heavy still looks bigger than a Basic.
  const r = locked ? 7 : 3.4 + 3.6 * Math.min(1, look.diameter / 0.7);
  const c = ICON / 2;
  const fill = locked ? LOCKED_FILL : look.fill;
  const rim = locked ? LOCKED_RIM : look.rim;
  for (let y = 0; y < ICON; y++) {
    for (let x = 0; x < ICON; x++) {
      const d = Math.hypot(x + 0.5 - c, y + 0.5 - c);
      if (d > r) continue;
      g.fillStyle = rim !== null && d > r - 1.2 ? rim : fill;
      g.fillRect(x, y, 1, 1);
    }
  }
  if (locked) {
    g.fillStyle = LOCK_COLOR;
    for (let y = 0; y < LOCK_ART.length; y++) for (let x = 0; x < 6; x++) if (LOCK_ART[y]![x] === 'X') g.fillRect(5 + x, 4 + y, 1, 1);
    return;
  }
  const px = (x: number, y: number, w = 1, h = 1, color = look.accent): void => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  };
  switch (look.detail) {
    case 'core':
      px(7, 7, 2, 2);
      px(6, 7, 1, 2);
      px(9, 7, 1, 2);
      px(7, 6, 2, 1);
      px(7, 9, 2, 1);
      px(10, 3, 2, 2, FUSE_SPARK);
      break;
    case 'flame':
      px(6, 8, 4, 3);
      px(7, 4, 2, 4);
      break;
    case 'split':
      px(7, 3, 2, 10);
      break;
    case 'steel':
      px(5, 5, 2, 2);
      px(9, 9, 1, 1);
      break;
    case 'eye':
      px(6, 6, 4, 4, EYE_WHITE);
      px(7, 7, 2, 2);
      break;
    case 'shine':
      px(5, 5, 2, 1);
      px(5, 6, 1, 1);
      break;
    default:
      break;
  }
}

interface Tile {
  key: BallClassKey;
  root: HTMLButtonElement;
  icon: HTMLCanvasElement;
  name: HTMLElement;
  sub: HTMLElement;
  level: number;
  id: number;
}

/**
 * The Skins screen (phase 4f §4): one tile per ball class. Unlocked (in any save slot): the ball in its
 * current look with its name; not yet: a black ball with a lock. Tapping an unlocked ball opens the skins
 * session's collection when it exists.
 */
export class SkinsScreen {
  readonly root: HTMLElement;
  private readonly tiles: Tile[] = [];
  private readonly count: HTMLElement;
  private readonly note: HTMLElement;
  private readonly drawn = new Map<BallClassKey, boolean>();

  constructor(parent: HTMLElement, h: { onBack(): void; onClass(key: BallClassKey): void }) {
    this.root = el('div', 'screen overlay menu-sub', parent);
    this.root.id = 'skins-screen';
    this.root.hidden = true;
    const card = el('div', 'card skins-card', this.root);
    el('h2', 'card-title', card, MENU_STR.skinsTitle);
    this.count = el('div', 'skins-count', card);
    this.count.id = 'skins-count';
    const grid = el('div', 'skins-grid', card);
    for (const c of classesInUnlockOrder()) {
      const root = button('skin-tile', grid, '', () => h.onClass(c.key));
      root.id = `skin-tile-${c.key}`;
      const icon = el('canvas', 'skin-icon', root);
      const name = el('div', 'skin-name', root);
      const sub = el('div', 'skin-sub', root);
      this.tiles.push({ key: c.key, root, icon, name, sub, level: c.level, id: c.id });
    }
    this.note = el('p', 'soon-text', card);
    this.note.id = 'skins-note';
    button('menu-btn', card, MENU_STR.back, h.onBack).id = 'skins-back';
  }

  /** Fills the tiles: `unlocked` = classes unlocked in any slot; `canOpen` = a collection screen exists. */
  open(unlocked: readonly BallClassKey[], canOpen: boolean): void {
    let n = 0;
    for (const t of this.tiles) {
      const on = unlocked.includes(t.key);
      if (on) n++;
      t.root.classList.toggle('locked', !on);
      t.root.disabled = !on || !canOpen;
      t.root.setAttribute('aria-label', on ? STR.classNames[t.key] : `${MENU_STR.locked} ${STR.classNames[t.key]}`);
      if (this.drawn.get(t.key) !== on) {
        drawBallIcon(t.icon, ballLook(t.id), !on);
        this.drawn.set(t.key, on);
      }
      setText(t.name, on ? STR.classNames[t.key] : MENU_STR.locked);
      setText(t.sub, on ? '' : MENU_STR.unlockAtLevel(t.level));
    }
    setText(this.count, MENU_STR.ballsUnlocked(n, this.tiles.length));
    setText(this.note, canOpen ? MENU_STR.skinsTapHint : MENU_STR.skinsSoon);
    this.root.hidden = false;
  }

  close(): void {
    this.root.hidden = true;
  }
}
