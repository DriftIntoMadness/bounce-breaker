import type { Mask } from './pixelArt';

/** Special pixel kinds (board.special, phase 4 §2). */
export const SP_NONE = 0;
export const SP_BALL = 1;
export const SP_GOLD = 2;
export const SP_BOMB = 3;

/** Colours of the special overlays (keys used in the masks below). */
export const SPECIAL_KEYS = 'wkgyoh';
export const SPECIAL_COLORS = ['#ffffff', '#14101f', '#ffc93a', '#fff6c8', '#ff6a1a', '#6b6f80'] as const;

/** Cells below this many device px use the 3 × 3 masks (a 7 × 7 ring would lose its shape), below TINY_CELL_PX the 2 × 2 ones. */
export const SMALL_CELL_PX = 6;
export const TINY_CELL_PX = 3;

/** Ball pixel: a small white ring with a dark outline (readable on light and dark pixels). */
const BALL_7: Mask = ['..kkk..', '.kwwwk.', 'kw...wk', 'kw...wk', 'kw...wk', '.kwwwk.', '..kkk..'];
const BALL_3: Mask = ['kwk', 'w.w', 'kwk'];
const BALL_2: Mask = ['w.', '.w'];

/** Bomb pixel: dark round mark with a fuse whose spark blinks (2 frames). */
const BOMB_7: readonly Mask[] = [
  ['.....y.', '....o..', '..kkk..', '.kkkkk.', '.khkkk.', '.kkkkk.', '..kkk..'],
  ['....o..', '....y..', '..kkk..', '.kkkkk.', '.khkkk.', '.kkkkk.', '..kkk..'],
];
const BOMB_3: readonly Mask[] = [
  ['..y', 'kk.', 'kk.'],
  ['..o', 'kk.', 'kk.'],
];
const BOMB_2: readonly Mask[] = [
  ['ky', 'kk'],
  ['ko', 'kk'],
];

/** Gold pixel: a small gold coin with a dark rim; its highlight and a sparkle cycle round it (no gradients). */
const GOLD_7: readonly Mask[] = [
  ['w......', '..kkk..', '.kyggk.', '.kgggk.', '.kgggk.', '..kkk..', '.......'],
  ['.......', '..kkk.w', '.kgygk.', '.kgggk.', '.kgggk.', '..kkk..', '.......'],
  ['.......', '..kkk..', '.kggyk.', '.kgggk.', '.kgggk.', '..kkk..', '.......'],
  ['.......', '..kkk..', '.kgggk.', '.kggyk.', '.kgggk.', '..kkk..', '......w'],
  ['.......', '..kkk..', '.kgggk.', '.kgggk.', '.kggyk.', '..kkk..', '.......'],
  ['.......', '..kkk..', '.kgggk.', '.kgggk.', '.kgggk.', '..kkk..', 'w......'],
];
const GOLD_2: readonly Mask[] = [
  ['yg', 'gk'],
  ['gy', 'gk'],
  ['gg', 'yk'],
  ['gg', 'gk'],
  ['wg', 'gk'],
  ['gg', 'gk'],
];
const GOLD_3: readonly Mask[] = [
  ['kgk', 'gwg', 'kgk'],
  ['kyk', 'ggg', 'kgk'],
  ['kgk', 'ggy', 'kgk'],
  ['kgk', 'ggg', 'kyk'],
  ['kgk', 'ygg', 'kgk'],
  ['kgk', 'gyg', 'kgk'],
];

export const GOLD_FRAMES = GOLD_7.length;
export const BOMB_FRAMES = BOMB_7.length;
/** Real seconds per gold shimmer frame / bomb spark frame. */
export const GOLD_FRAME_S = 0.12;
export const BOMB_FRAME_S = 0.2;

/** Number of overlay sprites: ball, gold frames, bomb frames. */
export const SPECIAL_SPRITES = 1 + GOLD_FRAMES + BOMB_FRAMES;

/** The mask of overlay sprite `s` (0 ball, 1.. gold frames, then bomb frames) for a cell of `cellPx` device px. */
export function specialMask(s: number, cellPx: number): Mask {
  const t = cellPx < TINY_CELL_PX ? 0 : cellPx < SMALL_CELL_PX ? 1 : 2;
  if (s === 0) return t === 0 ? BALL_2 : t === 1 ? BALL_3 : BALL_7;
  if (s <= GOLD_FRAMES) return (t === 0 ? GOLD_2 : t === 1 ? GOLD_3 : GOLD_7)[s - 1]!;
  return (t === 0 ? BOMB_2 : t === 1 ? BOMB_3 : BOMB_7)[s - 1 - GOLD_FRAMES]!;
}

/**
 * Overlay sprite of a special cell at real time `now`: gold cells shimmer
 * out of step with each other (offset by the cell index), bomb sparks blink.
 * −1 for no overlay.
 */
export function specialSprite(kind: number, cell: number, now: number): number {
  if (kind === SP_BALL) return 0;
  if (kind === SP_GOLD) {
    const f = Math.floor(now / GOLD_FRAME_S) + ((cell * 7) % GOLD_FRAMES);
    return 1 + (((f % GOLD_FRAMES) + GOLD_FRAMES) % GOLD_FRAMES);
  }
  if (kind === SP_BOMB) {
    const f = Math.floor(now / BOMB_FRAME_S) + (cell & 1);
    return 1 + GOLD_FRAMES + (((f % BOMB_FRAMES) + BOMB_FRAMES) % BOMB_FRAMES);
  }
  return -1;
}

/**
 * The cells with a special pixel, packed (indices into the board), rebuilt
 * when the board or its special array changes. Each frame the renderer walks
 * only this list (a few hundred at most) and skips broken cells.
 */
export class SpecialList {
  cells: Int32Array = new Int32Array(0);
  count = 0;
  private src: ArrayLike<number> | null = null;
  private version = -1;

  /** True when `special` (or the board version) differs from the last build. */
  stale(special: ArrayLike<number> | null | undefined, version: number): boolean {
    return (special ?? null) !== this.src || version !== this.version;
  }

  rebuild(special: ArrayLike<number> | null | undefined, version: number): void {
    this.src = special ?? null;
    this.version = version;
    this.count = 0;
    if (!special) return;
    let n = 0;
    for (let i = 0; i < special.length; i++) if (special[i]! > 0) n++;
    if (this.cells.length < n) this.cells = new Int32Array(n);
    for (let i = 0; i < special.length; i++) if (special[i]! > 0) this.cells[this.count++] = i;
  }
}
