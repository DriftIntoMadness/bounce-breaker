import { BALL_CLASSES, type BallClassKey, TREE_NODES, type TreeNodeDef, type TreeNodeId } from '../config/balance';
import { formatNumber } from '../game/format';
import type { NodeState } from '../game/tree';
import { MENU_STR } from '../text/menu';
import { STR } from '../text/strings';
import { button, el, setText, show } from './dom';
import { levelShort } from './runText';
import { maxBuyCount, nodeEffect, type TreeTextView } from './treeText';

/** What the tree screen reads from the game (Game satisfies it). */
export interface TreeScreenView extends TreeTextView {
  /** Skill points: pay the tree (phase 3b). */
  readonly skillPoints: number;
  readonly tier: number;
  /** Highest level reached (phase 4 "Reach Level N" locks). */
  readonly levelNumber: number;
  nodeState(id: string): NodeState;
  nodeCost(id: string): number;
  /** Buys one level silently (the hold / right-click "buy max" pays all but its last level here). */
  buyNode(id: string): boolean;
}

/** Press-and-hold time that buys as many levels as the points allow (phase 4b §1). */
export const HOLD_MS = 2000;
/** A press that moves farther than this (CSS px) is a scroll: it never buys. */
export const MOVE_CANCEL_PX = 10;

// ------------------------------------------------------------ layout (pure, phase 4)

/** Grid columns of the tree area (fits 360 CSS px). */
export const TREE_COLS = 4;
export const COL_W = 84;
export const NODE_W = 80;
export const NODE_H = 78;
export const ROW_H = 90;
/** Branch header strip above a branch's nodes. */
export const HEADER_H = 24;
/** Header with a second line "from <parent>" (a branch that grows from another branch's node). */
export const HEADER_FROM_H = 38;
/** Gap between branches on one shelf, and between shelves. */
export const SECTION_GAP = 4;
export const SHELF_GAP = 12;
const PAD = 6;

/** Branch key: 'core' | 'economy' | 'bomb' | 'crit' | a ball class key (Heavy, Explosive, ...). */
export type BranchKey = keyof typeof STR.branchNames | BallClassKey;

export interface TreeSectionLayout {
  key: BranchKey;
  title: string;
  /** "↳ Power" when the branch's first node needs a node of another branch (not the root), else ''. */
  from: string;
  /** Panel rect in tree-area px. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Width in grid columns and height in node rows. */
  cols: number;
  rows: number;
}

export interface TreeLayout {
  width: number;
  height: number;
  /** Centre of each node in tree-area px. */
  nodes: Map<TreeNodeId, { x: number; y: number }>;
  /** Section of each node. */
  sectionOf: Map<TreeNodeId, BranchKey>;
  sections: TreeSectionLayout[];
}

const BY_ID = new Map<TreeNodeId, TreeNodeDef>(TREE_NODES.map((n) => [n.id, n]));

/** Ball class whose Unlock node this is, or null. */
function classOfUnlock(id: TreeNodeId): BallClassKey | null {
  for (const c of BALL_CLASSES) if (c.unlockNode === id) return c.key;
  return null;
}

/** A node that starts its own branch (the root, Coin Value, Bomb, Crit Chance, every class Unlock node). */
function branchStart(id: TreeNodeId): BranchKey | null {
  if (id === 'root') return 'core';
  if (id === 'coinValue') return 'economy';
  if (id === 'bombUnlock') return 'bomb';
  if (id === 'critChance') return 'crit';
  return classOfUnlock(id);
}

function branchOf(id: TreeNodeId): BranchKey {
  let cur: TreeNodeDef | undefined = BY_ID.get(id);
  while (cur) {
    const b = branchStart(cur.id);
    if (b !== null) return b;
    cur = cur.parent === null ? undefined : BY_ID.get(cur.parent);
  }
  return 'core';
}

/** Display order of the branches: core, coins, bomb, crit, then the classes by the level that unlocks them. */
function branchOrder(key: BranchKey): number {
  const fixed = ['core', 'economy', 'bomb', 'crit'].indexOf(key);
  if (fixed >= 0) return fixed;
  const c = BALL_CLASSES.find((d) => d.key === key);
  const min = c?.unlockNode ? (BY_ID.get(c.unlockNode)?.minLevel ?? 0) : 0;
  return 10 + min * 100 + (c?.id ?? 0);
}

