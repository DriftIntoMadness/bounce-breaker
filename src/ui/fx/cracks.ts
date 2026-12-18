import { FxRand } from './rand';

/** Crack stamp resolution: crack pixels per cell edge. */
export const CRACK_RES = 8;
/** Crack stamp variants (picked per cell, so neighbours differ). */
export const CRACK_VARIANTS = 4;
/** Visible stages: 1..3 (0 = no cracks). */
export const CRACK_STAGES = 3;
/** Damage fraction (1 − hp/max) where stages 1, 2 and 3 start. */
export const CRACK_AT = [0.2, 0.45, 0.7] as const;
/** Crack pixels shown per stage (cumulative: each stage keeps the earlier lines). */
const PIXELS_AT_STAGE = [0, 5, 11, 18] as const;

/** Crack stage of a pixel: 0 when full, empty or barely damaged; 3 when nearly broken. */
export function crackStage(hp: number, maxHp: number): number {
  if (!(hp > 0) || !(maxHp > 0)) return 0;
  const d = 1 - hp / maxHp;
  if (d >= CRACK_AT[2]) return 3;
  if (d >= CRACK_AT[1]) return 2;
  if (d >= CRACK_AT[0]) return 1;
  return 0;
}

/** Stamp variant of cell i (a fixed hash, not random). */
export function crackVariant(i: number): number {
  return ((i * 2654435761) >>> 28) % CRACK_VARIANTS;
}

/**
 * Crack pixel coordinates (x, y pairs inside CRACK_RES × CRACK_RES) of a
 * variant at a stage: a jagged line from near the centre, then branches.
 * Deterministic; allocates (called only when the stamps are built).
 */
export function crackPixels(variant: number, stage: number): number[] {
  const r = new FxRand(1234567 + variant * 7919);
  const pts: number[] = [];
  const seen = new Set<number>();
  const add = (x: number, y: number): void => {
    if (x < 0 || y < 0 || x >= CRACK_RES || y >= CRACK_RES) return;
    const k = y * CRACK_RES + x;
    if (seen.has(k)) return;
    seen.add(k);
    pts.push(x, y);
  };
  const want = PIXELS_AT_STAGE[Math.max(0, Math.min(CRACK_STAGES, stage))]!;
  let x = 2 + Math.floor(r.next() * 4);
  let y = 2 + Math.floor(r.next() * 4);
  let dx = r.next() < 0.5 ? 1 : -1;
  let dy = r.next() < 0.5 ? 1 : -1;
  let guard = 0;
  while (pts.length / 2 < want && guard++ < 200) {
    add(x, y);
    // Walk mostly diagonally, sometimes straight; bounce back in at the edges or branch from the start.
    if (r.next() < 0.6) x += dx;
    if (r.next() < 0.6) y += dy;
    if (x < 0 || x >= CRACK_RES || y < 0 || y >= CRACK_RES) {
      const k = Math.floor(r.next() * (pts.length / 2)) * 2;
      x = pts[k]!;
      y = pts[k + 1]!;
      dx = r.next() < 0.5 ? 1 : -1;
      dy = r.next() < 0.5 ? 1 : -1;
    }
  }
  return pts.slice(0, want * 2);
}
