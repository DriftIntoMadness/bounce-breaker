/**
 * Pure rasteriser for pixel skin bodies (no DOM; unit-tested): a grid scaled
 * to D × D device px, cut to a circle (anti-aliased edge), outlined, worn.
 * Output: RGBA bytes, D × D, for putImageData. Runs only when sprites are
 * (re)built, never per frame.
 *
 * Downscale modes:
 *  - 'nearest': the old canvas drawImage (centre sample); at 12 → 10 px grid rows/cols 2 and 8 vanish.
 *  - 'dominant': each device pixel takes the palette colour covering most of its area; near-ties
 *    (within DOMINANT_TIE) go to the colour that is rarer in the whole grid, so 1-px details survive.
 *  - 'detail' (used): 'nearest' (so art tuned for it stays the same), then a rescue pass (rarest
 *    colours first): every grid pixel's colour must
 *    still appear in one of the device pixels it overlaps; if not, the device pixel it covers most
 *    takes that colour (never one already rescued, never over a rarer colour), up to a budget of
 *    ceil(grid pixels / scale^1.5) device pixels per colour. Lone 1-px dots and lines on any row survive at ~10 px without
 *    cluttering strong downscales (~6 px).
 *  - 'average': area-average colour (soft).
 * Outline: 'smooth' (used) = an anti-aliased circle ring, and see-through art pixels at the rim are filled
 * from the art just inside, so every ball has a smooth round silhouette (owner, 2026-12-18: no jagged
 * stair-step edges); 'shape' = edge pixels of the drawn shape (follows see-through gaps); 'circle' = the old 1-px ring.
 * Wear: 'hsl' = lightness × brightness (keeps hue and saturation); 'overlay' = rgb × brightness (old).
 */
import { isTransparent } from '../../skins/body';
import { hslToRgbInto, parseColor, rgbToHsl, rgbToHslInto } from '../../skins/color';
import type { Color, PixelGrid } from '../../skins/types';
import { WEAR_BRIGHTNESS, WEAR_RIM, WEAR_STAGES } from './wear';

export type Downscale = 'nearest' | 'dominant' | 'detail' | 'average';
export interface RasterOpts {
  downscale: Downscale;
  outline: 'smooth' | 'shape' | 'circle';
  wear: 'hsl' | 'overlay';
}
export const NEW_RASTER: RasterOpts = { downscale: 'detail', outline: 'smooth', wear: 'hsl' };
export const OLD_RASTER: RasterOpts = { downscale: 'nearest', outline: 'circle', wear: 'overlay' };

/** A colour within this share of the winner's area counts as a tie (the rarer colour wins). */
export const DOMINANT_TIE = 0.8;
/** Outlines only from this ball size (device px) up. */
export const OUTLINE_MIN_PX = 7;
const SS = 4;

function rgbaOf(c: Color): number[] {
  const p = parseColor(c);
  return p ? [p.r, p.g, p.b, Math.round(p.a * 255)] : [255, 255, 255, 255];
}

/** Share (0–1) of device pixel (x, y) between radii r0 and r1 around (c, c), 4 × 4 samples. */
export function ringCover(x: number, y: number, c: number, r0: number, r1: number): number {
  let k = 0;
  for (let i = 0; i < SS; i++) {
    for (let j = 0; j < SS; j++) {
      const dx = x + (i + 0.5) / SS - c;
      const dy = y + (j + 0.5) / SS - c;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d >= r0 && d <= r1) k++;
    }
  }
  return k / (SS * SS);
}

function blend(out: Uint8ClampedArray, o: number, col: readonly number[], k: number): void {
  out[o] = out[o]! + (col[0]! - out[o]!) * k;
  out[o + 1] = out[o + 1]! + (col[1]! - out[o + 1]!) * k;
  out[o + 2] = out[o + 2]! + (col[2]! - out[o + 2]!) * k;
  out[o + 3] = Math.max(out[o + 3]!, 255 * k);
}

