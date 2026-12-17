/**
 * A pixel-art picture, authored as text. See docs/specs/phase2-core.md
 * "Picture data format".
 *
 * rows: H strings of exactly W characters.
 *   '.' = empty cell, 'S' = start cell (exactly one, empty),
 *   any other character = a pixel of that palette entry.
 */
export interface PictureDef {
  /** Stable id stored in saves; never rename after release, e.g. 'p1'. */
  id: string;
  /** e.g. 'Mushroom' (not shown in the first build). */
  name: string;
  /** Keys are single letters or digits, never '.' or 'S'. hp = base HP (positive whole number). */
  palette: Record<string, { color: string; hp: number }>;
  rows: string[];
  /** Phase 4. Same size as rows: '.' nothing, 'B' ball pixel, 'G' gold, 'X' bomb. Unused in the first build. */
  specials?: string[];
}
