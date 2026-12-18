import { BALL_CLASSES, type BallClassKey, RARITIES, type Rarity } from '../config/balance';
import { BUYABLE_CLASSES } from '../game/economy';
import { nodeIndex, nodeMinLevel } from '../game/tree';
import { STR } from '../text/strings';
import { button, el, setText } from './dom';
import { RARITY_COLORS } from './fx/spawnReveal';
import { formatPct } from './treeText';

/** What the odds panel reads from the game (Game satisfies it). */
export interface OddsView {
  /** Spawn chance per class id (sums to 1). */
  readonly spawnChance: ArrayLike<number>;
  /** Highest level reached ("Reach Level N"). */
  readonly levelNumber: number;
  isClassUnlocked(key: BallClassKey): boolean;
}

export interface OddsRow {
  key: BallClassKey;
  rarity: Rarity;
  unlocked: boolean;
  /** Ball name, or "?" while locked. */
  name: string;
  rarityName: string;
  color: string;
  /** "72.5%" when unlocked; "Reach Level N" or "Unlock in the tree" while locked. */
  chance: string;
  /** Chance 0..1 (0 while locked). */
  frac: number;
}

/** Level that opens a class's Unlock node (0: none). */
function unlockLevel(key: BallClassKey): number {
  const node = BALL_CLASSES.find((c) => c.key === key)?.unlockNode;
  if (!node) return 0;
  const i = nodeIndex(node);
  return i < 0 ? 0 : nodeMinLevel(i);
}

/** Buyable classes in panel order: common first up to legendary, table order within a rarity. */
export const ODDS_ORDER: readonly number[] = [...BUYABLE_CLASSES].sort(
  (a, b) => RARITIES.indexOf(BALL_CLASSES[a]!.rarity) - RARITIES.indexOf(BALL_CLASSES[b]!.rarity) || unlockLevel(BALL_CLASSES[a]!.key) - unlockLevel(BALL_CLASSES[b]!.key) || a - b,
);

/** The panel rows (allocates: only when the panel opens). */
export function oddsRows(v: OddsView): OddsRow[] {
  return ODDS_ORDER.map((c) => {
    const def = BALL_CLASSES[c]!;
    const unlocked = v.isClassUnlocked(def.key);
    const frac = unlocked ? v.spawnChance[c]! : 0;
    const need = unlockLevel(def.key);
    return {
      key: def.key,
      rarity: def.rarity,
      unlocked,
      name: unlocked ? STR.classNames[def.key] : STR.oddsUnknown,
      rarityName: STR.rarityNames[def.rarity],
      color: RARITY_COLORS[def.rarity],
      chance: unlocked ? STR.effects.pct(formatPct(frac)) : need > v.levelNumber ? STR.reachLevel(need) : STR.oddsInTree,
      frac,
    };
  });
}

interface RowEls {
  root: HTMLElement;
  dot: HTMLElement;
  name: HTMLElement;
  rarity: HTMLElement;
  chance: HTMLElement;
}

/**
 * Odds panel (phase 4c §7): a card over the dimmed run (the game pauses while it is open, like the pause
 * menu) listing every ball Summon can roll with its rarity colour, name, rarity word and current chance.
 * Close (or a tap on the dimmed backdrop) returns to play.
 */
export class OddsPanel {
  readonly root: HTMLElement;
  readonly closeBtn: HTMLButtonElement;
  private readonly rows: RowEls[] = [];
  /** The rows as last shown (tests, debug API). */
  shown: OddsRow[] = [];

  constructor(parent: HTMLElement, onClose: () => void) {
    this.root = el('div', 'screen overlay', parent);
    this.root.id = 'odds-screen';
    this.root.hidden = true;
    this.root.addEventListener('click', (e) => {
      if (e.target === this.root) onClose();
    });
    const card = el('div', 'card odds-card', this.root);
    el('h2', 'card-title', card, STR.oddsTitle);
    el('p', 'odds-sub', card, STR.oddsSub);
    const list = el('div', 'odds-list', card);
    list.id = 'odds-list';
    for (const c of ODDS_ORDER) {
      const root = el('div', 'odds-row', list);
      root.dataset.cls = BALL_CLASSES[c]!.key;
      const dot = el('span', 'odds-dot', root);
      const name = el('span', 'odds-name', root);
      const chance = el('span', 'odds-chance', root);
      const rarity = el('span', 'odds-rarity', root);
      this.rows.push({ root, dot, name, rarity, chance });
    }
    this.closeBtn = button('menu-btn primary', card, STR.close, onClose);
    this.closeBtn.id = 'btn-odds-close';
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  /** Shows the panel with the game's current odds, or hides it. */
  show(on: boolean, v: OddsView): void {
    if (on) this.fill(v);
    if (this.root.hidden === on) this.root.hidden = !on;
  }

  private fill(v: OddsView): void {
    const rows = oddsRows(v);
    this.shown = rows;
    for (let k = 0; k < rows.length; k++) {
      const r = rows[k]!;
      const e = this.rows[k]!;
      e.root.classList.toggle('locked', !r.unlocked);
      e.root.dataset.rarity = r.rarity;
      e.dot.style.background = r.color;
      e.rarity.style.color = r.color;
      setText(e.name, r.name);
      setText(e.rarity, r.rarityName);
      setText(e.chance, r.chance);
    }
  }
}
