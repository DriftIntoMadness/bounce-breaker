/**
 * Pre-rendered skin sprites: body per (frame, wear stage), tiny-size body,
 * mini body, glow, orbit sprites and particle stamps. Built when the cell
 * size changes (never per frame); canvases are reused on a rebuild.
 * Drawing code only; the canvas factory is injectable so the cache logic
 * is unit-tested without a DOM.
 */
import { bodyFrames, classDiameter, frameOrder, isTransparent, lodColors, miniDiameter, miniLook } from '../../skins/body';
import { FOOTPRINT, LOD_PX } from '../../skins/catalog';
import { parseColor } from '../../skins/color';
import type { ClassicBody, Color, OrbitSprite, ParticleShape, PixelBody, PixelGrid, SkinDef } from '../../skins/types';
import { TRAIL_MAX } from '../fx/ballFx';
import { downscaleGrid, finishBody, NEW_RASTER, OLD_RASTER, wearColor, type RasterOpts } from './raster';
import { drawShape } from './shapes';
import { paintPlainTrail, paintTrail, trailFrames, trailMarkKind, type TrailGeom } from './trails';
import { WEAR_RIM, WEAR_SHADE, WEAR_STAGES } from './wear';

/**
 * Effects (stamps, auras, orbits, bursts, glow reach) are sized from at least this
 * diameter in cells, so the small classes (0.5) get effects that read like the bigger ones.
 */
export const EFFECT_REF_DIAM = 0.65;
/** Smallest particle stamp, device px (new look). */
export const MIN_STAMP_PX = 3;
/** Smallest glow reach beyond the ball's edge, device px (new look), so a glow still shows on a 10 px ball. */
export const GLOW_MIN_PX = 3;
/** Longest trail sprite, device px (longer trails stretch it). */
const TRAIL_SPRITE_MAX = 640;

/** How sprites are made: the improved look (default) or the piece-1 look (lab before/after sheets). */
export interface SpriteStyle {
  raster: RasterOpts;
  /** 'new': glow reach ≥ GLOW_MIN_PX with a flatter fade; 'old': radius × D, linear fade. */
  glow: 'new' | 'old';
  /** 'new': effects sized from max(diameter, EFFECT_REF_DIAM), stamps ≥ MIN_STAMP_PX; 'old': from the diameter. */
  fx: 'new' | 'old';
  /** 'new': tiny look and minis of pixel skins darken by HSL lightness; 'old': black overlay. */
  plainWear: 'new' | 'old';
}
export const NEW_STYLE: SpriteStyle = { raster: NEW_RASTER, glow: 'new', fx: 'new', plainWear: 'new' };
export const OLD_STYLE: SpriteStyle = { raster: OLD_RASTER, glow: 'old', fx: 'old', plainWear: 'old' };

/** Effect diameter in cells for a body diameter. */
export function fxDiameter(diam: number, style: SpriteStyle = NEW_STYLE): number {
  return style.fx === 'new' ? Math.max(diam, EFFECT_REF_DIAM) : diam;
}

/** The bits of a canvas the cache needs (HTMLCanvasElement or a test fake). */
export interface SpriteCanvas {
  width: number;
  height: number;
  getContext(type: '2d'): CanvasRenderingContext2D | null;
}
export type CanvasFactory = () => SpriteCanvas;

export const domCanvas: CanvasFactory = () => document.createElement('canvas');

const SCLERA = '#ffffff';
/** Bouncy speed streak colour (renderer.ts look). */
export const STREAK_COLOR = 'rgba(225,255,232,0.6)';
const FUSE_SPARK = '#ffe14a';

/** A pre-rendered particle stamp: shape × colour × size (in ball diameters of a skin). */
interface StampKey {
  shape: ParticleShape;
  color: Color;
  /** Size in device px of the stamp's long side at build time comes from sizeK × the skin's diameter px. */
  sizeK: number;
  /** Diameter in cells of the skin it belongs to (effect size). */
  diam: number;
  /** The ball's drawn diameter in cells: the footprint cap is measured on it. */
  ball: number;
}

/**
 * Shared stamp list: indices are stable (a rebuild re-renders the same list
 * at the new cell size), so live particles keep their stamp index.
 */
