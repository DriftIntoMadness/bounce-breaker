import {
  CAMERA_EASE_S,
  CAMERA_FIT_MARGIN_CSS,
  CAMERA_INTRO_HOLD_S,
  CAMERA_MARGIN_CELLS,
  ZOOM_WHEEL_STEP,
} from '../config/balance';

/**
 * Camera and zoom (docs/specs/phase2b-camera-summon-levels-sound.md section 1).
 * Grid units for the centre, device pixels per cell for the zoom. The drawn
 * cell size is always a whole number ≥ fitCellPx and the grid origin is
 * rounded every frame, so pixel art stays crisp. The game logic never reads
 * the camera. Pure maths + a small state machine: no DOM, unit-tested.
 */

export type CameraMode = 'intro' | 'auto' | 'manual';

/**
 * fitCellPx: largest whole cell size (device px) such that (W + 2) × (H + 2)
 * cells fit the play area minus `marginCss` CSS px on every side. Minimum 1.
 */
export function fitCellPx(playW: number, playH: number, dpr: number, gridW: number, gridH: number, marginCss = CAMERA_FIT_MARGIN_CSS): number {
  const availW = Math.floor(playW - 2 * marginCss * dpr + 1e-6);
  const availH = Math.floor(playH - 2 * marginCss * dpr + 1e-6);
  return Math.max(1, Math.min(Math.floor(availW / (gridW + 2)), Math.floor(availH / (gridH + 2))));
}

/** boxCellPx: whole cell size showing a bw × bh cell box: floor(min(playW / bw, playH / bh)), minimum 1. */
export function boxCellPx(bw: number, bh: number, playW: number, playH: number): number {
  return Math.max(1, Math.floor(Math.min(playW / bw, playH / bh)));
}

/**
 * autoCellPx for opened bounds (inclusive cells) grown by `margin` cells:
 * max(fitCellPx, boxCellPx(opened box)).
 */
export function autoCellPx(
  minCol: number,
  maxCol: number,
  minRow: number,
  maxRow: number,
  playW: number,
  playH: number,
  fit: number,
  margin = CAMERA_MARGIN_CELLS,
): number {
  const bw = maxCol - minCol + 1 + 2 * margin;
  const bh = maxRow - minRow + 1 + 2 * margin;
  return Math.max(fit, boxCellPx(bw, bh, playW, playH));
}

/**
 * Centre on one axis: if the visible span covers grid + frame (n + 2 cells),
 * the grid centre; otherwise `c` clamped so the view never shows past the
 * outer edge of the frame: [−1 + span/2, n + 1 − span/2].
 */
export function clampCentre(c: number, span: number, n: number): number {
  if (span >= n + 2) return n / 2;
  const lo = -1 + span / 2;
  const hi = n + 1 - span / 2;
  return c < lo ? lo : c > hi ? hi : c;
}

/** Easing factor for a frame of `dt` real seconds. */
export function easeFactor(dt: number, tau = CAMERA_EASE_S): number {
  return tau > 0 ? 1 - Math.exp(-dt / tau) : 1;
}

/**
 * The camera state machine. Call `setView` on resize, `setGrid` when the
 * picture changes, `setOpen` every frame with the board's opened bounds,
 * `update(dt)` once per frame (real seconds), then read `cellPx`,
 * `originX/Y` (device px of grid cell (0, 0)'s top-left, whole numbers).
 */
export class Camera {
  /** View centre (grid units) as eased; the drawn centre is this clamped (`viewCx/viewCy`). */
  cx = 0;
  cy = 0;
  /** Zoom, device px per cell (float); drawn at round(z). */
  z = 1;
  mode: CameraMode = 'auto';
  manualCellPx = 1;
  fitCellPx = 1;
  startCellPx = 1;
  autoCellPx = 1;
  cellPx = 1;
  originX = 0;
  originY = 0;
  /** Drawn centre after the clamp (grid units). */
  viewCx = 0;
  viewCy = 0;
  /** Real seconds of intro hold left. */
  introLeft = 0;

