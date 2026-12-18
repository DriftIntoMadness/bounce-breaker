/**
 * SkinRenderer: draws balls in their skins (bodies, trails, auras, orbits)
 * and runs the skin effects (bounce bursts, ambient particles, tinted
 * breaks, break bursts, spawn entrances) from one capped particle pool.
 *
 * Per frame (positions in cells, drawing in device px with the grid origin gx, gy):
 *   r.setCell(cellPx)                // re-renders sprites only when it changed
 *   (game: r.setCell(cellPx, true): while the cell keeps changing (camera zoom, pinch) the
 *    sprites built for the old cell are drawn scaled; they are rebuilt, one skin per frame,
 *    once the cell has stayed the same for REBUILD_STABLE_FRAMES frames)
 *   r.begin(nowSeconds)
 *   r.add(slot, x, y, dirX, dirY, trailCells, wear, squash, axis, boost, seed)  // per ball
 *   r.update(dtSeconds)              // emits ambient/trail particles, moves particles
 *   r.drawTrails(ctx, gx, gy); r.drawBodies(ctx, gx, gy); r.drawEffects(ctx, gx, gy)
 * Events any time: r.bounce(…), r.pixelBreak(…), r.spawn(…).
 *
 * No allocations after setSkins(): fixed typed arrays, pre-rendered sprites
 * and stamps, a capped pool. See src/skins/README.md "Integration".
 */
import type { ParticleShape, SkinDef } from '../../skins/types';
import { FxRand } from '../fx/rand';
import { SKIN_PARTICLES, SkinParticles } from './pool';
import { classDiameter } from '../../skins/body';
import { FOOTPRINT } from '../../skins/catalog';
import { domCanvas, MIN_STAMP_PX, NEW_STYLE, SkinSprites, StampCache, STREAK_COLOR, type CanvasFactory, type SpriteCanvas, type SpriteStyle } from './sprites';
import { trailAdditive, type TrailGeom } from './trails';
import { WEAR_STAGES } from './wear';

/** Bouncy speed streak (renderer.ts): a thin bright line once a Bouncy ball is this much faster than its base speed. */
const STREAK_FROM = 1.15;
/** Ball-count capacity of one frame's batch. */
export const SKIN_BATCH = 1024;
/** Most particles emitted per frame by ambient and trail emitters (events are not limited). */
export const EMIT_BUDGET = 40;
/** Most spawn entrances / break flashes alive at once. */
const MAX_EVENTS = 24;
const TAU = Math.PI * 2;
/**
 * Event effects started per frame (QA: ~300 legendary balls appearing at once dropped to ~8 FPS):
 * spawn entrances, break effects and bounce bursts beyond these are skipped for that frame.
 */
export const SPAWN_FX_PER_FRAME = 4;
/**
 * Trail sprites (and Bouncy streak sprites) drawn per frame; further balls get the batched
 * stepped-stroke trail of the crowd path, so 300 Default balls stay at 60 FPS.
 */
export const TRAIL_SPRITES_PER_FRAME = 64;
export const BREAK_FX_PER_FRAME = 8;
export const BOUNCE_FX_PER_FRAME = 16;
/** Above this many rich balls (glow, aura or orbit) in a frame, the costliest extras (orbit smears) are skipped. */
export const CROWD = 60;
/** Trail emitters (embers, comet sparks): particles per second per ball. */
const TRAIL_EMIT_RATE = 14;
/** Deferred setCell: frames the cell must stay unchanged before sprites are rebuilt for it. */
export const REBUILD_STABLE_FRAMES = 6;

export interface RandomSource {
  next(): number;
}

export interface SkinRendererOptions {
  /** Most balls per frame (default SKIN_BATCH). */
  batch?: number;
  /** Particle pool cap (default SKIN_PARTICLES). */
  particles?: number;
  /** Randomness for effects (default a cosmetic FxRand); pass the seeded Rng for reproducible screenshots. */
  rand?: RandomSource;
  /** Canvas factory (tests); default document.createElement('canvas'). */
  canvas?: CanvasFactory;
  /** Most particles emitted per frame by ambient/trail emitters (default EMIT_BUDGET). */
  emitBudget?: number;
  /** Sprite style (default NEW_STYLE; the lab's before/after sheets pass OLD_STYLE). */
  style?: SpriteStyle;
}

/** Per-skin effect lookups built once in setSkins. */
interface SkinFx {
  bounce: number[];
  ambient: number[];
  tint: number[];
  burst: number[];
  halo: number[];
  flicker: number[];
  trailEmit: number[];
  spawn: number[];
  /** Trail length factor and width in diameters. */
  lenK: number;
  widthK: number;
}

function hash(a: number, b: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be59b, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x27d4eb2f);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

export class SkinRenderer {
  readonly particles: SkinParticles;
  readonly stamps: StampCache;
  /** Sprites per skin slot (setSkins order). */
  sprites: SkinSprites[] = [];
  private fx: SkinFx[] = [];
  private readonly make: CanvasFactory;
  private readonly style: SpriteStyle;
  private readonly rand: RandomSource;
  private readonly emitBudget: number;
  private cell = 0;
  /** Deferred setCell: last cell seen and for how many frames in a row. */
  private lastCell = 0;
  private stable = 0;
  /** Per slot: current cell / the cell its sprites were built at (1 when up to date). */
  private ks = new Float32Array(0);
  /** Same for the particle stamps. */
  private kSt = 1;
  private now = 0;
  private frame = 0;
  // Clip rect (device px); balls fully outside are skipped.
  private cx0 = -Infinity;
  private cy0 = -Infinity;
  private cx1 = Infinity;
  private cy1 = Infinity;

  // This frame's balls.
  n = 0;
  private readonly cap: number;
  private readonly slot: Uint16Array;
  private readonly bx: Float32Array;
  private readonly by: Float32Array;
  private readonly dx: Float32Array;
  private readonly dy: Float32Array;
  /** Trail length in device px. */
  private readonly lpx: Float32Array;
  private readonly wear: Uint8Array;
  private readonly sq: Float32Array;
  private readonly axis: Uint8Array;
  private readonly boost: Float32Array;
  private readonly seed: Int32Array;
  private readonly mini: Uint8Array;
  private readonly next: Int32Array;
  private readonly acc: Float32Array;
  private readonly accT: Float32Array;
  /** 1: this ball's trail falls back to the batched strokes this frame (sprite budget used up). */
  private readonly tf: Uint8Array;
  private spritesLeft = TRAIL_SPRITES_PER_FRAME;
  private head = new Int32Array(0);