export class StampCache {
  readonly canvases: SpriteCanvas[] = [];
  private readonly keys: StampKey[] = [];
  private readonly index = new Map<string, number>();
  /** Canvases of cleared stamps, reused by get(). */
  private readonly spare: SpriteCanvas[] = [];
  private builtCell = 0;
  /** Number of times the stamps were re-rendered for a new cell size (tests). */
  builds = 0;

  constructor(
    private readonly make: CanvasFactory,
    private readonly minPx = MIN_STAMP_PX,
  ) {}

  /** Index of a stamp (created and rendered once). Call when skins are set up, not per frame. */
  get(shape: ParticleShape, color: Color, sizeK: number, diam: number, ball = diam): number {
    const k = `${shape}|${color}|${sizeK}|${diam}|${ball}`;
    let i = this.index.get(k);
    if (i === undefined) {
      i = this.keys.length;
      this.keys.push({ shape, color, sizeK, diam, ball });
      this.canvases.push(this.spare.pop() ?? this.make());
      this.index.set(k, i);
      if (this.builtCell > 0) this.render(i);
    }
    return i;
  }

  setCell(cell: number): void {
    if (cell === this.builtCell) return;
    this.builtCell = cell;
    this.builds++;
    for (let i = 0; i < this.keys.length; i++) this.render(i);
  }

  /** Cell size the stamps are rendered at (0: not yet). */
  get cell(): number {
    return this.builtCell;
  }

  /** Forgets every stamp (indices restart at 0; canvases are kept for reuse). Live particles must be cleared too. */
  clear(): void {
    for (const c of this.canvases) this.spare.push(c);
    this.canvases.length = 0;
    this.keys.length = 0;
    this.index.clear();
  }

  get size(): number {
    return this.keys.length;
  }

  private render(i: number): void {
    const k = this.keys[i]!;
    // Smooth vector shape at device resolution; never bigger than FOOTPRINT.particleSize.
    const px = Math.max(this.minPx, Math.min(k.sizeK * k.diam, FOOTPRINT.particleSize * k.ball) * this.builtCell);
    paintShape(this.canvases[i]!, k.shape, k.color, px);
  }
}

/** A smooth vector shape stamp of `px` device px (1-px margin). */
export function paintShape(c: SpriteCanvas, shape: ParticleShape, color: Color, px: number): void {
  const size = Math.ceil(px) + 2;
  c.width = size;
  c.height = size;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, size, size);
  g.imageSmoothingEnabled = true;
  drawShape(g, px < 4 ? 'dot' : shape, size / 2, size / 2, px, color);
}

/** Paints a grid at `u` device px per pixel with a `pad` px margin (canvas resized). */
export function paintGrid(c: SpriteCanvas, rows: PixelGrid, palette: Readonly<Record<string, Color>>, u: number, pad: number): void {
  const h = rows.length;
  let w = 0;
  for (const r of rows) if (r.length > w) w = r.length;
  c.width = w * u + pad * 2;
  c.height = h * u + pad * 2;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, c.width, c.height);
  for (let y = 0; y < h; y++) {
    const row = rows[y]!;
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (isTransparent(ch)) continue;
      const col = palette[ch!];
      if (col === undefined) continue;
      g.fillStyle = col;
      g.fillRect(pad + x * u, pad + y * u, u, u);
    }
  }
}

/** Darkens a drawn ball for its wear stage and adds the last stage's red rim (same as renderer.ts). */
/** stage −1: only the last stage's red rim (colours already darkened). */
function applyWear(g: CanvasRenderingContext2D, size: number, r: number, stage: number): void {
  if (stage === -1) stage = WEAR_STAGES - 1;
  else if (stage > 0) {
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = WEAR_SHADE[stage]!;
    g.fillRect(0, 0, size, size);
    g.globalCompositeOperation = 'source-over';
  }
  if (stage === WEAR_STAGES - 1) {
    g.beginPath();
    g.arc(size / 2, size / 2, Math.max(0.5, r - 0.5), 0, Math.PI * 2);
    g.lineWidth = 1;
    g.strokeStyle = WEAR_RIM;
    g.stroke();
  }
}