  // View (device px) and grid.
  playX = 0;
  playY = 0;
  playW = 1;
  playH = 1;
  dpr = 1;
  gridW = 1;
  gridH = 1;
  private startCol = 0;
  private startRow = 0;
  // Opened box centre (grid units).
  private openCx = 0;
  private openCy = 0;
  private pinching = false;
  private pinchZ0 = 1;

  /** Play area in device px. Snaps (no easing); a running intro keeps going, otherwise mode = auto. */
  setView(playX: number, playY: number, playW: number, playH: number, dpr: number): void {
    this.playX = playX;
    this.playY = playY;
    this.playW = Math.max(1, playW);
    this.playH = Math.max(1, playH);
    this.dpr = dpr > 0 ? dpr : 1;
    this.pinching = false;
    this.recomputeSizes();
    if (this.mode !== 'intro') this.mode = 'auto';
    this.snap();
  }

  /** New picture size and start cell. */
  setGrid(gridW: number, gridH: number, startCol: number, startRow: number): void {
    this.gridW = gridW;
    this.gridH = gridH;
    this.startCol = startCol;
    this.startRow = startRow;
    this.recomputeSizes();
  }

  /** Opened bounds (inclusive cells, incl. S). Recomputes autoCellPx and the target centre. */
  setOpen(minCol: number, maxCol: number, minRow: number, maxRow: number): void {
    this.autoCellPx = autoCellPx(minCol, maxCol, minRow, maxRow, this.playW, this.playH, this.fitCellPx);
    this.openCx = (minCol + maxCol + 1) / 2;
    this.openCy = (minRow + maxRow + 1) / 2;
    // The auto target reached the player's zoom level: back to auto without a jump.
    if (this.mode === 'manual' && this.manualCellPx >= this.autoCellPx) this.mode = 'auto';
    if (this.manualCellPx > this.autoCellPx) this.manualCellPx = this.autoCellPx;
  }

  private recomputeSizes(): void {
    this.fitCellPx = fitCellPx(this.playW, this.playH, this.dpr, this.gridW, this.gridH);
    this.startCellPx = Math.max(this.fitCellPx, Math.floor(Math.min(this.playW, this.playH) / (2 * CAMERA_MARGIN_CELLS + 1)));
    if (this.autoCellPx < this.fitCellPx) this.autoCellPx = this.fitCellPx;
    if (this.manualCellPx < this.fitCellPx) this.manualCellPx = this.fitCellPx;
  }

  /** A new picture starts: whole picture for CAMERA_INTRO_HOLD_S, then dive in (spec "Level-start intro"). */
  startIntro(): void {
    this.pinching = false;
    if (CAMERA_INTRO_HOLD_S <= 0) {
      this.mode = 'auto';
      this.snap();
      return;
    }
    this.mode = 'intro';
    this.introLeft = CAMERA_INTRO_HOLD_S;
    this.z = this.fitCellPx;
    this.cx = this.gridW / 2;
    this.cy = this.gridH / 2;
    this.finish();
  }

  /** Straight to the current target (load mid-picture, resize). */
  snap(): void {
    this.z = this.targetZ();
    this.cx = this.targetCx();
    this.cy = this.targetCy();
    this.finish();
  }

  get targetCellPx(): number {
    return this.targetZ();
  }

  private targetZ(): number {
    if (this.mode === 'intro') return this.fitCellPx;
    if (this.mode === 'manual') return this.manualCellPx;
    return this.autoCellPx;
  }
  private targetCx(): number {
    return this.mode === 'intro' ? this.gridW / 2 : this.openCx;
  }
  private targetCy(): number {
    return this.mode === 'intro' ? this.gridH / 2 : this.openCy;
  }

