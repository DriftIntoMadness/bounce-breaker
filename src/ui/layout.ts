/**
 * Screen layout of the game screen (docs/specs/phase2-core.md "Screens and
 * HUD layout", changed by docs/specs/phase2b-camera-summon-levels-sound.md
 * "Summon button / Layout"). Pure: computed once per resize (or when a
 * button appears), not per frame. The picture itself is placed by the
 * camera (camera.ts), not here.
 *
 * Rects are CSS px relative to the viewport.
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

export interface GameButtons {
  pause: Rect;
  summon: Rect;
  /** Phase 4c: small "%" button right of Summon that opens the odds panel. */
  odds: Rect;
  /** null until the Bomb is unlocked. */
  bomb: Rect | null;
  /** Phase 4c §9: the Auto Summon button between "%" and Bomb; null until Auto Summon is bought. */
  auto: Rect | null;
  /** Rect of the zoom button ("Show all" / "Follow") in the tool row; the HUD hides it when not needed. */
  zoom: Rect;
  /** TEMPORARY "+100D (test)" button, left end of the tool row. */
  testCoins: Rect;
}

export interface GameLayout {
  cssWidth: number;
  cssHeight: number;
  /** Device px per CSS px (canvas backing store ÷ CSS size). */
  dpr: number;
  topBar: Rect;
  bottomBar: Rect;
  /** Everything between the bars (the camera view; taps here buy nothing). */
  playArea: Rect;
  /**
   * Top strip of the play area holding the zoom and test buttons. The picture is
   * never drawn there, so those buttons never cover it.
   */
  toolRow: Rect;
  /** The play area below the tool row: the camera view (picture and balls). */
  view: Rect;
  /** Coin display and progress bar areas inside the top bar. */
  coins: Rect;
  progress: Rect;
  buttons: GameButtons;
  /** "Need <price>" / "Max balls" text, centred over Summon, bottom edge 8 px above the bottom bar. */
  messageRect: Rect;
  /** "Ready in Ns" text above the Bomb button (null until unlocked). */
  bombMessageRect: Rect | null;
  /** "Ready in Ns" above the Auto button (null while it is hidden); as wide as Auto + Bomb so the text fits. */
  autoMessageRect: Rect | null;
  /** First-launch hint "Tap Summon!", centred over Summon just above the bottom bar. */
  hint: Rect;
}

export const TOP_BAR_H = 56;
/** Margin 8, one row (Summon, odds "%", Bomb) 64, margin 8 (phase 4c: the class picker row is gone). */
export const ROW_B_H = 64;
export const BOTTOM_BAR_H = ROW_B_H + 16;
export const PAUSE_SIZE = 44;
/** The odds "%" button right of Summon (square, centred in the row). */
export const ODDS_SIZE = 48;
/** Share of row B the Bomb button takes once unlocked. */
export const BOMB_SHARE = 0.35;
/** Phase 4c §9: with the Auto button shown, the Bomb takes this share, Auto AUTO_W px and "%" ODDS_TIGHT px (Summon stays the biggest). */
export const BOMB_SHARE_WITH_AUTO = 0.25;
export const AUTO_W = 64;
export const ODDS_TIGHT = 44;
export const ZOOM_BUTTON_W = 96;
export const ZOOM_BUTTON_H = 44;
/** Tool row above the picture: 6 + 44 + 6. */
export const TOOL_ROW_H = 56;
export const TEST_BUTTON_W = 120;
export const MESSAGE_H = 32;
const BAR_PAD = 8;

export interface LayoutInput {
  cssWidth: number;
  cssHeight: number;
  /** Device px per CSS px. */
  dpr: number;
  insets: Insets;
  /** Bomb button shown (Bomb unlocked). */
  bombButton: boolean;
  /** Auto Summon button shown (phase 4c §9: node level ≥ 1). Missing = false. */
  autoButton?: boolean;
}

const rect = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });

/** Rect with the width and x of button `b`, bottom edge 8 CSS px above `topY` (the bottom bar's top). */
function above(b: Rect, topY: number, h: number): Rect {
  return rect(b.x, topY - BAR_PAD - h, b.w, h);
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

  // The row: Summon, the odds "%" button, Auto (phase 4c §9, once bought), then the Bomb once unlocked (right 35%,
  // 25% with Auto beside it).
  const rowBY = bottomBar.y + BAR_PAD;
  const rowX = bottomBar.x + BAR_PAD;
  const rowW = Math.max(0, bottomBar.w - 2 * BAR_PAD);
  const withAuto = inp.autoButton === true;
  const bombW = inp.bombButton ? Math.floor(rowW * (withAuto ? BOMB_SHARE_WITH_AUTO : BOMB_SHARE)) : 0;
  const bomb: Rect | null = inp.bombButton ? rect(rowX + rowW - bombW, rowBY, bombW, ROW_B_H) : null;
  const autoW = withAuto ? AUTO_W : 0;
  const autoX = rowX + rowW - (bomb ? bombW + BAR_PAD : 0) - autoW;
  const auto: Rect | null = withAuto ? rect(autoX, rowBY, autoW, ROW_B_H) : null;
  const oddsS = withAuto && inp.bombButton ? ODDS_TIGHT : ODDS_SIZE;
  const summonW = Math.max(0, rowW - (bomb ? bombW + BAR_PAD : 0) - (auto ? autoW + BAR_PAD : 0) - oddsS - BAR_PAD);
  const summon = rect(rowX, rowBY, summonW, ROW_B_H);
  const odds = rect(rowX + summonW + BAR_PAD, rowBY + (ROW_B_H - oddsS) / 2, oddsS, oddsS);

  const toolH = Math.min(TOOL_ROW_H, playArea.h);
  const toolRow = rect(playArea.x, playArea.y, playArea.w, toolH);
  const view = rect(playArea.x, playArea.y + toolH, playArea.w, Math.max(0, playArea.h - toolH));
  const toolY = toolRow.y + (TOOL_ROW_H - ZOOM_BUTTON_H) / 2;
  const zoom = rect(playArea.x + playArea.w - BAR_PAD - ZOOM_BUTTON_W, toolY, ZOOM_BUTTON_W, ZOOM_BUTTON_H);
  const testCoins = rect(playArea.x + BAR_PAD, toolY, TEST_BUTTON_W, ZOOM_BUTTON_H);

  return {
    cssWidth: W,
    cssHeight: H,
    dpr,
    topBar,
    bottomBar,
    playArea,
    toolRow,
    view,
    coins,
    progress,
    buttons: { pause, summon, odds, bomb, auto, zoom, testCoins },
    messageRect: above(summon, bottomBar.y, MESSAGE_H),
    bombMessageRect: bomb ? above(bomb, bottomBar.y, MESSAGE_H) : null,
    autoMessageRect: auto ? above(rect(auto.x - 40, auto.y, rowX + rowW - (auto.x - 40), auto.h), bottomBar.y, MESSAGE_H) : null,
    hint: above(summon, bottomBar.y, 40),
  };
}

/** True if CSS point (x, y) is in the play area (between the bars). */
export function inPlayArea(l: GameLayout, x: number, y: number): boolean {
  const p = l.playArea;
  return x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h;
}

/** True if CSS point (x, y) is inside rect r. */
export function inRect(r: Rect, x: number, y: number): boolean {
  return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
}
