import { TREE_NODES, type TreeNodeId } from '../config/balance';
import { formatNumber } from '../game/format';
import type { NodeState } from '../game/tree';
import { STR } from '../text/strings';
import { button, el, setText, show } from './dom';
import { levelShort } from './runText';
import { nodeEffect, type TreeTextView } from './treeText';

/** What the tree screen reads from the game (Game satisfies it). */
export interface TreeScreenView extends TreeTextView {
  /** Skill points: pay the tree (phase 3b). */
  readonly skillPoints: number;
  readonly tier: number;
  nodeState(id: string): NodeState;
  nodeCost(id: string): number;
}

/**
 * Grid position of each node: column 0–3 (left to right), row 0–4 (bottom to
 * top). Spec phase 2c "Tree layout" (its columns 1–4 are 0–3 here; the root
 * sits at the bottom centre, between columns 1 and 2).
 */
export const NODE_POS: Record<TreeNodeId, { col: number; row: number }> = {
  root: { col: 1.5, row: 0 },
  power: { col: 0, row: 1 },
  toughness: { col: 1, row: 1 },
  speed: { col: 2, row: 1 },
  coinValue: { col: 3, row: 1 },
  heavyUnlock: { col: 0, row: 2 },
  bombUnlock: { col: 1, row: 2 },
  bulk: { col: 3, row: 2 },
  heavyImpact: { col: 0, row: 3 },
  blastPower: { col: 1, row: 3 },
  recharge: { col: 2, row: 3 },
  extraBall: { col: 3, row: 3 },
  blastRadius: { col: 1, row: 4 },
};

const COLS = 4;
const COL_W = 86;
const ROW_H = 100;
const NODE_W = 80;
const NODE_H = 80;
const PAD = 12;
const ROWS = 5;
const AREA_W = COL_W * COLS;
const AREA_H = PAD * 2 + (ROWS - 1) * ROW_H + NODE_H;

function nodeCenter(id: TreeNodeId): { x: number; y: number } {
  const p = NODE_POS[id];
  return { x: COL_W * p.col + COL_W / 2, y: AREA_H - PAD - NODE_H / 2 - p.row * ROW_H };
}

interface NodeView {
  id: TreeNodeId;
  root: HTMLButtonElement;
  level: HTMLElement;
  cost: HTMLElement;
  needs: HTMLElement;
  line: SVGLineElement | null;
  lastState: NodeState | null;
  lastLevel: number;
  lastCost: number;
}

/**
 * Full-screen skill tree (HTML), open only between runs; nodes are paid
 * from skill points (phase 3b). The header shows the points, the bottom a big "Play Level L - Tier T"
 * button that starts the next run. Nodes
 * show name, level and cost with state classes; tapping one opens the bottom
 * panel with the effect line and the Buy button, which stays open after
 * buying. Only touches the DOM when something shown changed.
 */
export class TreeScreen {
  readonly root: HTMLElement;
  private readonly bankText: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;
  /** "Play Level L - Tier T" (starts the next run). */
  readonly playBtn: HTMLButtonElement;
  private readonly nodes: NodeView[] = [];
  private readonly panel: HTMLElement;
  private readonly panelName: HTMLElement;
  private readonly panelEffect: HTMLElement;
  private readonly panelCost: HTMLElement;
  private readonly buyBtn: HTMLButtonElement;
  private selected: NodeView | null = null;
  private lastBank = -1;
  private lastTier = -1;
  /** What the panel text was written for; rewritten when any of these change. */
  private panelNode: NodeView | null = null;
  private panelLevel = -1;
  private panelBank = -1;
  private panelHeavy = false;
  private lastBuyEnabled: boolean | null = null;