/** A plain ball: rim circle and fill (the classic look without a mark, used for tiny sizes and minis). */
function paintPlain(c: SpriteCanvas, diameter: number, fill: Color, rim: Color | null, stage: number, hslWear = false): number {
  if (hslWear && stage > 0) {
    // Darken the colours themselves (hue kept), then only the red rim on the last stage.
    const half = paintPlain(c, diameter, wearColor(fill, stage), rim === null ? null : wearColor(rim, stage), 0);
    if (stage === WEAR_STAGES - 1) applyWear(c.getContext('2d')!, half * 2, diameter / 2, -1);
    return half;
  }
  const size = Math.ceil(diameter) + 2;
  c.width = size;
  c.height = size;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, size, size);
  const r = diameter / 2;
  g.beginPath();
  g.arc(size / 2, size / 2, r, 0, Math.PI * 2);
  g.fillStyle = rim ?? fill;
  g.fill();
  if (rim !== null) {
    g.beginPath();
    g.arc(size / 2, size / 2, Math.max(0.5, r - 1), 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
  }
  applyWear(g, size, r, stage);
  return size / 2;
}

/** Today's ball sprite (renderer.ts drawSprite + drawDetail), so Default skins look exactly as before. */
function paintClassic(c: SpriteCanvas, diameter: number, b: ClassicBody, stage: number): number {
  const half = paintPlain(c, diameter, b.fill, b.rim, 0);
  const g = c.getContext('2d')!;
  const size = half * 2;
  const r = diameter / 2;
  if (r >= 2) classicDetail(g, b, size / 2, r);
  applyWear(g, size, r, stage);
  return half;
}

function classicDetail(g: CanvasRenderingContext2D, b: ClassicBody, c: number, r: number): void {
  const u = Math.max(1, Math.round(r * 0.3));
  g.fillStyle = b.accent;
  switch (b.detail) {
    case 'core':
      g.beginPath();
      g.arc(c, c, Math.max(1, r * 0.3), 0, Math.PI * 2);
      g.fill();
      g.fillStyle = FUSE_SPARK;
      g.fillRect(Math.round(c + r * 0.45), Math.round(c - r * 0.95), u, u);
      break;
    case 'flame':
      g.beginPath();
      g.arc(c, c + r * 0.15, Math.max(1, r * 0.45), 0, Math.PI * 2);
      g.fill();
      g.fillRect(Math.round(c - u / 2), Math.round(c - r * 0.85), u, Math.max(1, Math.round(r * 0.9)));
      break;
    case 'split':
      g.fillRect(Math.round(c - Math.max(1, r * 0.2) / 2), Math.round(c - r * 0.8), Math.max(1, Math.round(r * 0.2)), Math.max(1, Math.round(r * 1.6)));
      break;
    case 'steel':
      g.fillRect(Math.round(c - r * 0.5), Math.round(c - r * 0.5), u, u);
      g.fillRect(Math.round(c + r * 0.15), Math.round(c + r * 0.15), Math.max(1, u - 1), Math.max(1, u - 1));
      break;
    case 'eye':
      g.fillStyle = SCLERA;
      g.beginPath();
      g.arc(c, c, Math.max(1, r * 0.52), 0, Math.PI * 2);
      g.fill();
      g.fillStyle = b.accent;
      g.beginPath();
      g.arc(c + r * 0.16, c, Math.max(0.75, r * 0.26), 0, Math.PI * 2);
      g.fill();
      break;
    case 'shine':
      g.fillRect(Math.round(c - r * 0.5), Math.round(c - r * 0.5), u, u);
      break;
    case 'none':
      break;
  }
}

/** A pixel body frame: rasterised (raster.ts) into a D × D sprite with a 1-px margin. `base` = downscaleGrid of the frame (shared by the wear stages). */
function paintPixels(c: SpriteCanvas, base: Uint8ClampedArray, D: number, b: PixelBody, stage: number, opts: RasterOpts): number {
  const size = D + 2;
  c.width = size;
  c.height = size;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, size, size);
  const img = g.createImageData(D, D);
  img.data.set(base);
  finishBody(img.data, D, stage, b.outline, opts);
  g.putImageData(img, 1, 1);
  return size / 2;
}

/** rgba() of a colour with its alpha multiplied by k. */
function fade(color: Color, k: number): string {
  const p = parseColor(color);
  if (!p) return color;
  return `rgba(${p.r},${p.g},${p.b},${(p.a * k).toFixed(3)})`;
}

