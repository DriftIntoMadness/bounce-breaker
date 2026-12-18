/**
 * Vibration on big moments only (phase 3, owner's call): bomb explosion,
 * a ball wearing out (rate-limited), combo milestones, a picture clear and
 * (phase 4c) a legendary ball spawning.
 * Never per pixel. Uses `navigator.vibrate` when the browser has it
 * (feature-checked; iOS Safari has none, then this does nothing).
 */

export type HapticKind = 'bomb' | 'ballBreak' | 'combo' | 'clear' | 'legendary';

/** Patterns in ms (vibrate, pause, vibrate, …). Constant arrays: no allocation per call. */
export const HAPTIC_PATTERNS: Readonly<Record<HapticKind, number | readonly number[]>> = {
  bomb: [45, 30, 70],
  ballBreak: 15,
  combo: 25,
  clear: [60, 50, 60, 50, 120],
  legendary: [30, 40, 30, 40, 90],
};

/** Minimum gap between two vibrations of one kind (ms); a ball break buzzes at most ~3× per second. */
export const HAPTIC_GAP_MS: Readonly<Record<HapticKind, number>> = { bomb: 120, ballBreak: 350, combo: 200, clear: 0, legendary: 400 };

type VibrateFn = (pattern: number | number[]) => boolean;

/** `navigator.vibrate` bound to the navigator, or null when the browser has none. */
export function findVibrate(nav: unknown): VibrateFn | null {
  const n = nav as { vibrate?: VibrateFn } | null | undefined;
  if (!n || typeof n.vibrate !== 'function') return null;
  return n.vibrate.bind(n);
}

export class Haptics {
  /** Settings "Vibration" (game.settings.haptics). */
  enabled = true;
  /**
   * Set on the first real tap: browsers block (and log) vibrate() before the
   * user has touched the page, so nothing is requested until then.
   */
  armed = false;
  /** Vibrations actually requested, per kind (tests, debug API). */
  readonly fired: Record<HapticKind, number> = { bomb: 0, ballBreak: 0, combo: 0, clear: 0, legendary: 0 };
  private readonly lastMs: Record<HapticKind, number> = { bomb: -1e9, ballBreak: -1e9, combo: -1e9, clear: -1e9, legendary: -1e9 };

  constructor(private readonly vibrate: VibrateFn | null) {}

  get supported(): boolean {
    return this.vibrate !== null;
  }

  /** Vibrates for `kind` at real time `nowMs`, unless off, unsupported or inside its gap. Returns true if it vibrated. */
  play(kind: HapticKind, nowMs: number): boolean {
    if (!this.enabled || !this.armed || !this.vibrate) return false;
    if (nowMs - this.lastMs[kind] < HAPTIC_GAP_MS[kind]) return false;
    this.lastMs[kind] = nowMs;
    try {
      this.vibrate(HAPTIC_PATTERNS[kind] as number | number[]);
    } catch {
      return false;
    }
    this.fired[kind]++;
    return true;
  }
}
