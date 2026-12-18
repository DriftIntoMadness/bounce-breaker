/**
 * The box reveal's ball (docs/specs/skins.md §2): the new skin floats gently in the middle of the
 * reveal frame with its trail and effects, sized so the ball plus everything it draws (glow, aura,
 * orbit, ambient particles, trail) always stays inside the frame, at any frame size.
 *
 * `revealReach` and `revealLayout` are plain maths (unit-tested); `RevealBall` drives a
 * SkinRenderer on a canvas (the frame) and allocates nothing per frame.
 */
import { classDiameter } from '../../skins/body';
import { FOOTPRINT } from '../../skins/catalog';
import type { SkinDef } from '../../skins/types';
import { SkinRenderer } from './engine';
import { PREVIEW_BG } from './preview';
import { fxDiameter, GLOW_MIN_PX, MIN_STAMP_PX, type CanvasFactory } from './sprites';

/** The ball's diameter as a share of the frame's shorter side, when its effects leave room. */
export const REVEAL_BALL_K = 0.34;
/** Float amplitude as a share of the frame's width / height (gentle). */
export const FLOAT_AX = 0.05;
export const FLOAT_AY = 0.06;
/** Float speed (radians per second of the figure-eight). */
const FLOAT_W = 1.1;
/** Trail length behind the floating ball, in ball diameters (at the float's top speed). */
export const REVEAL_TRAIL_D = 0.9;
/** Empty border kept inside the frame (device px, × dpr by the caller). */
export const REVEAL_MARGIN_PX = 4;
/** Share of an ambient particle's life (fading out) that must stay inside the frame. */
export const AMBIENT_SEEN = 0.6;
/** Smallest ball (device px) even for skins with very far-reaching effects. */
const MIN_BALL_PX = 12;

/**
 * How far a skin's drawing reaches from the ball's centre while it floats: `d` ball diameters plus
 * `px` device px (fixed-size minimums such as the glow's). Bursts (bounce, break, spawn entrance)
 * are not played in the reveal: they fly several diameters and would leave the frame.
 */
export interface RevealReach {
  d: number;
  px: number;
}

/**
 * Steady-state reach of a skin (see RevealReach), mirroring how the engine draws it: every effect
 * is clamped to the owner's footprint caps (FOOTPRINT in src/skins/catalog.ts, applied at draw time
 * in engine.ts / sprites.ts), so the reach is small and the reveal ball big.
 */
export function revealReach(def: SkinDef): RevealReach {
  const diam = classDiameter(def.cls);
  // Effects are sized from the effect diameter (>= the body diameter on small classes), then capped in body diameters.
  const r = fxDiameter(diam) / diam;
  const dot = FOOTPRINT.particleSize / 2;
  let d = 0.5;
  // Smooth round edge (anti-aliasing) and sprite rounding.
  let px = 2;
  const b = def.body;
  if (b.kind === 'pixels' && b.glow) {
    d = Math.max(d, 0.5 + Math.min(b.glow.radius, FOOTPRINT.glowReach));
    px = Math.max(px, GLOW_MIN_PX + 2);
  }
  const e = def.effects;
  const a = e?.aura;
  if (a) {
    if (a.kind === 'pulseRing') d = Math.max(d, Math.min(a.size * r, FOOTPRINT.ringSize) / 2 + (a.width ?? 0.08) * r);
    else if (a.kind === 'halo') d = Math.max(d, Math.min(a.size, FOOTPRINT.haloRadius) + dot);
    else if (a.kind === 'rays') d = Math.max(d, Math.min(a.size * r, FOOTPRINT.raysReach) + 0.05);
    else d = Math.max(d, 0.5 + Math.min(a.size * r, FOOTPRINT.flickerReach) + 0.1);
    px = Math.max(px, MIN_STAMP_PX);
  }
  const o = e?.orbit;
  if (o) d = Math.max(d, Math.min(o.radius * r, FOOTPRINT.orbitRadius) + FOOTPRINT.orbitSize / 2);
  const am = e?.ambient;
  if (am) {
    // Ambient particles fade out over their life: counted up to AMBIENT_SEEN of it (past that they
    // are faint specks drifting away, which may leave the frame like sparks leave a ball in play).
    const g = Math.abs(am.gravity ?? 0);
    const life = am.life * AMBIENT_SEEN;
    d = Math.max(d, r * ((am.spread ?? 0.5) + am.speed * life + 0.5 * g * life * life) + dot);
    px = Math.max(px, MIN_STAMP_PX);
  }
  // Trail: one tapered sprite REVEAL_TRAIL_D behind the ball, at most FOOTPRINT.trailWidth wide
  // (half of it either side), plus its sprite padding (px).
  const t = def.trail;
  let trail = REVEAL_TRAIL_D + Math.min(t.width ?? 0.9, FOOTPRINT.trailWidth) / 2;
  // Trail particles: embers rise and comet sparks drift a little (both fade like ambient ones).
  if (t.kind === 'embers') trail += r * 0.6;
  else if (t.kind === 'comet') trail += r * 0.3;
  d = Math.max(d, trail);
  px = Math.max(px, 4);
  return { d, px };
}

