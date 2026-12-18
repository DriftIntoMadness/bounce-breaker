import { BOMB_RING_S, HIT_FLASH_S } from '../config/balance';
import type { Board } from '../game/board';
import { cellColor } from '../game/cellColor';
import { CLS_HEAVY } from '../game/economy';
import type { Game } from '../game/game';
import type { Camera } from './camera';
import { CoinPops, popAlpha, popFly, popRise, popScale, type GridView } from './coinPops';
import type { GameLayout } from './layout';
import { BounceTracker, SQUASH_IN, SQUASH_OUT, squashK, trailLength } from './fx/ballFx';
import { BoardFx, type FxView } from './fx/boardFx';
import { CrackLayer } from './fx/crackLayer';
import { CRACK_RES } from './fx/cracks';
import { fxStats } from './fx/fxStats';
import { particleAlpha, Particles } from './fx/particles';
import { FxRand } from './fx/rand';
import { SHAKE_BOMB, SHAKE_CLEAR, Shake } from './fx/shake';
import { BALL_BREAK_FX_CAPACITY, type RunView } from './runView';

/** What the renderer reads: the Game plus the phase 2c ball HP and break effects. */
export type RenderGame = Game & Pick<RunView, 'ballBreakFx' | 'coinFx'> & { readonly balls: { readonly hp: Float32Array }; readonly derived: { readonly ballHp: number } };

export const BG = '#14101f';
export const FRAME = '#3b3156';
const BG_R = 0x14;
const BG_G = 0x10;
const BG_B = 0x1f;
const BASIC_COLOR = '#ffffff';
const HEAVY_COLOR = '#5a5f6e';
const HEAVY_RIM = '#c9cfdb';
const BOMB_COLOR = '#ff8a2a';
const BOMB_RIM = '#5a1e00';
const RING_COLOR = '#ffd07a';
/** Coin pop-up text: gold with a dark outline. */
const POP_FILL = '#ffd24a';
const POP_OUTLINE = '#2a1a05';
const POP_FONT_FAMILY = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
/** Pop-up font size: ~1.1 cells, but at least / at most these CSS px (readable at fit zoom, not huge zoomed in). */
const POP_MIN_CSS = 12;
const POP_MAX_CSS = 20;
/** Drawn diameters in cells (spec "Visuals"). */
const BASIC_DIAMETER = 0.5;
const HEAVY_DIAMETER = 0.7;
const BOMB_DIAMETER = 0.6;
/** Wear stages (spec phase 2c "Readout"): brightness per stage; the last stage also gets a red rim. */
const WEAR_BRIGHTNESS = [1, 0.85, 0.7, 0.55] as const;
const WEAR_STAGES = WEAR_BRIGHTNESS.length;
const WEAR_RIM = '#ff3b30';
const WEAR_SHADE = ['', 'rgba(0,0,0,0.15)', 'rgba(0,0,0,0.3)', 'rgba(0,0,0,0.45)'] as const;
/** Sprite index of the bomb (after 2 classes × 4 wear stages). */
const BOMB_SPRITE = 2 * WEAR_STAGES;
/** Extra particle colours after the picture's (palette index = picture colours + these offsets). */
const EXTRA_COLORS = [BASIC_COLOR, HEAVY_COLOR, HEAVY_RIM, '#b9a88f', '#ffe9a8'] as const;
const PC_WHITE = 0;
const PC_HEAVY = 1;
const PC_HEAVY_RIM = 2;
const PC_DUST = 3;
const PC_GOLD = 4;
/** Ball trail glow (two strokes: wide and faint, narrow and brighter). */
const TRAIL_BASIC = 'rgba(255,255,255,0.22)';
const TRAIL_BASIC_CORE = 'rgba(255,255,255,0.4)';
const TRAIL_HEAVY = 'rgba(201,207,219,0.2)';
const TRAIL_HEAVY_CORE = 'rgba(201,207,219,0.38)';
/** Summon flash at the start cell: real seconds, and the size it grows to (cells). */
const SUMMON_FLASH_S = 0.28;
/** Pop-ups merge within this many font sizes of each other (no stacked "+X" when zoomed in). */
const POP_MERGE_FONTS = 1.6;
/** Picture clear (piece 4): zoom-out to the whole picture, the picture fading back in, fireworks. */
const WIN_ZOOM_S = 0.45;
const WIN_REVEAL_AT_S = 0.25;
const WIN_REVEAL_S = 0.6;
const FIREWORKS = 8;
const FIREWORK_GAP_S = 0.27;
const FIREWORK_SPARKS = 44;
const SUMMON_FLASH_CELLS = 2.4;
/** Ball-break shards and Heavy plow dust (particles, per event / per frame). */
const SHARDS = 12;
const DUST_BUDGET = 24;
const DUST_MAX_FILL = 0.6;

/**
 * Wear stage of a ball by HP left / max: 0 above 0.75, 1 from 0.5 to 0.75,
 * 2 above 0.25 to 0.5, 3 at 0.25 and below.
 */
export function wearStage(hpLeft: number, maxHp: number): number {
  if (!(maxHp > 0)) return 0;
  const f = hpLeft / maxHp;
  if (f > 0.75) return 0;
  if (f >= 0.5) return 1;
  if (f > 0.25) return 2;
  return 3;
}

