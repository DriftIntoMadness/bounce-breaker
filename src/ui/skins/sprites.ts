/**
 * Pre-rendered skin sprites: body per (frame, wear stage), tiny-size body,
 * mini body, glow, orbit sprites and particle stamps. Built when the cell
 * size changes (never per frame); canvases are reused on a rebuild.
 * Drawing code only; the canvas factory is injectable so the cache logic
 * is unit-tested without a DOM.
 */
import { bodyFrames, classDiameter, frameOrder, isTransparent, lodColors, miniDiameter, miniLook } from '../../skins/body';
import { LOD_PX, SHAPE_MASKS } from '../../skins/catalog';
import { parseColor } from '../../skins/color';
import type { ClassicBody, Color, OrbitSprite, ParticleShape, PixelBody, PixelGrid, SkinDef } from '../../skins/types';
import { downscaleGrid, finishBody, NEW_RASTER, OLD_RASTER, wearColor, type RasterOpts } from './raster';
import { WEAR_RIM, WEAR_SHADE, WEAR_STAGES } from './wear';

/**
 * Effects (stamps, auras, orbits, bursts, glow reach) are sized from at least this
 * diameter in cells, so the small classes (0.5) get effects that read like the bigger ones.
 */
export const EFFECT_REF_DIAM = 0.65;
/** Smallest particle stamp, device px (new look). */
export const MIN_STAMP_PX = 3;
/** Smallest glow reach beyond the ball's edge, device px (new look). */
export const GLOW_MIN_PX = 8;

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
const FUSE_SPARK = '#ffe14a';

/** A pre-rendered particle stamp: shape × colour × size (in ball diameters of a skin). */
interface StampKey {
  shape: ParticleShape;
  color: Color;
  /** Size in device px of the stamp's long side at build time comes from sizeK × the skin's diameter px. */
  sizeK: number;
  /** Diameter in cells of the skin it belongs to. */
  diam: number;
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
  get(shape: ParticleShape, color: Color, sizeK: number, diam: number): number {
    const k = `${shape}|${color}|${sizeK}|${diam}`;
    let i = this.index.get(k);
    if (i === undefined) {
      i = this.keys.length;
      this.keys.push({ shape, color, sizeK, diam });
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
    const px = Math.max(this.minPx, Math.round(k.sizeK * k.diam * this.builtCell));
    let mask = SHAPE_MASKS[k.shape];
    if (px < mask.length + 1) mask = SHAPE_MASKS.dot;
    const u = Math.max(1, Math.round(px / mask.length));
    paintGrid(this.canvases[i]!, mask, { '#': k.color }, u, 0);
  }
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
  // Reach from the body size (a big glow stays as designed); at least GLOW_MIN_PX so it reads on small balls.
  const reach = style === 'new' ? Math.max(radius * D, GLOW_MIN_PX) : radius * D;
  const R = D / 2 + reach;
  const size = Math.ceil(R * 2) + 2;
  c.width = size;
  c.height = size;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, size, size);
  const grad = g.createRadialGradient(size / 2, size / 2, D * 0.3, size / 2, size / 2, R);
  grad.addColorStop(0, color);
  if (style === 'new') {
    // Flatter fade: stays strong past the ball's edge, then falls off.
    grad.addColorStop(0.55, fade(color, 0.75));
    grad.addColorStop(0.8, fade(color, 0.3));
  }
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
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
  }

  /** Number of canvases this skin holds (shared ones not counted). */
  get canvasCount(): number {
    return (this.share ? 0 : this.body.length + this.lodBody.length + this.mini.length) + (this.glow ? 1 : 0) + this.orbit.length;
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
  }

  private paintOrbit(): void {
    const orb = this.def.effects?.orbit;
    if (orb) {
      const px = Math.max(this.style.fx === 'new' ? 4 : 2, Math.round(orb.size * this.E));
      orb.sprites.forEach((sp: OrbitSprite, i) => {
        const c = this.orbit[i]!;
        if ('rows' in sp) {
          const u = Math.max(1, Math.round(px / sp.rows.length));
          paintGrid(c, sp.rows, sp.palette, u, 0);
        } else {
          let mask = SHAPE_MASKS[sp.shape];
          if (px < mask.length + 1) mask = SHAPE_MASKS.dot;
          paintGrid(c, mask, { '#': sp.color }, Math.max(1, Math.round(px / mask.length)), 0);
        }
        this.orbitHalf[i] = c.width / 2;
      });
    }
  }
}
