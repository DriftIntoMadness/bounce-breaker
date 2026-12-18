import { CRACK_RES, CRACK_STAGES, CRACK_VARIANTS, crackPixels, crackStage, crackVariant } from './cracks';

/** Crack line colour (dark, semi-transparent over the darkened pixel). */
const CRACK_COLOR = 'rgba(12,6,20,0.6)';

/**
 * Crack overlay stages on damaged pixels (GAME_DESIGN "Feel and juice").
 * An offscreen canvas at CRACK_RES px per cell holds a stamp per damaged
 * cell; only cells whose stage changed are restamped (from a pre-rendered
 * atlas). The renderer draws the visible part scaled like the board.
 * Allocates only when the board changes.
 */
export class CrackLayer {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly atlas: HTMLCanvasElement;
  private stage: Uint8Array = new Uint8Array(0);
  private width = 0;
  /** Cells with a stage > 0. */
  cracked = 0;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d')!;
    // Atlas: variants across, stages 1..3 down.
    this.atlas = document.createElement('canvas');
    this.atlas.width = CRACK_RES * CRACK_VARIANTS;
    this.atlas.height = CRACK_RES * CRACK_STAGES;
    const g = this.atlas.getContext('2d')!;
    g.fillStyle = CRACK_COLOR;
    for (let v = 0; v < CRACK_VARIANTS; v++) {
      for (let s = 1; s <= CRACK_STAGES; s++) {
        const px = crackPixels(v, s);
        for (let k = 0; k < px.length; k += 2) g.fillRect(v * CRACK_RES + px[k]!, (s - 1) * CRACK_RES + px[k + 1]!, 1, 1);
      }
    }
  }

  /** New board size: empty overlay. */
  useBoard(w: number, h: number): void {
    this.width = w;
    this.canvas.width = w * CRACK_RES;
    this.canvas.height = h * CRACK_RES;
    this.stage = new Uint8Array(w * h);
    this.cracked = 0;
  }

  /** Re-stamps cell i if its stage changed. */
  update(i: number, hp: number, maxHp: number): void {
    const s = crackStage(hp, maxHp);
    const old = this.stage[i]!;
    if (s === old) return;
    this.stage[i] = s;
    if (old === 0) this.cracked++;
    else if (s === 0) this.cracked--;
    const x = (i % this.width) * CRACK_RES;
    const y = ((i / this.width) | 0) * CRACK_RES;
    const ctx = this.ctx;
    ctx.clearRect(x, y, CRACK_RES, CRACK_RES);
    if (s > 0) ctx.drawImage(this.atlas, crackVariant(i) * CRACK_RES, (s - 1) * CRACK_RES, CRACK_RES, CRACK_RES, x, y, CRACK_RES, CRACK_RES);
  }
}