function branchTitle(key: BranchKey): string {
  return key in STR.branchNames ? STR.branchNames[key as keyof typeof STR.branchNames] : STR.classNames[key as BallClassKey];
}

/** "↳ <parent>" for a branch whose first node grows from another branch's node (not the root). */
function fromLabel(ids: readonly TreeNodeId[]): string {
  const inside = new Set(ids);
  for (const id of ids) {
    const p = BY_ID.get(id)!.parent;
    if (p !== null && p !== 'root' && !inside.has(p)) return STR.branchFrom(STR.nodeNames[p]);
  }
  return '';
}

/**
 * Skill tree layout (phase 4, data-driven from TREE_NODES): every node belongs to a branch
 * (core stats, coins, Bomb, Crit, one per ball class). A branch is drawn top-down as a small tidy
 * tree (leaves take one column each, a parent sits over the middle of its children). Branches are
 * packed left to right on "shelves" of at most TREE_COLS columns, in branch order.
 */
export function computeTreeLayout(): TreeLayout {
  const sectionOf = new Map<TreeNodeId, BranchKey>();
  const members = new Map<BranchKey, TreeNodeId[]>();
  for (const n of TREE_NODES) {
    const b = branchOf(n.id);
    sectionOf.set(n.id, b);
    let list = members.get(b);
    if (!list) members.set(b, (list = []));
    list.push(n.id);
  }
  // Local tidy layout per branch: column (in columns) and row of each node.
  const local = new Map<TreeNodeId, { col: number; row: number }>();
  const dims = new Map<BranchKey, { cols: number; rows: number }>();
  for (const [key, ids] of members) {
    const inside = new Set(ids);
    const kids = (id: TreeNodeId): TreeNodeId[] => ids.filter((c) => BY_ID.get(c)!.parent === id);
    let next = 0;
    let rows = 0;
    const place = (id: TreeNodeId, row: number): number => {
      rows = Math.max(rows, row + 1);
      const ch = kids(id);
      let col: number;
      if (ch.length === 0) col = next++;
      else {
        const cols = ch.map((c) => place(c, row + 1));
        col = (cols[0]! + cols[cols.length - 1]!) / 2;
      }
      local.set(id, { col, row });
      return col;
    };
    for (const id of ids) {
      const p = BY_ID.get(id)!.parent;
      if (p === null || !inside.has(p)) place(id, 0);
    }
    dims.set(key, { cols: Math.max(1, next), rows });
  }
  // Shelves.
  const order = [...members.keys()].sort((a, b) => branchOrder(a) - branchOrder(b));
  const width = TREE_COLS * COL_W + (TREE_COLS - 1) * SECTION_GAP + 2 * PAD;
  const sections: TreeSectionLayout[] = [];
  const nodes = new Map<TreeNodeId, { x: number; y: number }>();
  let y = PAD;
  let shelf: BranchKey[] = [];
  let shelfCols = 0;
  const flush = (): void => {
    if (shelf.length === 0) return;
    const w = shelfCols * COL_W + (shelf.length - 1) * SECTION_GAP;
    let x = (width - w) / 2;
    let h = 0;
    for (const key of shelf) {
      const d = dims.get(key)!;
      const sw = d.cols * COL_W;
      const from = fromLabel(members.get(key)!);
      const hh = from ? HEADER_FROM_H : HEADER_H;
      const sh = hh + d.rows * ROW_H;
      sections.push({ key, title: branchTitle(key), from, x, y, w: sw, h: sh, cols: d.cols, rows: d.rows });
      for (const id of members.get(key)!) {
        const l = local.get(id)!;
        nodes.set(id, { x: x + (l.col + 0.5) * COL_W, y: y + hh + l.row * ROW_H + ROW_H / 2 });
      }
      x += sw + SECTION_GAP;
      h = Math.max(h, sh);
    }
    y += h + SHELF_GAP;
    shelf = [];
    shelfCols = 0;
  };
  for (const key of order) {
    const c = dims.get(key)!.cols;
    if (shelfCols + c > TREE_COLS) flush();
    shelf.push(key);
    shelfCols += c;
  }
  flush();
  return { width, height: y - SHELF_GAP + PAD, nodes, sectionOf, sections };
}