  // Spawn entrances and break flashes.
  private readonly evKind = new Uint8Array(MAX_EVENTS);
  private readonly evSlot = new Uint16Array(MAX_EVENTS);
  private readonly evX = new Float32Array(MAX_EVENTS);
  private readonly evY = new Float32Array(MAX_EVENTS);
  private readonly evT = new Float64Array(MAX_EVENTS);
  private readonly evDur = new Float32Array(MAX_EVENTS);
  private evCount = 0;
  /** More than CROWD balls with auras / orbits / glows this frame: orbit smears are skipped. */
  private crowded = false;

  /** Event effects left this frame (SPAWN_FX_PER_FRAME …). */
  private spawnsLeft = SPAWN_FX_PER_FRAME;
  private breaksLeft = BREAK_FX_PER_FRAME;
  private bouncesLeft = BOUNCE_FX_PER_FRAME;

  /** Counters for tests and the lab (skipped: events over the per-frame caps). */
  readonly stats = { bounces: 0, breaks: 0, spawns: 0, emitted: 0, skipped: 0 };

  constructor(opts: SkinRendererOptions = {}) {
    this.cap = opts.batch ?? SKIN_BATCH;
    this.particles = new SkinParticles(opts.particles ?? SKIN_PARTICLES);
    this.make = opts.canvas ?? domCanvas;
    this.style = opts.style ?? NEW_STYLE;
    this.stamps = new StampCache(this.make, this.style.fx === 'new' ? MIN_STAMP_PX : 1);
    this.rand = opts.rand ?? new FxRand();
    this.emitBudget = opts.emitBudget ?? EMIT_BUDGET;
    const n = this.cap;
    this.slot = new Uint16Array(n);
    this.bx = new Float32Array(n);
    this.by = new Float32Array(n);
    this.dx = new Float32Array(n);
    this.dy = new Float32Array(n);
    this.lpx = new Float32Array(n);
    this.wear = new Uint8Array(n);
    this.sq = new Float32Array(n);
    this.axis = new Uint8Array(n);
    this.boost = new Float32Array(n);
    this.seed = new Int32Array(n);
    this.mini = new Uint8Array(n);
    this.next = new Int32Array(n);
    this.acc = new Float32Array(n);
    this.accT = new Float32Array(n);
    this.tf = new Uint8Array(n);
  }

  /**
   * The skins in use; slot i = defs[i] (e.g. the equipped skin per class).
   * Builds sprites and stamps (allocates; call when the equipped set changes, not per frame).
   */
  setSkins(defs: readonly SkinDef[]): void {
    // A crowd copy ('<id>#lite', same body) shares the body canvases of its full skin.
    const byId = new Map<string, SkinSprites>();
    this.sprites = defs.map((d) => {
      const base = d.id.endsWith('#lite') ? byId.get(d.id.slice(0, -5)) : undefined;
      const sp = new SkinSprites(d, this.make, this.style, base ?? null);
      byId.set(d.id, sp);
      return sp;
    });
    // Old stamps go with the old skins (particles using them are cleared below).
    this.particles.clear();
    this.stamps.clear();
    this.fx = defs.map((d, i) => this.buildFx(d, this.sprites[i]!.fxDiam));
    this.head = new Int32Array(defs.length).fill(-1);
    this.ks = new Float32Array(defs.length).fill(1);
    this.evCount = 0;
    if (this.cell > 0) this.buildAll(this.cell);
  }

  private buildFx(d: SkinDef, diam: number): SkinFx {
    const ball = classDiameter(d.cls);
    const st = (shape: ParticleShape, colors: readonly string[], size: number): number[] => colors.map((c) => this.stamps.get(shape, c, size, diam, ball));
    const e = d.effects ?? {};
    const t = d.trail;
    let trailEmit: number[] = [];
    if (t.kind === 'embers') trailEmit = st('ember', t.colors.slice(1), 0.16);
    else if (t.kind === 'comet') trailEmit = st('dot', [t.colors[3] ?? t.colors[2]!], 0.14);
    const a = e.aura;
    return {
      bounce: e.bounce ? st(e.bounce.shape, e.bounce.colors, e.bounce.size) : [],
      ambient: e.ambient ? st(e.ambient.shape, e.ambient.colors, e.ambient.size) : [],
      tint: e.breakTint ? st(e.breakTint.shape ?? 'dot', e.breakTint.colors, 0.18) : [],
      burst: e.breakBurst ? st(e.breakBurst.shape, e.breakBurst.colors, e.breakBurst.size) : [],
      halo: a && a.kind === 'halo' ? st(a.shape, a.colors, a.dot ?? 0.2) : [],
      flicker: a && a.kind === 'flicker' ? st('ember', a.colors, 0.16) : [],
      trailEmit,
      spawn: e.spawn ? st('spark', e.spawn.colors, 0.2) : [],
      lenK: t.length ?? 1,
      widthK: t.width ?? 0.9,
    };
  }

  /**
   * Device px per cell (whole number). Re-renders sprites and stamps when it changed.
   * `defer` (the game, every frame): while the cell keeps changing, draw the sprites built for an
   * earlier cell scaled to this one; rebuild once it has been stable for REBUILD_STABLE_FRAMES
   * frames, one skin per frame (stamps last). The first build is never deferred.
   */
  setCell(cell: number, defer = false): void {
    if (!(cell > 0)) return;
    if (cell !== this.lastCell) {
      this.lastCell = cell;
      this.stable = 0;
    } else if (this.stable < REBUILD_STABLE_FRAMES) this.stable++;
    this.cell = cell;
    if (!defer || this.stamps.cell === 0) this.buildAll(cell);
    else if (this.stable >= REBUILD_STABLE_FRAMES) this.rebuildStep(cell);
    this.updateScales();
  }

  private buildAll(cell: number): void {
    for (const s of this.sprites) s.setCell(cell);
    this.stamps.setCell(cell);
    this.updateScales();
  }

  /** Rebuilds the next out-of-date skin (crowd copies sharing its body come along cheaply), else the stamps. */
  private rebuildStep(cell: number): void {
    for (const sp of this.sprites) {
      if (sp.cell === cell) continue;
      sp.setCell(cell);
      if (!sp.shared) return;
    }
    this.stamps.setCell(cell);
  }

  private updateScales(): void {
    const c = this.cell;
    for (let s = 0; s < this.sprites.length; s++) {
      const b = this.sprites[s]!.cell;
      this.ks[s] = b > 0 ? c / b : 1;
    }
    const b = this.stamps.cell;
    this.kSt = b > 0 ? c / b : 1;
  }

  /** Total sprite rebuilds so far (tests): per skin plus the stamps. */
  get builds(): number {
    let n = this.stamps.builds;
    for (const s of this.sprites) n += s.builds;
    return n;
  }