/** The grid as palette indices (0 = see-through), its colours and how often each is used. */
function indexGrid(rows: PixelGrid, palette: Readonly<Record<string, Color>>): { n: number; grid: Int32Array; rgba: number[][]; count: number[] } {
  const n = rows.length;
  const rgba: number[][] = [[0, 0, 0, 0]];
  const idx = new Map<string, number>();
  const grid = new Int32Array(n * n);
  const count: number[] = [0];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const ch = rows[y]![x];
      let k = 0;
      if (!isTransparent(ch) && palette[ch!] !== undefined) {
        k = idx.get(ch!) ?? -1;
        if (k < 0) {
          k = rgba.length;
          idx.set(ch!, k);
          rgba.push(rgbaOf(palette[ch!]!));
          count.push(0);
        }
      }
      grid[y * n + x] = k;
      count[k]!++;
    }
  }
  return { n, grid, rgba, count };
}

/** Scales a grid to D × D RGBA (no circle, outline or wear). */
export function downscaleGrid(rows: PixelGrid, palette: Readonly<Record<string, Color>>, D: number, mode: Downscale): Uint8ClampedArray {
  const { n, grid, rgba, count } = indexGrid(rows, palette);
  const out = new Uint8ClampedArray(D * D * 4);
  const pick = new Int32Array(D * D);
  const w = new Float64Array(rgba.length);
  const s = n / D;
  for (let y = 0; y < D; y++) {
    for (let x = 0; x < D; x++) {
      const o = (y * D + x) * 4;
      let col: readonly number[];
      if (mode === 'nearest' || mode === 'detail') {
        const k = grid[Math.min(n - 1, Math.floor((y + 0.5) * s)) * n + Math.min(n - 1, Math.floor((x + 0.5) * s))]!;
        pick[y * D + x] = k;
        col = rgba[k]!;
      } else {
        w.fill(0);
        const x0 = x * s;
        const x1 = (x + 1) * s;
        const y0 = y * s;
        const y1 = (y + 1) * s;
        for (let sy = Math.floor(y0); sy < Math.min(n, Math.ceil(y1 - 1e-9)); sy++) {
          const wy = Math.min(y1, sy + 1) - Math.max(y0, sy);
          for (let sx = Math.floor(x0); sx < Math.min(n, Math.ceil(x1 - 1e-9)); sx++) {
            const wx = Math.min(x1, sx + 1) - Math.max(x0, sx);
            w[grid[sy * n + sx]!] = w[grid[sy * n + sx]!]! + wx * wy;
          }
        }
        if (mode === 'dominant') {
          let best = 0;
          for (let k = 1; k < w.length; k++) if (w[k]! > w[best]!) best = k;
          const lim = w[best]! * DOMINANT_TIE;
          let p = best;
          for (let k = 0; k < w.length; k++) if (w[k]! > 0 && w[k]! >= lim && count[k]! < count[p]!) p = k;
          pick[y * D + x] = p;
          col = rgba[p]!;
        } else {
          let r = 0;
          let g = 0;
          let b = 0;
          let a = 0;
          let tw = 0;
          for (let k = 0; k < w.length; k++) {
            const q = w[k]!;
            tw += q;
            const al = rgba[k]![3]! * q;
            r += rgba[k]![0]! * al;
            g += rgba[k]![1]! * al;
            b += rgba[k]![2]! * al;
            a += al;
          }
          col = a > 0 ? [r / a, g / a, b / a, tw > 0 ? a / tw : 0] : [0, 0, 0, 0];
        }
      }
      out[o] = col[0]!;
      out[o + 1] = col[1]!;
      out[o + 2] = col[2]!;
      out[o + 3] = col[3]!;
    }
  }
  if (mode === 'detail' && D < n) rescue(grid, n, rgba, count, D, pick, out);
  return out;
}