  /** Advances easing by `dt` real seconds. Allocation-free. */
  update(dt: number): void {
    if (this.mode === 'intro') {
      this.introLeft -= dt;
      if (this.introLeft <= 0) {
        this.introLeft = 0;
        this.mode = 'auto';
      } else {
        // Hold: whole picture, grid centre.
        this.z = this.fitCellPx;
        this.cx = this.gridW / 2;
        this.cy = this.gridH / 2;
        this.finish();
        return;
      }
    }
    const f = easeFactor(dt);
    const tz = this.targetZ();
    if (!this.pinching) {
      this.z += (tz - this.z) * f;
      if (Math.abs(tz - this.z) < 0.5) this.z = tz;
    }
    const tx = this.targetCx();
    const ty = this.targetCy();
    this.cx += (tx - this.cx) * f;
    this.cy += (ty - this.cy) * f;
    if (Math.abs(tx - this.cx) < 0.01) this.cx = tx;
    if (Math.abs(ty - this.cy) < 0.01) this.cy = ty;
    this.finish();
  }

  /** Cell size, clamped centre and whole-number origin from z, cx, cy. */
  private finish(): void {
    let c = Math.round(this.z);
    if (c < this.fitCellPx) c = this.fitCellPx;
    if (c < 1) c = 1;
    this.cellPx = c;
    this.viewCx = clampCentre(this.cx, this.playW / c, this.gridW);
    this.viewCy = clampCentre(this.cy, this.playH / c, this.gridH);
    this.originX = Math.round(this.playX + this.playW / 2 - this.viewCx * c);
    this.originY = Math.round(this.playY + this.playH / 2 - this.viewCy * c);
  }

  /** Visible cells across / down (floats). */
  get visibleCols(): number {
    return this.playW / this.cellPx;
  }
  get visibleRows(): number {
    return this.playH / this.cellPx;
  }

  // ------------------------------------------------------------ manual zoom

  private setManual(cell: number): void {
    const m = Math.max(this.fitCellPx, Math.min(this.autoCellPx, cell));
    this.manualCellPx = m;
    this.mode = m < this.autoCellPx ? 'manual' : 'auto';
  }

  /** Two fingers down: remember the zoom. Ends the intro. */
  pinchStart(): void {
    if (this.mode === 'intro') this.mode = 'auto';
    this.pinching = true;
    this.pinchZ0 = this.z;
  }

  /** Fingers moved: distance ratio d / d0. Applied immediately (no easing). */
  pinch(ratio: number): void {
    if (!this.pinching) this.pinchStart();
    if (!(ratio > 0)) return;
    this.setManual(Math.round(this.pinchZ0 * ratio));
    this.z = this.mode === 'manual' ? this.manualCellPx : this.autoCellPx;
    this.finish();
  }

  pinchEnd(): void {
    this.pinching = false;
  }

  get isPinching(): boolean {
    return this.pinching;
  }

  /** Mouse wheel: deltaY > 0 zooms out by ZOOM_WHEEL_STEP, < 0 in. Eased. */
  wheel(deltaY: number): void {
    if (deltaY === 0) return;
    if (this.mode === 'intro') this.mode = 'auto';
    // At least 1 cell px per notch (at small sizes rounding would otherwise swallow the step).
    const z = this.z;
    const zr = Math.round(z);
    this.setManual(deltaY > 0 ? Math.min(zr - 1, Math.round(z / ZOOM_WHEEL_STEP)) : Math.max(zr + 1, Math.round(z * ZOOM_WHEEL_STEP)));
  }

  /** Zoom button label: 'show-all', 'follow', or null (hidden). */
  get zoomButton(): 'show-all' | 'follow' | null {
    if (this.mode === 'manual') return 'follow';
    return this.autoCellPx > this.fitCellPx ? 'show-all' : null;
  }

  /** Zoom button tap. */
  pressZoomButton(): void {
    if (this.mode === 'manual') {
      this.mode = 'auto';
    } else if (this.autoCellPx > this.fitCellPx) {
      this.manualCellPx = this.fitCellPx;
      this.mode = 'manual';
    }
  }

  /** Start cell for tests: its centre in device px. */
  startCentreX(): number {
    return this.originX + (this.startCol + 0.5) * this.cellPx;
  }
  startCentreY(): number {
    return this.originY + (this.startRow + 0.5) * this.cellPx;
  }
}