function paintGlow(c: SpriteCanvas, D: number, color: Color, radius: number, style: 'new' | 'old'): number {
  // New look: a soft transparent halo reaching at most FOOTPRINT.glowReach diameters past the rim
  // (at least GLOW_MIN_PX so it shows on small balls).
  const reach = style === 'new' ? Math.min(Math.max(GLOW_MIN_PX, radius * D), FOOTPRINT.glowReach * D) : radius * D;
  const R = D / 2 + reach;
  const size = Math.ceil(R * 2) + 2;
  c.width = size;
  c.height = size;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, size, size);
  const grad = g.createRadialGradient(size / 2, size / 2, D * (style === 'new' ? 0.4 : 0.3), size / 2, size / 2, R);
  if (style === 'new') {
    grad.addColorStop(0, fade(color, 0.7));
    grad.addColorStop(0.35, fade(color, 0.42));
    grad.addColorStop(0.7, fade(color, 0.14));
  } else grad.addColorStop(0, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(size / 2, size / 2, R, 0, Math.PI * 2);
  g.fill();
  return size / 2;
}

/** Everything pre-rendered for one skin at one cell size. */
export class SkinSprites {
  readonly def: SkinDef;
  /** Diameter in cells (from BALL_LOOKS). */
  readonly diam: number;
  /** Ball diameter in device px at the current cell size. */
  D = 0;
  /** Effect diameter in cells (fxDiameter) and in device px at the current cell size. */
  readonly fxDiam: number;
  E = 0;
  readonly style: SpriteStyle;
  /** True when the ball is too small for its pixels (LOD_PX): plain body colours, plain trail, no effects. */
  lod = false;
  /** Frame order (ping-pong expanded) and frames per second (0: still). */
  readonly order: Uint8Array;
  readonly fps: number;
  /** body[frame × WEAR_STAGES + stage]. */
  readonly body: SpriteCanvas[];
  bodyHalf = 0;
  /** Tiny-size body per wear stage. */
  readonly lodBody: SpriteCanvas[];
  lodHalf = 0;
  /** Splitter minis per wear stage (Splitter skins only). */
  readonly mini: SpriteCanvas[];
  miniHalf = 0;
  readonly glow: SpriteCanvas | null;
  glowHalf = 0;
  readonly orbit: SpriteCanvas[] = [];
  readonly orbitHalf: number[] = [];
  /** Trail sprite per phase frame (trails.ts), its geometry, and the tiny-look trail. */
  readonly trail: SpriteCanvas[] = [];
  trailGeo: TrailGeom = { ox: 0, hy: 0, len: 1 };
  readonly lodTrail: SpriteCanvas;
  lodTrailGeo: TrailGeom = { ox: 0, hy: 0, len: 1 };
  /** Bouncy speed streak (Bouncy skins only): a thin bright line that fades out. */
  readonly streak: SpriteCanvas | null;
  streakGeo: TrailGeom = { ox: 0, hy: 0, len: 1 };
  /** Splitter minis' trail (Splitter skins only). */
  readonly miniTrail: SpriteCanvas | null;
  miniTrailGeo: TrailGeom = { ox: 0, hy: 0, len: 1 };
  /** Soft marks drawn along the trail (dots, twinkles, bubbles, stardust), one per mark colour; size in px. */
  readonly marks: SpriteCanvas[] = [];
  markPx = 0;
  /** The crowd version of a skin ('<id>#lite'): its trail is drawn as batched wedges. */
  readonly crowd: boolean;
  /** Trail width at the ball, device px (capped at FOOTPRINT.trailWidth diameters). */
  trailW = 1;
  /** Number of times the sprites were (re)built (tests). */
  builds = 0;
  private readonly frames: PixelGrid[];
  private builtCell = 0;
  /** The skin whose body / tiny / mini canvases this one shares (a crowd copy of it), or null. */
  private readonly share: SkinSprites | null;

