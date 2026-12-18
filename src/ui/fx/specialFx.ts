import type { CritPops } from './critPops';
import { FL_BOMB, FL_RING, type Flashes } from './flashes';
import { fxStats } from './fxStats';
import type { Particles } from './particles';
import type { FxRand } from './rand';
import { RingCursor } from './ring';
import type { Shake } from './shake';
import { SP_BALL, SP_BOMB, SP_GOLD } from './specials';

/** Game ring buffer of special pixel breaks (phase 4 §2): cell centre in grid units, kind 1 ball / 2 gold / 3 bomb. */
export interface SpecialFxView {
  readonly head: number;
  readonly x: ArrayLike<number>;
  readonly y: ArrayLike<number>;
  readonly kind: ArrayLike<number>;
}

/** Game ring buffer of critical hits (phase 4 §3): hit cell centre in grid units. */
export interface CritFxView {
  readonly head: number;
  readonly x: ArrayLike<number>;
  readonly y: ArrayLike<number>;
}

/** Palette indices the bursts use (the renderer's particle palette). */
export interface SpecialPalette {
  white: number;
  gold: number;
  goldLight: number;
  orange: number;
  dark: number;
}

/** Bomb pixel shake: between a break and the Bomb skill. */
export const SHAKE_PIXEL_BOMB = { amp: 3.5, decay: 16 } as const;
const GOLD_SPARKS = 22;
const RING_SPARKS = 8;
const BOMB_SPARKS = 16;
/** Bursts spawn only while the pool is below this fill (a full screen of breaks already has plenty). */
const MAX_FILL = 0.85;
/** Most special bursts per frame (a chain of bomb pixels never floods the pool). */
const BURSTS_PER_FRAME = 12;
const GRAVITY = 18;

interface View {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/**
 * Turns the game's specialFx and critFx entries into effects: ball pixel →
 * a white ring and a few sparks; gold pixel → a gold burst; bomb pixel → an
 * orange flash, sparks and a shake kick; crit → a "CRIT!" pop. Each entry is
 * read once (RingCursor). Off-view entries are counted but not shown.
 * Allocation-free; headless (tested with fake buffers).
 */
export class SpecialFxReader {
  private readonly sp = new RingCursor();
  private readonly cr = new RingCursor();

  constructor(
    private readonly p: Particles,
    private readonly flashes: Flashes,
    private readonly crits: CritPops,
    private readonly rand: FxRand,
  ) {}

  /** Forget positions (new picture / reset): the next read only syncs. */
  reset(): void {
    this.sp.reset();
    this.cr.reset();
  }

  read(sfx: SpecialFxView | undefined, crit: CritFxView | undefined, capacitySp: number, capacityCrit: number, view: View, now: number, shake: Shake, pal: SpecialPalette): void {
    const st = fxStats;
    if (sfx) {
      const head = sfx.head;
      let bursts = BURSTS_PER_FRAME;
      for (let n = this.sp.take(head, capacitySp); n < head; n++) {
        const k = n % capacitySp;
        const kind = sfx.kind[k]!;
        const x = sfx.x[k]!;
        const y = sfx.y[k]!;
        if (kind === SP_BALL) st.specialBall++;
        else if (kind === SP_GOLD) st.specialGold++;
        else if (kind === SP_BOMB) st.specialBomb++;
        else continue;
        if (kind === SP_BOMB && shake.kick(SHAKE_PIXEL_BOMB.amp, SHAKE_PIXEL_BOMB.decay)) st.kicksPixelBomb++;
        if (x < view.minX - 1 || x > view.maxX + 1 || y < view.minY - 1 || y > view.maxY + 1) continue;
        if (kind === SP_BALL) this.flashes.spawn(x, y, FL_RING, 1.8, now);
        else if (kind === SP_BOMB) this.flashes.spawn(x, y, FL_BOMB, 1.5, now);
        if (bursts <= 0 || this.p.count >= this.p.capacity * MAX_FILL) {
          this.p.skipped++;
          continue;
        }
        bursts--;
        if (kind === SP_GOLD) this.burst(x, y, GOLD_SPARKS, 3, 9, pal.gold, pal.goldLight);
        else if (kind === SP_BALL) this.burst(x, y, RING_SPARKS, 4, 7, pal.white, pal.white);
        else this.burst(x, y, BOMB_SPARKS, 4, 10, pal.orange, pal.dark);
      }
    }
    if (crit) {
      const head = crit.head;
      for (let n = this.cr.take(head, capacityCrit); n < head; n++) {
        const k = n % capacityCrit;
        st.crits++;
        const x = crit.x[k]!;
        const y = crit.y[k]!;
        if (x < view.minX - 1 || x > view.maxX + 1 || y < view.minY - 1 || y > view.maxY + 1) continue;
        this.crits.spawn(x, y, now);
      }
    }
  }

  /** Sparks flying out of a cell in two colours (alternating). */
  private burst(x: number, y: number, n: number, s0: number, s1: number, c0: number, c1: number): void {
    const r = this.rand;
    for (let j = 0; j < n; j++) {
      const a = r.next() * Math.PI * 2;
      const s = r.range(s0, s1);
      this.p.spawn(x + r.range(-0.3, 0.3), y + r.range(-0.3, 0.3), Math.cos(a) * s, Math.sin(a) * s - 3, r.range(0.4, 0.75), r.range(0.14, 0.3), GRAVITY, j & 1 ? c1 : c0);
    }
  }
}