export interface RevealLayout {
  /** Ball diameter (device px) to build the sprites at. */
  ballPx: number;
  /** Float amplitude (device px) around the frame's centre. */
  ampX: number;
  ampY: number;
}

/**
 * Ball size and float for a `w` × `h` (device px) frame: as big as REVEAL_BALL_K of the shorter side
 * allows, but never so big that ball + reach + float + margin leaves the frame.
 */
export function revealLayout(w: number, h: number, reach: RevealReach, margin: number): RevealLayout {
  const ampX = Math.round(w * FLOAT_AX);
  const ampY = Math.round(h * FLOAT_AY);
  const room = Math.min(w / 2 - ampX, h / 2 - ampY) - margin - reach.px;
  let ballPx = Math.min(REVEAL_BALL_K * Math.min(w, h), room / reach.d);
  ballPx = Math.max(MIN_BALL_PX, Math.floor(ballPx));
  return { ballPx, ampX, ampY };
}

/** The reveal's floating ball on `canvas` (sized by the caller in device px). */
export class RevealBall {
  readonly layout: RevealLayout;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly r: SkinRenderer;
  private readonly cell: number;
  private readonly diam: number;
  private readonly cx: number;
  private readonly cy: number;
  private readonly ax: number;
  private readonly ay: number;
  private t: number;

  constructor(
    readonly canvas: HTMLCanvasElement,
    readonly def: SkinDef,
    margin: number,
    seed: number,
    /** Sprite canvases (tests: a fake factory). */
    make?: CanvasFactory,
  ) {
    this.ctx = canvas.getContext('2d');
    this.diam = classDiameter(def.cls);
    this.layout = revealLayout(canvas.width, canvas.height, revealReach(def), margin);
    let ballPx = this.layout.ballPx;
    // A whole number of device px per art pixel, so the pixel art stays even (rounded down: never bigger).
    const n = def.body.kind === 'pixels' ? def.body.rows.length : 0;
    if (n > 0 && ballPx >= 2 * n) ballPx = Math.floor(ballPx / n) * n;
    this.cell = Math.max(1, Math.floor(ballPx / this.diam));
    // Ball position in cells: the frame's centre plus the float.
    this.cx = canvas.width / 2 / this.cell;
    this.cy = canvas.height / 2 / this.cell;
    this.ax = this.layout.ampX / this.cell;
    this.ay = this.layout.ampY / this.cell;
    // Start phase from the seed, so two reveals don't move in lockstep.
    this.t = (seed % 7) * 0.37;
    this.r = new SkinRenderer({ batch: 2, particles: 60, emitBudget: 8, ...(make ? { canvas: make } : {}) });
    this.r.setSkins([def]);
    this.r.setCell(this.cell);
  }

  /** Ball centre now, in device px (tests). */
  get px(): number {
    return (this.cx + this.ax * Math.sin(this.t * FLOAT_W)) * this.cell;
  }
  get py(): number {
    return (this.cy + this.ay * Math.sin(this.t * FLOAT_W * 2)) * this.cell;
  }

  /** Advances `dt` seconds and draws. */
  frame(dt: number): void {
    const g = this.ctx;
    if (!g) return;
    if (dt > 0.05) dt = 0.05;
    this.t += dt;
    const w = this.t * FLOAT_W;
    // Figure-eight: x at w, y at 2w (the velocity is never zero, so the trail always has a direction).
    const x = this.cx + this.ax * Math.sin(w);
    const y = this.cy + this.ay * Math.sin(2 * w);
    const vx = this.ax * FLOAT_W * Math.cos(w);
    const vy = 2 * this.ay * FLOAT_W * Math.cos(2 * w);
    const sp = Math.hypot(vx, vy);
    const top = Math.hypot(this.ax, 2 * this.ay) * FLOAT_W;
    const dx = sp > 0 ? vx / sp : 1;
    const dy = sp > 0 ? vy / sp : 0;
    const lenK = this.def.trail.length ?? 1;
    const trail = top > 0 ? (REVEAL_TRAIL_D * this.diam * (sp / top)) / lenK : 0;
    const r = this.r;
    r.begin(this.t);
    r.add(0, x, y, dx, dy, trail, 0, 0, 0, 1, 0);
    r.update(dt);
    g.imageSmoothingEnabled = false;
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = PREVIEW_BG;
    g.fillRect(0, 0, this.canvas.width, this.canvas.height);
    r.drawTrails(g, 0, 0);
    r.drawBodies(g, 0, 0);
    r.drawEffects(g, 0, 0);
  }
}
