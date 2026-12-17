/**
 * Screen layout of the game screen (docs/specs/phase2-core.md "Screens and
 * HUD layout" and "Visuals"). Pure: computed once per resize, not per frame.
 *
 * Rects are CSS px relative to the viewport. The grid is placed in device
 * pixels (whole-number cell size, whole-number origin) so pixel art stays
 * crisp; its CSS rect is the device rect divided by `dpr`.
 */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface GameLayout {
  cssWidth: number;
  cssHeight: number;
  /** Device px per CSS px (canvas backing store ÷ CSS size). */
  dpr: number;
  /** Cell size in device px (whole number ≥ 1). */
  cellPx: number;
  /** Grid (without frame), CSS px. */
  grid: Rect;
  /** Grid + 1-cell frame, CSS px. */
  frame: Rect;
  /** Grid top-left in device px (whole numbers). */
  gridDevX: number;
  gridDevY: number;
  startCell: { col: number; row: number };
  topBar: Rect;
  bottomBar: Rect;
  /** Everything between the bars (taps here buy balls). */
  playArea: Rect;
  /** Coin display and progress bar areas inside the top bar. */
  coins: Rect;
  progress: Rect;
  buttons: { pause: Rect; tree: Rect; chipBasic: Rect; chipHeavy: Rect | null };
}

export const TOP_BAR_H = 56;
export const BOTTOM_BAR_H = 72;
export const PAUSE_SIZE = 44;
export const TREE_BUTTON_SIZE = 56;
export const CHIP_MIN_W = 120;
export const CHIP_MAX_W = 140;
export const CHIP_H = 56;
/** Gap between grid frame and play-area edge (spec: 8 CSS px per side). */
export const GRID_MARGIN = 8;
const BAR_PAD = 8;

export interface LayoutInput {
  cssWidth: number;
  cssHeight: number;
  /** Device px per CSS px. */
  dpr: number;
  insets: Insets;
  gridW: number;
  gridH: number;
  startCol: number;
  startRow: number;
  /** Heavy chip shown (Heavy class unlocked). */
  heavyChip: boolean;
}

const rect = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });

/** Largest whole cell size (device px) so (W + 2) × (H + 2) cells fit the play area minus margins. */
export function fitCell(playW: number, playH: number, dpr: number, gridW: number, gridH: number): number {
  const availW = Math.floor((playW - 2 * GRID_MARGIN) * dpr + 1e-6);
  const availH = Math.floor((playH - 2 * GRID_MARGIN) * dpr + 1e-6);
  return Math.max(1, Math.min(Math.floor(availW / (gridW + 2)), Math.floor(availH / (gridH + 2))));
}

export function computeLayout(inp: LayoutInput): GameLayout {
  const { cssWidth: W, cssHeight: H, insets } = inp;
  const dpr = inp.dpr > 0 ? inp.dpr : 1;
  const left = Math.max(0, insets.left);
  const right = Math.max(0, insets.right);
  const top = Math.max(0, insets.top);
  const bottom = Math.max(0, insets.bottom);
  const barW = Math.max(0, W - left - right);

  const topBar = rect(left, top, barW, TOP_BAR_H);
  const bottomBar = rect(left, Math.max(top + TOP_BAR_H, H - bottom - BOTTOM_BAR_H), barW, BOTTOM_BAR_H);
  const playArea = rect(left, topBar.y + TOP_BAR_H, barW, Math.max(0, bottomBar.y - (topBar.y + TOP_BAR_H)));

  // Top bar: coins left, pause right, progress in between.
  const pause = rect(topBar.x + topBar.w - BAR_PAD - PAUSE_SIZE, topBar.y + (TOP_BAR_H - PAUSE_SIZE) / 2, PAUSE_SIZE, PAUSE_SIZE);
  const coinsW = Math.round(Math.min(160, Math.max(96, topBar.w * 0.3)));
  const coins = rect(topBar.x + 12, topBar.y, coinsW, TOP_BAR_H);
  const progX = coins.x + coins.w + 8;
  const progress = rect(progX, topBar.y + 8, Math.max(0, pause.x - 12 - progX), TOP_BAR_H - 16);

  // Bottom bar: chips left, tree button right.
  const tree = rect(
    bottomBar.x + bottomBar.w - BAR_PAD - TREE_BUTTON_SIZE,
    bottomBar.y + (BOTTOM_BAR_H - TREE_BUTTON_SIZE) / 2,
    TREE_BUTTON_SIZE,
    TREE_BUTTON_SIZE,
  );
  const chipCount = inp.heavyChip ? 2 : 1;
  const chipSpace = tree.x - BAR_PAD - (bottomBar.x + BAR_PAD) - BAR_PAD * (chipCount - 1);
  const chipW = Math.floor(Math.min(CHIP_MAX_W, Math.max(CHIP_MIN_W, chipSpace / chipCount)));
  const chipY = bottomBar.y + (BOTTOM_BAR_H - CHIP_H) / 2;
  const chipBasic = rect(bottomBar.x + BAR_PAD, chipY, chipW, CHIP_H);
  const chipHeavy = inp.heavyChip ? rect(chipBasic.x + chipW + BAR_PAD, chipY, chipW, CHIP_H) : null;

  // Grid: whole device-pixel cells, centred in the play area.
  const cell = fitCell(playArea.w, playArea.h, dpr, inp.gridW, inp.gridH);
  const frameDevW = (inp.gridW + 2) * cell;
  const frameDevH = (inp.gridH + 2) * cell;
  const frameDevX = Math.round(playArea.x * dpr + (playArea.w * dpr - frameDevW) / 2);
  const frameDevY = Math.round(playArea.y * dpr + (playArea.h * dpr - frameDevH) / 2);
  const gridDevX = frameDevX + cell;
  const gridDevY = frameDevY + cell;

  return {
    cssWidth: W,
    cssHeight: H,
    dpr,
    cellPx: cell,
    grid: rect(gridDevX / dpr, gridDevY / dpr, (inp.gridW * cell) / dpr, (inp.gridH * cell) / dpr),
    frame: rect(frameDevX / dpr, frameDevY / dpr, frameDevW / dpr, frameDevH / dpr),
    gridDevX,
    gridDevY,
    startCell: { col: inp.startCol, row: inp.startRow },
    topBar,
    bottomBar,
    playArea,
    coins,
    progress,
    buttons: { pause, tree, chipBasic, chipHeavy },
  };
}

/** True if CSS point (x, y) is in the play area (between the bars). */
export function inPlayArea(l: GameLayout, x: number, y: number): boolean {
  const p = l.playArea;
  return x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h;
}
