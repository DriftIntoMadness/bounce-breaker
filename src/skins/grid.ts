/**
 * Helpers for artists writing pixel grids (run once when a skin file loads,
 * never in the game loop). E.g. a 4-frame spin:
 *   const a = [...rows...];
 *   anim: { frames: [rot90(a), rot90(rot90(a)), rot90(rot90(rot90(a)))], fps: 8 }
 */
import type { PixelGrid } from './types';

/** Turns a square grid a quarter turn clockwise. */
export function rot90(g: PixelGrid): string[] {
  const n = g.length;
  const out: string[] = [];
  for (let y = 0; y < n; y++) {
    let row = '';
    for (let x = 0; x < n; x++) row += g[n - 1 - x]![y] ?? '.';
    out.push(row);
  }
  return out;
}

/** Mirrors a grid left ↔ right. */
export function flipX(g: PixelGrid): string[] {
  return g.map((r) => [...r].reverse().join(''));
}

/** Mirrors a grid top ↔ bottom. */
export function flipY(g: PixelGrid): string[] {
  return [...g].reverse();
}

/** Replaces characters in a grid, e.g. recolour(g, { a: 'b' }) for a blink frame. */
export function recolour(g: PixelGrid, map: Readonly<Record<string, string>>): string[] {
  return g.map((r) => [...r].map((ch) => map[ch] ?? ch).join(''));
}

/** Shifts a grid's pixels by (dx, dy) inside its frame (wraps around), e.g. a rolling pattern. */
export function shift(g: PixelGrid, dx: number, dy: number): string[] {
  const h = g.length;
  const out: string[] = [];
  for (let y = 0; y < h; y++) {
    const src = g[(((y - dy) % h) + h) % h]!;
    const w = src.length;
    let row = '';
    for (let x = 0; x < w; x++) row += src[(((x - dx) % w) + w) % w];
    out.push(row);
  }
  return out;
}