interface NodeView {
  id: TreeNodeId;
  root: HTMLButtonElement;
  level: HTMLElement;
  cost: HTMLElement;
  needs: HTMLElement;
  line: SVGLineElement | null;
  /** "Reach Level N" lock (0 = none) and the parent's name ("Needs …"). */
  minLevel: number;
  parentName: string;
  lastNeeds: string;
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
  private readonly scroller: HTMLElement;
  private readonly panel: HTMLElement;
  private readonly panelName: HTMLElement;
  private readonly panelEffect: HTMLElement;
  private readonly panelCost: HTMLElement;
  private readonly panelHint: HTMLElement;
  /** Progress ring shown on the node being held (moved into it on press). */
  private readonly holdRing: SVGSVGElement;
  /** The press in progress (one at a time): its node, pointer, start point and hold timer. */
  private pressView: NodeView | null = null;
  private pressId = -1;
  private pressX = 0;
  private pressY = 0;
  private holdTimer = 0;
  private pressFired = false;
  /** Pointer type of the last press (a touch long-press fires `contextmenu` too: only a mouse right click buys max). */
  private lastPointerType = '';
  private selected: NodeView | null = null;
  private lastBank = -1;
  private lastTier = -1;
  /** What the panel text was written for; rewritten when any of these change. */
  private panelNode: NodeView | null = null;
  private panelLevel = -1;
  private panelBank = -1;
  private panelHeavy = false;

  constructor(
    parent: HTMLElement,
    private readonly game: TreeScreenView,
    private readonly handlers: { onClose(): void; onBuy(id: TreeNodeId): void; onPlay(): void; onNode?(): void; onMenu?(): void },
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
    this.scroller = scroller;
    const L = computeTreeLayout();
    const area = el('div', 'tree-area', scroller);
    area.style.width = `${L.width}px`;
    area.style.height = `${L.height}px`;

    for (const sec of L.sections) {
      const panel = el('div', 'tree-section', area);
      panel.dataset.branch = sec.key;
      panel.style.left = `${sec.x}px`;
      panel.style.top = `${sec.y}px`;
      panel.style.width = `${sec.w}px`;
      panel.style.height = `${sec.h}px`;
      el('div', 'tree-section-title', panel, sec.title);
      if (sec.from) el('div', 'tree-section-from', panel, sec.from);
    }

    const svgNs = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNs, 'svg');
    svg.setAttribute('class', 'tree-lines');
    svg.setAttribute('width', String(L.width));
    svg.setAttribute('height', String(L.height));
    area.appendChild(svg);

