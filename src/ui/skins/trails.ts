/**
 * Trail sprites (owner, 2026-12-18: "no pixelated trails, high quality, transparent"): every
 * trail kind is pre-rendered once per cell size as a smooth anti-aliased ribbon at device
 * resolution that tapers to a point and fades to transparent along its length. The engine
 * draws one sprite per ball, rotated along the ball's direction and stretched to its trail
 * length (smoothing on). Animated kinds (ribbon, doubleHelix, zigzag) get a few phase frames.
 * Particle-style details (dots, twinkles, bubbles, stardust, embers, comet sparks) are not in
 * the sprite: the engine draws them as small soft round stamps (marks / particles).
 *
 * Sprite layout: the ball's centre is at (ox, hy); the trail runs towards +x for `len` px.
 */
import type { Color, TrailDef, TrailKind } from '../../skins/types';
import type { SpriteCanvas } from './sprites';

const TAU = Math.PI * 2;
/** Polygon samples along a band. */
const N = 40;

/** Phase frames of an animated trail kind (1 = still). */
export function trailFrames(kind: TrailKind): number {
  return kind === 'ribbon' || kind === 'doubleHelix' ? 8 : kind === 'zigzag' ? 4 : 1;
}

/** Trail kinds drawn additively ('lighter'). */
export function trailAdditive(kind: TrailKind): boolean {
  return kind === 'glow' || kind === 'comet';
}

/** Kinds with marks drawn live along the trail (soft stamps), and which mark shape. */
export function trailMarkKind(kind: TrailKind): 'dot' | 'spark' | 'ring' | 'dust' | null {
  switch (kind) {
    case 'dots':
      return 'dot';
    case 'sparkle':
      return 'spark';
    case 'bubbles':
      return 'ring';
    case 'pixelDust':
      return 'dust';
    default:
      return null;
  }
}

export interface TrailGeom {
  /** Ball centre in the sprite (x) and half the sprite height (y). */
  ox: number;
  hy: number;
  /** Trail length in sprite px. */
  len: number;
}

function hash(a: number, b: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be59b, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x27d4eb2f);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

type Centre = (t: number) => number;
const STRAIGHT: Centre = () => 0;

/**
 * A filled band along the trail from fraction t0 to t1: width w0 → w1 (eased), centre line
 * y = centre(t), round ends. `blur` px: soft edges (shadow).
 */
