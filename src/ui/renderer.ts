import { HIT_FLASH_S } from '../config/balance';
import type { Board } from '../game/board';
import { cellColor } from '../game/cellColor';
import { CLS_HEAVY } from '../game/economy';
import type { Game } from '../game/game';
import type { GameLayout } from './layout';
import { MAX_TAP_MESSAGES, type TapMessages } from './tapMessages';

export const BG = '#14101f';
export const FRAME = '#3b3156';
const BG_R = 0x14;
const BG_G = 0x10;
const BG_B = 0x1f;
const BASIC_COLOR = '#ffffff';
const HEAVY_COLOR = '#5a5f6e';
const HEAVY_RIM = '#c9cfdb';
/** Drawn ball diameters in cells (spec "Visuals"). */
const BASIC_DIAMETER = 0.5;
const HEAVY_DIAMETER = 0.7;
const MESSAGE_FONT_CSS = 16;
const MESSAGE_FADE_S = 0.25;
/** Messages are drawn this far (CSS px) above the tap point so the finger doesn't hide them. */
const MESSAGE_LIFT_CSS = 28;

/**
 * Canvas 2D renderer. The picture lives in a 1-pixel-per-cell offscreen
 * canvas: only changed cells are rewritten (dirty list, hit-flash expiry,
 * collapse blink) and it is scaled up by the whole-number cell size with
 * smoothing off, which is exact and cheap. Balls are drawn from pre-rendered
 * sprites at interpolated positions. Nothing here allocates per frame.
 */
export class Renderer {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly board: Board;
  private readonly boardCanvas: HTMLCanvasElement;
  private readonly boardCtx: CanvasRenderingContext2D;
  private readonly image: ImageData;
  private readonly rgb: number[];
  private readonly colorIndex: Uint8Array;
  private boardVersion = -1;
  private boardChanged = false;
  /** Cells currently drawn white by the hit flash (to redraw when it expires). */
  private readonly flashList: Int32Array;
  private readonly flashFlag: Uint8Array;
  private flashCount = 0;
  private wasCollapsing = false;

