import { fitCellSize } from './core/layout';

/**
 * Where the phase 1 placeholder screen draws things, in device pixels.
 * Computed once per resize (not per frame). Works in portrait and landscape:
 * the picture is sized from both width and height so the text below it and
 * the footer always stay on screen and never overlap.
 */
export interface PlaceholderLayout {
  width: number;
  height: number;
  /** Whole-number size of one picture cell. */
  cell: number;
  /** Top-left of the picture itself (the frame is one cell wider on each side). */
  pictureX: number;
  pictureY: number;
  frameTop: number;
  frameBottom: number;
  centerX: number;
  titleY: number;
  soonY: number;
  counterY: number;
  /** Approximate top of the title and bottom of the counter text. */
  textTop: number;
  textBottom: number;
  footerY: number;
  footerTop: number;
  footerBottom: number;
  /** Bottom safe-area inset (gesture bar / notch), device px. */
  safeBottom: number;
  titleFont: string;
  soonFont: string;
  counterFont: string;
  footerFont: string;
}

// Sizes in CSS pixels (multiplied by `scale`, device px per CSS px).
const MARGIN = 12;
const TITLE_SIZE = 26;
const SOON_SIZE = 14;
const COUNTER_SIZE = 13;
const FOOTER_SIZE = 10;
const TITLE_GAP = 40; // frame bottom -> title centre
const SOON_GAP = 32; // title centre -> "coming soon" centre
const COUNTER_GAP = 64; // title centre -> counter centre
const TEXT_BLOCK = TITLE_GAP + COUNTER_GAP + COUNTER_SIZE; // frame bottom -> below counter
const FOOTER_FROM_BOTTOM = 18; // footer centre above the safe area
const FOOTER_CLEARANCE = 12; // gap between content and footer
const MAX_CELL = 28;
const MIN_TEXT_WIDTH = 300; // CSS px needed for the longest line at full size

const font = (sizePx: number): string => `bold ${Math.max(1, Math.round(sizePx))}px monospace`;

export function computePlaceholderLayout(
  width: number,
  height: number,
  scale: number,
  safeBottomCss: number,
  cols: number,
  rows: number,
): PlaceholderLayout {
  const s = scale > 0 ? scale : 1;
  const safeBottom = Math.max(0, Math.round(safeBottomCss * s));
  const margin = Math.round(MARGIN * s);

  // Narrow screens shrink all text so the longest line still fits.
  const widthK = Math.min(1, width / s / MIN_TEXT_WIDTH);

  const footerSize = FOOTER_SIZE * s * widthK;
  const footerY = Math.round(height - safeBottom - FOOTER_FROM_BOTTOM * s);
  const footerTop = Math.round(footerY - footerSize * 0.7);
  const footerBottom = Math.round(footerY + footerSize * 0.7);

  const contentTop = margin;
  const contentBottom = footerTop - Math.round(FOOTER_CLEARANCE * s);
  const available = Math.max(0, contentBottom - contentTop);

  // Text takes at most half the height; on very short screens it shrinks.
  let k = widthK;
  if (TEXT_BLOCK * s * k > available * 0.5) k = (available * 0.5) / (TEXT_BLOCK * s);
  const textBlock = Math.ceil(TEXT_BLOCK * s * k);

  // Picture: limited by width (keep the old portrait look), height and a max size.
  const byWidth = fitCellSize(width, cols, Math.round(width * 0.22));
  const byHeight = Math.floor((available - textBlock) / (rows + 2));
  const cell = Math.max(1, Math.min(byWidth, byHeight, Math.round(MAX_CELL * s)));

  const frameH = (rows + 2) * cell;
  const blockH = frameH + textBlock;
  // Slightly above centre of the free area looks balanced in both orientations.
  const frameTop = contentTop + Math.max(0, Math.round((available - blockH) * 0.3));
  const frameBottom = frameTop + frameH;
  const pictureX = Math.round((width - cols * cell) / 2);
  const pictureY = frameTop + cell;

  const titleY = Math.round(frameBottom + TITLE_GAP * s * k);
  const soonY = Math.round(titleY + SOON_GAP * s * k);
  const counterY = Math.round(titleY + COUNTER_GAP * s * k);

  return {
    width,
    height,
    cell,
    pictureX,
    pictureY,
    frameTop,
    frameBottom,
    centerX: Math.round(width / 2),
    titleY,
    soonY,
    counterY,
    textTop: Math.round(titleY - TITLE_SIZE * s * k * 0.6),
    textBottom: Math.round(counterY + COUNTER_SIZE * s * k * 0.6),
    footerY,
    footerTop,
    footerBottom,
    safeBottom,
    titleFont: font(TITLE_SIZE * s * k),
    soonFont: font(SOON_SIZE * s * k),
    counterFont: font(COUNTER_SIZE * s * k),
    footerFont: font(footerSize),
  };
}
