/** Colour parsing and HSL for skins (pure, no DOM). */

export interface Rgba {
  r: number;
  g: number;
  b: number;
  /** 0–1. */
  a: number;
}

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const FN = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*(0|1|0?\.\d+|1\.0+))?\s*\)$/i;

/** Parses '#rgb', '#rrggbb', '#rrggbbaa', 'rgb(…)' or 'rgba(…)'; null when not valid. */
export function parseColor(c: string): Rgba | null {
  const h = HEX.exec(c);
  if (h) {
    let s = h[1]!;
    if (s.length === 3) s = s[0]! + s[0]! + s[1]! + s[1]! + s[2]! + s[2]!;
    const n = parseInt(s.slice(0, 6), 16);
    const a = s.length === 8 ? parseInt(s.slice(6, 8), 16) / 255 : 1;
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a };
  }
  const f = FN.exec(c);
  if (f) {
    const r = Number(f[1]);
    const g = Number(f[2]);
    const b = Number(f[3]);
    if (r > 255 || g > 255 || b > 255) return null;
    if (f[4] !== undefined && c.toLowerCase().startsWith('rgb(')) return null;
    return { r, g, b, a: f[4] === undefined ? 1 : Number(f[4]) };
  }
  return null;
}

export interface Hsl {
  /** Degrees 0–360. */
  h: number;
  s: number;
  l: number;
}

export function rgbToHsl(r: number, g: number, b: number): Hsl {
  const t = [0, 0, 0];
  rgbToHslInto(r, g, b, t);
  return { h: t[0]!, s: t[1]!, l: t[2]! };
}

/** rgbToHsl into out = [h, s, l] (no allocation; for per-pixel loops). */
export function rgbToHslInto(r: number, g: number, b: number, out: number[]): void {
  const R = r / 255;
  const G = g / 255;
  const B = b / 255;
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const l = (max + min) / 2;
  const d = max - min;
  out[2] = l;
  if (d === 0) {
    out[0] = 0;
    out[1] = 0;
    return;
  }
  out[1] = Math.min(1, d / (1 - Math.abs(2 * l - 1)));
  let h: number;
  if (max === R) h = ((G - B) / d) % 6;
  else if (max === G) h = (B - R) / d + 2;
  else h = (R - G) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  out[0] = h;
}

/** '#rrggbb' of a colour (alpha dropped). */
export function toHex(c: Rgba): string {
  const n = (c.r << 16) | (c.g << 8) | c.b;
  return '#' + n.toString(16).padStart(6, '0');
}

/** HSL (h degrees, s and l 0–1) → r, g, b 0–255 written into `out`. */
export function hslToRgbInto(h: number, s: number, l: number, out: number[]): void {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r = 0;
  let g = 0;
  let b = 0;
  if (hp < 1) {
    r = c;
    g = x;
  } else if (hp < 2) {
    r = x;
    g = c;
  } else if (hp < 3) {
    g = c;
    b = x;
  } else if (hp < 4) {
    g = x;
    b = c;
  } else if (hp < 5) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }
  const m = l - c / 2;
  out[0] = (r + m) * 255;
  out[1] = (g + m) * 255;
  out[2] = (b + m) * 255;
}
