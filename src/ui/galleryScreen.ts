import type { PictureDef } from '../levels/types';
import { MENU_STR } from '../text/menu';
import { STR } from '../text/strings';
import { button, el, setText } from './dom';

/** Paints a picture 1 canvas pixel per cell (CSS scales it up with crisp pixels); empty cells stay clear. */
export function paintPicture(canvas: HTMLCanvasElement, def: PictureDef): void {
  const h = def.rows.length;
  const w = def.rows[0]?.length ?? 0;
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  if (!g) return;
  g.clearRect(0, 0, w, h);
  for (let y = 0; y < h; y++) {
    const row = def.rows[y]!;
    for (let x = 0; x < w; x++) {
      const p = def.palette[row[x]!];
      if (!p) continue;
      g.fillStyle = p.color;
      g.fillRect(x, y, 1, 1);
    }
  }
}

interface Item {
  id: string;
  root: HTMLButtonElement;
}

/**
 * The Gallery (phase 4f §5): every picture beaten in any slot (Tier 3 cleared; the tutorial heart once
 * cleared), in level order, with its name; tap one to see it big.
 */
export class GalleryScreen {
  readonly root: HTMLElement;
  private readonly count: HTMLElement;
  private readonly empty: HTMLElement;
  private readonly items: Item[] = [];
  private readonly viewer: HTMLElement;
  private readonly viewCanvas: HTMLCanvasElement;
  private readonly viewName: HTMLElement;

  /** `pictures` in level order (src/levels LEVELS). */
  constructor(parent: HTMLElement, pictures: readonly PictureDef[], onBack: () => void) {
    this.root = el('div', 'screen overlay menu-sub', parent);
    this.root.id = 'gallery-screen';
    this.root.hidden = true;
    const card = el('div', 'card gallery-card', this.root);
    el('h2', 'card-title', card, MENU_STR.galleryTitle);
    this.count = el('div', 'skins-count', card);
    this.count.id = 'gallery-count';
    const grid = el('div', 'gallery-grid', card);
    grid.id = 'gallery-grid';
    for (const def of pictures) {
      const root = button('gallery-item', grid, '', () => this.view(def));
      root.id = `gallery-${def.id}`;
      root.hidden = true;
      const frame = el('div', 'gallery-frame', root);
      paintPicture(el('canvas', 'gallery-pic', frame), def);
      el('div', 'gallery-name', root, STR.mapName(def.id));
      this.items.push({ id: def.id, root });
    }
    this.empty = el('p', 'soon-text gallery-empty', card, MENU_STR.galleryEmpty);
    this.empty.id = 'gallery-empty';
    el('p', 'soon-text', card, MENU_STR.galleryHint);
    button('menu-btn', card, MENU_STR.back, onBack).id = 'gallery-back';

    this.viewer = el('div', 'screen overlay menu-sub gallery-viewer', parent);
    this.viewer.id = 'gallery-viewer';
    this.viewer.hidden = true;
    const vc = el('div', 'gallery-view-wrap', this.viewer);
    this.viewName = el('h2', 'card-title', vc);
    this.viewName.id = 'gallery-view-name';
    this.viewCanvas = el('canvas', 'gallery-view-pic', vc);
    button('menu-btn', vc, MENU_STR.close, () => this.closeView()).id = 'gallery-view-close';
  }

  /** Shows the pictures whose ids are in `beaten`. */
  open(beaten: readonly string[]): void {
    let n = 0;
    for (const it of this.items) {
      const on = beaten.includes(it.id);
      it.root.hidden = !on;
      if (on) n++;
    }
    setText(this.count, MENU_STR.galleryCount(n, this.items.length));
    this.empty.hidden = n > 0;
    this.closeView();
    this.root.hidden = false;
  }

  close(): void {
    this.root.hidden = true;
    this.closeView();
  }

  get viewing(): boolean {
    return !this.viewer.hidden;
  }

  private view(def: PictureDef): void {
    paintPicture(this.viewCanvas, def);
    setText(this.viewName, STR.mapName(def.id));
    this.viewer.hidden = false;
  }

  private closeView(): void {
    this.viewer.hidden = true;
  }
}
