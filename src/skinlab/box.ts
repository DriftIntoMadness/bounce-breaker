/**
 * One skin lab box: a few breakable pixel blocks and bouncing balls wearing
 * one skin, drawn through the real SkinRenderer (so bounce, break, spawn
 * and wear show). Simple lab physics in cells; not the game's physics.
 */
import { BALL_SPEED } from '../config/balance';
import type { Rng } from '../core/rng';
import { classDiameter, miniDiameter } from '../skins/body';
import type { SkinDef } from '../skins/types';
import { squashK, trailLength } from '../ui/fx/ballFx';
import { SkinRenderer } from '../ui/skins/engine';

export const LAB_BG = '#14101f';
const FRAME = '#3b3156';
const BLOCK_COLORS = ['#e2574c', '#f0a35e', '#f6d35b', '#6fc2d0', '#5b7bd5', '#9a6fd8'];
const BLOCK_SHADE = 'rgba(0,0,0,0.28)';
/** A broken block pixel grows back after this many seconds. */
const REGROW_S = 2.5;
/** A ball wears through its 4 stages over this many seconds, then re-enters (spawn entrance). */
const LIFE_S = 10;
const DEBRIS = 96;
/** Splitter minis bouncing in a Splitter box. */
const MINIS = 2;

export class LabBox {
  readonly ctx: CanvasRenderingContext2D;
  readonly r: SkinRenderer;
  readonly cols: number;
  readonly rows: number;
  private readonly gx: number;
  private readonly gy: number;
  private readonly hp: Uint8Array;
  private readonly color: Uint8Array;
  private readonly regrow: Float32Array;
  private readonly n: number;
  private readonly x: Float32Array;
  private readonly y: Float32Array;
  private readonly vx: Float32Array;
  private readonly vy: Float32Array;
  private readonly born: Float32Array;
  private readonly lastBounce: Float32Array;
  private readonly axis: Uint8Array;
  private readonly rad: number;
  private readonly miniRad: number;
  /** Balls 0..big−1 wear the skin; the rest are Splitter minis. */
  private readonly big: number;
  private readonly speed: number;
  // Plain pixel fragments (the game's own break particles, untinted).
  private readonly dX = new Float32Array(DEBRIS);
  private readonly dY = new Float32Array(DEBRIS);
  private readonly dVx = new Float32Array(DEBRIS);
  private readonly dVy = new Float32Array(DEBRIS);
  private readonly dAge = new Float32Array(DEBRIS);
  private readonly dCol = new Uint8Array(DEBRIS);
  private dN = 0;
  time = 0;

  constructor(
    readonly canvas: HTMLCanvasElement,
    readonly skin: SkinDef,
    readonly cell: number,
    balls: number,
    private readonly rng: Rng,
    particles: number,
  ) {
    this.ctx = canvas.getContext('2d')!;
    this.r = new SkinRenderer({ rand: rng, particles });
    this.r.setSkins([skin]);
    this.r.setCell(cell);
    this.cols = Math.max(4, Math.floor(canvas.width / cell));
    this.rows = Math.max(3, Math.floor(canvas.height / cell));
    this.gx = Math.floor((canvas.width - this.cols * cell) / 2);
    this.gy = Math.floor((canvas.height - this.rows * cell) / 2);
    this.hp = new Uint8Array(this.cols * this.rows);
    this.color = new Uint8Array(this.cols * this.rows);
    this.regrow = new Float32Array(this.cols * this.rows);
    this.placeBlocks();
    // Splitter boxes also bounce a couple of minis (small plain look of the skin, no effects).
    const minis = skin.cls === 'splitter' ? MINIS : 0;
    const total = balls + minis;
    this.n = total;
    this.big = balls;
    this.x = new Float32Array(total);
    this.y = new Float32Array(total);
    this.vx = new Float32Array(total);
    this.vy = new Float32Array(total);
    this.born = new Float32Array(total);
    this.lastBounce = new Float32Array(total).fill(-10);
    this.axis = new Uint8Array(total);
    this.rad = classDiameter(skin.cls) / 2;
    this.miniRad = miniDiameter() / 2;
    this.speed = BALL_SPEED;
    for (let i = 0; i < total; i++) this.launch(i, balls > 1 || i >= balls ? -rng.next() * LIFE_S : 0);
  }

