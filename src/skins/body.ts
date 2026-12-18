/**
 * Body helpers shared by the validator and the drawing engine (pure, no DOM):
 * frames of a body, a pixel version of the classic look, colour counts
 * inside the ball's circle, and the tiny-size (LOD) colours.
 */
import { BALL_CLASSES } from '../config/balance';
import { BALL_LOOKS } from '../ui/fx/ballLooks';
import { parseColor, type Rgba } from './color';
import type { ClassicBody, Color, PixelBody, PixelGrid, SkinBody, SkinClass } from './types';

/** Numeric class id (index in BALL_CLASSES) of a skin class. */
export function classId(cls: SkinClass): number {
  const i = BALL_CLASSES.findIndex((c) => c.key === cls);
  return i < 0 ? 0 : i;
}

/** Drawn diameter in cells of a class (skins never change it). */
export function classDiameter(cls: SkinClass): number {
  return (BALL_LOOKS[classId(cls)] ?? BALL_LOOKS[0]!).diameter;
}

/** Mini (Splitter child) diameter in cells. */
export function miniDiameter(): number {
  const i = BALL_CLASSES.findIndex((c) => c.key === 'mini');
  return (BALL_LOOKS[i] ?? BALL_LOOKS[0]!).diameter;
}

/** All frames of a pixel body: `rows` then `anim.frames`. */
export function bodyFrames(b: PixelBody): PixelGrid[] {
  return b.anim ? [b.rows, ...b.anim.frames] : [b.rows];
}

/** Frame order of an animation (ping-pong repeats the middle frames backwards). */
export function frameOrder(count: number, pingPong: boolean): number[] {
  const out: number[] = [];
  for (let i = 0; i < count; i++) out.push(i);
  if (pingPong) for (let i = count - 2; i > 0; i--) out.push(i);
  return out;
}

export const isTransparent = (ch: string | undefined): boolean => ch === undefined || ch === '.' || ch === ' ';

/** True when grid pixel (x, y) of an n × n grid lies inside the ball's circle (pixel centre test). */
export function inCircle(x: number, y: number, n: number): boolean {
  const r = n / 2;
  const dx = x + 0.5 - r;
  const dy = y + 0.5 - r;
  return dx * dx + dy * dy <= r * r;
}

/**
 * A pixel grid version of a classic body (n × n): rim ring, fill, and the
 * class mark roughly where the renderer draws it. Used for readability
 * numbers and the tiny-size colours; the classic body itself is drawn as vectors.
 */
export function classicToGrid(b: ClassicBody, n = 12): { rows: string[]; palette: Record<string, Color> } {
  const palette: Record<string, Color> = { f: b.fill, a: b.accent };
  if (b.rim !== null) palette.r = b.rim;
  const c = n / 2;
  const r = n / 2;
  const rows: string[] = [];
  for (let y = 0; y < n; y++) {
    let row = '';
    for (let x = 0; x < n; x++) {
      const dx = x + 0.5 - c;
      const dy = y + 0.5 - c;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > r) {
        row += '.';
        continue;
      }
      let ch = b.rim !== null && d > r - 1 ? 'r' : 'f';
      const ux = dx / r;
      const uy = dy / r;
      switch (b.detail) {
        case 'core':
          if (d <= r * 0.3) ch = 'a';
          break;
        case 'flame':
          if (Math.hypot(ux, uy - 0.15) <= 0.45 || (Math.abs(ux) <= 0.15 && uy >= -0.85 && uy <= 0.05)) ch = 'a';
          break;
        case 'split':
          if (Math.abs(ux) <= 0.1 && Math.abs(uy) <= 0.8) ch = 'a';
          break;
        case 'steel':
        case 'shine':
          if (ux >= -0.5 && ux < -0.2 && uy >= -0.5 && uy < -0.2) ch = 'a';
          break;
        case 'eye':
          if (Math.hypot(ux - 0.16, uy) <= 0.26) ch = 'a';
          else if (d <= r * 0.52) ch = 'w';
          break;
        case 'none':
          break;
      }
      row += ch;
    }
    rows.push(row);
  }
  if (b.detail === 'eye') palette.w = '#ffffff';
  return { rows, palette };
}

/** The first frame of a body as a grid + palette (classic bodies rasterised). */
export function bodyGrid(b: SkinBody, n = 12): { rows: PixelGrid; palette: Readonly<Record<string, Color>> } {
  return b.kind === 'pixels' ? { rows: b.rows, palette: b.palette } : classicToGrid(b, n);
}

/**
 * Opaque pixel colours inside the circle of a grid: colour string → count
 * (pixels with alpha under 0.5 are skipped). Unknown characters are skipped.
 */
export function circleColorCounts(rows: PixelGrid, palette: Readonly<Record<string, Color>>): Map<string, number> {
  const n = rows.length;
  const out = new Map<string, number>();
  for (let y = 0; y < n; y++) {
    const row = rows[y]!;
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (isTransparent(ch) || !inCircle(x, y, n)) continue;
      const col = palette[ch!];
      if (col === undefined) continue;
      const p = parseColor(col);
      if (p === null || p.a < 0.5) continue;
      out.set(col, (out.get(col) ?? 0) + 1);
    }
  }
  return out;
}

/** Most used colour of a count map (null when empty). */
function topColor(m: Map<string, number>): string | null {
  let best: string | null = null;
  let bn = 0;
  for (const [c, k] of m) if (k > bn) [best, bn] = [c, k];
  return best;
}

/**
 * Colours for a ball too small to show its pixels: the body's own `lod`, or
 * the most used colour inside the circle and the most used colour on its
 * edge ring (no rim when that is the fill itself).
 */
export function lodColors(b: SkinBody): { fill: Color; rim: Color | null } {
  if (b.kind === 'classic') return { fill: b.fill, rim: b.rim };
  if (b.lod) return { fill: b.lod.fill, rim: b.lod.rim ?? null };
  const rows = b.rows;
  const n = rows.length;
  const inner = new Map<string, number>();
  const edge = new Map<string, number>();
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const ch = rows[y]![x];
      if (isTransparent(ch) || !inCircle(x, y, n)) continue;
      const col = b.palette[ch!];
      if (col === undefined) continue;
      let onEdge = false;
      for (let k = 0; k < 4 && !onEdge; k++) {
        const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0);
        const ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0);
        if (nx < 0 || ny < 0 || nx >= n || ny >= n || isTransparent(rows[ny]![nx]) || !inCircle(nx, ny, n)) onEdge = true;
      }
      const m = onEdge ? edge : inner;
      m.set(col, (m.get(col) ?? 0) + 1);
    }
  }
  const fill = topColor(inner) ?? topColor(edge) ?? '#ffffff';
  const rim = b.outline ?? topColor(edge);
  return { fill, rim: rim !== null && rim !== fill ? rim : null };
}

/** Mini look of a Splitter skin. */
export function miniLook(b: SkinBody): { fill: Color; rim: Color | null } {
  if (b.mini) return { fill: b.mini.fill, rim: b.mini.rim ?? null };
  return lodColors(b);
}

/** Parsed colour or opaque white (drawing fallback; the validator reports bad colours). */
export function rgbaOr(c: string): Rgba {
  return parseColor(c) ?? { r: 255, g: 255, b: 255, a: 1 };
}