  constructor(
    parent: HTMLElement,
    private readonly game: TreeScreenView,
    private readonly handlers: { onClose(): void; onBuy(id: TreeNodeId): void; onPlay(): void; onNode?(): void },
  ) {
    this.root = el('div', 'screen tree-screen', parent);
    this.root.id = 'tree-screen';
    this.root.hidden = true;

    const header = el('div', 'tree-header', this.root);
    const coins = el('div', 'coins tree-coins', header);
    el('span', 'point-icon', coins);
    this.bankText = el('span', 'coins-text points-text', coins, STR.pointsLine('0'));
    this.bankText.id = 'tree-coins';
    el('div', 'tree-title', header, STR.treeTitle);
    const close = button('icon-btn close-btn', header, '', handlers.onClose);
    this.closeBtn = close;
    close.id = 'tree-close';
    close.setAttribute('aria-label', STR.close);
    close.innerHTML =
      '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 5L19 19M19 5L5 19" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';

    const scroller = el('div', 'tree-scroll', this.root);
    scroller.id = 'tree-scroll';
    const area = el('div', 'tree-area', scroller);
    area.style.width = `${AREA_W}px`;
    area.style.height = `${AREA_H}px`;

    const svgNs = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNs, 'svg');
    svg.setAttribute('class', 'tree-lines');
    svg.setAttribute('width', String(AREA_W));
    svg.setAttribute('height', String(AREA_H));
    area.appendChild(svg);

    for (const def of TREE_NODES) {
      const id = def.id;
      let line: SVGLineElement | null = null;
      if (def.parent !== null) {
        const a = nodeCenter(def.parent);
        const b = nodeCenter(id);
        line = document.createElementNS(svgNs, 'line');
        // Edge to edge (parent's top to child's bottom), so lines never show through translucent locked nodes.
        line.setAttribute('x1', String(a.x));
        line.setAttribute('y1', String(a.y - NODE_H / 2));
        line.setAttribute('x2', String(b.x));
        line.setAttribute('y2', String(b.y + NODE_H / 2));
        line.dataset.line = id;
        svg.appendChild(line);
      }
      const c = nodeCenter(id);
      const b = button('node', area, '', () => {
        this.handlers.onNode?.();
        this.select(view);
      });
      b.dataset.node = id;
      b.addEventListener('animationend', (e) => {
        if (e.animationName.startsWith('node-bought')) b.classList.remove('bought-a', 'bought-b');
      });
      b.style.left = `${c.x - NODE_W / 2}px`;
      b.style.top = `${c.y - NODE_H / 2}px`;
      b.style.width = `${NODE_W}px`;
      b.style.height = `${NODE_H}px`;
      el('span', 'node-name', b, STR.nodeNames[id]);
      const level = el('span', 'node-level', b);
      const cost = el('span', 'node-cost', b);
      const needs = el('span', 'node-needs', b, def.parent ? STR.needs(STR.nodeNames[def.parent]) : '');
      el('span', 'node-lock', b);
      const view: NodeView = { id, root: b, level, cost, needs, line, lastState: null, lastLevel: -1, lastCost: -2 };
      this.nodes.push(view);
    }

    this.panel = el('div', 'tree-panel', this.root);
    this.panel.id = 'tree-panel';
    const text = el('div', 'panel-text', this.panel);
    this.panelName = el('div', 'panel-name', text);
    this.panelEffect = el('div', 'panel-effect', text, STR.tapANode);
    this.panelEffect.id = 'panel-effect';
    this.panelCost = el('div', 'panel-cost', text);
    this.buyBtn = button('buy-btn', this.panel, STR.buy, () => {
      if (this.selected) this.handlers.onBuy(this.selected.id);
    });
    this.buyBtn.id = 'tree-buy';
    this.buyBtn.hidden = true;

