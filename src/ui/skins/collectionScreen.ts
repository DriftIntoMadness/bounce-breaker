/**
 * Skin collection (docs/specs/skins.md §3 + Lead update): one tab per ball
 * class (a class locked in every slot is black with a lock and "Unlock in the
 * skill tree"); a grid of the class's Default, box skins and achievement
 * skins. Owned: animated preview, tap to equip (equipped marked). Not owned: a
 * dark silhouette in its rarity colour; achievement skins show their
 * achievement and progress. Counts per class and in total, "Open box (N)"
 * and the shards line.
 */
import { ACHIEVEMENTS, SHARDS_PER_BOX, SKIN_CLASSES, type SkinClassKey } from '../../config/skins';
import type { SkinAccount } from '../../game/skinAccount';
import { classId } from '../../skins/body';
import { RARITY_COLOR } from '../../skins/catalog';
import { STR } from '../../text/strings';
import { SKINS_STR } from '../../text/skinsUi';
import { skinText } from '../../text/skins';
import { button, el, setText } from '../dom';
import { ballLook } from '../fx/ballLooks';
import { drawBallIcon } from '../skinsScreen';
import { drawBody, SkinPreview } from './preview';
import { achievementName, countText, collectionGrid, gridCount, skinName, totalCount, type GridItem } from './skinsModel';

export interface CollectionDeps {
  account(): SkinAccount;
  /** A waiting box may be opened now. */
  canOpen(): boolean;
  /** The example skins are in the catalogue (debug). */
  readonly examples: boolean;
  /** Class unlocked in any save slot. */
  isUnlocked(cls: SkinClassKey): boolean;
  equip(cls: SkinClassKey, id: string): void;
  /** Opens the box overlay over this screen; `done` when it closes. */
  openBox(done: () => void): void;
  click(): void;
}

/** CSS size of a preview cell's picture. */
const CELL_W = 84;
const CELL_H = 64;

export class CollectionScreen {
  readonly root: HTMLElement;
  /** Class tab on screen. */
  cls: SkinClassKey = 'basic';
  private readonly tabs = new Map<SkinClassKey, { btn: HTMLButtonElement; icon: HTMLCanvasElement; locked: boolean | null }>();
  private readonly total: HTMLElement;
  private readonly count: HTMLElement;
  private readonly lockNote: HTMLElement;
  private readonly grid: HTMLElement;
  private readonly openBtn: HTMLButtonElement;
  private readonly shards: HTMLElement;
  private readonly hint: HTMLElement;
  private previews: SkinPreview[] = [];
  private onClose: (() => void) | null = null;
  private raf = 0;
  private last = -1;
  /** Items of the tab on screen (tests). */
  items: GridItem[] = [];

  constructor(
    parent: HTMLElement,
    private readonly deps: CollectionDeps,
  ) {
    this.root = el('div', 'screen overlay skins-overlay collection-screen', parent);
    this.root.id = 'collection-screen';
    this.root.hidden = true;
    const card = el('div', 'card collection-card', this.root);
    const head = el('div', 'collection-head', card);
    el('h2', 'card-title', head, SKINS_STR.collectionTitle);
    this.total = el('div', 'collection-total', head);
    this.total.id = 'collection-total';
    const tabs = el('div', 'collection-tabs', card);
    for (const c of SKIN_CLASSES) {
      const btn = button('collection-tab', tabs, '', () => {
        this.deps.click();
        this.select(c);
      });
      btn.id = `collection-tab-${c}`;
      btn.dataset.cls = c;
      btn.setAttribute('aria-label', STR.classNames[c]);
      const icon = el('canvas', 'collection-tab-icon', btn);
      this.tabs.set(c, { btn, icon, locked: null });
    }
    const sub = el('div', 'collection-sub', card);
    this.count = el('div', 'collection-count', sub);
    this.count.id = 'collection-count';
    this.shards = el('div', 'collection-shards', sub);
    this.shards.id = 'collection-shards';
    this.lockNote = el('div', 'collection-lock', card);
    this.lockNote.id = 'collection-lock';
    el('div', 'collection-lock-title', this.lockNote, SKINS_STR.lockedClass);
    el('div', 'collection-lock-sub', this.lockNote, SKINS_STR.lockedClassSub);
    this.grid = el('div', 'collection-grid', card);
    this.grid.id = 'collection-grid';
    this.hint = el('div', 'collection-hint', card, SKINS_STR.tapToEquip);
    const row = el('div', 'btn-row', card);
    this.openBtn = button('menu-btn primary', row, '', () => {
      this.deps.click();
      this.stopLoop();
      this.deps.openBox(() => {
        this.refresh();
        this.startLoop();
      });
    });
    this.openBtn.id = 'collection-open-box';
    const back = button('menu-btn', row, SKINS_STR.back, () => {
      this.deps.click();
      this.close();
    });
    back.id = 'collection-back';
  }

  get visible(): boolean {
    return !this.root.hidden;
  }

  /** Top edge of the skins grid (CSS px from the viewport top; a toast goes over the grid, not the class tabs). */
  gridTop(): number {
    return this.grid.getBoundingClientRect().top;
  }

  open(cls: SkinClassKey, onClose: () => void): void {
    this.onClose = onClose;
    this.root.hidden = false;
    this.select(cls);
    this.startLoop();
  }