  private layout: GameLayout | null = null;
  private devW = 0;
  private devH = 0;
  private readonly sprites: HTMLCanvasElement[] = [];
  private readonly spriteHalf = new Float64Array(2);
  private messageFont = '';
  private messageFontPx = 16;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly game: Game,
  ) {
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.board = game.board;
    const w = this.board.width;
    const h = this.board.height;
    this.boardCanvas = document.createElement('canvas');
    this.boardCanvas.width = w;
    this.boardCanvas.height = h;
    this.boardCtx = this.boardCanvas.getContext('2d')!;
    this.image = this.boardCtx.createImageData(w, h);
    this.rgb = game.picture.colorsRgb;
    this.colorIndex = game.picture.colorIndex;
    this.flashList = new Int32Array(w * h);
    this.flashFlag = new Uint8Array(w * h);
    this.sprites.push(document.createElement('canvas'), document.createElement('canvas'));
  }

  /** New canvas backing-store size (device px) and layout. Never touches game state. */
  resize(devW: number, devH: number, layout: GameLayout): void {
    if (this.canvas.width !== devW || this.canvas.height !== devH) {
      this.canvas.width = devW;
      this.canvas.height = devH;
    }
    this.devW = devW;
    this.devH = devH;
    const cellChanged = this.layout?.cellPx !== layout.cellPx;
    this.layout = layout;
    this.ctx.imageSmoothingEnabled = false;
    if (cellChanged) this.makeSprites(layout.cellPx);
    this.messageFontPx = Math.max(10, Math.round(MESSAGE_FONT_CSS * layout.dpr));
    this.messageFont = `bold ${this.messageFontPx}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  }

  private makeSprites(cell: number): void {
    this.drawSprite(0, Math.max(2, BASIC_DIAMETER * cell), BASIC_COLOR, null);
    this.drawSprite(1, Math.max(3, HEAVY_DIAMETER * cell), HEAVY_COLOR, HEAVY_RIM);
  }

  private drawSprite(cls: number, diameter: number, fill: string, rim: string | null): void {
    const c = this.sprites[cls]!;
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
    this.spriteHalf[cls] = size / 2;
  }

  // ------------------------------------------------------------ board

  private writeCell(i: number, gameTime: number, collapsing: boolean): void {
    const b = this.board;
    const ci = this.colorIndex[i]!;
    const hp = b.hp[i]!;
    const color = hp > 0 && ci < this.rgb.length ? cellColor(this.rgb[ci]!, hp, b.maxHp[i]!, b.lastHit[i]!, gameTime, collapsing) : -1;
    const d = this.image.data;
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
    const b = this.board;
    const t = this.game.gameTime;
    const collapsing = b.collapsing;
    const n = b.width * b.height;
    if (b.version !== this.boardVersion) {
      this.boardVersion = b.version;
      for (let k = 0; k < this.flashCount; k++) this.flashFlag[this.flashList[k]!] = 0;
      this.flashCount = 0;
      for (let i = 0; i < n; i++) this.writeCell(i, t, collapsing);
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
      for (let k = 0; k < b.dirtyCount; k++) this.writeCell(b.dirtyList[k]!, t, collapsing);
      b.clearDirty();
      // Collapse blink is time-based: redraw every remaining pixel while it runs (≤ COLLAPSE_THRESHOLD of the pixels).
      if (collapsing || this.wasCollapsing) {
        const hp = b.hp;
        for (let i = 0; i < n; i++) if (hp[i]! > 0) this.writeCell(i, t, collapsing);
      }
    }
    this.wasCollapsing = collapsing;
    if (this.boardChanged) {
      this.boardCtx.putImageData(this.image, 0, 0);
      this.boardChanged = false;
    }
  }

  // ------------------------------------------------------------ frame

  render(alpha: number, messages: TapMessages): void {
    const l = this.layout;
    if (!l) return;
    this.updateBoard();
    const ctx = this.ctx;
    const cell = l.cellPx;
    const bw = this.board.width;
    const bh = this.board.height;
    const gx = l.gridDevX;
    const gy = l.gridDevY;

    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, this.devW, this.devH);
    ctx.fillStyle = FRAME;
    ctx.fillRect(gx - cell, gy - cell, (bw + 2) * cell, (bh + 2) * cell);
    ctx.drawImage(this.boardCanvas, gx, gy, bw * cell, bh * cell);

    // Balls, interpolated between the last two fixed steps.
    const balls = this.game.balls;
    const sprites = this.sprites;
    const half = this.spriteHalf;
    const bx = balls.x;
    const by = balls.y;
    const px = balls.prevX;
    const py = balls.prevY;
    for (let i = 0; i < balls.count; i++) {
      const c = balls.cls[i] === CLS_HEAVY ? 1 : 0;
      const x = px[i]! + (bx[i]! - px[i]!) * alpha;
      const y = py[i]! + (by[i]! - py[i]!) * alpha;
      ctx.drawImage(sprites[c]!, Math.round(gx + x * cell - half[c]!), Math.round(gy + y * cell - half[c]!));
    }

    this.drawMessages(messages, l.dpr);
  }

  private drawMessages(m: TapMessages, dpr: number): void {
    const ctx = this.ctx;
    let any = false;
    for (let i = 0; i < MAX_TAP_MESSAGES; i++) {
      const left = m.left[i]!;
      if (left <= 0) continue;
      if (!any) {
        any = true;
        ctx.font = this.messageFont;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(2, Math.round(4 * dpr));
        ctx.strokeStyle = BG;
        ctx.fillStyle = '#ffffff';
      }
      const text = m.text[i]!;
      // Keep the text on screen near the edges (rough width, no measureText allocation).
      const halfW = text.length * this.messageFontPx * 0.32;
      let x = m.x[i]! * dpr;
      if (x < halfW + 4) x = halfW + 4;
      if (x > this.devW - halfW - 4) x = this.devW - halfW - 4;
      const y = (m.y[i]! - MESSAGE_LIFT_CSS) * dpr;
      ctx.globalAlpha = left < MESSAGE_FADE_S ? left / MESSAGE_FADE_S : 1;
      ctx.strokeText(text, x, y);
      ctx.fillText(text, x, y);
    }
    if (any) ctx.globalAlpha = 1;
  }
}