    const foot = el('div', 'tree-foot', this.root);
    this.playBtn = button('play-btn', foot, STR.playTier(levelShort(0)), handlers.onPlay);
    this.playBtn.id = 'tree-play';
  }

  /** Puts an element (the temporary test button) into the footer, right of Play. */
  adoptIntoFoot(e: HTMLElement): void {
    if (e.parentElement !== this.playBtn.parentElement) this.playBtn.after(e);
  }

  /** The close button goes back to the run summary; hidden when there is none (after a reload). */
  setCloseVisible(on: boolean): void {
    show(this.closeBtn, on);
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  open(): void {
    this.root.hidden = false;
    this.update();
  }

  close(): void {
    this.root.hidden = true;
  }

  private select(view: NodeView): void {
    if (this.selected) this.selected.root.classList.remove('picked');
    this.selected = view;
    view.root.classList.add('picked');
    this.panelNode = null;
    this.lastBuyEnabled = null;
    this.buyBtn.hidden = false;
    this.update();
  }

  /** Call every frame while open (the test button can change the coins). */
  update(): void {
    const game = this.game;
    const bank = game.skillPoints;
    if (bank !== this.lastBank) {
      this.lastBank = bank;
      setText(this.bankText, STR.pointsLine(formatNumber(bank)));
    }
    if (game.tier !== this.lastTier) {
      this.lastTier = game.tier;
      // Only breaks after "Play" when it does not fit one line ("Play" / "Level 12 - Tier 3").
      setText(this.playBtn, STR.playTier(levelShort(game.tier).replace(/ /g, '\u00a0')));
    }

    for (const v of this.nodes) {
      const state = game.nodeState(v.id);
      const level = game.nodeLevel(v.id);
      const cost = game.nodeCost(v.id);
      if (state !== v.lastState) {
        const r = v.root;
        r.classList.toggle('locked', state === 'locked');
        r.classList.toggle('affordable', state === 'affordable');
        r.classList.toggle('unaffordable', state === 'unaffordable');
        r.classList.toggle('maxed', state === 'maxed');
        r.classList.toggle('root', state === 'owned-root');
        r.dataset.state = state;
        show(v.needs, state === 'locked');
        if (v.line) v.line.classList.toggle('open', state !== 'locked');
        v.lastState = state;
      }
      if (level !== v.lastLevel || cost !== v.lastCost) {
        const maxed = state === 'maxed';
        setText(v.level, maxed ? STR.max : STR.level(level));
        setText(v.cost, state === 'owned-root' ? STR.owned : maxed || cost < 0 ? '' : formatNumber(cost));
        v.lastLevel = level;
        v.lastCost = cost;
      }
    }

    const sel = this.selected;
    if (sel) {
      const state = sel.lastState;
      const level = game.nodeLevel(sel.id);
      if (sel !== this.panelNode || level !== this.panelLevel || bank !== this.panelBank || game.heavyUnlocked !== this.panelHeavy) {
        this.panelNode = sel;
        this.panelLevel = level;
        this.panelBank = bank;
        this.panelHeavy = game.heavyUnlocked;
        setText(this.panelName, STR.nodeNames[sel.id]);
        setText(this.panelEffect, nodeEffect(game, sel.id));
        const cost = game.nodeCost(sel.id);
        setText(
          this.panelCost,
          state === 'owned-root' ? STR.owned : state === 'maxed' || cost < 0 ? STR.max : STR.cost(formatNumber(cost)),
        );
      }
      const enabled = state === 'affordable';
      if (enabled !== this.lastBuyEnabled) {
        this.lastBuyEnabled = enabled;
        this.buyBtn.disabled = !enabled;
      }
    }
  }

  /**
   * Purchase animation (phase 3): the node pops with a flash and a ring. Two
   * alternating classes restart the CSS animation without forcing a layout.
   */
  flashBought(id: TreeNodeId): void {
    const v = this.nodes.find((n) => n.id === id);
    if (!v) return;
    const r = v.root;
    const a = r.classList.contains('bought-a');
    r.classList.remove('bought-a', 'bought-b');
    r.classList.add(a ? 'bought-b' : 'bought-a');
  }

  /** Back to the initial look (after Reset progress). */
  resetView(): void {
    if (this.selected) this.selected.root.classList.remove('picked');
    this.selected = null;
    this.panelNode = null;
    this.lastBuyEnabled = null;
    setText(this.panelName, '');
    setText(this.panelEffect, STR.tapANode);
    setText(this.panelCost, '');
    this.buyBtn.hidden = true;
    for (const v of this.nodes) {
      v.root.classList.remove('bought-a', 'bought-b');
      v.lastState = null;
      v.lastLevel = -1;
      v.lastCost = -2;
    }
    this.lastBank = -1;
    this.lastTier = -1;
  }
}
