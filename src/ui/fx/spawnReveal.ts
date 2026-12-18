import { BALL_CLASSES, RARITIES, type Rarity } from '../../config/balance';
import { FL_REVEAL, type Flashes } from './flashes';
import { RingCursor } from './ring';
import type { Shake } from './shake';

/**
 * Spawn reveal (docs/specs/phase4c-random-spawns.md §7): every ball Summon
 * spawns gets a look by its rarity at the start cell. Uncommon and up: a ring
 * flash in the rarity colour; rare and up: a short label pop ("RARE!"); a
 * legendary also kicks a short shake (the Shake setting zeroes it in Shake.update).
 * Basic (common) keeps only the plain summon flash. Reads the game's spawnFx
 * ring buffer once per entry (RingCursor). Headless and allocation-free.
 */

/** Rank of each rarity (index in RARITIES): 0 common … 4 legendary. */
export const R_COMMON = 0;
export const R_UNCOMMON = 1;
export const R_RARE = 2;
export const R_EPIC = 3;
export const R_LEGENDARY = 4;
export const RARITY_COUNT = RARITIES.length;

/** Rarity colours (spec §7). Common is the plain summon flash's white. */
export const RARITY_COLORS: Readonly<Record<Rarity, string>> = {
  common: '#ffffff',
  uncommon: '#4ade80',
  rare: '#3b9cff',
  epic: '#b05cff',
  legendary: '#ffc83d',
};
/** Same colours by rank. */
export const RANK_COLORS: readonly string[] = RARITIES.map((r) => RARITY_COLORS[r]);

/** Rarity rank per class id (unknown ids: common). */
export const CLASS_RANK: readonly number[] = BALL_CLASSES.map((c) => RARITIES.indexOf(c.rarity));

export function classRank(cls: number): number {
  return CLASS_RANK[cls] ?? R_COMMON;
}

/** Most reveal rings started per frame (hold-to-repeat and many spawns at once never flood the flash pool). */
export const REVEAL_RINGS_PER_FRAME = 3;
/** Ring end radius (cells) by rank: uncommon, rare, epic; legendary is bigger still. */
export const REVEAL_RING_SIZE: readonly number[] = [0, 2.2, 2.6, 3.0, 4.2];
/** Label life (real seconds) by rank (rare and up only). */
export const REVEAL_LABEL_S: readonly number[] = [0, 0, 0.9, 1.0, 1.4];
/** Label punch: starts this much bigger and settles within REVEAL_PUNCH_S. */
export const REVEAL_PUNCH = 0.7;
export const REVEAL_PUNCH_S = 0.12;
/** Legendary shake (CSS px amplitude, decay per second): short, between a bomb pixel and the Bomb skill. */
export const SHAKE_LEGENDARY = { amp: 5, decay: 12 } as const;

/** The game's spawn ring buffer as the reveal reads it. */
export interface SpawnFxView {
  readonly head: number;
  readonly cls: ArrayLike<number>;
}

export class SpawnReveal {
  private readonly cursor = new RingCursor();
  /** Highest rank among the spawns read this frame (−1: none). The app plays the chime / vibration from it. */
  frameBest = -1;
  /** The label on screen: its rank (−1: none) and the real time it popped. At most one at a time. */
  labelRank = -1;
  labelBorn = -1e9;
  /** Rank of the last ball read (−1: none yet). */
  lastRank = -1;
  /** Spawns read per rank, labels shown, rings started, rings skipped by the per-frame cap, legendary shake kicks. */
  readonly counts = new Uint32Array(RARITY_COUNT);
  labels = 0;
  rings = 0;
  ringsSkipped = 0;
  kicks = 0;

  /** Forget the read position (the next read only syncs) and drop the label. */
  reset(): void {
    this.cursor.reset();
    this.clearLabel();
    this.frameBest = -1;
  }

  clearLabel(): void {
    this.labelRank = -1;
    this.labelBorn = -1e9;
  }

  /**
   * Reads the new spawnFx entries. Rings: one per rarity (uncommon and up) among this frame's spawns, the
   * best first, at most REVEAL_RINGS_PER_FRAME (they all sit on the start cell, so more would only stack).
   * Label: the frame's best rare-or-better ball; it replaces a shown label of the same or a lower rank (or
   * an expired one), never a higher one. A legendary kicks the shake. (x, y): start cell centre, grid units.
   */
  read(fx: SpawnFxView | undefined, capacity: number, now: number, x: number, y: number, flashes: Flashes, shake: Shake): void {
    this.frameBest = -1;
    if (this.labelRank >= 0 && (now - this.labelBorn >= REVEAL_LABEL_S[this.labelRank]! || now < this.labelBorn)) this.clearLabel();
    if (!fx) return;
    const head = fx.head;
    let best = -1;
    let seen = 0;
    for (let n = this.cursor.take(head, capacity); n < head; n++) {
      const rank = classRank(fx.cls[n % capacity]!);
      this.counts[rank]!++;
      this.lastRank = rank;
      seen |= 1 << rank;
      if (rank > best) best = rank;
    }
    if (best < 0) return;
    this.frameBest = best;
    let rings = REVEAL_RINGS_PER_FRAME;
    for (let r = best; r >= R_UNCOMMON; r--) {
      if ((seen & (1 << r)) === 0) continue;
      if (rings <= 0) {
        this.ringsSkipped++;
        continue;
      }
      flashes.spawn(x, y, FL_REVEAL + r - 1, REVEAL_RING_SIZE[r]!, now);
      this.rings++;
      rings--;
    }
    if (best >= R_RARE && (this.labelRank < 0 || best >= this.labelRank)) {
      this.labelRank = best;
      this.labelBorn = now;
      this.labels++;
    }
    if (best === R_LEGENDARY && shake.kick(SHAKE_LEGENDARY.amp, SHAKE_LEGENDARY.decay)) this.kicks++;
  }
}

/** Label scale at `age`: 1 + REVEAL_PUNCH at birth, easing to 1. */
export function revealScale(age: number): number {
  const t = age / REVEAL_PUNCH_S;
  if (t >= 1) return 1;
  const k = t <= 0 ? 1 : 1 - t;
  return 1 + REVEAL_PUNCH * k * k;
}

/** Label opacity: full, fading over the last 30% of its life. */
export function revealAlpha(age: number, life: number): number {
  const t = age / life;
  if (t >= 1 || t < 0) return 0;
  return t <= 0.7 ? 1 : (1 - t) / 0.3;
}

/** Chime playback rate by rank: rises with rarity (uncommon 1, rare +4, epic +7, legendary +12 semitones). */
export function revealRate(rank: number): number {
  const semis = rank <= R_UNCOMMON ? 0 : rank === R_RARE ? 4 : rank === R_EPIC ? 7 : 12;
  return 2 ** (semis / 12);
}
