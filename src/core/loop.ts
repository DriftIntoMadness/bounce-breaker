/** Length of one fixed physics step, in game seconds (120 Hz). */
export const STEP = 1 / 120;

/** Most steps run in one frame at speed 1; scaled by the speed multiplier. */
export const MAX_STEPS_PER_FRAME = 8;

/**
 * Fixed-timestep accumulator. Each frame, pass the real seconds since the
 * last frame and the speed multiplier; it returns how many fixed steps of
 * `STEP` to run. Speed means more steps per frame, never a larger step.
 *
 * Steps per frame are capped at `maxSteps * speed`; time beyond the cap is
 * dropped so a long pause (tab in background, debugger, slow phone) never
 * causes a burst of catch-up steps. `alpha` (0 <= alpha < 1) is how far real
 * time has moved into the next step, for interpolating the render.
 *
 * Allocation-free: safe to call every frame.
 */
export class FixedStepClock {
  /** Fraction of a step left over after the last `advance`, in [0, 1). */
  alpha = 0;
  /** Pending time, measured in steps (not seconds) to keep rounding exact. */
  private acc = 0;

  constructor(
    private readonly stepSeconds: number = STEP,
    private readonly maxSteps: number = MAX_STEPS_PER_FRAME,
  ) {}

  /** Adds real elapsed time and returns the number of fixed steps to run now. */
  advance(elapsedSeconds: number, speed = 1): number {
    // Negative, NaN or zero elapsed time (clock hiccups) adds nothing.
    // Speed <= 0 or NaN pauses the game.
    if (!(elapsedSeconds > 0) || !(speed > 0)) return 0;
    this.acc += (elapsedSeconds * speed) / this.stepSeconds;
    // Tiny epsilon so e.g. exactly 1/60 s at 120 Hz counts as 2 steps despite float error.
    let steps = Math.floor(this.acc + 1e-6);
    const cap = Math.max(1, Math.floor(this.maxSteps * speed));
    if (steps > cap) {
      steps = cap;
      this.acc = 0; // drop the time we could not catch up on
    } else {
      this.acc -= steps;
      if (this.acc < 0) this.acc = 0;
    }
    this.alpha = this.acc;
    return steps;
  }

  /** Forgets pending time, e.g. when the page becomes visible again. */
  reset(): void {
    this.acc = 0;
    this.alpha = 0;
  }
}
