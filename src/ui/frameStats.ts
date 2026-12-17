/** Frames averaged for `frameMs`. */
export const FRAME_WINDOW = 60;

/**
 * FPS (frames per real second, measured over ~1 s windows) and the average
 * time spent in update + render over the last 60 frames. Allocation-free.
 */
export class FrameStats {
  fps = 0;
  frames = 0;
  /** Average update + render time over the last FRAME_WINDOW frames, ms. */
  frameMs = 0;
  private readonly ring = new Float64Array(FRAME_WINDOW);
  private ringPos = 0;
  private ringFilled = 0;
  private ringSum = 0;
  private windowStart = -1;
  private windowFrames = 0;

  /** Call once per frame with the frame timestamp and the work time of that frame. */
  record(nowMs: number, workMs: number): void {
    this.frames++;
    const old = this.ring[this.ringPos]!;
    this.ring[this.ringPos] = workMs;
    this.ringPos = (this.ringPos + 1) % FRAME_WINDOW;
    if (this.ringFilled < FRAME_WINDOW) this.ringFilled++;
    else this.ringSum -= old;
    this.ringSum += workMs;
    this.frameMs = this.ringSum / this.ringFilled;

    if (this.windowStart < 0) {
      this.windowStart = nowMs; // the first frame only opens the window
      return;
    }
    this.windowFrames++;
    const span = nowMs - this.windowStart;
    if (span >= 1000) {
      this.fps = Math.round((this.windowFrames * 1000) / span);
      this.windowStart = nowMs;
      this.windowFrames = 0;
    }
  }

  /** Starts a fresh FPS window (e.g. back from the background). */
  restartWindow(nowMs: number): void {
    this.windowStart = nowMs;
    this.windowFrames = 0;
  }
}