    for (const def of TREE_NODES) {
      const id = def.id;
      const c = L.nodes.get(id)!;
      let line: SVGLineElement | null = null;
      // Lines join a parent and its child inside one branch (top-down); a branch that grows from another
      // branch's node shows "Needs <parent>" on its locked first node instead.
      if (def.parent !== null && L.sectionOf.get(def.parent) === L.sectionOf.get(id)) {
        const a = L.nodes.get(def.parent)!;
        line = document.createElementNS(svgNs, 'line');
        // Edge to edge (parent's bottom to child's top), so lines never show through translucent locked nodes.
        line.setAttribute('x1', String(a.x));
        line.setAttribute('y1', String(a.y + NODE_H / 2));
        line.setAttribute('x2', String(c.x));
        line.setAttribute('y2', String(c.y - NODE_H / 2));
        line.dataset.line = id;
        svg.appendChild(line);
      }
      const b = el('button', 'node', area);
      b.type = 'button';
      b.dataset.node = id;
      b.dataset.branch = L.sectionOf.get(id)!;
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
      const needs = el('span', 'node-needs', b);
      el('span', 'node-lock', b);
      const parentName = def.parent ? STR.nodeNames[def.parent] : '';
      const view: NodeView = {
        id,
        root: b,
        level,
        cost,
        needs,
        line,
        minLevel: def.minLevel ?? 0,
        parentName,
        lastNeeds: '',
        lastState: null,
        lastLevel: -1,
        lastCost: -2,
      };
      this.nodes.push(view);
      this.wireNode(view);
    }
    // No browser menu on the tree (right click buys max on a node; a long touch press must not open one).
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
    // A hold must never stay stuck when its release never reaches the node (the app went to the background,
    // the window lost focus, the browser cancelled the touch or the finger came up somewhere else): end it,
    // so the 2 s timer cannot buy max on its own and the next press works.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this.endPress();
    });
    window.addEventListener('blur', () => this.endPress());
    const endIfPress = (e: PointerEvent): void => {
      if (e.pointerId === this.pressId) this.endPress();
    };
    window.addEventListener('pointercancel', endIfPress);
    // A release on the node runs the node's own pointerup first (the tap; it ends the press), so this only
    // ends presses released somewhere else.
    window.addEventListener('pointerup', (e) => {
      if (e.pointerId !== this.pressId || !this.pressView) return;
      if (e.target instanceof Node && this.pressView.root.contains(e.target)) return;
      this.endPress();
    });
    this.holdRing = document.createElementNS(svgNs, 'svg');
    this.holdRing.setAttribute('class', 'node-hold');
    this.holdRing.setAttribute('viewBox', `0 0 ${NODE_W} ${NODE_H}`);
    this.holdRing.setAttribute('aria-hidden', 'true');
    const ringRect = document.createElementNS(svgNs, 'rect');
    ringRect.setAttribute('x', '1.5');
    ringRect.setAttribute('y', '1.5');
    ringRect.setAttribute('width', String(NODE_W - 3));
    ringRect.setAttribute('height', String(NODE_H - 3));
    ringRect.setAttribute('rx', '13');
    ringRect.setAttribute('pathLength', '100');
    this.holdRing.appendChild(ringRect);

    this.panel = el('div', 'tree-panel', this.root);
    this.panel.id = 'tree-panel';
    const text = el('div', 'panel-text', this.panel);
    this.panelName = el('div', 'panel-name', text);
    this.panelEffect = el('div', 'panel-effect', text, STR.treeHint);
    this.panelEffect.id = 'panel-effect';
    this.panelCost = el('div', 'panel-cost', text);
    this.panelHint = el('div', 'panel-hint', text, '');
    this.panelHint.id = 'panel-hint';

    const foot = el('div', 'tree-foot', this.root);
    // Phase 4f: back to the main menu, left of Play.
    if (handlers.onMenu) {
      const m = button('menu-btn tree-menu-btn', foot, '', handlers.onMenu);
      m.id = 'tree-menu';
      m.setAttribute('aria-label', MENU_STR.mainMenu);
      m.title = MENU_STR.mainMenu;
      // A house: compact, so Play keeps its width on small phones.
      m.innerHTML =
        '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M3 11L12 3l9 8M6 9v11h4v-6h4v6h4V9" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>';
    }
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

  /** A node press (tap or hold) is in progress (tests: a hold ends on blur / hide / cancel). */
  get pressing(): boolean {
    return this.pressView !== null;
  }

  /** The hold timer is running (a hold that would buy max). */
  get holding(): boolean {
    return this.holdTimer !== 0;
  }

  open(): void {
    this.root.hidden = false;
    this.update();
  }

  /** Scrolls the tree back to the top (after Reset progress). */
  scrollToTop(): void {
    this.scroller.scrollTop = 0;
  }

  close(): void {
    this.endPress();
    this.root.hidden = true;
  }

  // ------------------------------------------------------------ buying (phase 4b §1)

  /**
   * Tap = buy one level (or, when it cannot be bought, the denied feedback) and show the node's text.
   * Holding HOLD_MS = buy max with a progress ring. A press that moves > MOVE_CANCEL_PX (a scroll)
   * or is cancelled by the browser (it took the touch to scroll) buys nothing. Right click = buy max.
   */
  private wireNode(view: NodeView): void {
    const b = view.root;
    b.addEventListener('pointerdown', (e) => {
      this.lastPointerType = e.pointerType;
      if (e.button !== 0 || this.pressView !== null) return;
      this.pressView = view;
      this.pressId = e.pointerId;
      this.pressX = e.clientX;
      this.pressY = e.clientY;
      if (this.game.nodeState(view.id) === 'affordable') {
        b.appendChild(this.holdRing); // (re)inserting restarts its CSS fill animation
        this.holdTimer = window.setTimeout(() => {
          this.holdTimer = 0;
          if (this.pressView !== view) return;
          this.pressFired = true; // its release must not also tap
          this.holdRing.remove();
          this.select(view);
          this.buyMax(view);
        }, HOLD_MS);
      }
    });
    b.addEventListener('pointermove', (e) => {
      if (this.pressView !== view || e.pointerId !== this.pressId) return;
      const dx = e.clientX - this.pressX;
      const dy = e.clientY - this.pressY;
      if (dx * dx + dy * dy > MOVE_CANCEL_PX * MOVE_CANCEL_PX) this.endPress();
    });
    b.addEventListener('pointerup', (e) => {
      if (this.pressView !== view || e.pointerId !== this.pressId) return;
      const fired = this.pressFired;
      this.endPress();
      if (!fired) this.tap(view);
    });
    b.addEventListener('pointercancel', (e) => {
      if (e.pointerId === this.pressId) this.endPress();
    });
    b.addEventListener('click', (e) => {
      e.preventDefault();
      // Keyboard (Enter / Space) and scripted clicks: detail 0. Pointer clicks are handled above.
      if (e.detail === 0) this.tap(view);
    });
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (this.lastPointerType === 'touch' || this.lastPointerType === 'pen') return;
      this.endPress();
      this.select(view);
      this.buyMax(view);
    });
    // A mouse leaving the node is no longer a press on it.
    b.addEventListener('pointerleave', (e) => {
      if (e.pointerId === this.pressId && e.pointerType === 'mouse') this.endPress();
    });
  }

  /** Ends the press in progress (no purchase): stops the hold timer and hides the ring. */
  private endPress(): void {
    if (this.holdTimer !== 0) window.clearTimeout(this.holdTimer);
    this.holdTimer = 0;
    this.holdRing.remove();
    this.pressView = null;
    this.pressId = -1;
    this.pressFired = false;
  }

  /** Tap: shows the node's text and buys one level (the app plays the chime, or the denied sound when it cannot). */
  private tap(view: NodeView): void {
    this.select(view);
    const state = this.game.nodeState(view.id);
    if (state === 'maxed' || state === 'owned-root') this.handlers.onNode?.();
    else this.handlers.onBuy(view.id);
  }

  /**
   * Buys as many levels as the points allow: all but the last silently, the last through `onBuy`,
   * so there is one chime, one pop and one save. Nothing buyable: `onBuy` plays the denied sound.
   */
  private buyMax(view: NodeView): void {
    const game = this.game;
    const n = game.nodeState(view.id) === 'affordable' ? maxBuyCount(view.id, game.nodeLevel(view.id), game.skillPoints) : 0;
    for (let k = 1; k < n; k++) if (!game.buyNode(view.id)) break;
    if (n === 0 && (game.nodeState(view.id) === 'maxed' || game.nodeState(view.id) === 'owned-root')) this.handlers.onNode?.();
    else this.handlers.onBuy(view.id);
  }

  private select(view: NodeView): void {
    if (this.selected) this.selected.root.classList.remove('picked');
    this.selected = view;
    view.root.classList.add('picked');
    this.panelNode = null;
    setText(this.panelHint, STR.treeHint);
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
      if (state === 'locked') {
        // "Reach Level N" while the level is not reached (phase 4), else "Needs <parent>".
        const needs = v.minLevel > game.levelNumber ? STR.reachLevel(v.minLevel) : v.parentName ? STR.needs(v.parentName) : '';
        if (needs !== v.lastNeeds) {
          v.lastNeeds = needs;
          setText(v.needs, needs);
          v.root.classList.toggle('level-lock', v.minLevel > game.levelNumber);
        }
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
    this.endPress();
    setText(this.panelName, '');
    setText(this.panelEffect, STR.treeHint);
    setText(this.panelCost, '');
    setText(this.panelHint, '');
    for (const v of this.nodes) {
      v.root.classList.remove('bought-a', 'bought-b');
      v.lastState = null;
      v.lastNeeds = '';
      v.lastLevel = -1;
      v.lastCost = -2;
    }
    this.lastBank = -1;
    this.lastTier = -1;
    this.scrollToTop();
  }
}