  /** Three small blocks of pixels, placed by fractions of the box. */
  private placeBlocks(): void {
    const { cols, rows } = this;
    const bw = Math.max(2, Math.round(cols * 0.2));
    const bh = Math.max(1, Math.round(rows * 0.14));
    const spots = [
      [0.12, 0.2],
      [0.58, 0.28],
      [0.3, 0.62],
    ];
    spots.forEach(([fx, fy], k) => {
      const c0 = Math.min(cols - bw - 1, Math.max(1, Math.round(cols * fx!)));
      const r0 = Math.min(rows - bh - 1, Math.max(1, Math.round(rows * fy!)));
      for (let r = r0; r < r0 + bh; r++) {
        for (let c = c0; c < c0 + bw; c++) {
          const i = r * cols + c;
          this.hp[i] = 2;
          this.color[i] = (k * 2 + ((r + c) & 1)) % BLOCK_COLORS.length;
        }
      }
    });
  }

  /** True when a ball overlaps block pixel i (it must not grow back on top of a ball). */
  private occupied(i: number): boolean {
    const c = i % this.cols;
    const r = (i - c) / this.cols;
    const m = this.rad + 0.1;
    for (let k = 0; k < this.n; k++) {
      if (this.x[k]! + m > c && this.x[k]! - m < c + 1 && this.y[k]! + m > r && this.y[k]! - m < r + 1) return true;
    }
    return false;
  }

  private free(x: number, y: number): boolean {
    const c = Math.floor(x);
    const r = Math.floor(y);
    return c >= 0 && r >= 0 && c < this.cols && r < this.rows && this.hp[r * this.cols + c] === 0;
  }

  /** (Re)starts ball i at a free spot with a random direction; age offset so stress balls are out of step. */
  private launch(i: number, ageOffset: number): void {
    const rng = this.rng;
    let x = this.cols / 2;
    let y = this.rows / 2;
    for (let k = 0; k < 20; k++) {
      x = this.rad + 0.5 + rng.next() * (this.cols - 2 * this.rad - 1);
      y = this.rad + 0.5 + rng.next() * (this.rows - 2 * this.rad - 1);
      if (this.free(x, y)) break;
    }
    const a = 0.35 + rng.next() * 0.9 + Math.floor(rng.next() * 4) * (Math.PI / 2);
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = Math.cos(a);
    this.vy[i] = Math.sin(a);
    this.born[i] = this.time + ageOffset;
    if (ageOffset === 0 && i < this.big) this.r.spawn(0, x, y);
  }

  /** Hits the block pixel at (c, r) if any; true when the ball must bounce. */
  private hit(c: number, r: number, fx = true): boolean {
    if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return true;
    const i = r * this.cols + c;
    if (this.hp[i] === 0) return false;
    this.hp[i]!--;
    if (this.hp[i] === 0) {
      this.regrow[i] = this.time + REGROW_S;
      if (fx) this.r.pixelBreak(0, c + 0.5, r + 0.5);
      for (let k = 0; k < 4; k++) this.debris(c + 0.5, r + 0.5, this.color[i]!);
    }
    return true;
  }

  private debris(x: number, y: number, col: number): void {
    const j = this.dN < DEBRIS ? this.dN++ : Math.floor(this.rng.next() * DEBRIS);
    const a = this.rng.next() * Math.PI * 2;
    const v = 2 + this.rng.next() * 3;
    this.dX[j] = x;
    this.dY[j] = y;
    this.dVx[j] = Math.cos(a) * v;
    this.dVy[j] = Math.sin(a) * v - 2;
    this.dAge[j] = 0;
    this.dCol[j] = col;
  }