/** 'detail' rescue pass (see the header). */
function rescue(grid: Int32Array, n: number, rgba: number[][], count: number[], D: number, pick: Int32Array, out: Uint8ClampedArray): void {
  const s = n / D;
  const forced = new Uint8Array(D * D);
  const order = rgba.map((_, k) => k).sort((a, b) => count[a]! - count[b]!);
  const present = new Int32Array(rgba.length);
  for (let t = 0; t < D * D; t++) present[pick[t]!]!++;
  for (const k of order) {
    if (count[k] === 0) continue;
    // Budget: grid pixels / scale^1.5 — between the area share (scale²) and a line's length (scale),
    // so 1-px lines survive at ~10 px and strong downscales (~6 px) do not clutter.
    let allowed = Math.ceil(count[k]! / Math.pow(s, 1.5)) - present[k]!;
    for (let sy = 0; sy < n; sy++) {
      for (let sx = 0; sx < n; sx++) {
        if (allowed <= 0) break;
        if (grid[sy * n + sx] !== k) continue;
        // Device pixels this grid pixel overlaps.
        const tx0 = Math.floor(sx / s);
        const tx1 = Math.min(D - 1, Math.ceil((sx + 1) / s - 1e-9) - 1);
        const ty0 = Math.floor(sy / s);
        const ty1 = Math.min(D - 1, Math.ceil((sy + 1) / s - 1e-9) - 1);
        // Its home: the device pixel it covers most. Done when the home already shows it.
        let bt = -1;
        let bw = 0;
        let home = -1;
        let hw = 0;
        for (let ty = ty0; ty <= ty1; ty++) {
          const wy = Math.min((ty + 1) * s, sy + 1) - Math.max(ty * s, sy);
          for (let tx = tx0; tx <= tx1; tx++) {
            const t = ty * D + tx;
            const wv = wy * (Math.min((tx + 1) * s, sx + 1) - Math.max(tx * s, sx));
            if (wv > hw) {
              hw = wv;
              home = t;
            }
            // Never over a rescued pixel or a rarer colour (rarer colours were settled first).
            if (forced[t] || count[pick[t]!]! < count[k]!) continue;
            if (wv > bw) {
              bw = wv;
              bt = t;
            }
          }
        }
        if (home < 0 || pick[home] === k) continue;
        if (bt < 0) continue;
        forced[bt] = 1;
        allowed--;
        pick[bt] = k;
        const o = bt * 4;
        out[o] = rgba[k]![0]!;
        out[o + 1] = rgba[k]![1]!;
        out[o + 2] = rgba[k]![2]!;
        out[o + 3] = rgba[k]![3]!;
      }
    }
  }
}

/** Circle cover (0–1 per device pixel) and the outer 1-px ring (wear rim, 'circle' outline) of a D px ball. */
interface CircleMasks {
  cover: Float32Array;
  ring: Float32Array;
}
const circleCache = new Map<number, CircleMasks>();
/** Masks per diameter, computed once (a handful of diameters per session). */
export function circleMasks(D: number): CircleMasks {
  let m = circleCache.get(D);
  if (m === undefined) {
    const c = D / 2;
    const cover = new Float32Array(D * D);
    const ring = new Float32Array(D * D);
    for (let y = 0; y < D; y++) {
      for (let x = 0; x < D; x++) {
        cover[y * D + x] = ringCover(x, y, c, -1, c);
        ring[y * D + x] = ringCover(x, y, c, c - 1, c);
      }
    }
    m = { cover, ring };
    if (circleCache.size > 64) circleCache.clear();
    circleCache.set(D, m);
  }
  return m;
}

/** Width of the smooth outline ring, device px. */
export function outlineWidth(D: number): number {
  return Math.max(1, D * 0.07);
}

const smoothCache = new Map<number, Float32Array>();
/** Anti-aliased outline ring cover (outlineWidth wide, on the rim) of a D px ball. */
function smoothRing(D: number): Float32Array {
  let m = smoothCache.get(D);
  if (m === undefined) {
    const c = D / 2;
    const w = outlineWidth(D);
    m = new Float32Array(D * D);
    for (let y = 0; y < D; y++) for (let x = 0; x < D; x++) m[y * D + x] = ringCover(x, y, c, c - w, c);
    if (smoothCache.size > 64) smoothCache.clear();
    smoothCache.set(D, m);
  }
  return m;
}

/**
 * Smooth silhouette: see-through pixels inside the circle near the rim (within ~12% of the
 * diameter) take the colour of the nearest opaque art pixel inward, so the ball's edge is the
 * true circle (cut with the anti-aliased cover), never the grid's stair steps.
 */
export function fillRim(out: Uint8ClampedArray, D: number, cover: Float32Array): void {
  const c = D / 2;
  const band = Math.max(1.5, D * 0.12);
  for (let y = 0; y < D; y++) {
    for (let x = 0; x < D; x++) {
      const i = y * D + x;
      if (cover[i]! <= 0 || out[i * 4 + 3]! >= 128) continue;
      const dx = c - (x + 0.5);
      const dy = c - (y + 0.5);
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < c - band || d < 0.5) continue;
      const ux = dx / d;
      const uy = dy / d;
      for (let k = 1; k <= Math.ceil(band) + 2; k++) {
        const sx = Math.floor(x + 0.5 + ux * k);
        const sy = Math.floor(y + 0.5 + uy * k);
        if (sx < 0 || sy < 0 || sx >= D || sy >= D) break;
        const o = (sy * D + sx) * 4;
        if (out[o + 3]! >= 128) {
          out[i * 4] = out[o]!;
          out[i * 4 + 1] = out[o + 1]!;
          out[i * 4 + 2] = out[o + 2]!;
          out[i * 4 + 3] = out[o + 3]!;
          break;
        }
      }
    }
  }
}