function band(g: CanvasRenderingContext2D, geo: TrailGeom, color: Color | undefined, t0: number, t1: number, w0: number, w1: number, centre: Centre = STRAIGHT, blur = 0): void {
  if (color === undefined || w0 <= 0) return;
  const { ox, hy, len } = geo;
  const xs: number[] = [];
  const ys: number[] = [];
  const ws: number[] = [];
  for (let k = 0; k <= N; k++) {
    const u = k / N;
    const t = t0 + (t1 - t0) * u;
    xs.push(ox + t * len);
    ys.push(hy + centre(t));
    // Ease: stays wide near the ball, then narrows.
    const e = u * u * (3 - 2 * u);
    ws.push(Math.max(0.25, w0 + (w1 - w0) * (0.35 * u + 0.65 * e)));
  }
  g.save();
  g.fillStyle = color;
  if (blur > 0) {
    g.shadowColor = color;
    g.shadowBlur = blur;
  }
  g.beginPath();
  // Upper edge forward, lower edge back (normals from the neighbours).
  const nx: number[] = [];
  const ny: number[] = [];
  for (let k = 0; k <= N; k++) {
    const a = Math.max(0, k - 1);
    const b = Math.min(N, k + 1);
    const dx = xs[b]! - xs[a]!;
    const dy = ys[b]! - ys[a]!;
    const l = Math.hypot(dx, dy) || 1;
    nx.push(-dy / l);
    ny.push(dx / l);
  }
  for (let k = 0; k <= N; k++) {
    const x = xs[k]! + nx[k]! * ws[k]! * 0.5;
    const y = ys[k]! + ny[k]! * ws[k]! * 0.5;
    if (k === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  // Round tail end.
  g.arc(xs[N]!, ys[N]!, ws[N]! * 0.5, Math.atan2(ny[N]!, nx[N]!), Math.atan2(ny[N]!, nx[N]!) - Math.PI, true);
  for (let k = N; k >= 0; k--) g.lineTo(xs[k]! - nx[k]! * ws[k]! * 0.5, ys[k]! - ny[k]! * ws[k]! * 0.5);
  // Round head end.
  g.arc(xs[0]!, ys[0]!, ws[0]! * 0.5, Math.atan2(-ny[0]!, -nx[0]!), Math.atan2(-ny[0]!, -nx[0]!) - Math.PI, true);
  g.closePath();
  g.fill();
  g.restore();
}

/**
 * A soft haze band (no blur, which is slow to build and grows the sprite): three nested bands at a
 * third of the colour's alpha each, so the edge falls off in steps that read as soft.
 */
function haze(g: CanvasRenderingContext2D, geo: TrailGeom, color: Color | undefined, t1: number, w0: number, w1: number): void {
  if (color === undefined) return;
  g.save();
  g.globalAlpha = 0.45;
  band(g, geo, color, 0, t1, w0, w1);
  band(g, geo, color, 0, t1 * 0.95, w0 * 0.72, w1 * 0.72);
  band(g, geo, color, 0, t1 * 0.9, w0 * 0.45, w1 * 0.45);
  g.restore();
}

/** Fades the whole sprite to transparent along the trail (the head stays opaque). */
function fadeOut(g: CanvasRenderingContext2D, c: SpriteCanvas, geo: TrailGeom): void {
  g.save();
  g.globalCompositeOperation = 'destination-in';
  const grad = g.createLinearGradient(geo.ox, 0, geo.ox + geo.len, 0);
  grad.addColorStop(0, 'rgba(0,0,0,1)');
  grad.addColorStop(0.3, 'rgba(0,0,0,0.85)');
  grad.addColorStop(0.65, 'rgba(0,0,0,0.42)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, c.width, c.height);
  g.restore();
}

/**
 * Paints frame `frame` of `t`'s sprite: W = width at the ball (device px, already capped),
 * len = length in device px. Returns the geometry. Build time only (allocates).
 */
export function paintTrail(c: SpriteCanvas, t: TrailDef, W: number, len: number, frame: number): TrailGeom {
  const pad = 2;
  const ox = pad + Math.ceil(W / 2);
  c.width = Math.ceil(ox + len + W / 2 + pad);
  c.height = Math.ceil(W + pad * 2);
  const geo: TrailGeom = { ox, hy: c.height / 2, len };
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, c.width, c.height);
  g.imageSmoothingEnabled = true;
  const col = t.colors;
  const nF = trailFrames(t.kind);
  const ph = (frame / nF) * TAU;
  const w = W;
  switch (t.kind) {
    case 'plain':
      band(g, geo, col[0], 0, 1, w, w * 0.12);
      band(g, geo, col[1], 0, 0.6, w * 0.42, w * 0.08);
      break;
    case 'twoTone':
      band(g, geo, col[0], 0, 1, w * 0.5, w * 0.08, (u) => -w * 0.25 * (1 - u));
      band(g, geo, col[1], 0, 1, w * 0.5, w * 0.08, (u) => w * 0.25 * (1 - u));
      band(g, geo, col[2], 0, 0.6, w * 0.2, w * 0.05);
      break;
    case 'tapered':
      band(g, geo, col[0], 0, 1, w, w * 0.03);
      band(g, geo, col[1], 0, 0.38, w * 0.55, w * 0.12);
      break;
    case 'dashed': {
      for (let d = 0; d < 4; d++) {
        const k = 1 - d * 0.18;
        band(g, geo, col[0], d / 4 + 0.02, (d + 0.55) / 4, w * 0.72 * k, w * 0.6 * k);
      }
      band(g, geo, col[1], 0, 0.9, w * 0.16, w * 0.05);
      break;
    }
    case 'ribbon': {
      const wave: Centre = (u) => Math.sin(u * 9 - ph) * w * 0.27 * Math.min(1, u * 3) * (1 - 0.45 * u);
      band(g, geo, col[0], 0, 1, w * 0.46, w * 0.1, wave);
      band(g, geo, col[1], 0, 1, w * 0.14, w * 0.05, wave);
      break;
    }
    case 'dots':
      // The dots are marks; a faint guide line keeps the trail readable.
      band(g, geo, col[0], 0, 0.85, w * 0.22, w * 0.05);
      break;
    case 'sparkle':
      band(g, geo, col[0], 0, 1, w * 0.62, w * 0.08);
      break;
    case 'bubbles':
      band(g, geo, col[1], 0, 1, w * 0.6, w * 0.1);
      break;
    case 'pixelDust':
      band(g, geo, col[0], 0, 0.8, w * 0.28, w * 0.05);
      break;
    case 'glow':
      haze(g, geo, col[0], 1, w, w * 0.2);
      band(g, geo, col[1], 0, 0.85, w * 0.55, w * 0.1);
      band(g, geo, col[2], 0, 0.6, w * 0.22, w * 0.05);
      break;
    case 'embers':
      band(g, geo, col[0], 0, 1, w * 0.62, w * 0.08);
      band(g, geo, col[1], 0, 0.5, w * 0.24, w * 0.06);
      break;
    case 'zigzag': {
      haze(g, geo, col[1], 1, w * 0.8, w * 0.15);
      const K = 6;
      const offs: number[] = [];
      for (let j = 0; j <= K; j++) offs.push(j === 0 ? 0 : (j & 1 ? 1 : -1) * (0.6 + 0.4 * hash(j, frame + 1)));
      const zig: Centre = (u) => {
        const x = u * K;
        const j = Math.min(K - 1, Math.floor(x));
        const f = x - j;
        // Smooth (eased) between the zig points: a flowing electric wave, no hard corners.
        const e = f * f * (3 - 2 * f);
        return (offs[j]! + (offs[j + 1]! - offs[j]!) * e) * w * 0.3 * (1 - 0.3 * u);
      };
      band(g, geo, col[0], 0, 1, w * 0.18, w * 0.06, zig);
      break;
    }
    case 'rainbow': {
      const n = col.length;
      const bw = w / n;
      for (let k = 0; k < n; k++) {
        const off = (k - (n - 1) / 2) * bw;
        band(g, geo, col[k], 0, 1, bw * 1.08, bw * 0.15, (u) => off * (1 - 0.75 * u));
      }
      break;
    }
    case 'afterimage':
      band(g, geo, col[0], 0, 1, w * 0.5, w * 0.06);
      break;
    case 'doubleHelix': {
      const a: Centre = (u) => Math.sin(u * 9 - ph) * w * 0.38 * Math.min(1, u * 3) * (1 - 0.4 * u);
      const b: Centre = (u) => -a(u);
      band(g, geo, col[2], 0, 0.8, w * 0.15, w * 0.04);
      band(g, geo, col[0], 0, 1, w * 0.2, w * 0.06, a);
      band(g, geo, col[1], 0, 1, w * 0.2, w * 0.06, b);
      break;
    }
    case 'comet':
      haze(g, geo, col[0], 1, w, w * 0.25);
      band(g, geo, col[1], 0, 0.75, w * 0.6, w * 0.1);
      band(g, geo, col[2], 0, 0.5, w * 0.28, w * 0.05);
      break;
  }
  fadeOut(g, c, geo);
  return geo;
}

/** A plain tapered trail in one or two colours (tiny look, Splitter minis). */
export function paintPlainTrail(c: SpriteCanvas, outer: Color, core: Color | undefined, W: number, len: number): TrailGeom {
  return paintTrail(c, { kind: 'plain', colors: core === undefined ? [outer] : [outer, core] }, W, len, 0);
}
