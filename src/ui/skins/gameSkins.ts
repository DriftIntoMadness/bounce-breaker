/**
 * The game renderer's bridge to the SkinRenderer (docs/specs/skins.md piece 2):
 * balls of a class whose equipped skin is not the Default are drawn by the skin
 * engine (body, trail, bounce / spawn / break effects). Classes on their Default are drawn by the
 * engine in their Default skin (same look as the renderer's, smooth tapered trail).
 * Allocation-free per frame (setSkins allocates, only when the equipped set changes).
 */
import { CLASS_COUNT, CLS_MINI } from '../../game/economy';
import { BALL_CLASSES } from '../../config/balance';
import { DEFAULT_SKINS } from '../../skins/defaults';
import type { SkinDef } from '../../skins/types';
import { squashK, trailLength, type BounceTracker } from '../fx/ballFx';
import { SkinRenderer } from './engine';
import type { CanvasFactory } from './sprites';
import { SKIN_PARTICLES } from './pool';

/** Pixel breaks looked at per frame for skin break effects (older ones in a burst are skipped). */
export const SKIN_BREAKS_PER_FRAME = 32;
/**
 * Crowd level of detail: per frame, only this many skinned balls get their full trail, glow, aura,
 * orbits and ambient particles; the rest are drawn with the same body (same pixels, animation and
 * wear) and a plain trail in the skin's first trail colour. Keeps 300 legendary balls near 60 FPS.
 */
export const RICH_CAP = 48;
const PLAIN_TRAILS: ReadonlySet<string> = new Set(['plain', 'twoTone', 'tapered', 'dashed']);

/** True when a skin has costly extras (glow, aura, orbit, ambient, a shaped / glowing trail). */
export function isRich(d: SkinDef): boolean {
  const e = d.effects;
  return (d.body.kind === 'pixels' && d.body.glow !== undefined) || !!e?.aura || !!e?.orbit || !!e?.ambient || !PLAIN_TRAILS.has(d.trail.kind);
}

/** The crowd version of a skin: same body without glow, a plain trail, no effects. */
export function liteSkin(d: SkinDef): SkinDef {
  const body = d.body.kind === 'pixels' ? { ...d.body, glow: undefined } : d.body;
  return { ...d, id: `${d.id}#lite`, body, trail: { kind: 'plain', colors: d.trail.colors.slice(0, 2), width: d.trail.width }, effects: undefined };
}

/** The Default skin drawn for game class id c (the mini: the Splitter's), or null (no skin class). */
function defaultDefOf(c: number): SkinDef | null {
  const key = c === CLS_MINI ? 'splitter' : BALL_CLASSES[c]?.key;
  return DEFAULT_SKINS.find((d) => d.cls === key) ?? null;
}

/** A break is credited to a skinned ball whose centre is within this many cells of the broken pixel's centre. */
const BREAK_REACH = 1.6;

/** What the bridge reads from the game (Game satisfies it). */
export interface SkinGameView {
  readonly balls: {
    readonly count: number;
    readonly cls: ArrayLike<number>;
    readonly x: ArrayLike<number>;
    readonly y: ArrayLike<number>;
    readonly prevX: ArrayLike<number>;
    readonly prevY: ArrayLike<number>;
    readonly sx: ArrayLike<number>;
    readonly sy: ArrayLike<number>;
    readonly cos: ArrayLike<number>;
    readonly sin: ArrayLike<number>;
    readonly hp: ArrayLike<number>;
    readonly speedMult: ArrayLike<number>;
  };
  readonly classStats: { readonly speed: ArrayLike<number> };
  readonly autoSpeed: number;
  readonly spawnFx: { readonly head: number; readonly cls: ArrayLike<number> };
  readonly coinFx: { readonly head: number; readonly x: ArrayLike<number>; readonly y: ArrayLike<number> };
  readonly board: { readonly startX: number; readonly startY: number };
}

