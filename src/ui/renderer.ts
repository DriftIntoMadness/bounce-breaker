import { BOMB_RING_S, HIT_FLASH_S } from '../config/balance';
import type { Board } from '../game/board';
import { cellColor } from '../game/cellColor';
import { CLS_HEAVY } from '../game/economy';
import type { Game } from '../game/game';
import type { Camera } from './camera';
import { CoinPops, popAlpha, popRise, type GridView } from './coinPops';
import type { GameLayout } from './layout';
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
/** Game seconds the break ring takes to shrink to 0. */
export const BALL_BREAK_RING_S = 0.25;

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

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly game: RenderGame,
    private readonly camera: Camera,
  ) {
    this.ctx = canvas.getContext('2d', { alpha: false })!;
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
    const cam = this.camera;
    const fv = this.fxView;
    fv.minX = (this.px0 - cam.originX) / cam.cellPx;
    fv.minY = (this.py0 - cam.originY) / cam.cellPx;
    fv.maxX = (this.px1 - cam.originX) / cam.cellPx;
    fv.maxY = (this.py1 - cam.originY) / cam.cellPx;
    this.updateBoard();
    this.updateFx(nowS, l.dpr);
    const cell = cam.cellPx;
    if (cell !== this.spriteCell) this.makeSprites(cell);
    const ctx = this.ctx;
    const b = this.board!;
    const bw = b.width;
    const bh = b.height;
    const gx = cam.originX;
    const gy = cam.originY;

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
    for (let i = 0; i < balls.count; i++) {
      const c = (balls.cls[i] === CLS_HEAVY ? WEAR_STAGES : 0) + wearStage(hpLeft[i]!, maxHp);
      const hs = half[c]!;
      const x = gx + (px[i]! + (bx[i]! - px[i]!) * alpha) * cell;
      const y = gy + (py[i]! + (by[i]! - py[i]!) * alpha) * cell;
      if (x + hs < x0 || x - hs > x1 || y + hs < y0 || y - hs > y1) continue;
      ctx.drawImage(sprites[c]!, Math.round(x - hs), Math.round(y - hs));
    }

    // Bomb and the explosion ring.
    const bomb = this.game.bomb;
    if (bomb.active) {
      const hs = half[BOMB_SPRITE]!;
      const x = gx + (bomb.prevX + (bomb.x - bomb.prevX) * alpha) * cell;
      const y = gy + (bomb.prevY + (bomb.y - bomb.prevY) * alpha) * cell;
      ctx.drawImage(sprites[BOMB_SPRITE]!, Math.round(x - hs), Math.round(y - hs));
    }
    this.drawBreakRings(gx, gy, cell);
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
    this.drawCoinPops(gx, gy, cell, nowS);
    if (sx !== 0 || sy !== 0) ctx.setTransform(1, 0, 0, 1, 0, 0);
    // Clear the tool row last, so no ring, sprite or pop-up ever draws under its buttons.
    if (this.th > 0 && this.tw > 0) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = BG;
      ctx.fillRect(this.tx0, this.ty0, this.tw, this.th);
    }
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
    }
    this.lastPhase = phase;
    sh.update(dt, dpr, this.fxRand, g.settings.shake);
    this.particles.update(dt);
    st.particles = this.particles.count;
    st.spawned = this.particles.spawned;
    st.skipped = this.particles.skipped;
    st.shakeAmp = sh.amp;
    st.shakeX = sh.x;
    st.shakeY = sh.y;
    st.cracked = this.cracks.cracked;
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
    const pops = this.pops;
    const fx = this.game.coinFx;
    pops.sync(fx, fx.amount.length, v, now);
    if (pops.count === 0) return;
    const ctx = this.ctx;
    const dpr = this.layout!.dpr;
    const fontPx = Math.round(Math.min(POP_MAX_CSS * dpr, Math.max(POP_MIN_CSS * dpr, cell * 1.1)));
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
    for (let i = 0; i < pops.born.length; i++) {
      const b = pops.born[i]!;
      if (b < 0) continue;
      const age = now - b;
      const x = Math.round(gx + pops.x[i]! * cell);
      const y = Math.round(gy + pops.y[i]! * cell - popRise(age) * rise);
      if (x < this.px0 || x > this.px1 || y < this.py0 || y > this.py1) continue;
      ctx.globalAlpha = popAlpha(age);
      const t = pops.text[i]!;
      ctx.strokeText(t, x, y);
      ctx.fillText(t, x, y);
    }
    ctx.globalAlpha = 1;
  }

  /** Ball breaks: a ring in the ball's colour shrinking from its radius to 0 over BALL_BREAK_RING_S. */
  private drawBreakRings(gx: number, gy: number, cell: number): void {
    const fx = this.game.ballBreakFx;
    const t = this.game.gameTime;
    const n = Math.min(fx.head, BALL_BREAK_FX_CAPACITY);
    const ctx = this.ctx;
    let first = true;
    for (let j = 0; j < n; j++) {
      const k = (fx.head - 1 - j) % BALL_BREAK_FX_CAPACITY;
      // Anything clearly in the future is stale (after a reset).
      const raw = t - fx.time[k]!;
      if (raw < -0.01) continue;
      const age = raw < 0 ? 0 : raw;
      // Newest first: once one is too old, all earlier ones are too.
      if (age >= BALL_BREAK_RING_S) break;
      const heavy = fx.cls[k] === CLS_HEAVY;
      const r = ((heavy ? HEAVY_DIAMETER : BASIC_DIAMETER) / 2) * (1 - age / BALL_BREAK_RING_S) * cell;
      if (first) {
        first = false;
        ctx.lineWidth = Math.max(1, Math.round(cell / 10));
      }
      ctx.strokeStyle = heavy ? HEAVY_RIM : BASIC_COLOR;
      ctx.beginPath();
      ctx.arc(gx + fx.x[k]! * cell, gy + fx.y[k]! * cell, Math.max(0.5, r), 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}
