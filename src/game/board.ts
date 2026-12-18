import { SUMMON_SECTORS } from '../config/balance';
import { sectorOf } from './direction';
import { collapseThreshold } from './economy';
import { budget } from './tiers';
import type { Picture } from './picture';

/** Far in the past: "never hit". */
export const NEVER = -1e9;

/**
 * Pixel state of the current picture at the current tier: HP per cell,
 * max HP, last-hit time (for the hit flash) and a dirty list so the renderer
 * only redraws cells whose HP changed. All arrays are allocated once.
 * Coordinates: cell (c, r) spans [c, c+1] × [r, r+1]; outside the grid is the frame (solid).
 */
export class Board {
  readonly picture: Picture;
  readonly width: number;
  readonly height: number;
  /** Centre of the start cell, grid units. */
  readonly startX: number;
  readonly startY: number;
  readonly pixelsTotal: number;
  /** Collapse starts when pixelsLeft ≤ this (and > 0). */
  readonly collapseAt: number;
  tier = 1;
  /** Current HP per cell (0 = empty or broken). */
  readonly hp: Float64Array;
  /** Max HP per cell at the current tier (0 for empty cells). */
  readonly maxHp: Float64Array;
  /** Game time of the last ball hit per cell (NEVER if not hit). */
  readonly lastHit: Float64Array;
  /**
   * [LOGIC B] Special pixel kind per cell (phase 4, specials.ts): 0 none, 1 ball, 2 gold, 3 bomb.
   * Placed by placeSpecials() at every run start; only meaningful while hp > 0 (a break clears it).
   */
  readonly special: Uint8Array;
  pixelsLeft = 0;
  /** Sum of max HP of all pixels at the current tier. */
  totalMaxHp = 0;

  /** Cells whose HP changed since the renderer last called clearDirty(). */
  readonly dirtyList: Int32Array;
  dirtyCount = 0;
  private readonly dirtyFlag: Uint8Array;
  /** Bumped whenever every cell changed (rebuild, load, reset): the renderer redraws everything. */
  version = 0;

  /** Summon sector (0..15) of every cell, around the start-cell centre. Fixed per picture. */
  readonly sector: Uint8Array;
  /** Live pixels (HP > 0) per sector. */
  readonly sectorCount: Int32Array;
  /** Bounds (cells, inclusive) of the start cell and every pixel broken since the picture was built. */
  openMinCol = 0;
  openMaxCol = 0;
  openMinRow = 0;
  openMaxRow = 0;

  constructor(picture: Picture) {
    this.picture = picture;
    this.width = picture.width;
    this.height = picture.height;
    this.startX = picture.startCol + 0.5;
    this.startY = picture.startRow + 0.5;
    this.pixelsTotal = picture.pixelCount;
    this.collapseAt = collapseThreshold(picture.pixelCount);
    const n = picture.width * picture.height;
    this.hp = new Float64Array(n);
    this.maxHp = new Float64Array(n);
    this.lastHit = new Float64Array(n).fill(NEVER);
    this.special = new Uint8Array(n);
    this.dirtyList = new Int32Array(n);
    this.dirtyFlag = new Uint8Array(n);
    this.sector = new Uint8Array(n);
    this.sectorCount = new Int32Array(SUMMON_SECTORS);
    for (let r = 0; r < this.height; r++) {
      for (let c = 0; c < this.width; c++) this.sector[r * this.width + c] = sectorOf(c + 0.5, r + 0.5, this.startX, this.startY);
    }
    this.rebuild(1);
  }

  /** Restores every pixel to full HP for `tier`. */
  rebuild(tier: number): void {
    this.setTier(tier);
    this.hp.set(this.maxHp);
    this.pixelsLeft = this.pixelsTotal;
    this.lastHit.fill(NEVER);
    this.recount();
    this.allChanged();
  }

