import type { FxRand } from './rand';

/** Shake kinds (owner: punchy; strongest on Bomb and clears, small and rate-limited on breaks). */
export const SHAKE_BREAK = { amp: 1.5, decay: 30 } as const;
export const SHAKE_BOMB = { amp: 7, decay: 9 } as const;
export const SHAKE_CLEAR = { amp: 11, decay: 4.5 } as const;
/** Least real seconds between two break kicks (300 balls never make it constant). */
export const BREAK_KICK_GAP_S = 0.2;
/** Below this amplitude (CSS px) the shake stops. */
const EPS = 0.25;

/**
 * Screen shake in CSS px, real time. A kick sets the amplitude to the larger
 * of the current and the new one (the bigger shake's decay wins); the
 * amplitude decays exponentially. The offset is a random whole device pixel
 * offset in [−amp, amp] each frame. Headless and allocation-free.
 */
export class Shake {
  amp = 0;
  private decay = 0;
  private sinceBreak = 1e9;
  /** Device-px canvas offset for this frame (whole numbers). */
  x = 0;
  y = 0;

  /** Returns true if the kick took effect. */
  kick(amp: number, decay: number): boolean {
    if (amp < this.amp) return false;
    this.amp = amp;
    this.decay = decay;
    return true;
  }

  /** Small break kick, at most one per BREAK_KICK_GAP_S. */
  kickBreak(): boolean {
    if (this.sinceBreak < BREAK_KICK_GAP_S) return false;
    if (!this.kick(SHAKE_BREAK.amp, SHAKE_BREAK.decay)) return false;
    this.sinceBreak = 0;
    return true;
  }

  /** Advances `dt` real seconds and picks this frame's offset. `enabled` false: no shake at all. */
  update(dt: number, dpr: number, rand: FxRand, enabled: boolean): void {
    this.sinceBreak += dt;
    if (!enabled) this.amp = 0;
    if (this.amp > 0) this.amp *= Math.exp(-this.decay * dt);
    if (this.amp < EPS) {
      this.amp = 0;
      this.x = 0;
      this.y = 0;
      return;
    }
    const a = this.amp * dpr;
    this.x = Math.round((rand.next() * 2 - 1) * a);
    this.y = Math.round((rand.next() * 2 - 1) * a);
  }

  reset(): void {
    this.amp = 0;
    this.x = 0;
    this.y = 0;
  }
}