  step(dt: number): void {
    this.time += dt;
    const t = this.time;
    for (let i = 0; i < this.hp.length; i++) {
      if (this.hp[i] === 0 && this.regrow[i]! > 0 && t >= this.regrow[i]!) {
        if (this.occupied(i)) this.regrow[i] = t + 0.5;
        else {
          this.hp[i] = 2;
          this.regrow[i] = 0;
        }
      }
    }
    const sub = Math.max(1, Math.ceil((this.speed * dt) / 0.2));
    const h = dt / sub;
    for (let i = 0; i < this.n; i++) {
      const rad = i < this.big ? this.rad : this.miniRad;
      if (t - this.born[i]! >= LIFE_S) this.launch(i, 0);
      for (let s = 0; s < sub; s++) {
        const nx = this.x[i]! + this.vx[i]! * this.speed * h;
        const edgeX = nx + Math.sign(this.vx[i]!) * rad;
        if (this.hit(Math.floor(edgeX), Math.floor(this.y[i]!), i < this.big)) {
          this.vx[i] = -this.vx[i]!;
          this.bounced(i, 0);
        } else this.x[i] = nx;
        const ny = this.y[i]! + this.vy[i]! * this.speed * h;
        const edgeY = ny + Math.sign(this.vy[i]!) * rad;
        if (this.hit(Math.floor(this.x[i]!), Math.floor(edgeY), i < this.big)) {
          this.vy[i] = -this.vy[i]!;
          this.bounced(i, 1);
        } else this.y[i] = ny;
      }
    }
    for (let j = 0; j < this.dN; j++) {
      this.dAge[j] = this.dAge[j]! + dt;
      this.dVy[j] = this.dVy[j]! + 14 * dt;
      this.dX[j] = this.dX[j]! + this.dVx[j]! * dt;
      this.dY[j] = this.dY[j]! + this.dVy[j]! * dt;
    }
  }

  private bounced(i: number, axis: number): void {
    this.lastBounce[i] = this.time;
    this.axis[i] = axis;
    if (i >= this.big) return;
    // Wall normal points along the new velocity on the bounce axis.
    const nx = axis === 0 ? Math.sign(this.vx[i]!) : 0;
    const ny = axis === 1 ? Math.sign(this.vy[i]!) : 0;
    this.r.bounce(0, this.x[i]!, this.y[i]!, nx, ny);
  }

  draw(dt: number): void {
    const { ctx, cell, gx, gy, cols, rows } = this;
    const W = this.canvas.width;
    const H = this.canvas.height;
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = FRAME;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = LAB_BG;
    ctx.fillRect(gx, gy, cols * cell, rows * cell);
    const shade = cell >= 6 ? Math.max(1, Math.round(cell / 6)) : 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        const hp = this.hp[i]!;
        if (hp === 0) continue;
        ctx.fillStyle = BLOCK_COLORS[this.color[i]!]!;
        ctx.fillRect(gx + c * cell, gy + r * cell, cell, cell);
        if (shade > 0) {
          ctx.fillStyle = BLOCK_SHADE;
          ctx.fillRect(gx + c * cell, gy + (r + 1) * cell - shade, cell, shade);
          if (hp === 1) ctx.fillRect(gx + c * cell + Math.floor(cell / 3), gy + r * cell + Math.floor(cell / 4), shade, Math.ceil(cell / 2));
        }
      }
    }
    // Plain fragments.
    const q = Math.max(1, Math.round(cell / 4));
    for (let j = 0; j < this.dN; j++) {
      const a = this.dAge[j]!;
      if (a > 0.5) continue;
      ctx.globalAlpha = 1 - a / 0.5;
      ctx.fillStyle = BLOCK_COLORS[this.dCol[j]!]!;
      ctx.fillRect(Math.round(gx + this.dX[j]! * cell - q / 2), Math.round(gy + this.dY[j]! * cell - q / 2), q, q);
    }
    ctx.globalAlpha = 1;
    const r = this.r;
    r.begin(this.time);
    const t = this.time;
    for (let i = 0; i < this.n; i++) {
      const since = t - this.lastBounce[i]!;
      const len = trailLength(this.speed, 1, since);
      const wear = Math.min(3, Math.floor(((t - this.born[i]!) / LIFE_S) * 4));
      if (i >= this.big) r.addMini(0, this.x[i]!, this.y[i]!, this.vx[i]!, this.vy[i]!, len * 0.7, wear, i);
      else r.add(0, this.x[i]!, this.y[i]!, this.vx[i]!, this.vy[i]!, len, wear, squashK(since), this.axis[i]!, 1, i);
    }
    r.update(dt);
    ctx.save();
    ctx.beginPath();
    ctx.rect(gx, gy, cols * cell, rows * cell);
    ctx.clip();
    r.drawTrails(ctx, gx, gy);
    r.drawBodies(ctx, gx, gy);
    r.drawEffects(ctx, gx, gy);
    ctx.restore();
  }
}
