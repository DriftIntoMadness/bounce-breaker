/**
 * Small skin pictures for the skins screens: an animated preview (one ball
 * bouncing in a box with its trail and effects, through the real
 * SkinRenderer), a still body, and a dark silhouette in a rarity colour.
 */
import { BALL_SPEED } from '../../config/balance';
import { RARITY_COLOR } from '../../skins/catalog';
import { bodyGrid, classDiameter, inCircle, isTransparent } from '../../skins/body';
import type { SkinDef } from '../../skins/types';
import type { Rarity } from '../../config/skins';
import { squashK, trailLength } from '../fx/ballFx';
import { SkinRenderer } from './engine';

export const PREVIEW_BG = '#14101f';
const SILHOUETTE = '#0b0912';
/** Preview balls re-enter (spawn entrance) every this many seconds. */
const RESPAWN_S = 7;

/** One ball of one skin bouncing in a canvas (device-px sized by the caller). */
export class SkinPreview {
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly r: SkinRenderer;
  private readonly cell: number;
  private readonly cols: number;
  private readonly rows: number;
  private readonly rad: number;
  private readonly speed: number;
  private x: number;
  private y: number;
  private vx: number;
  private vy: number;
  private t = 0;
  private bounceAt = -10;
  private axis = 0;
  private spawnAt = 0;

  /** `ballPx`: drawn ball diameter in device px; `seed` varies the start direction. */
  constructor(
    readonly canvas: HTMLCanvasElement,
    readonly def: SkinDef,
    ballPx: number,
    seed: number,
  ) {
    this.ctx = canvas.getContext('2d');
    const diam = classDiameter(def.cls);
    // Big previews: a whole number of device px per art pixel, so the pixel art stays even.
    const n = def.body.kind === 'pixels' ? def.body.rows.length : 0;
    if (n > 0 && ballPx >= 2 * n) ballPx = Math.floor(ballPx / n) * n;
    this.cell = Math.max(1, Math.round(ballPx / diam));
    this.cols = canvas.width / this.cell;
    this.rows = canvas.height / this.cell;
    this.rad = diam / 2;
    this.speed = Math.min(BALL_SPEED * 0.6, Math.max(2, this.cols * 0.7));
    this.r = new SkinRenderer({ batch: 2, particles: 60, emitBudget: 8 });
    this.r.setSkins([def]);
    this.r.setCell(this.cell);
    const a = 0.6 + ((seed * 0.618) % 1) * 0.5 + (seed % 4) * (Math.PI / 2);
    this.x = this.cols / 2;
    this.y = this.rows / 2;
    this.vx = Math.cos(a);
    this.vy = Math.sin(a);
    this.r.begin(0);
    this.r.spawn(0, this.x, this.y);
  }

  /** Advances `dt` seconds and draws. */
  frame(dt: number): void {
    const g = this.ctx;
    if (!g) return;
    if (dt > 0.05) dt = 0.05;
    this.t += dt;
    const rad = this.rad;
    let nx = 0;
    let ny = 0;
    this.x += this.vx * this.speed * dt;
    this.y += this.vy * this.speed * dt;
    if (this.x < rad || this.x > this.cols - rad) {
      this.vx = -this.vx;
      this.x = Math.min(this.cols - rad, Math.max(rad, this.x));
      nx = Math.sign(this.vx);
      this.axis = 0;
    }
    if (this.y < rad || this.y > this.rows - rad) {
      this.vy = -this.vy;
      this.y = Math.min(this.rows - rad, Math.max(rad, this.y));
      ny = Math.sign(this.vy);
      this.axis = 1;
    }
    const r = this.r;
    r.begin(this.t);
    if (nx !== 0 || ny !== 0) {
      this.bounceAt = this.t;
      r.bounce(0, this.x, this.y, nx, ny);
      // The wall stands in for a pixel: break effects show too.
      r.pixelBreak(0, this.x - nx * rad, this.y - ny * rad);
    }
    if (this.t - this.spawnAt > RESPAWN_S) {
      this.spawnAt = this.t;
      r.spawn(0, this.x, this.y);
    }
    const since = this.t - this.bounceAt;
    r.add(0, this.x, this.y, this.vx, this.vy, trailLength(this.speed, 1, since), 0, squashK(since), this.axis, 1, 0);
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

/**
 * Draws a skin's body (first frame) into `canvas` at 1 px per grid pixel (scale it with CSS,
 * `image-rendering: pixelated`). `silhouette`: every pixel dark, the edge in `rimColor`.
 */
export function drawBody(canvas: HTMLCanvasElement, def: SkinDef | null, silhouette: boolean, rimColor = '#ffffff'): void {
  const grid = def ? bodyGrid(def.body, 12) : null;
  const n = grid ? grid.rows.length : 12;
  canvas.width = n;
  canvas.height = n;
  const g = canvas.getContext('2d');
  if (!g) return;
  g.clearRect(0, 0, n, n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!inCircle(x, y, n)) continue;
      const ch = grid ? grid.rows[y]![x] : 'x';
      if (grid && isTransparent(ch)) continue;
      let col: string | undefined;
      if (silhouette || !grid) {
        let edge = false;
        for (let k = 0; k < 4 && !edge; k++) {
          const ax = x + (k === 0 ? 1 : k === 1 ? -1 : 0);
          const ay = y + (k === 2 ? 1 : k === 3 ? -1 : 0);
          if (ax < 0 || ay < 0 || ax >= n || ay >= n || !inCircle(ax, ay, n) || (grid && isTransparent(grid.rows[ay]![ax]))) edge = true;
        }
        col = edge ? rimColor : SILHOUETTE;
      } else {
        col = grid.palette[ch!];
      }
      if (col === undefined) continue;
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }
  }
}

/** Rarity colour (spawn reveal colours). */
export function rarityColor(r: Rarity): string {
  return RARITY_COLOR[r];
}