/**
 * Canvas 2D renderer. The picture lives in a 1-pixel-per-cell offscreen
 * canvas: only changed cells are rewritten (dirty list, hit-flash expiry,
 * collapse blink). The camera (camera.ts) gives a whole-number cell size and
 * origin; only the visible cell range of the offscreen board is drawn,
 * scaled by exactly cellPx with smoothing off. Balls and the bomb are drawn
 * from pre-rendered sprites (re-rendered into the same canvases when cellPx
 * changes) and culled outside the play area. Nothing here allocates per
 * frame; the board canvas is re-created only when the picture changes.
 */
export class Renderer {
  private readonly ctx: CanvasRenderingContext2D;
  private board: Board | null = null;
  private boardCanvas: HTMLCanvasElement;
  private boardCtx: CanvasRenderingContext2D;
  private image: ImageData | null = null;
  private rgb: number[] = [];
  private colorIndex: Uint8Array = new Uint8Array(0);
  private boardVersion = -1;
  private boardChanged = false;
  /** Cells currently drawn white by the hit flash (to redraw when it expires). */
  private flashList: Int32Array = new Int32Array(0);
  private flashFlag: Uint8Array = new Uint8Array(0);
  private flashCount = 0;
  private wasCollapsing = false;

  private layout: GameLayout | null = null;
  private devW = 0;
  private devH = 0;
  /** Play area, device px. */
  private px0 = 0;
  /** Tool row (device px): cleared after drawing, so cells and balls never show under its buttons. */
  private tx0 = 0;
  private ty0 = 0;
  private tw = 0;
  private th = 0;
  private py0 = 0;
  private px1 = 0;
  private py1 = 0;
  /** Sprites: class × 4 + wear stage (0–3 basic, 4–7 heavy), then 8 = bomb. */
  private readonly sprites: HTMLCanvasElement[] = [];
  private readonly spriteHalf = new Float64Array(BOMB_SPRITE + 1);
  private spriteCell = -1;
  /** "+X" coin pop-ups (phase 2d §3). */
  readonly pops: CoinPops;
  private readonly popView: GridView = { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  private popFontPx = -1;
  private popFont = '';
  // Phase 3 effects (src/ui/fx): particles, cracks, shake. Cosmetic PRNG, real time.
  private readonly fxRand = new FxRand();
  readonly particles = new Particles();
  private readonly boardFx = new BoardFx(this.particles, this.fxRand);
  readonly shake = new Shake();
  private readonly cracks = new CrackLayer();
  private readonly fxView: FxView = { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  /** Particle colours: the picture's colours (same index as colorIndex). */
  private palette: string[] = [];
  private readonly colorOf = (i: number): number => this.colorIndex[i]!;
  private lastNow = -1;
  private lastExploded = -1;
  private lastPhase = '';
  private readonly bounces: BounceTracker;
  private lastBallCount = -1;
  private lastBreakHead = -1;
  private lastBought = -1;
  private summonAt = -1e9;
  private prevGameTime = -Infinity;
  private paletteBase = 0;
  /** Real time of this frame (s), for the ball effects. */
  private now = 0;
  /** Coin counter centre (device px) the pop-ups fly to; re-measured after a resize. */
  private coinTargetX = 0;
  private coinTargetY = 0;
  private hasCoinTarget = false;
  private coinTargetDirty = true;
  /** Picture clear: real time of the clear (−∞ = none), fireworks launched, the picture in full colour, bright palette entries. */
  private winAt = -Infinity;
  private fireworks = 0;
  private pictureCanvas: HTMLCanvasElement | null = null;
  private brightColors: number[] = [];
  /** This frame's view: the camera's, or the whole picture during the win banner. */
  private vCell = 1;
  private vgx = 0;
  private vgy = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly game: RenderGame,
    private readonly camera: Camera,
  ) {
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.bounces = new BounceTracker(game.balls.x.length);
    this.boardCanvas = document.createElement('canvas');
    this.boardCtx = this.boardCanvas.getContext('2d')!;
    for (let k = 0; k <= BOMB_SPRITE; k++) this.sprites.push(document.createElement('canvas'));
    this.pops = new CoinPops(game.coinFx);
    this.useBoard(game.board);
  }

  /** The picture changed (level change): new offscreen board canvas and arrays. */
  private useBoard(b: Board): void {
    this.board = b;
    const w = b.width;
    const h = b.height;
    this.boardCanvas = document.createElement('canvas');
    this.boardCanvas.width = w;
    this.boardCanvas.height = h;
    this.boardCtx = this.boardCanvas.getContext('2d')!;
    this.image = this.boardCtx.createImageData(w, h);
    this.rgb = b.picture.colorsRgb;
    this.colorIndex = b.picture.colorIndex;
    this.flashList = new Int32Array(w * h);
    this.flashFlag = new Uint8Array(w * h);
    this.flashCount = 0;
    this.boardVersion = -1;
    this.pops.clear(this.game.coinFx);
    this.cracks.useBoard(w, h);
    this.particles.clear();
    this.palette = this.rgb.map((c) => '#' + (c & 0xffffff).toString(16).padStart(6, '0'));
    this.paletteBase = this.palette.length;
    for (const c of EXTRA_COLORS) this.palette.push(c);
    this.buildPicture(b);
  }

  /** The finished picture in full colour (shown again on a clear) and its bright colours (fireworks). */
  private buildPicture(b: Board): void {
    const w = b.width;
    const h = b.height;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!;
    const img = g.createImageData(w, h);
    const d = img.data;
    const rgb = this.rgb;
    for (let i = 0; i < w * h; i++) {
      const ci = this.colorIndex[i]!;
      if (!(b.maxHp[i]! > 0) || ci >= rgb.length) continue;
      const v = rgb[ci]!;
      d[i * 4] = (v >> 16) & 255;
      d[i * 4 + 1] = (v >> 8) & 255;
      d[i * 4 + 2] = v & 255;
      d[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    this.pictureCanvas = c;
    const bright: number[] = [];
    for (let k = 0; k < rgb.length; k++) {
      const v = rgb[k]!;
      const lum = 0.299 * ((v >> 16) & 255) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255);
      if (lum > 90) bright.push(k);
    }
    this.brightColors = bright.length > 0 ? bright : rgb.map((_, k) => k);
  }

  /** New canvas backing-store size (device px) and layout. Never touches game state. */
  resize(devW: number, devH: number, layout: GameLayout): void {
    if (this.canvas.width !== devW || this.canvas.height !== devH) {
      this.canvas.width = devW;
      this.canvas.height = devH;
    }
    this.devW = devW;
    this.devH = devH;
    this.layout = layout;
    // Picture and balls only inside the camera view (the tool row above it stays clear).
    const p = layout.view;
    this.px0 = p.x * layout.dpr;
    this.py0 = p.y * layout.dpr;
    this.px1 = (p.x + p.w) * layout.dpr;
    this.py1 = (p.y + p.h) * layout.dpr;
    const t = layout.toolRow;
    this.tx0 = Math.floor(t.x * layout.dpr);
    this.ty0 = Math.floor(t.y * layout.dpr);
    this.tw = Math.ceil((t.x + t.w) * layout.dpr) - this.tx0;
    this.th = Math.round(this.py0) - this.ty0;
    this.ctx.imageSmoothingEnabled = false;
    this.coinTargetDirty = true;
  }

  /** Coin counter position (the coin icon in #coins), measured once after each resize (the HUD lays out after us). */
  private measureCoinTarget(): void {
    this.coinTargetDirty = false;
    const e = document.getElementById('coins');
    const icon = (e?.firstElementChild as HTMLElement | null) ?? e;
    if (!icon || icon.getClientRects().length === 0) {
      this.hasCoinTarget = false;
      return;
    }
    const r = icon.getBoundingClientRect();
    const dpr = this.layout!.dpr;
    this.coinTargetX = (r.left + r.width / 2) * dpr;
    this.coinTargetY = (r.top + r.height / 2) * dpr;
    this.hasCoinTarget = r.width > 0;
  }

  /**
   * This frame's view. Normally the camera's; from a picture clear on, it
   * eases to the whole picture (fit cell size, grid centre) over WIN_ZOOM_S.
   */
  private computeView(now: number): void {
    const cam = this.camera;
    if (this.game.runPhase !== 'won-banner' || !(now >= this.winAt)) {
      this.vCell = cam.cellPx;
      this.vgx = cam.originX;
      this.vgy = cam.originY;
      return;
    }
    let k = (now - this.winAt) / WIN_ZOOM_S;
    k = k >= 1 ? 1 : 1 - (1 - k) * (1 - k);
    const c = Math.max(1, Math.round(cam.cellPx + (cam.fitCellPx - cam.cellPx) * k));
    const cx = cam.viewCx + (cam.gridW / 2 - cam.viewCx) * k;
    const cy = cam.viewCy + (cam.gridH / 2 - cam.viewCy) * k;
    this.vCell = c;
    this.vgx = Math.round(cam.playX + cam.playW / 2 - cx * c);
    this.vgy = Math.round(cam.playY + cam.playH / 2 - cy * c);
  }

  private makeSprites(cell: number): void {
    this.spriteCell = cell;
    for (let s = 0; s < WEAR_STAGES; s++) {
      this.drawSprite(s, Math.max(2, BASIC_DIAMETER * cell), BASIC_COLOR, null, s);
      this.drawSprite(WEAR_STAGES + s, Math.max(3, HEAVY_DIAMETER * cell), HEAVY_COLOR, HEAVY_RIM, s);
    }
    this.drawSprite(BOMB_SPRITE, Math.max(3, BOMB_DIAMETER * cell), BOMB_COLOR, BOMB_RIM, 0);
  }

  private drawSprite(k: number, diameter: number, fill: string, rim: string | null, stage: number): void {
    const c = this.sprites[k]!;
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
    if (stage > 0) {
      // Darken the drawn ball only (85% / 70% / 55% brightness).
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = WEAR_SHADE[stage]!;
      g.fillRect(0, 0, size, size);
      g.globalCompositeOperation = 'source-over';
    }
    if (stage === WEAR_STAGES - 1) {
      // 1-device-pixel red rim on the last stage.
      g.beginPath();
      g.arc(size / 2, size / 2, Math.max(0.5, r - 0.5), 0, Math.PI * 2);
      g.lineWidth = 1;
      g.strokeStyle = WEAR_RIM;
      g.stroke();
    }
    this.spriteHalf[k] = size / 2;
  }

  // ------------------------------------------------------------ board

  private writeCell(i: number, gameTime: number, collapsing: boolean): void {
    const b = this.board!;
    const ci = this.colorIndex[i]!;
    const hp = b.hp[i]!;
    const color = hp > 0 && ci < this.rgb.length ? cellColor(this.rgb[ci]!, hp, b.maxHp[i]!, b.lastHit[i]!, gameTime, collapsing) : -1;
    const d = this.image!.data;
    const o = i * 4;
    if (color < 0) {
      d[o] = BG_R;
      d[o + 1] = BG_G;
      d[o + 2] = BG_B;
    } else {
      d[o] = (color >> 16) & 255;
      d[o + 1] = (color >> 8) & 255;
      d[o + 2] = color & 255;
    }
    d[o + 3] = 255;
    this.boardChanged = true;
    // Track cells drawn white so they are redrawn when the flash ends.
    if (hp > 0 && gameTime - b.lastHit[i]! < HIT_FLASH_S && this.flashFlag[i] === 0) {
      this.flashFlag[i] = 1;
      this.flashList[this.flashCount++] = i;
    }
  }

  private updateBoard(): void {
    if (this.game.board !== this.board) this.useBoard(this.game.board);
    const b = this.board!;
    const t = this.game.gameTime;
    const collapsing = b.collapsing;
    const n = b.width * b.height;
    if (b.version !== this.boardVersion) {
      this.boardVersion = b.version;
      for (let k = 0; k < this.flashCount; k++) this.flashFlag[this.flashList[k]!] = 0;
      this.flashCount = 0;
      for (let i = 0; i < n; i++) {
        this.writeCell(i, t, collapsing);
        this.cracks.update(i, b.hp[i]!, b.maxHp[i]!);
      }
      this.boardFx.resync(b, t);
      b.clearDirty();
    } else {
      // Flash expiry first, so a cell hit again this frame stays tracked.
      for (let k = 0; k < this.flashCount; ) {
        const i = this.flashList[k]!;
        if (!(b.hp[i]! > 0) || t - b.lastHit[i]! >= HIT_FLASH_S) {
          this.flashFlag[i] = 0;
          this.flashList[k] = this.flashList[--this.flashCount]!;
          this.writeCell(i, t, collapsing);
        } else {
          k++;
        }
      }
      this.boardFx.scan(b, t, this.fxView, this.colorOf);
      for (let k = 0; k < b.dirtyCount; k++) {
        const i = b.dirtyList[k]!;
        this.writeCell(i, t, collapsing);
        this.cracks.update(i, b.hp[i]!, b.maxHp[i]!);
      }
      b.clearDirty();
      // Collapse blink is time-based: redraw every remaining pixel while it runs (≤ COLLAPSE_THRESHOLD of the pixels).
      if (collapsing || this.wasCollapsing) {
        const hp = b.hp;
        for (let i = 0; i < n; i++) if (hp[i]! > 0) this.writeCell(i, t, collapsing);
      }
    }
    this.wasCollapsing = collapsing;
    if (this.boardChanged) {
      this.boardCtx.putImageData(this.image!, 0, 0);
      this.boardChanged = false;
    }
  }

  // ------------------------------------------------------------ frame

  /** Draws a frame. `nowS`: real time in seconds (coin pop-ups animate in real time). */
  render(alpha: number, nowS = performance.now() / 1000): void {
    const l = this.layout;
    if (!l) return;
    if (this.coinTargetDirty) this.measureCoinTarget();
    this.computeView(nowS);
    const cell = this.vCell;
    const gx = this.vgx;
    const gy = this.vgy;
    const fv = this.fxView;
    fv.minX = (this.px0 - gx) / cell;
    fv.minY = (this.py0 - gy) / cell;
    fv.maxX = (this.px1 - gx) / cell;
    fv.maxY = (this.py1 - gy) / cell;
    this.updateBoard();
    this.updateFx(nowS, l.dpr);
    if (cell !== this.spriteCell) this.makeSprites(cell);
    const ctx = this.ctx;
    const b = this.board!;
    const bw = b.width;
    const bh = b.height;

    ctx.globalAlpha = 1;
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, this.devW, this.devH);
    // Screen shake: the whole picture layer moves by whole device pixels.
    const sx = this.shake.x;
    const sy = this.shake.y;
    if (sx !== 0 || sy !== 0) ctx.setTransform(1, 0, 0, 1, sx, sy);
    // Frame ring (only the visible part matters; the canvas clips the rest).
    const fx0 = Math.max(gx - cell, this.px0 - cell);
    const fy0 = Math.max(gy - cell, this.py0 - cell);
    const fx1 = Math.min(gx + (bw + 1) * cell, this.px1 + cell);
    const fy1 = Math.min(gy + (bh + 1) * cell, this.py1 + cell);
    if (fx1 > fx0 && fy1 > fy0) {
      ctx.fillStyle = FRAME;
      ctx.fillRect(fx0, fy0, fx1 - fx0, fy1 - fy0);
    }
    // Visible cells of the board only.
    let c0 = Math.floor((this.px0 - gx) / cell);
    let r0 = Math.floor((this.py0 - gy) / cell);
    let c1 = Math.ceil((this.px1 - gx) / cell);
    let r1 = Math.ceil((this.py1 - gy) / cell);
    if (c0 < 0) c0 = 0;
    if (r0 < 0) r0 = 0;
    if (c1 > bw) c1 = bw;
    if (r1 > bh) r1 = bh;
    if (c1 > c0 && r1 > r0) {
      ctx.drawImage(this.boardCanvas, c0, r0, c1 - c0, r1 - r0, gx + c0 * cell, gy + r0 * cell, (c1 - c0) * cell, (r1 - r0) * cell);
      // Crack stages, only where a crack pixel is at least one device pixel.
      if (this.cracks.cracked > 0 && cell >= CRACK_RES) {
        ctx.drawImage(this.cracks.canvas, c0 * CRACK_RES, r0 * CRACK_RES, (c1 - c0) * CRACK_RES, (r1 - r0) * CRACK_RES, gx + c0 * cell, gy + r0 * cell, (c1 - c0) * cell, (r1 - r0) * cell);
      }
      // Picture clear: the finished picture fades back in, whole.
      const revealAge = nowS - this.winAt - WIN_REVEAL_AT_S;
      if (this.game.runPhase === 'won-banner' && revealAge > 0 && this.pictureCanvas) {
        ctx.globalAlpha = revealAge >= WIN_REVEAL_S ? 1 : revealAge / WIN_REVEAL_S;
        ctx.drawImage(this.pictureCanvas, c0, r0, c1 - c0, r1 - r0, gx + c0 * cell, gy + r0 * cell, (c1 - c0) * cell, (r1 - r0) * cell);
        ctx.globalAlpha = 1;
      }
    }

    // Balls, interpolated between the last two fixed steps; culled outside the play area.
    const balls = this.game.balls;
    const sprites = this.sprites;
    const half = this.spriteHalf;
    const bx = balls.x;
    const by = balls.y;
    const px = balls.prevX;
    const py = balls.prevY;
    const x0 = this.px0;
    const y0 = this.py0;
    const x1 = this.px1;
    const y1 = this.py1;
    const hpLeft = balls.hp;
    // Max HP of this run's balls (the tutorial has its own low ball HP).
    const maxHp = this.game.newBallHp;
    this.drawTrails(gx, gy, cell, alpha);
    const bt = this.bounces;
    const now = this.now;
    for (let i = 0; i < balls.count; i++) {
      const c = (balls.cls[i] === CLS_HEAVY ? WEAR_STAGES : 0) + wearStage(hpLeft[i]!, maxHp);
      const hs = half[c]!;
      const x = gx + (px[i]! + (bx[i]! - px[i]!) * alpha) * cell;
      const y = gy + (py[i]! + (by[i]! - py[i]!) * alpha) * cell;
      if (x + hs < x0 || x - hs > x1 || y + hs < y0 || y - hs > y1) continue;
      const k = i < bt.at.length ? squashK(now - bt.at[i]!) : 0;
      if (k > 0) {
        // Squash: narrower along the bounce axis, wider across it.
        const d = hs * 2;
        const along = d * (1 - SQUASH_IN * k);
        const across = d * (1 + SQUASH_OUT * k);
        const w = Math.round(bt.axis[i] === 0 ? along : across);
        const h = Math.round(bt.axis[i] === 0 ? across : along);
        ctx.drawImage(sprites[c]!, Math.round(x - w / 2), Math.round(y - h / 2), w, h);
      } else {
        ctx.drawImage(sprites[c]!, Math.round(x - hs), Math.round(y - hs));
      }
    }

    // Bomb and the explosion ring.
    const bomb = this.game.bomb;
    if (bomb.active) {
      const hs = half[BOMB_SPRITE]!;
      const x = gx + (bomb.prevX + (bomb.x - bomb.prevX) * alpha) * cell;
      const y = gy + (bomb.prevY + (bomb.y - bomb.prevY) * alpha) * cell;
      ctx.drawImage(sprites[BOMB_SPRITE]!, Math.round(x - hs), Math.round(y - hs));
    }
    this.drawSummonFlash(gx, gy, cell);
    const age = this.game.gameTime - bomb.ringTime;
    if (age >= 0 && age < BOMB_RING_S) {
      const k = age / BOMB_RING_S;
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = RING_COLOR;
      ctx.lineWidth = Math.max(1, Math.round(cell / 8));
      ctx.beginPath();
      ctx.arc(gx + bomb.ringX * cell, gy + bomb.ringY * cell, Math.max(0.5, bomb.ringRadius * k * cell), 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    this.drawParticles(gx, gy, cell, l.dpr);
    if (sx !== 0 || sy !== 0) ctx.setTransform(1, 0, 0, 1, 0, 0);
    // Clear the tool row, so no ring, sprite or particle ever draws under its buttons.
    if (this.th > 0 && this.tw > 0) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = BG;
      ctx.fillRect(this.tx0, this.ty0, this.tw, this.th);
    }
    // Coin pop-ups last: they fly up over the tool row to the coin counter.
    this.drawCoinPops(gx, gy, cell, nowS);
  }

  /** Real-time effect state: particles, shake kicks from breaks, the bomb and clears. */
  private updateFx(now: number, dpr: number): void {
    let dt = this.lastNow < 0 ? 0 : now - this.lastNow;
    this.lastNow = now;
    if (dt < 0) dt = 0;
    else if (dt > 0.05) dt = 0.05;
    const g = this.game;
    const sh = this.shake;
    const st = fxStats;
    const ev = this.boardFx.last;
    if (ev.breaks > 0 && sh.kickBreak()) st.kicksBreak++;
    st.breaks += ev.breaks;
    st.hits += ev.hits;
    ev.breaks = 0;
    ev.hits = 0;
    const exploded = g.bomb.exploded;
    if (this.lastExploded >= 0 && exploded > this.lastExploded) {
      sh.kick(SHAKE_BOMB.amp, SHAKE_BOMB.decay);
      st.kicksBomb++;
    }
    this.lastExploded = exploded;
    const phase = g.runPhase;
    if (phase === 'won-banner' && this.lastPhase === 'playing') {
      sh.kick(SHAKE_CLEAR.amp, SHAKE_CLEAR.decay);
      st.kicksClear++;
      this.winAt = now;
      this.fireworks = 0;
    }
    if (phase === 'won-banner') this.launchFireworks(now);
    else this.winAt = -Infinity;
    this.lastPhase = phase;
    sh.update(dt, dpr, this.fxRand, g.settings.shake);
    this.now = now;
    this.updateBallFx(now);
    this.particles.update(dt);
    st.particles = this.particles.count;
    st.spawned = this.particles.spawned;
    st.skipped = this.particles.skipped;
    st.shakeAmp = sh.amp;
    st.shakeX = sh.x;
    st.shakeY = sh.y;
    st.cracked = this.cracks.cracked;
  }

  /**
   * Ball effects from game state: bounces (squash), ball-break shards,
   * summon flash, Heavy plow dust. Runs once per frame, allocation-free.
   */
  private updateBallFx(now: number): void {
    const g = this.game;
    const balls = g.balls;
    const st = fxStats;
    const p = this.particles;
    const r = this.fxRand;
    const base = this.paletteBase;
    // Ball-break shards (replace the old shrinking ring).
    const bf = g.ballBreakFx;
    const head = bf.head;
    const fresh = this.lastBreakHead < 0 || head < this.lastBreakHead;
    if (!fresh) {
      let from = this.lastBreakHead;
      if (head - from > BALL_BREAK_FX_CAPACITY) from = head - BALL_BREAK_FX_CAPACITY;
      const v = this.fxView;
      for (let n = from; n < head; n++) {
        const k = n % BALL_BREAK_FX_CAPACITY;
        const x = bf.x[k]!;
        const y = bf.y[k]!;
        st.ballBreaks++;
        if (x < v.minX - 1 || x > v.maxX + 1 || y < v.minY - 1 || y > v.maxY + 1) continue;
        const heavy = bf.cls[k] === CLS_HEAVY;
        for (let j = 0; j < SHARDS; j++) {
          const a = r.next() * Math.PI * 2;
          const sp = r.range(3, 8);
          const col = base + (heavy ? (j & 1 ? PC_HEAVY : PC_HEAVY_RIM) : PC_WHITE);
          p.spawn(x, y, Math.cos(a) * sp, Math.sin(a) * sp - 2, r.range(0.3, 0.55), r.range(0.1, 0.2), 20, col);
        }
      }
    }
    // Bounces: any change in the ball list (bought, broken, regrouped) re-syncs without squashing.
    const resync = fresh || head !== this.lastBreakHead || balls.count !== this.lastBallCount;
    this.lastBreakHead = head;
    this.lastBallCount = balls.count;
    const b0 = this.bounces.bounces;
    this.bounces.update(balls.count, balls.sx, balls.sy, now, resync);
    st.bounces += this.bounces.bounces - b0;
    // Summon flash at the start cell.
    const bought = g.stats.ballsBought;
    if (this.lastBought >= 0 && bought > this.lastBought) {
      this.summonAt = now;
      st.summonFlashes++;
      const board = this.board!;
      for (let j = 0; j < 8; j++) {
        const a = r.next() * Math.PI * 2;
        const sp = r.range(2, 5);
        p.spawn(board.startX, board.startY, Math.cos(a) * sp, Math.sin(a) * sp, r.range(0.2, 0.35), r.range(0.1, 0.18), 0, base + (j & 1 ? PC_GOLD : PC_WHITE));
      }
    }
    this.lastBought = bought;
    // Heavy plow dust: a Heavy ball sitting on a cell it just broke (it plows on instead of bouncing).
    const board = this.board!;
    const t = g.gameTime;
    const since = t < this.prevGameTime ? -Infinity : this.prevGameTime;
    this.prevGameTime = t;
    if (g.ballsAlive.heavy > 0 && p.count < p.capacity * DUST_MAX_FILL) {
      let budget = DUST_BUDGET;
      const w = board.width;
      const h = board.height;
      for (let i = 0; i < balls.count && budget > 0; i++) {
        if (balls.cls[i] !== CLS_HEAVY) continue;
        const dx = balls.sx[i]! * balls.cos[i]!;
        const dy = balls.sy[i]! * balls.sin[i]!;
        // The cells at the ball's centre and its leading edges: one broken since the last frame = plowing.
        const cellI = this.plowedCell(board, balls.x[i]!, balls.y[i]!, balls.sx[i]!, balls.sy[i]!, since, w, h);
        if (cellI < 0) continue;
        for (let j = 0; j < 2; j++) {
          const sp = r.range(0.6, 1.8);
          const col = j === 0 ? base + PC_DUST : this.colorIndex[cellI]!;
          p.spawn(balls.x[i]! - dx * 0.3 + r.range(-0.25, 0.25), balls.y[i]! - dy * 0.3 + r.range(-0.25, 0.25), -dx * sp + r.range(-0.6, 0.6), -dy * sp - 0.6, r.range(0.35, 0.6), r.range(0.18, 0.3), -1.5, col);
        }
        budget -= 2;
        st.dust += 2;
      }
    }
  }

  /** Picture clear: FIREWORKS bursts in the picture's bright colours, one every FIREWORK_GAP_S. */
  private launchFireworks(now: number): void {
    const b = this.board!;
    const r = this.fxRand;
    const p = this.particles;
    const cols = this.brightColors;
    while (this.fireworks < FIREWORKS && now >= this.winAt + this.fireworks * FIREWORK_GAP_S) {
      this.fireworks++;
      fxStats.fireworks++;
      const x = r.range(b.width * 0.15, b.width * 0.85);
      const y = r.range(b.height * 0.12, b.height * 0.6);
      const c1 = cols[Math.floor(r.next() * cols.length)]!;
      const c2 = cols[Math.floor(r.next() * cols.length)]!;
      const speed = r.range(7, 11) * Math.max(1, Math.min(b.width, b.height) / 24);
      for (let j = 0; j < FIREWORK_SPARKS; j++) {
        const a = (j / FIREWORK_SPARKS) * Math.PI * 2 + r.range(-0.08, 0.08);
        const sp = speed * r.range(0.55, 1);
        p.spawn(x, y, Math.cos(a) * sp, Math.sin(a) * sp, r.range(0.8, 1.25), r.range(0.45, 0.75), 7, j & 1 ? c1 : c2);
      }
      // A white flash at the centre.
      for (let j = 0; j < 6; j++) p.spawn(x, y, r.range(-1.5, 1.5), r.range(-1.5, 1.5), 0.18, 1.4, 0, this.paletteBase + PC_WHITE);
    }
  }

  /** A cell under the ball's centre or leading edges that broke since `since`, or −1. */
  private plowedCell(b: Board, x: number, y: number, sx: number, sy: number, since: number, w: number, h: number): number {
    for (let k = 0; k < 4; k++) {
      const c = Math.floor(x + (k & 1 ? sx * 0.5 : 0));
      const r = Math.floor(y + (k & 2 ? sy * 0.5 : 0));
      if (c < 0 || r < 0 || c >= w || r >= h) continue;
      const i = r * w + c;
      if (!(b.hp[i]! > 0) && b.lastHit[i]! > since) return i;
    }
    return -1;
  }

  /** Short glowing trails behind the balls: two batched strokes per class (wide faint, narrow bright). */
  private drawTrails(gx: number, gy: number, cell: number, alpha: number): void {
    const g = this.game;
    const balls = g.balls;
    if (balls.count === 0) return;
    const ctx = this.ctx;
    const bt = this.bounces;
    const auto = g.autoSpeed;
    const now = this.now;
    ctx.lineCap = 'round';
    for (let pass = 0; pass < 4; pass++) {
      const heavy = pass >= 2;
      const core = (pass & 1) === 1;
      const cls = heavy ? CLS_HEAVY : 0;
      const speed = heavy ? g.derived.speedHeavy : g.derived.speedBasic;
      const diam = (heavy ? HEAVY_DIAMETER : BASIC_DIAMETER) * cell;
      ctx.lineWidth = Math.max(1, Math.round(diam * (core ? 0.45 : 0.9)));
      ctx.strokeStyle = heavy ? (core ? TRAIL_HEAVY_CORE : TRAIL_HEAVY) : core ? TRAIL_BASIC_CORE : TRAIL_BASIC;
      ctx.beginPath();
      let any = false;
      for (let i = 0; i < balls.count; i++) {
        if ((balls.cls[i] === CLS_HEAVY ? CLS_HEAVY : 0) !== cls) continue;
        let len = trailLength(speed, auto, i < bt.at.length ? now - bt.at[i]! : 1);
        if (core) len *= 0.55;
        if (len * cell < 2) continue;
        const bx = balls.prevX[i]! + (balls.x[i]! - balls.prevX[i]!) * alpha;
        const by = balls.prevY[i]! + (balls.y[i]! - balls.prevY[i]!) * alpha;
        const x = gx + bx * cell;
        const y = gy + by * cell;
        if (x < this.px0 - 3 * cell || x > this.px1 + 3 * cell || y < this.py0 - 3 * cell || y > this.py1 + 3 * cell) continue;
        ctx.moveTo(x, y);
        ctx.lineTo(x - balls.sx[i]! * balls.cos[i]! * len * cell, y - balls.sy[i]! * balls.sin[i]! * len * cell);
        any = true;
      }
      if (any) {
        ctx.stroke();
        if (!core) fxStats.trailStrokes++;
      }
    }
    ctx.lineCap = 'butt';
  }

  /** Summon flash: a bright square growing out of the start cell and fading. */
  private drawSummonFlash(gx: number, gy: number, cell: number): void {
    const age = this.now - this.summonAt;
    if (!(age >= 0 && age < SUMMON_FLASH_S)) return;
    const k = age / SUMMON_FLASH_S;
    const b = this.board!;
    const size = Math.max(2, Math.round((1 + (SUMMON_FLASH_CELLS - 1) * k) * cell));
    const ctx = this.ctx;
    ctx.globalAlpha = 0.85 * (1 - k);
    ctx.fillStyle = BASIC_COLOR;
    ctx.fillRect(Math.round(gx + b.startX * cell - size / 2), Math.round(gy + b.startY * cell - size / 2), size, size);
    ctx.globalAlpha = 1;
  }

  /** Break and hit particles: squares in the pixel colour, fading in the second half of their life. */
  private drawParticles(gx: number, gy: number, cell: number, dpr: number): void {
    const p = this.particles;
    if (p.count === 0) return;
    const ctx = this.ctx;
    const pal = this.palette;
    const minPx = Math.max(1, Math.round(dpr));
    const x0 = this.px0;
    const y0 = this.py0;
    const x1 = this.px1;
    const y1 = this.py1;
    let lastColor = -1;
    for (let i = 0; i < p.count; i++) {
      const s = Math.max(minPx, Math.round(p.size[i]! * cell));
      const x = Math.round(gx + p.x[i]! * cell - s / 2);
      const y = Math.round(gy + p.y[i]! * cell - s / 2);
      if (x + s < x0 || x > x1 || y + s < y0 || y > y1) continue;
      const c = p.color[i]!;
      if (c !== lastColor) {
        lastColor = c;
        ctx.fillStyle = pal[c] ?? '#ffffff';
      }
      ctx.globalAlpha = particleAlpha(p.age[i]!, p.life[i]!);
      ctx.fillRect(x, y, s, s);
    }
    ctx.globalAlpha = 1;
  }

  /** "+X" pop-ups over broken pixels: gold, outlined, rising ~1 cell and fading (coinPops.ts). */
  private drawCoinPops(gx: number, gy: number, cell: number, now: number): void {
    const v = this.popView;
    v.minX = (this.px0 - gx) / cell;
    v.minY = (this.py0 - gy) / cell;
    v.maxX = (this.px1 - gx) / cell;
    v.maxY = (this.py1 - gy) / cell;
    const dpr = this.layout!.dpr;
    const fontPx = Math.round(Math.min(POP_MAX_CSS * dpr, Math.max(POP_MIN_CSS * dpr, cell * 1.1)));
    const pops = this.pops;
    const fx = this.game.coinFx;
    const m0 = pops.merged;
    pops.sync(fx, fx.amount.length, v, now, (POP_MERGE_FONTS * fontPx) / cell);
    fxStats.popsMerged += pops.merged - m0;
    if (pops.count === 0) return;
    const ctx = this.ctx;
    if (fontPx !== this.popFontPx) {
      this.popFontPx = fontPx;
      this.popFont = `900 ${fontPx}px ${POP_FONT_FAMILY}`;
    }
    ctx.font = this.popFont;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(2, Math.round(fontPx / 5));
    ctx.strokeStyle = POP_OUTLINE;
    ctx.fillStyle = POP_FILL;
    const rise = Math.max(cell, fontPx);
    const fly = this.hasCoinTarget;
    const tx = this.coinTargetX;
    const ty = this.coinTargetY;
    for (let i = 0; i < pops.born.length; i++) {
      const b = pops.born[i]!;
      if (b < 0) continue;
      const age = now - b;
      let x = gx + pops.x[i]! * cell;
      let y = gy + pops.y[i]! * cell - popRise(age) * rise;
      const f = fly ? popFly(age) : 0;
      if (f > 0) {
        // Fly to the coin counter: straight line, accelerating, shrinking.
        x += (tx - x) * f;
        y += (ty - y) * f;
      } else if (x < this.px0 || x > this.px1 || y < this.py0 || y > this.py1) {
        continue;
      }
      ctx.globalAlpha = popAlpha(age);
      const t = pops.text[i]!;
      const sc = fly ? popScale(age) : 1;
      if (sc < 1) {
        ctx.setTransform(sc, 0, 0, sc, Math.round(x), Math.round(y));
        ctx.strokeText(t, 0, 0);
        ctx.fillText(t, 0, 0);
      } else {
        ctx.strokeText(t, Math.round(x), Math.round(y));
        ctx.fillText(t, Math.round(x), Math.round(y));
      }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
  }


}
