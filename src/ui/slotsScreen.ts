import { formatNumber } from '../game/format';
import type { SlotFacts } from '../game/meta';
import { MENU_STR } from '../text/menu';
import { button, el, setText, show } from './dom';

export interface SlotsHandlers {
  /** Continue (used slot) or New game (empty slot) on slot n (1-based). */
  onPlay(n: number): void;
  onDelete(n: number): void;
  onBack(): void;
  onConfirmDelete(n: number): void;
  onCancelDelete(): void;
}

/** What one slot row shows: its place ("Level 2 - Panda - Tier 1"), or null for an empty slot. */
export interface SlotRow {
  facts: SlotFacts | null;
  place: string;
}

interface RowEls {
  root: HTMLElement;
  place: HTMLElement;
  sub: HTMLElement;
  play: HTMLButtonElement;
  del: HTMLButtonElement;
}

/** The Play screen (phase 4f §3): three save slots with Continue / New game and Delete, and the delete confirmation. */
export class SlotsScreen {
  readonly root: HTMLElement;
  private readonly confirm: HTMLElement;
  private readonly confirmText: HTMLElement;
  private readonly rows: RowEls[] = [];
  private pending = 0;

  constructor(parent: HTMLElement, count: number, h: SlotsHandlers) {
    this.root = el('div', 'screen overlay menu-sub', parent);
    this.root.id = 'slots-screen';
    this.root.hidden = true;
    const card = el('div', 'card slots-card', this.root);
    el('h2', 'card-title', card, MENU_STR.slotsTitle);
    for (let n = 1; n <= count; n++) {
      const root = el('div', 'slot-row', card);
      root.id = `slot-${n}`;
      const info = el('div', 'slot-info', root);
      el('div', 'slot-name', info, MENU_STR.slotName(n));
      const place = el('div', 'slot-place', info);
      place.id = `slot-${n}-place`;
      const sub = el('div', 'slot-sub', info);
      sub.id = `slot-${n}-sub`;
      const btns = el('div', 'slot-btns', root);
      const play = button('menu-btn primary slot-play', btns, MENU_STR.newGame, () => h.onPlay(n));
      play.id = `slot-${n}-play`;
      const del = button('menu-btn danger slot-delete', btns, MENU_STR.deleteSlot, () => h.onDelete(n));
      del.id = `slot-${n}-delete`;
      this.rows.push({ root, place, sub, play, del });
    }
    button('menu-btn', card, MENU_STR.back, h.onBack).id = 'slots-back';

    this.confirm = el('div', 'screen overlay menu-sub', parent);
    this.confirm.id = 'confirm-slot-screen';
    this.confirm.hidden = true;
    const cc = el('div', 'card', this.confirm);
    this.confirmText = el('p', 'confirm-text', cc);
    this.confirmText.id = 'confirm-slot-text';
    const row = el('div', 'btn-row', cc);
    button('menu-btn', row, MENU_STR.cancel, h.onCancelDelete).id = 'confirm-slot-cancel';
    button('menu-btn danger', row, MENU_STR.deleteSlot, () => h.onConfirmDelete(this.pending)).id = 'confirm-slot-delete';
  }

  /** Fills the rows (index 0 = slot 1). */
  fill(rows: readonly SlotRow[]): void {
    for (let i = 0; i < this.rows.length; i++) {
      const r = this.rows[i]!;
      const row = rows[i];
      const f = row?.facts ?? null;
      r.root.classList.toggle('empty', f === null);
      setText(r.place, f ? row!.place : MENU_STR.slotEmpty);
      setText(r.sub, f ? `${MENU_STR.slotPoints(formatNumber(f.skillPoints))}${f.inRun ? ` · ${MENU_STR.slotInRun}` : ''}` : MENU_STR.slotEmptyHint);
      setText(r.play, f ? MENU_STR.continueGame : MENU_STR.newGame);
      show(r.del, f !== null);
    }
  }

  show(on: boolean): void {
    this.root.hidden = !on;
  }

  /** The delete confirmation for slot n (shown instead of the list), or hidden with n = 0. */
  showConfirm(n: number): void {
    this.pending = n;
    if (n > 0) setText(this.confirmText, MENU_STR.confirmDeleteSlot(n));
    this.confirm.hidden = n === 0;
  }
}