  /**
   * `share`: a skin with the same body (e.g. the full skin of a crowd copy): its body, tiny-size
   * and mini canvases are used as they are, not painted again.
   */
  constructor(def: SkinDef, make: CanvasFactory, style: SpriteStyle = NEW_STYLE, share: SkinSprites | null = null) {
    this.def = def;
    this.style = style;
    this.crowd = def.id.endsWith('#lite');
    this.diam = classDiameter(def.cls);
    this.fxDiam = fxDiameter(this.diam, style);
    const b = def.body;
    this.frames = b.kind === 'pixels' ? bodyFrames(b) : [];
    const nFrames = Math.max(1, this.frames.length);
    this.order = Uint8Array.from(frameOrder(nFrames, b.kind === 'pixels' && !!b.anim?.pingPong));
    this.fps = b.kind === 'pixels' && b.anim ? b.anim.fps : 0;
    this.share = share !== null && share.def.cls === def.cls && share.body.length === nFrames * WEAR_STAGES ? share : null;
    if (this.share) {
      this.body = this.share.body;
      this.lodBody = this.share.lodBody;
      this.mini = this.share.mini;
    } else {
      this.body = [];
      this.lodBody = [];
      this.mini = [];
      for (let i = 0; i < nFrames * WEAR_STAGES; i++) this.body.push(make());
      for (let s = 0; s < WEAR_STAGES; s++) this.lodBody.push(make());
      if (def.cls === 'splitter') for (let s = 0; s < WEAR_STAGES; s++) this.mini.push(make());
    }
    this.glow = b.kind === 'pixels' && b.glow ? make() : null;
    for (let i = 0; i < (def.effects?.orbit?.sprites.length ?? 0); i++) this.orbit.push(make());
    for (let i = 0; i < trailFrames(def.trail.kind); i++) this.trail.push(make());
    this.lodTrail = make();
    this.miniTrail = def.cls === 'splitter' ? make() : null;
    this.streak = def.cls === 'bouncy' ? make() : null;
    const mk = trailMarkKind(def.trail.kind);
    if (mk !== null) {
      const n = def.trail.kind === 'sparkle' ? Math.max(1, def.trail.colors.length - 1) : def.trail.kind === 'bubbles' ? 1 : def.trail.colors.length;
      for (let i = 0; i < n; i++) this.marks.push(make());
    }
  }

  /** Number of canvases this skin holds (shared ones not counted). */
  get canvasCount(): number {
    return (this.share ? 0 : this.body.length + this.lodBody.length + this.mini.length) + (this.glow ? 1 : 0) + this.orbit.length + this.trail.length + 1 + (this.miniTrail ? 1 : 0) + (this.streak ? 1 : 0) + this.marks.length;
  }

  /** Cell size (device px) the sprites are rendered at (0: not yet). */
  get cell(): number {
    return this.builtCell;
  }

  /** True when the body canvases belong to another skin's sprites. */
  get shared(): boolean {
    return this.share !== null;
  }

  /** Re-renders every sprite for a new cell size (device px per cell); no-op when unchanged. */
  setCell(cell: number): void {
    if (cell === this.builtCell) return;
    this.builtCell = cell;
    this.builds++;
    const b = this.def.body;
    const exact = this.diam * cell;
    const D = Math.max(3, Math.round(exact));
    this.D = D;
    this.E = Math.max(D, this.fxDiam * cell);
    const hw = this.style.plainWear === 'new' && b.kind === 'pixels';
    this.lod = b.kind === 'pixels' && D < LOD_PX;
    if (this.share) {
      // Same body: the owner paints it (once per cell size).
      this.share.setCell(cell);
      this.bodyHalf = this.share.bodyHalf;
      this.lodHalf = this.share.lodHalf;
      this.miniHalf = this.share.miniHalf;
      if (this.glow && b.kind === 'pixels' && b.glow) this.glowHalf = paintGlow(this.glow, D, b.glow.color, b.glow.radius, this.style.glow);
      this.paintOrbit();
      this.paintTrails(cell);
      return;
    }
    const lc = lodColors(b);
    for (let s = 0; s < WEAR_STAGES; s++) {
      this.lodHalf = paintPlain(this.lodBody[s]!, Math.max(lc.rim !== null ? 3 : 2, exact), lc.fill, lc.rim, s, hw);
    }
    if (b.kind === 'classic') {
      const d = Math.max(b.rim !== null ? 3 : 2, exact);
      for (let s = 0; s < WEAR_STAGES; s++) this.bodyHalf = paintClassic(this.body[s]!, d, b, s);
    } else {
      for (let f = 0; f < this.frames.length; f++) {
        const base = downscaleGrid(this.frames[f]!, b.palette, D, this.style.raster.downscale);
        for (let s = 0; s < WEAR_STAGES; s++) this.bodyHalf = paintPixels(this.body[f * WEAR_STAGES + s]!, base, D, b, s, this.style.raster);
      }
      if (this.glow && b.glow) this.glowHalf = paintGlow(this.glow, D, b.glow.color, b.glow.radius, this.style.glow);
    }
    if (this.mini.length > 0) {
      const ml = miniLook(b);
      const md = Math.max(ml.rim !== null ? 3 : 2, miniDiameter() * cell);
      for (let s = 0; s < WEAR_STAGES; s++) this.miniHalf = paintPlain(this.mini[s]!, md, ml.fill, ml.rim, s, hw);
    }
    this.paintOrbit();
    this.paintTrails(cell);
  }