  /**
   * Draws a pre-rendered sprite whose top-left sits `half` (build px) up-left of (X, Y), scaled by k
   * (k = 1: unscaled, the exact old call). Smoothing stays as the caller set it (off).
   */
  private blit(ctx: CanvasRenderingContext2D, img: SpriteCanvas, X: number, Y: number, half: number, k: number): void {
    if (k === 1) ctx.drawImage(img as CanvasImageSource, Math.round(X - half), Math.round(Y - half));
    else ctx.drawImage(img as CanvasImageSource, X - half * k, Y - half * k, img.width * k, img.height * k);
  }

  /** Balls whose sprite lies fully outside this device-px rect are not drawn. */
  setClip(x0: number, y0: number, x1: number, y1: number): void {
    this.cx0 = x0;
    this.cy0 = y0;
    this.cx1 = x1;
    this.cy1 = y1;
  }

  /** Starts a frame at real time `now` (seconds). */
  begin(now: number): void {
    this.now = now;
    this.frame++;
    this.n = 0;
    this.spawnsLeft = SPAWN_FX_PER_FRAME;
    this.breaksLeft = BREAK_FX_PER_FRAME;
    this.bouncesLeft = BOUNCE_FX_PER_FRAME;
    this.head.fill(-1);
  }

  /**
   * Adds a ball to this frame. (x, y) cells; (dirX, dirY) unit direction of
   * travel; trail length in cells (ballFx.trailLength; Bouncy's speed factor
   * is applied here from `boost`); wear stage 0–3; squash 0–1 with its axis
   * (0 = x); boost = the ball's speed multiplier (1 normal); seed = a
   * stable number per ball (animation phase). False when the batch is full.
   */
  add(slot: number, x: number, y: number, dirX: number, dirY: number, trail: number, wear: number, squash: number, axis: number, boost: number, seed: number): boolean {
    return this.push(slot, x, y, dirX, dirY, trail, wear, squash, axis, boost, seed, 0);
  }

  /** Adds a Splitter mini drawn in the small look of Splitter skin `slot` (no effects). */
  addMini(slot: number, x: number, y: number, dirX: number, dirY: number, trail: number, wear: number, seed: number): boolean {
    return this.push(slot, x, y, dirX, dirY, trail, wear, 0, 0, 1, seed, 1);
  }

  private push(slot: number, x: number, y: number, dirX: number, dirY: number, trail: number, wear: number, squash: number, axis: number, boost: number, seed: number, mini: number): boolean {
    const i = this.n;
    if (i >= this.cap || slot >= this.sprites.length) return false;
    const fx = this.fx[slot]!;
    const sp = this.sprites[slot]!;
    this.n++;
    this.slot[i] = slot;
    this.bx[i] = x;
    this.by[i] = y;
    this.dx[i] = dirX;
    this.dy[i] = dirY;
    const b = boost > 0 ? boost : 1;
    let len = trail * this.cell * (mini ? 1 : fx.lenK);
    if (sp.def.cls === 'bouncy' && !mini) len *= b;
    this.lpx[i] = len;
    this.wear[i] = wear < 0 ? 0 : wear >= WEAR_STAGES ? WEAR_STAGES - 1 : wear;
    this.sq[i] = squash;
    this.axis[i] = axis;
    this.boost[i] = b;
    this.seed[i] = seed;
    this.mini[i] = mini;
    this.tf[i] = 0;
    this.next[i] = this.head[slot]!;
    this.head[slot] = i;
    return true;
  }

  private visible(X: number, Y: number, r: number): boolean {
    return !(X + r < this.cx0 || X - r > this.cx1 || Y + r < this.cy0 || Y - r > this.cy1);
  }

  // ------------------------------------------------------------------ trails

  /**
   * Trails of every ball added this frame: one smooth pre-rendered ribbon sprite per ball (trails.ts),
   * rotated along its direction and stretched to its length, smoothing on; then the soft marks.
   */
  drawTrails(ctx: CanvasRenderingContext2D, gx: number, gy: number): void {
    if (this.n === 0) return;
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = true;
    this.spritesLeft = TRAIL_SPRITES_PER_FRAME;
    for (let s = 0; s < this.sprites.length; s++) {
      if (this.head[s]! < 0) continue;
      this.drawSkinTrail(ctx, s, gx, gy);
    }
    this.drawMiniTrails(ctx, gx, gy);
    ctx.lineCap = 'butt';
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.imageSmoothingEnabled = smooth;
  }

  /**
   * Draws trail sprite `img` (geometry geo, built at the skin's sprite cell) behind the ball at (X, Y)
   * going back along −(ux, uy) for L device px; k = current cell / build cell (width scale).
   */
  private ribbon(ctx: CanvasRenderingContext2D, img: SpriteCanvas, geo: TrailGeom, X: number, Y: number, ux: number, uy: number, L: number, k: number): void {
    const sc = L / geo.len;
    ctx.save();
    ctx.transform(-ux * sc, -uy * sc, -uy * k, ux * k, X, Y);
    ctx.drawImage(img as CanvasImageSource, -geo.ox, -geo.hy);
    ctx.restore();
  }