const hslTmp = [0, 0, 0];
const rgbTmp = [0, 0, 0];

/** The finished body sprite pixels (D × D RGBA). */
export function rasterBody(rows: PixelGrid, palette: Readonly<Record<string, Color>>, D: number, stage: number, outline: Color | undefined, opts: RasterOpts): Uint8ClampedArray {
  return finishBody(downscaleGrid(rows, palette, D, opts.downscale), D, stage, outline, opts);
}

/**
 * Circle cut, outline and wear applied in place to a downscaled grid (downscaleGrid's output,
 * or a copy of it: one downscale serves every wear stage). Returns `out`.
 */
export function finishBody(out: Uint8ClampedArray, D: number, stage: number, outline: Color | undefined, opts: RasterOpts): Uint8ClampedArray {
  const { cover, ring } = circleMasks(D);
  if (opts.outline === 'smooth') fillRim(out, D, cover);
  if (outline !== undefined && D >= OUTLINE_MIN_PX) {
    const oc = rgbaOf(outline);
    if (opts.outline === 'smooth') {
      const rr = smoothRing(D);
      for (let i = 0; i < D * D; i++) {
        const k = rr[i]!;
        if (k > 0) blend(out, i * 4, oc, k);
      }
    } else if (opts.outline === 'shape') {
      const inside = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < D && y < D && out[(y * D + x) * 4 + 3]! >= 128 && cover[y * D + x]! >= 0.5;
      const edge = new Uint8Array(D * D);
      for (let y = 0; y < D; y++) {
        for (let x = 0; x < D; x++) {
          if (inside(x, y) && !(inside(x + 1, y) && inside(x - 1, y) && inside(x, y + 1) && inside(x, y - 1))) edge[y * D + x] = 1;
        }
      }
      for (let i = 0; i < D * D; i++) if (edge[i]) blend(out, i * 4, oc, 1);
    } else {
      for (let i = 0; i < D * D; i++) {
        const k = ring[i]!;
        if (k > 0) blend(out, i * 4, oc, k);
      }
    }
  }
  const bright = WEAR_BRIGHTNESS[Math.max(0, Math.min(WEAR_STAGES - 1, stage))]!;
  const h = hslTmp;
  const tmp = rgbTmp;
  for (let i = 0; i < D * D; i++) {
    const o = i * 4;
    out[o + 3] = out[o + 3]! * cover[i]!;
    if (bright < 1 && out[o + 3]! > 0) {
      if (opts.wear === 'hsl') {
        rgbToHslInto(out[o]!, out[o + 1]!, out[o + 2]!, h);
        hslToRgbInto(h[0]!, h[1]!, h[2]! * bright, tmp);
        out[o] = tmp[0]!;
        out[o + 1] = tmp[1]!;
        out[o + 2] = tmp[2]!;
      } else {
        out[o] = out[o]! * bright;
        out[o + 1] = out[o + 1]! * bright;
        out[o + 2] = out[o + 2]! * bright;
      }
    }
  }
  if (stage === WEAR_STAGES - 1) {
    const rim = rgbaOf(WEAR_RIM);
    for (let i = 0; i < D * D; i++) {
      const k = ring[i]!;
      if (k > 0) blend(out, i * 4, rim, k);
    }
  }
  return out;
}

/** A colour darkened for a wear stage by HSL lightness (hue and saturation kept). */
export function wearColor(c: Color, stage: number): Color {
  const bright = WEAR_BRIGHTNESS[Math.max(0, Math.min(WEAR_STAGES - 1, stage))]!;
  const p = parseColor(c);
  if (!p || bright === 1) return c;
  const h = rgbToHsl(p.r, p.g, p.b);
  const t = [0, 0, 0];
  hslToRgbInto(h.h, h.s, h.l * bright, t);
  return `rgba(${Math.round(t[0]!)},${Math.round(t[1]!)},${Math.round(t[2]!)},${p.a})`;
}