  /** Trail sprites (smooth tapered ribbons that fade out), the tiny-look and mini trails, and the trail marks. */
  private paintTrails(cell: number): void {
    const t = this.def.trail;
    const W = Math.max(2, Math.min(t.width ?? 0.9, FOOTPRINT.trailWidth) * this.D);
    this.trailW = W;
    const len = Math.max(8, Math.min(TRAIL_SPRITE_MAX, Math.round(TRAIL_MAX * (t.length ?? 1) * cell)));
    for (let f = 0; f < this.trail.length; f++) this.trailGeo = paintTrail(this.trail[f]!, t, W, len, f);
    this.lodTrailGeo = paintPlainTrail(this.lodTrail, t.colors[0]!, undefined, W, len);
    if (this.streak) this.streakGeo = paintPlainTrail(this.streak, STREAK_COLOR, undefined, Math.max(1.5, this.D * 0.12), len);
    if (this.miniTrail) {
      const b = this.def.body;
      const outer = b.mini?.trail ?? t.colors[0]!;
      const core = b.mini?.trailCore ?? (b.mini ? undefined : t.colors[1]);
      const md = Math.max(2, miniDiameter() * cell);
      this.miniTrailGeo = paintPlainTrail(this.miniTrail, outer, core, Math.max(1.5, md * 0.7), Math.max(8, Math.min(TRAIL_SPRITE_MAX, Math.round(TRAIL_MAX * cell))));
    }
    const mk = trailMarkKind(t.kind);
    if (mk !== null && this.marks.length > 0) {
      const px = Math.max(3, Math.round(W * (mk === 'ring' ? 0.5 : mk === 'spark' ? 0.55 : 0.5)));
      this.markPx = px;
      const off = t.kind === 'sparkle' ? 1 : 0;
      for (let i = 0; i < this.marks.length; i++) {
        const color = t.kind === 'bubbles' ? t.colors[0]! : t.colors[i + off]!;
        paintShape(this.marks[i]!, mk === 'spark' ? 'spark' : mk === 'ring' ? 'ring' : mk === 'dust' ? 'ember' : 'dot', color, px);
      }
    }
  }

  private paintOrbit(): void {
    const orb = this.def.effects?.orbit;
    if (orb) {
      // Small (≤ FOOTPRINT.orbitSize), smooth: shapes as vector paths, grids area-averaged (no blocky upscale).
      const px = Math.max(3, Math.round(Math.min(orb.size * this.E, FOOTPRINT.orbitSize * this.D)));
      orb.sprites.forEach((sp: OrbitSprite, i) => {
        const c = this.orbit[i]!;
        if ('rows' in sp) paintSmoothGrid(c, sp.rows, sp.palette, px);
        else paintShape(c, sp.shape, sp.color, px);
        this.orbitHalf[i] = c.width / 2;
      });
    }
  }
}

/** A small pixel grid drawn smooth: area-averaged down to `px` device px (1-px margin). */
export function paintSmoothGrid(c: SpriteCanvas, rows: PixelGrid, palette: Readonly<Record<string, Color>>, px: number): void {
  const size = px + 2;
  c.width = size;
  c.height = size;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, size, size);
  const img = g.createImageData(px, px);
  img.data.set(downscaleGrid(rows, palette, px, 'average'));
  g.putImageData(img, 1, 1);
}