  close(): void {
    if (this.root.hidden) return;
    this.root.hidden = true;
    this.stopLoop();
    this.previews = [];
    this.grid.replaceChildren();
    const cb = this.onClose;
    this.onClose = null;
    cb?.();
  }

  select(cls: SkinClassKey): void {
    this.cls = cls;
    this.refresh();
  }

  /** Rebuilds the tab on screen (after an equip, a box or a tab change). */
  refresh(): void {
    const acc = this.deps.account();
    const ex = this.deps.examples;
    for (const [c, t] of this.tabs) {
      const locked = !this.deps.isUnlocked(c);
      if (t.locked !== locked) {
        drawBallIcon(t.icon, ballLook(classId(c)), locked);
        t.locked = locked;
      }
      t.btn.classList.toggle('locked', locked);
      t.btn.classList.toggle('on', c === this.cls);
    }
    const tot = totalCount(acc, ex);
    setText(this.total, SKINS_STR.total(tot.owned, tot.total));
    const locked = !this.deps.isUnlocked(this.cls);
    this.root.dataset.cls = this.cls;
    this.root.dataset.locked = locked ? '1' : '0';
    this.lockNote.hidden = !locked;
    this.hint.hidden = locked;
    const items = collectionGrid(acc, this.cls, ex);
    this.items = items;
    const n = gridCount(items);
    setText(this.count, `${STR.classNames[this.cls]} ${SKINS_STR.classCount(n.owned, n.total)}`);
    setText(this.shards, SKINS_STR.shards(acc.shards, SHARDS_PER_BOX));
    const boxes = acc.boxes;
    this.openBtn.hidden = boxes <= 0;
    const ok = this.deps.canOpen();
    this.openBtn.disabled = !ok;
    setText(this.openBtn, ok ? SKINS_STR.openBox(boxes) : SKINS_STR.comingSoon);
    this.build(items, locked, acc);
  }

  private build(items: readonly GridItem[], locked: boolean, acc: SkinAccount): void {
    this.previews = [];
    this.grid.replaceChildren();
    const d = dpr();
    items.forEach((it, k) => {
      const color = RARITY_COLOR[it.rarity];
      const cell = el('button', 'skin-cell', this.grid);
      cell.type = 'button';
      cell.id = `skin-cell-${it.id === 'default' ? `${this.cls}-default` : it.id}`;
      cell.dataset.skin = it.id;
      cell.dataset.owned = it.owned ? '1' : '0';
      cell.classList.toggle('owned', it.owned);
      cell.classList.toggle('equipped', it.equipped);
      cell.style.setProperty('--rarity', color);
      const pic = el('div', 'skin-cell-pic', cell);
      const canvas = el('canvas', '', pic);
      const text = it.id === 'default' ? skinText(`${this.cls}.default`) : skinText(it.id);
      if (it.owned && it.def) {
        canvas.className = 'skin-cell-anim';
        canvas.width = Math.round(CELL_W * d);
        canvas.height = Math.round(CELL_H * d);
        this.previews.push(new SkinPreview(canvas, it.def, Math.round(26 * d), k + 1));
      } else {
        canvas.className = 'skin-cell-still';
        drawBody(canvas, it.def, true, color);
      }
      const name = el('div', 'skin-cell-name', cell);
      if (it.owned) setText(name, it.kind === 'default' ? (text?.name ?? SKINS_STR.defaultTag) : skinName(it.id, text?.name));
      else if (it.kind === 'achievement') setText(name, achievementName(it.ach));
      else setText(name, SKINS_STR.notOwned);
      const tag = el('div', 'skin-cell-tag', cell);
      if (it.equipped) setText(tag, SKINS_STR.equipped);
      else if (it.kind === 'default') setText(tag, SKINS_STR.defaultTag);
      else if (it.kind === 'achievement') setText(tag, SKINS_STR.achievementTag);
      else setText(tag, STR.rarityNames[it.rarity]);
      if (it.kind === 'achievement' && !it.owned) {
        const a = ACHIEVEMENTS[it.ach]!;
        const have = Math.min(a.threshold, acc.ach.progress(it.ach));
        const bar = el('div', 'skin-cell-bar', cell);
        el('div', 'skin-cell-fill', bar).style.width = `${Math.round((have / a.threshold) * 100)}%`;
        el('div', 'skin-cell-prog', cell, SKINS_STR.progress(countText(have), countText(a.threshold)));
      }
      cell.disabled = locked || !it.owned;
      cell.addEventListener('click', (e) => {
        e.preventDefault();
        if (locked || !it.owned || it.equipped) return;
        this.deps.equip(this.cls, it.id);
        this.refresh();
      });
    });
  }

  private startLoop(): void {
    if (this.raf !== 0 || this.root.hidden) return;
    this.last = -1;
    const tick = (ts: number): void => {
      this.raf = 0;
      if (this.root.hidden) return;
      const dt = this.last < 0 ? 1 / 60 : Math.min(0.05, (ts - this.last) / 1000);
      this.last = ts;
      for (const p of this.previews) p.frame(dt);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.raf !== 0) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }
}

function dpr(): number {
  return typeof window !== 'undefined' && window.devicePixelRatio > 0 ? window.devicePixelRatio : 1;
}