  /**
   * Sets tier and max HP without touching current HP (used by loading).
   * Tier ≥ 1: every pixel's max HP = base HP × budget(T) / total base HP, so
   * the picture's total is budget(T) whatever its size. Tier 0: base HP.
   */
  setTier(tier: number): void {
    this.tier = tier;
    const mult = tier >= 1 ? budget(tier) / this.picture.totalBaseHp : 1;
    const base = this.picture.baseHp;
    // Empty cells stay exactly 0 (0 × a huge multiplier must never become NaN).
    for (let i = 0; i < base.length; i++) this.maxHp[i] = base[i] === 0 ? 0 : base[i]! * mult;
    this.totalMaxHp = this.picture.totalBaseHp * mult;
  }

  /** Loads HP values (already validated: 0 ≤ hp ≤ maxHp, empty cells 0) and recounts pixels left. */
  loadHp(values: ArrayLike<number>): void {
    let left = 0;
    for (let i = 0; i < this.hp.length; i++) {
      const v = values[i]!;
      this.hp[i] = v;
      if (v > 0) left++;
    }
    this.pixelsLeft = left;
    this.lastHit.fill(NEVER);
    this.recount();
    this.allChanged();
  }

  /** Recomputes sector counts and opened bounds from the HP array. */
  recount(): void {
    const w = this.width;
    this.sectorCount.fill(0);
    this.openMinCol = this.openMaxCol = this.picture.startCol;
    this.openMinRow = this.openMaxRow = this.picture.startRow;
    for (let i = 0; i < this.hp.length; i++) {
      if (this.hp[i]! > 0) this.sectorCount[this.sector[i]!]!++;
      else if (this.maxHp[i]! > 0) this.extendOpen(i % w, (i / w) | 0);
    }
  }

  /** Pixel cell i just broke: one fewer live pixel in its sector, opened bounds grow. O(1). */
  noteBroken(i: number): void {
    this.sectorCount[this.sector[i]!]!--;
    this.extendOpen(i % this.width, (i / this.width) | 0);
  }

  private extendOpen(c: number, r: number): void {
    if (c < this.openMinCol) this.openMinCol = c;
    if (c > this.openMaxCol) this.openMaxCol = c;
    if (r < this.openMinRow) this.openMinRow = r;
    if (r > this.openMaxRow) this.openMaxRow = r;
  }

  get collapsing(): boolean {
    return this.pixelsLeft > 0 && this.pixelsLeft <= this.collapseAt;
  }

  /** HP of cell (c, r); 0 if empty or outside the grid. */
  cellHp(c: number, r: number): number {
    if (c < 0 || r < 0 || c >= this.width || r >= this.height) return 0;
    return this.hp[r * this.width + c]!;
  }

  /** True if a box centred at (x, y) with half-size h overlaps the frame or any pixel. */
  overlapsSolid(x: number, y: number, h: number): boolean {
    const c0 = Math.floor(x - h);
    const c1 = Math.ceil(x + h) - 1;
    const r0 = Math.floor(y - h);
    const r1 = Math.ceil(y + h) - 1;
    if (c0 < 0 || r0 < 0 || c1 >= this.width || r1 >= this.height) return true;
    const w = this.width;
    const hp = this.hp;
    for (let r = r0; r <= r1; r++) {
      const row = r * w;
      for (let c = c0; c <= c1; c++) if (hp[row + c]! > 0) return true;
    }
    return false;
  }

  markDirty(i: number): void {
    if (this.dirtyFlag[i] === 0) {
      this.dirtyFlag[i] = 1;
      this.dirtyList[this.dirtyCount++] = i;
    }
  }

  /** Called by the renderer after redrawing the dirty cells. */
  clearDirty(): void {
    for (let k = 0; k < this.dirtyCount; k++) this.dirtyFlag[this.dirtyList[k]!] = 0;
    this.dirtyCount = 0;
  }

  /** Marks every cell changed (renderers rebuild their caches), e.g. after special pixels are re-placed mid-run. */
  markAllChanged(): void {
    this.allChanged();
  }

  private allChanged(): void {
    this.clearDirty();
    this.version++;
  }
}