  private drawSkinTrail(ctx: CanvasRenderingContext2D, s: number, gx: number, gy: number): void {
    const sp = this.sprites[s]!;
    const t = sp.def.trail;
    const ks = this.ks[s]!;
    const lod = sp.lod;
    if (lod || sp.crowd) {
      // Tiny balls and the crowd version (balls over RICH_CAP): batched thin round-capped strokes
      // that narrow and fade in two steps, two strokes per skin instead of a sprite per ball.
      ctx.globalCompositeOperation = 'source-over';
      ctx.lineCap = 'round';
      const c0 = t.colors[0]!;
      this.strokeTrails(ctx, s, gx, gy, c0, false);
      return;
    }
    const frames = sp.trail.length;
    const add = !lod && trailAdditive(t.kind);
    const W = sp.trailW * ks;
    ctx.globalCompositeOperation = add ? 'lighter' : 'source-over';
    ctx.globalAlpha = 1;
    const speed = t.wave ?? 2;
    let fallback = false;
    for (let i = this.head[s]!; i >= 0; i = this.next[i]!) {
      if (this.mini[i]) continue;
      const L = this.lpx[i]!;
      if (L < 2) continue;
      const X = gx + this.bx[i]! * this.cell;
      const Y = gy + this.by[i]! * this.cell;
      if (!this.visible(X, Y, L + W)) continue;
      if (this.spritesLeft <= 0) {
        this.tf[i] = 1;
        fallback = true;
        continue;
      }
      this.spritesLeft--;
      if (lod) {
        this.ribbon(ctx, sp.lodTrail, sp.lodTrailGeo, X, Y, this.dx[i]!, this.dy[i]!, L, ks);
        continue;
      }
      let f = 0;
      if (frames > 1) {
        // zigzag flickers (12 fps), waves travel at `wave` per second.
        const ph = t.kind === 'zigzag' ? this.now * 12 + this.seed[i]! : this.now * speed + ((this.seed[i]! * 0.618) % 1);
        f = Math.floor(ph * (t.kind === 'zigzag' ? 1 : frames)) % frames;
        if (f < 0) f += frames;
      }
      this.ribbon(ctx, sp.trail[f]!, sp.trailGeo, X, Y, this.dx[i]!, this.dy[i]!, L, ks);
    }
    ctx.globalCompositeOperation = 'source-over';
    if (fallback) this.strokeTrails(ctx, s, gx, gy, t.colors[0]!, true);
    if (lod) return;
    if (sp.marks.length > 0) this.marks(ctx, s, gx, gy);
    if (t.kind === 'afterimage') this.ghosts(ctx, s, gx, gy, t.count ?? 3);
    // Bouncy (any skin): a thin bright speed streak once it is faster than its base speed.
    if (sp.streak !== null) {
      let thin = false;
      for (let i = this.head[s]!; i >= 0; i = this.next[i]!) {
        if (this.boost[i]! < STREAK_FROM || this.mini[i]) continue;
        const L = this.lpx[i]! * 0.9;
        if (L < 2) continue;
        const X = gx + this.bx[i]! * this.cell;
        const Y = gy + this.by[i]! * this.cell;
        if (!this.visible(X, Y, L)) continue;
        if (this.tf[i] || this.spritesLeft <= 0) {
          thin = true;
          continue;
        }
        this.spritesLeft--;
        this.ribbon(ctx, sp.streak, sp.streakGeo, X, Y, this.dx[i]!, this.dy[i]!, L, ks);
      }
      if (thin) this.thinStreaks(ctx, s, gx, gy);
    }
  }

  /** The stepped-stroke trail (crowd / tiny balls; balls over the sprite budget when `only`). */
  private strokeTrails(ctx: CanvasRenderingContext2D, s: number, gx: number, gy: number, c0: string, only: boolean): void {
    ctx.globalCompositeOperation = 'source-over';
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.5;
    this.wedges(ctx, s, gx, gy, c0, 1, 0.22, only);
    ctx.globalAlpha = 0.65;
    this.wedges(ctx, s, gx, gy, c0, 0.4, 0.6, only);
    ctx.globalAlpha = 1;
  }

  /** Bouncy streaks over the sprite budget: one thin batched stroke, half length. */
  private thinStreaks(ctx: CanvasRenderingContext2D, s: number, gx: number, gy: number): void {
    const sp = this.sprites[s]!;
    ctx.strokeStyle = STREAK_COLOR;
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1, sp.D * this.ks[s]! * 0.1);
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    for (let i = this.head[s]!; i >= 0; i = this.next[i]!) {
      if (this.boost[i]! < STREAK_FROM || this.mini[i]) continue;
      const L = this.lpx[i]! * 0.5;
      if (L < 2) continue;
      const X = gx + this.bx[i]! * this.cell;
      const Y = gy + this.by[i]! * this.cell;
      ctx.moveTo(X, Y);
      ctx.lineTo(X - this.dx[i]! * L, Y - this.dy[i]! * L);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  /** One batched stroke: for every ball of skin s, a line `lk` × its trail length long, `wk` × the trail width wide. */
  private wedges(ctx: CanvasRenderingContext2D, s: number, gx: number, gy: number, color: string, lk: number, wk: number, only: boolean): void {
    const sp = this.sprites[s]!;
    const w = sp.trailW * this.ks[s]! * wk;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, w);
    ctx.beginPath();
    let any = false;
    for (let i = this.head[s]!; i >= 0; i = this.next[i]!) {
      if (this.mini[i] || (only && !this.tf[i])) continue;
      const L = this.lpx[i]! * lk;
      if (L < 2) continue;
      const X = gx + this.bx[i]! * this.cell;
      const Y = gy + this.by[i]! * this.cell;
      if (!this.visible(X, Y, L + w)) continue;
      ctx.moveTo(X, Y);
      ctx.lineTo(X - this.dx[i]! * L, Y - this.dy[i]! * L);
      any = true;
    }
    if (any) ctx.stroke();
  }

  /** Soft round marks along the trail: dots (shrinking), twinkles, bubbles, stardust. */
  private marks(ctx: CanvasRenderingContext2D, s: number, gx: number, gy: number): void {
    const sp = this.sprites[s]!;
    const t = sp.def.trail;
    const ks = this.ks[s]!;
    const W = sp.trailW * ks;
    const M = sp.markPx * ks;
    const nc = sp.marks.length;
    const tick = Math.floor(this.now * 12);
    const wave = (t.wave ?? 2) * TAU;
    const kind = t.kind;
    const count = t.count ?? (kind === 'dots' ? 5 : kind === 'pixelDust' ? 6 : 4);
    for (let i = this.head[s]!; i >= 0; i = this.next[i]!) {
      if (this.mini[i]) continue;
      const L = this.lpx[i]!;
      if (L < 3) continue;
      const X = gx + this.bx[i]! * this.cell;
      const Y = gy + this.by[i]! * this.cell;
      if (!this.visible(X, Y, L + W)) continue;
      const ux = this.dx[i]!;
      const uy = this.dy[i]!;
      const sd = this.seed[i]!;
      for (let j = 0; j < count; j++) {
        let tt: number;
        let side: number;
        let size: number;
        let alpha: number;
        if (kind === 'dots') {
          tt = (j + 0.6) / count;
          side = 0;
          size = M * (1 - 0.6 * tt);
          alpha = 1 - 0.7 * tt;
        } else if (kind === 'sparkle') {
          tt = hash(sd * 31 + j, tick);
          side = (hash(sd * 17 + j, tick + 7) - 0.5) * 0.9;
          const tw = hash(sd * 7 + j, tick + 3);
          size = M * (0.55 + 0.45 * tw) * (1 - 0.4 * tt);
          alpha = (0.5 + 0.5 * tw) * (1 - 0.6 * tt);
        } else if (kind === 'pixelDust') {
          const f = (this.now * 1.5 + ((sd * 0.618) % 1)) % 1;
          tt = (j + f) / count;
          side = (hash(sd * 13 + j, Math.floor(this.now * 1.5 + j / count)) - 0.5) * 1.2 * tt;
          size = M * (0.9 - 0.5 * tt);
          alpha = 1 - tt;
        } else {
          tt = (j + 0.5) / count;
          side = Math.sin(this.now * wave + j * 1.7 + sd) * 0.3;
          size = M * (1 - 0.35 * tt);
          alpha = 1 - 0.75 * tt;
        }
        if (tt >= 1 || size < 1) continue;
        ctx.globalAlpha = alpha;
        const px = X - ux * L * tt - uy * side * W;
        const py = Y - uy * L * tt + ux * side * W;
        ctx.drawImage(sp.marks[j % nc]! as CanvasImageSource, px - size / 2, py - size / 2, size, size);
      }
    }
    ctx.globalAlpha = 1;
  }