/** Visible cell rect of this frame. */
export interface CellView {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export class GameSkins {
  /** Engine slot per game class id (−1 = Default look, drawn by the renderer). The mini uses the Splitter's slot. */
  readonly slotOf = new Int8Array(CLASS_COUNT).fill(-1);
  /** Skin id drawn per game class id ('default' when the renderer draws it). Debug API / tests. */
  readonly idOf: string[] = new Array<string>(CLASS_COUNT).fill('default');
  /** The engine; null until a skin is equipped. */
  engine: SkinRenderer | null = null;
  /** Any class skinned. */
  active = false;
  /** Balls drawn by the engine in the last frame (tests). */
  drawn = 0;
  private breakFx = false;
  private readonly hasBreakFx = new Uint8Array(CLASS_COUNT);
  /** Indices of this frame's skinned balls whose skin has break effects. */
  private readonly breakers: Int32Array;
  private nBreakers = 0;
  /** Crowd slot of each engine slot (−1: the skin is cheap, no crowd version). */
  private liteOf: Int8Array = new Int8Array(0);
  /** Balls drawn in their crowd version in the last frame (tests). */
  crowded = 0;
  private lastSpawn = -1;
  private lastCoin = -1;

  /** `canvas`: sprite canvas factory (tests); default the DOM. */
  constructor(
    private readonly particles = SKIN_PARTICLES,
    capacity = 1024,
    private readonly canvas: CanvasFactory | null = null,
  ) {
    this.breakers = new Int32Array(capacity);
  }

  /**
   * The skins drawn per game class id (null = Default). Builds the engine's sprites; call only when
   * the equipped set changes. A null class is drawn by the engine in its Default skin (same body,
   * rim, class mark and wear as the renderer's look; the smooth tapered trail), so every ball gets
   * the same trail quality (owner, 2026-12-18). `idOf` still says 'default' for it.
   */
  setSkins(defs: readonly (SkinDef | null)[]): void {
    const list: SkinDef[] = [];
    const slotOfDef = new Map<SkinDef, number>();
    this.slotOf.fill(-1);
    this.hasBreakFx.fill(0);
    let breakFx = false;
    for (let c = 0; c < CLASS_COUNT; c++) {
      const eq = defs[c] ?? null;
      this.idOf[c] = eq ? eq.id : 'default';
      const d = eq ?? defaultDefOf(c);
      if (!d) continue;
      let s = slotOfDef.get(d);
      if (s === undefined) {
        s = list.length;
        list.push(d);
        slotOfDef.set(d, s);
      }
      this.slotOf[c] = s;
      if (c !== CLS_MINI && (d.effects?.breakTint || d.effects?.breakBurst)) {
        this.hasBreakFx[c] = 1;
        breakFx = true;
      }
    }
    this.breakFx = breakFx;
    const full = list.length;
    this.liteOf = new Int8Array(full).fill(-1);
    for (let k = 0; k < full; k++) {
      if (!isRich(list[k]!)) continue;
      this.liteOf[k] = list.length;
      list.push(liteSkin(list[k]!));
    }
    this.active = full > 0;
    if (this.active && !this.engine) this.engine = new SkinRenderer(this.canvas ? { particles: this.particles, canvas: this.canvas } : { particles: this.particles });
    this.engine?.setSkins(list);
  }

  /**
   * Adds this frame's skinned balls to the engine, fires bounce / spawn / break events and moves the
   * effects. Call after the renderer's BounceTracker update, before any trail is drawn.
   * `maxHp[c]`: a new ball's HP per class (wear stages); `wearOf(hp, max)` = the renderer's wearStage.
   */
  frame(
    g: SkinGameView,
    bt: BounceTracker,
    maxHp: ArrayLike<number>,
    wearOf: (hp: number, max: number) => number,
    alpha: number,
    now: number,
    dt: number,
    cell: number,
    view: CellView,
    clipX0: number,
    clipY0: number,
    clipX1: number,
    clipY1: number,
  ): void {
    const e = this.engine;
    this.drawn = 0;
    if (!this.active || !e) return;
    e.setCell(cell, true);
    e.setClip(clipX0, clipY0, clipX1, clipY1);
    e.begin(now);
    const b = g.balls;
    const cls = b.cls;
    const speed = g.classStats.speed;
    const auto = g.autoSpeed;
    const slotOf = this.slotOf;
    const liteOf = this.liteOf;
    let nb = 0;
    let rich = 0;
    this.crowded = 0;
    for (let i = 0; i < b.count; i++) {
      const c = cls[i]! < CLASS_COUNT ? cls[i]! : 0;
      const s = slotOf[c]!;
      if (s < 0) continue;
      const x = b.prevX[i]! + (b.x[i]! - b.prevX[i]!) * alpha;
      const y = b.prevY[i]! + (b.y[i]! - b.prevY[i]!) * alpha;
      const dx = b.sx[i]! * b.cos[i]!;
      const dy = b.sy[i]! * b.sin[i]!;
      const m = b.speedMult[i]! > 0 ? b.speedMult[i]! : 1;
      const since = i < bt.at.length ? now - bt.at[i]! : 1;
      const len = trailLength(speed[c]! * m, auto, since);
      const wear = wearOf(b.hp[i]!, maxHp[c]!);
      if (c === CLS_MINI) {
        if (e.addMini(s, x, y, dx, dy, len, wear, i)) this.drawn++;
        continue;
      }
      const axis = i < bt.axis.length ? bt.axis[i]! : 0;
      let ds = s;
      if (liteOf[s]! >= 0) {
        // On screen and under the cap: full look; off screen (culled anyway) or over the cap: the crowd version.
        if (rich < RICH_CAP && x >= view.minX - 1 && x <= view.maxX + 1 && y >= view.minY - 1 && y <= view.maxY + 1) rich++;
        else {
          ds = liteOf[s]!;
          this.crowded++;
        }
      }
      if (e.add(ds, x, y, dx, dy, len, wear, squashK(since), axis, m, i)) this.drawn++;
      // A bounce this frame: the wall normal points along the new direction on the bounce axis.
      if (i < bt.at.length && bt.at[i] === now && x >= view.minX && x <= view.maxX && y >= view.minY && y <= view.maxY) {
        e.bounce(s, x, y, axis === 0 ? (dx < 0 ? -1 : 1) : 0, axis === 1 ? (dy < 0 ? -1 : 1) : 0);
      }
      if (this.hasBreakFx[c] === 1 && nb < this.breakers.length) this.breakers[nb++] = i;
    }
    this.nBreakers = nb;
    this.readSpawns(g);
    this.readBreaks(g, view);
    e.update(dt);
  }