  /** Afterimage: fading copies of the body along the trail. */
  private ghosts(ctx: CanvasRenderingContext2D, s: number, gx: number, gy: number, count: number): void {
    const sp = this.sprites[s]!;
    const ks = this.ks[s]!;
    const hs = sp.bodyHalf;
    for (let i = this.head[s]!; i >= 0; i = this.next[i]!) {
      if (this.mini[i]) continue;
      const L = this.lpx[i]!;
      if (L < hs * ks) continue;
      const X = gx + this.bx[i]! * this.cell;
      const Y = gy + this.by[i]! * this.cell;
      if (!this.visible(X, Y, L + hs * ks)) continue;
      const img = sp.body[this.frameOf(sp, i) * WEAR_STAGES + this.wear[i]!]!;
      for (let k = count; k >= 1; k--) {
        const t = k / count;
        ctx.globalAlpha = 0.5 * (1 - t) + 0.1;
        this.blit(ctx, img, X - this.dx[i]! * L * t, Y - this.dy[i]! * L * t, hs, ks);
      }
    }
    ctx.globalAlpha = 1;
  }

  private drawMiniTrails(ctx: CanvasRenderingContext2D, gx: number, gy: number): void {
    for (let s = 0; s < this.sprites.length; s++) {
      if (this.head[s]! < 0) continue;
      const sp = this.sprites[s]!;
      if (sp.miniTrail === null) continue;
      const ks = this.ks[s]!;
      let thin = false;
      for (let i = this.head[s]!; i >= 0; i = this.next[i]!) {
        if (!this.mini[i]) continue;
        const L = this.lpx[i]!;
        if (L < 2) continue;
        const X = gx + this.bx[i]! * this.cell;
        const Y = gy + this.by[i]! * this.cell;
        if (!this.visible(X, Y, L + 4)) continue;
        if (this.spritesLeft <= 0) {
          this.tf[i] = 1;
          thin = true;
          continue;
        }
        this.spritesLeft--;
        this.ribbon(ctx, sp.miniTrail, sp.miniTrailGeo, X, Y, this.dx[i]!, this.dy[i]!, L, ks);
      }
      if (thin) {
        // Over the sprite budget: one thin batched stroke in the minis' trail colour.
        ctx.strokeStyle = sp.def.body.mini?.trail ?? sp.def.trail.colors[0]!;
        ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(1, sp.miniHalf * ks * 0.6);
        ctx.globalAlpha = 0.7;
        ctx.beginPath();
        for (let i = this.head[s]!; i >= 0; i = this.next[i]!) {
          if (!this.mini[i] || !this.tf[i]) continue;
          const L = this.lpx[i]! * 0.6;
          const X = gx + this.bx[i]! * this.cell;
          const Y = gy + this.by[i]! * this.cell;
          ctx.moveTo(X, Y);
          ctx.lineTo(X - this.dx[i]! * L, Y - this.dy[i]! * L);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
  }

  // ------------------------------------------------------------------ bodies

  private frameOf(sp: SkinSprites, i: number): number {
    if (sp.fps <= 0 || sp.order.length <= 1) return 0;
    const k = Math.floor(this.now * sp.fps + ((this.seed[i]! * 0.618) % 1) * sp.order.length);
    return sp.order[k % sp.order.length]!;
  }

  /**
   * Glows, auras, orbits behind, bodies (with squash), orbits in front and
   * the Midas sparkle, each as one pass over the balls (few canvas state changes).
   */
  drawBodies(ctx: CanvasRenderingContext2D, gx: number, gy: number): void {
    const cell = this.cell;
    const n = this.n;
    // Smoothing on: unscaled whole-pixel blits are unchanged; scaled ones (zoom, squash, glows, orbits) stay smooth.
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = true;
    let rich = 0;
    for (let i = 0; i < n; i++) {
      const sp = this.sprites[this.slot[i]!]!;
      if (!this.mini[i] && !sp.lod && (sp.glow || sp.def.effects?.aura || sp.def.effects?.orbit)) rich++;
    }
    this.crowded = rich > CROWD;
    if (rich > 0) {
      // Glows (additive).
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < n; i++) {
        const sp = this.sprites[this.slot[i]!]!;
        if (this.mini[i] || sp.lod || !sp.glow) continue;
        const X = gx + this.bx[i]! * cell;
        const Y = gy + this.by[i]! * cell;
        if (this.visible(X, Y, sp.glowHalf * this.ks[this.slot[i]!]!)) this.drawGlow(ctx, sp, i, X, Y);
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      // Auras, per skin.
      for (let s = 0; s < this.sprites.length; s++) {
        const sp = this.sprites[s]!;
        if (this.head[s]! < 0 || sp.lod || !sp.def.effects?.aura) continue;
        this.drawAuras(ctx, s, gx, gy);
      }
      ctx.globalAlpha = 1;
      this.orbits(ctx, gx, gy, false);
    }
    for (let i = 0; i < n; i++) {
      const sp = this.sprites[this.slot[i]!]!;
      const ks = this.ks[this.slot[i]!]!;
      const X = gx + this.bx[i]! * cell;
      const Y = gy + this.by[i]! * cell;
      const w = this.wear[i]!;
      if (this.mini[i]) {
        const img = sp.mini.length > 0 ? sp.mini[w]! : sp.lodBody[w]!;
        const hm = sp.mini.length > 0 ? sp.miniHalf : sp.lodHalf;
        if (this.visible(X, Y, hm * ks)) this.blit(ctx, img, X, Y, hm, ks);
        continue;
      }
      const img = sp.lod ? sp.lodBody[w]! : sp.body[this.frameOf(sp, i) * WEAR_STAGES + w]!;
      const hb = sp.lod ? sp.lodHalf : sp.bodyHalf;
      const hs = hb * ks;
      if (!this.visible(X, Y, hs * 1.3)) continue;
      const k = this.sq[i]!;
      if (k > 0) {
        const d = hs * 2;
        const along = d * (1 - 0.3 * k);
        const across = d * (1 + 0.2 * k);
        const ww = this.axis[i] === 0 ? along : across;
        const hh = this.axis[i] === 0 ? across : along;
        ctx.drawImage(img as CanvasImageSource, X - ww / 2, Y - hh / 2, ww, hh);
      } else {
        this.blit(ctx, img, X, Y, hb, ks);
      }
      const b = sp.def.body;
      if (b.kind === 'classic' && b.sparkle !== undefined && hs >= 3) {
        const ph = (Math.floor(this.now * 8) + this.seed[i]! * 3) & 7;
        if (ph < 4) {
          const o = hs * 0.45;
          ctx.fillStyle = b.sparkle;
          ctx.beginPath();
          ctx.arc(X + (ph & 1 ? o : -o), Y + (ph & 2 ? o : -o), Math.max(0.75, hs * 0.14), 0, TAU);
          ctx.fill();
        }
      }
    }
    if (rich > 0) this.orbits(ctx, gx, gy, true);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.imageSmoothingEnabled = smooth;
  }

  private orbits(ctx: CanvasRenderingContext2D, gx: number, gy: number, front: boolean): void {
    for (let i = 0; i < this.n; i++) {
      const sp = this.sprites[this.slot[i]!]!;
      if (this.mini[i] || sp.lod || !sp.def.effects?.orbit) continue;
      const X = gx + this.bx[i]! * this.cell;
      const Y = gy + this.by[i]! * this.cell;
      const ks = this.ks[this.slot[i]!]!;
      if (this.visible(X, Y, sp.E * ks * 1.5)) this.drawOrbit(ctx, sp, i, X, Y, front, ks);
    }
  }

  /** Composite is set by the caller ('lighter'). */
  private drawGlow(ctx: CanvasRenderingContext2D, sp: SkinSprites, i: number, X: number, Y: number): void {
    const g = sp.def.body.kind === 'pixels' ? sp.def.body.glow : undefined;
    const p = g?.pulse ?? 0;
    ctx.globalAlpha = p > 0 ? 0.65 + 0.35 * Math.sin((this.now * p + (this.seed[i]! * 0.618) % 1) * TAU) : 1;
    this.blit(ctx, sp.glow!, X, Y, sp.glowHalf, this.ks[this.slot[i]!]!);
  }

  /** Auras of every ball of skin s (rays batched into one stroke). */
  private drawAuras(ctx: CanvasRenderingContext2D, s: number, gx: number, gy: number): void {
    const sp = this.sprites[s]!;
    const a = sp.def.effects!.aura!;
    if (a.kind === 'rays') {
      const D = sp.D * this.ks[s]!;
      const E = sp.E * this.ks[s]!;
      // Caps are measured on the ball's drawn diameter D (not the effect-size floor E).
      const reach = Math.min(a.size * E, FOOTPRINT.raysReach * D);
      ctx.strokeStyle = a.color;
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(1, E * 0.05);
      ctx.globalAlpha = 0.45 + 0.2 * Math.sin(this.now * 5);
      ctx.beginPath();
      let any = false;
      for (let i = this.head[s]!; i >= 0; i = this.next[i]!) {
        if (this.mini[i]) continue;
        const X = gx + this.bx[i]! * this.cell;
        const Y = gy + this.by[i]! * this.cell;
        if (!this.visible(X, Y, reach)) continue;
        const base = (this.now * a.speed + ((this.seed[i]! * 0.618) % 1)) * TAU;
        for (let k = 0; k < a.count; k++) {
          const ang = base + (k * TAU) / a.count;
          const c = Math.cos(ang);
          const sn = Math.sin(ang);
          ctx.moveTo(X + c * D * 0.55, Y + sn * D * 0.55);
          ctx.lineTo(X + c * reach, Y + sn * reach);
        }
        any = true;
      }
      if (any) ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.lineCap = 'butt';
      return;
    }
    for (let i = this.head[s]!; i >= 0; i = this.next[i]!) {
      if (this.mini[i]) continue;
      const X = gx + this.bx[i]! * this.cell;
      const Y = gy + this.by[i]! * this.cell;
      if (this.visible(X, Y, sp.E * this.ks[s]! * 1.5)) this.drawAura(ctx, s, i, X, Y);
    }
  }

  private drawAura(ctx: CanvasRenderingContext2D, s: number, i: number, X: number, Y: number): void {
    const sp = this.sprites[s]!;
    const a = sp.def.effects!.aura!;
    const D = sp.D * this.ks[s]!;
    const E = sp.E * this.ks[s]!;
    const ph = (this.seed[i]! * 0.618) % 1;
    switch (a.kind) {
      case 'pulseRing': {
        const t = (this.now * a.speed + ph) % 1;
        const Rmax = Math.max(D / 2, Math.min(a.size * E, FOOTPRINT.ringSize * D) / 2);
        ctx.globalAlpha = (1 - t) * 0.85;
        ctx.strokeStyle = a.color;
        ctx.lineWidth = Math.max(1, E * Math.min(a.width ?? 0.08, 0.1) * (1 - 0.5 * t));
        ctx.beginPath();
        ctx.arc(X, Y, D / 2 + (Rmax - D / 2) * t, 0, TAU);
        ctx.stroke();
        ctx.globalAlpha = 1;
        break;
      }
      case 'halo': {
        const st = this.fx[s]!.halo;
        const base = (this.now * a.speed + ph) * TAU;
        const R = Math.min(a.size, FOOTPRINT.haloRadius) * D;
        ctx.globalAlpha = 0.9;
        for (let k = 0; k < a.count; k++) {
          const ang = base + (k * TAU) / a.count;
          const img = this.stamps.canvases[st[k % st.length]!]!;
          this.blit(ctx, img, X + Math.cos(ang) * R, Y + Math.sin(ang) * R, img.width / 2, this.kSt);
        }
        ctx.globalAlpha = 1;
        break;
      }
      case 'rays':
        break;
      case 'flicker': {
        const tick = Math.floor(this.now * a.speed);
        const sd = this.seed[i]!;
        const st = this.fx[s]!.flicker;
        const reachMax = Math.min(a.size * E, FOOTPRINT.flickerReach * D);
        for (let k = 0; k < a.count; k++) {
          const ang = ((k + hash(sd + k, tick) * 0.8) * TAU) / a.count;
          const h = hash(sd * 7 + k, tick + 3);
          const reach = D * 0.5 + reachMax * (0.3 + 0.7 * h);
          const img = this.stamps.canvases[st[k % st.length]!]!;
          ctx.globalAlpha = 0.95 - 0.5 * h;
          this.blit(ctx, img, X + Math.cos(ang) * reach, Y + Math.sin(ang) * reach, img.width / 2, this.kSt);
        }
        ctx.globalAlpha = 1;
        break;
      }
    }
  }

  /** Orbit sprites; `front` picks the half in front of the ball (tilted rings pass behind it). */
  private drawOrbit(ctx: CanvasRenderingContext2D, sp: SkinSprites, i: number, X: number, Y: number, front: boolean, ks: number): void {
    const o = sp.def.effects!.orbit!;
    const n = sp.orbit.length;
    const tilt = o.tilt ?? 1;
    const R = Math.min(o.radius * sp.E, FOOTPRINT.orbitRadius * sp.D) * ks;
    const base = (this.now * o.speed + ((this.seed[i]! * 0.618) % 1)) * TAU;
    for (let k = 0; k < n; k++) {
      const ang = base + (k * TAU) / n;
      const sn = Math.sin(ang);
      const isFront = tilt >= 1 || sn >= 0;
      if (isFront !== front) continue;
      const img = sp.orbit[k]!;
      const h = sp.orbitHalf[k]!;
      if (o.smear && !this.crowded) {
        const a2 = ang - Math.sign(o.speed || 1) * 0.35;
        ctx.globalAlpha = 0.35;
        this.blit(ctx, img, X + Math.cos(a2) * R, Y + Math.sin(a2) * R * tilt, h, ks);
        ctx.globalAlpha = 1;
      }
      this.blit(ctx, img, X + Math.cos(ang) * R, Y + sn * R * tilt, h, ks);
    }
  }

  // ----------------------------------------------------------------- effects

  /** Emits ambient and trail particles for this frame's balls (budgeted), moves particles, ages events. */
  update(dt: number): void {
    if (!(dt > 0)) return;
    if (dt > 0.1) dt = 0.1;
    this.particles.update(dt);
    let budget = this.emitBudget;
    const n = this.n;
    const start = n > 0 ? this.frame % n : 0;
    const r = this.rand;
    for (let j = 0; j < n; j++) {
      const i = (start + j) % n;
      if (this.mini[i]) continue;
      const s = this.slot[i]!;
      const sp = this.sprites[s]!;
      if (sp.lod) continue;
      const fx = this.fx[s]!;
      const dC = sp.fxDiam;
      const am = sp.def.effects?.ambient;
      if (am && fx.ambient.length > 0) {
        let a = this.acc[i]! + am.rate * dt;
        while (a >= 1 && budget > 0) {
          a -= 1;
          budget--;
          const ang = r.next() * TAU;
          const sprd = (am.spread ?? 0.5) * dC;
          const dir = r.next() * TAU;
          const v = am.speed * dC * (0.5 + 0.5 * r.next());
          this.particles.spawn(this.bx[i]! + Math.cos(ang) * sprd, this.by[i]! + Math.sin(ang) * sprd, Math.cos(dir) * v, Math.sin(dir) * v, (am.gravity ?? 0) * dC, am.life * (0.7 + 0.3 * r.next()), fx.ambient[(r.next() * fx.ambient.length) | 0]!);
          this.stats.emitted++;
        }
        this.acc[i] = a > 1 ? 1 : a;
      }
      if (fx.trailEmit.length > 0) {
        let a = this.accT[i]! + TRAIL_EMIT_RATE * dt;
        const L = this.lpx[i]! / this.cell;
        while (a >= 1 && budget > 0) {
          a -= 1;
          budget--;
          const t = r.next();
          const side = (r.next() - 0.5) * dC * 0.6;
          const x = this.bx[i]! - this.dx[i]! * L * t - this.dy[i]! * side;
          const y = this.by[i]! - this.dy[i]! * L * t + this.dx[i]! * side;
          const ember = sp.def.trail.kind === 'embers';
          this.particles.spawn(x, y, (r.next() - 0.5) * dC, ember ? -dC * 0.5 : (r.next() - 0.5) * dC, ember ? -3 * dC : 0, 0.25 + 0.3 * r.next(), fx.trailEmit[(r.next() * fx.trailEmit.length) | 0]!);
          this.stats.emitted++;
        }
        this.accT[i] = a > 1 ? 1 : a;
      }
    }
    // Drop finished events.
    let k = 0;
    while (k < this.evCount) {
      if (this.now - this.evT[k]! >= this.evDur[k]!) this.removeEvent(k);
      else k++;
    }
  }

  private burst(s: number, x: number, y: number, nx: number, ny: number, count: number, speed: number, life: number, gravity: number, stamps: readonly number[], ring: boolean): void {
    if (stamps.length === 0) return;
    const r = this.rand;
    const dC = this.sprites[s]!.fxDiam;
    const dirOK = nx !== 0 || ny !== 0;
    const base = dirOK ? Math.atan2(ny, nx) : 0;
    const off = r.next() * TAU;
    for (let k = 0; k < count; k++) {
      const ang = ring ? off + (k * TAU) / count : dirOK ? base + (r.next() - 0.5) * Math.PI * 0.9 : r.next() * TAU;
      const v = speed * dC * (ring ? 1 : 0.55 + 0.45 * r.next());
      this.particles.spawn(x, y, Math.cos(ang) * v, Math.sin(ang) * v, gravity * dC, life * (0.75 + 0.25 * r.next()), stamps[k % stamps.length]!);
    }
  }

  /** A ball of skin `slot` bounced at (x, y) cells; (nx, ny) = the wall normal (0, 0: any direction). */
  bounce(slot: number, x: number, y: number, nx: number, ny: number): void {
    const sp = this.sprites[slot];
    const b = sp?.def.effects?.bounce;
    if (!sp || !b || sp.lod) return;
    if (this.bouncesLeft <= 0) {
      this.stats.skipped++;
      return;
    }
    this.bouncesLeft--;
    this.stats.bounces++;
    this.burst(slot, x, y, nx, ny, b.count, b.speed, b.life ?? 0.4, b.gravity ?? 0, this.fx[slot]!.bounce, false);
  }

  /** A ball of skin `slot` broke the pixel centred at (x, y) cells: tinted fragments, break burst, flash. */
  pixelBreak(slot: number, x: number, y: number): void {
    const sp = this.sprites[slot];
    const e = sp?.def.effects;
    if (!sp || !e || sp.lod) return;
    if (!e.breakTint && !e.breakBurst) return;
    if (this.breaksLeft <= 0) {
      this.stats.skipped++;
      return;
    }
    this.breaksLeft--;
    this.stats.breaks++;
    const fx = this.fx[slot]!;
    if (e.breakTint) this.burst(slot, x, y, 0, 0, e.breakTint.count ?? 3, 3, 0.45, 12, fx.tint, false);
    const bb = e.breakBurst;
    if (bb) {
      this.burst(slot, x, y, 0, 0, bb.count, bb.speed, bb.life ?? 0.4, bb.gravity ?? 0, fx.burst, !!bb.ring);
      if (bb.flash !== undefined) this.addEvent(1, slot, x, y, 0.16);
    }
  }

  /**
   * A ball of skin `slot` entered play at (x, y) cells: its spawn entrance (legendary). True when it
   * has one and it was started (at most SPAWN_FX_PER_FRAME per frame; the rest skip the entrance).
   */
  spawn(slot: number, x: number, y: number): boolean {
    const sp = this.sprites[slot];
    const d = sp?.def.effects?.spawn;
    if (!sp || !d || sp.lod) return false;
    if (this.spawnsLeft <= 0) {
      this.stats.skipped++;
      return false;
    }
    this.spawnsLeft--;
    this.stats.spawns++;
    this.addEvent(0, slot, x, y, d.duration);
    const n = d.count ?? 12;
    const dC = sp.fxDiam;
    if (d.kind === 'implode' || d.kind === 'spiral') {
      const list = this.fx[slot]!.spawn;
      if (list.length === 0) return true;
      const r = this.rand;
      for (let k = 0; k < n; k++) {
        const ang = (k * TAU) / n + r.next() * 0.3;
        if (d.kind === 'implode') {
          const R = 1.8 * dC;
          const v = R / d.duration;
          this.particles.spawn(x + Math.cos(ang) * R, y + Math.sin(ang) * R, -Math.cos(ang) * v, -Math.sin(ang) * v, 0, d.duration * 0.95, list[k % list.length]!);
        } else {
          const v = (2 * dC) / d.duration;
          const tang = ang + 1.1;
          this.particles.spawn(x, y, Math.cos(tang) * v, Math.sin(tang) * v, 0, d.duration, list[k % list.length]!);
        }
      }
    }
    return true;
  }

  private addEvent(kind: number, slot: number, x: number, y: number, dur: number): void {
    let k = this.evCount;
    if (k >= MAX_EVENTS) {
      this.removeEvent(0);
      k = this.evCount;
    }
    this.evKind[k] = kind;
    this.evSlot[k] = slot;
    this.evX[k] = x;
    this.evY[k] = y;
    this.evT[k] = this.now;
    this.evDur[k] = dur;
    this.evCount++;
  }

  private removeEvent(k: number): void {
    const j = --this.evCount;
    if (k === j) return;
    this.evKind[k] = this.evKind[j]!;
    this.evSlot[k] = this.evSlot[j]!;
    this.evX[k] = this.evX[j]!;
    this.evY[k] = this.evY[j]!;
    this.evT[k] = this.evT[j]!;
    this.evDur[k] = this.evDur[j]!;
  }

  /** Particles, spawn entrances and break flashes. */
  drawEffects(ctx: CanvasRenderingContext2D, gx: number, gy: number): void {
    const cell = this.cell;
    for (let k = 0; k < this.evCount; k++) {
      const sp = this.sprites[this.evSlot[k]!];
      if (!sp) continue;
      const t = Math.min(1, Math.max(0, (this.now - this.evT[k]!) / this.evDur[k]!));
      const X = gx + this.evX[k]! * cell;
      const Y = gy + this.evY[k]! * cell;
      const D = sp.E * this.ks[this.evSlot[k]!]!;
      const e = sp.def.effects!;
      if (this.evKind[k] === 1) {
        // Break flash: a small soft disc that fades.
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.5 * (1 - t);
        ctx.fillStyle = e.breakBurst?.flash ?? '#ffffff';
        ctx.beginPath();
        ctx.arc(X, Y, D * 0.3 * (1 + t), 0, TAU);
        ctx.fill();
        continue;
      }
      const d = e.spawn!;
      const c0 = d.colors[0]!;
      const c1 = d.colors[1] ?? c0;
      ctx.globalAlpha = 0.85 * (1 - t);
      switch (d.kind) {
        case 'ring':
        case 'implode':
        case 'spiral': {
          ctx.lineWidth = Math.max(1, D * 0.07 * (1 - t) + 0.5);
          const grow = d.kind === 'implode' ? 1 - t : t;
          ctx.strokeStyle = c0;
          ctx.beginPath();
          ctx.arc(X, Y, D * (0.5 + 1.1 * grow), 0, TAU);
          ctx.stroke();
          if (d.kind === 'ring' && t > 0.2) {
            ctx.strokeStyle = c1;
            ctx.beginPath();
            ctx.arc(X, Y, D * (0.5 + 1.1 * (t - 0.2)), 0, TAU);
            ctx.stroke();
          }
          break;
        }
        case 'flash':
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.55 * (1 - t);
          ctx.fillStyle = c0;
          ctx.beginPath();
          ctx.arc(X, Y, D * (0.5 + 0.7 * t), 0, TAU);
          ctx.fill();
          ctx.fillStyle = c1;
          ctx.beginPath();
          ctx.arc(X, Y, D * (0.25 + 0.3 * t), 0, TAU);
          ctx.fill();
          ctx.globalCompositeOperation = 'source-over';
          break;
        case 'pillar': {
          // A thin soft beam of light (round ends), not a big block.
          const w = Math.max(1.5, D * 0.32 * (1 - 0.5 * t));
          const h = D * 3 * (1 - t * 0.3);
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.6 * (1 - t);
          ctx.lineCap = 'round';
          ctx.strokeStyle = c0;
          ctx.lineWidth = w;
          ctx.beginPath();
          ctx.moveTo(X, Y);
          ctx.lineTo(X, Y - h);
          ctx.stroke();
          ctx.strokeStyle = c1;
          ctx.lineWidth = Math.max(1, w / 3);
          ctx.stroke();
          ctx.lineCap = 'butt';
          ctx.globalCompositeOperation = 'source-over';
          break;
        }
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    const p = this.particles;
    const cv = this.stamps.canvases;
    // Smooth vector stamps, sub-pixel positions, partly transparent, fading out.
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = true;
    for (let i = 0; i < p.count; i++) {
      const st = cv[p.stamp[i]!];
      if (!st) continue;
      const t = p.age[i]! / p.life[i]!;
      ctx.globalAlpha = 0.9 * (t < 0.5 ? 1 : (1 - t) / 0.5);
      const sc = (1 - 0.45 * t) * this.kSt;
      const w = st.width * sc;
      const h = st.height * sc;
      ctx.drawImage(st as CanvasImageSource, gx + p.x[i]! * cell - w / 2, gy + p.y[i]! * cell - h / 2, w, h);
    }
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = smooth;
  }
}

export type { SpriteCanvas };