  /** Spawn entrances (legendary) at the start cell, from the game's spawn ring buffer. */
  private readSpawns(g: SkinGameView): void {
    const fx = g.spawnFx;
    const head = fx.head;
    const cap = fx.cls.length;
    if (this.lastSpawn < 0 || head < this.lastSpawn) {
      this.lastSpawn = head;
      return;
    }
    let from = this.lastSpawn;
    if (head - from > cap) from = head - cap;
    for (let n = from; n < head; n++) {
      const c = fx.cls[n % cap]!;
      const s = c < CLASS_COUNT ? this.slotOf[c]! : -1;
      if (s >= 0 && c !== CLS_MINI) this.engine!.spawn(s, g.board.startX, g.board.startY);
    }
    this.lastSpawn = head;
  }

  /** Skin break effects: each new pixel break is credited to the nearest skinned ball with break effects. */
  private readBreaks(g: SkinGameView, v: CellView): void {
    const fx = g.coinFx;
    const head = fx.head;
    const cap = fx.x.length;
    if (this.lastCoin < 0 || head < this.lastCoin) {
      this.lastCoin = head;
      return;
    }
    if (!this.breakFx || this.nBreakers === 0) {
      this.lastCoin = head;
      return;
    }
    let from = this.lastCoin;
    if (head - from > SKIN_BREAKS_PER_FRAME) from = head - SKIN_BREAKS_PER_FRAME;
    if (head - from > cap) from = head - cap;
    const b = g.balls;
    const r2 = BREAK_REACH * BREAK_REACH;
    for (let n = from; n < head; n++) {
      const k = n % cap;
      const x = fx.x[k]!;
      const y = fx.y[k]!;
      if (x < v.minX - 1 || x > v.maxX + 1 || y < v.minY - 1 || y > v.maxY + 1) continue;
      let best = -1;
      let bestD = r2;
      for (let j = 0; j < this.nBreakers; j++) {
        const i = this.breakers[j]!;
        const dx = b.x[i]! - x;
        const dy = b.y[i]! - y;
        const d = dx * dx + dy * dy;
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      if (best >= 0) this.engine!.pixelBreak(this.slotOf[b.cls[best]!]!, x, y);
    }
    this.lastCoin = head;
  }

  drawTrails(ctx: CanvasRenderingContext2D, gx: number, gy: number): void {
    if (this.active && this.engine) this.engine.drawTrails(ctx, gx, gy);
  }
  drawBodies(ctx: CanvasRenderingContext2D, gx: number, gy: number): void {
    if (this.active && this.engine) this.engine.drawBodies(ctx, gx, gy);
  }
  drawEffects(ctx: CanvasRenderingContext2D, gx: number, gy: number): void {
    if (this.active && this.engine) this.engine.drawEffects(ctx, gx, gy);
  }
}
