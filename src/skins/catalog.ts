/**
 * The skin catalog: which trail and effect kinds exist, the lowest rarity
 * each is allowed at (the ladder in docs/specs/skins.md §1), colours per
 * trail kind, particle shape masks and body grid sizes. Pure data.
 */
import type { Rarity } from '../config/balance';
import type { ParticleShape, SkinClass, SkinEffects, TrailKind } from './types';

/** Rarity order (0 = common … 4 = legendary). */
export const RARITY_RANK: Readonly<Record<Rarity, number>> = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 };

/** Rarity colours (the spawn reveal ones, spec §1). */
export const RARITY_COLOR: Readonly<Record<Rarity, string>> = {
  common: '#c8ccd4',
  uncommon: '#4ade80',
  rare: '#3b9cff',
  epic: '#b05cff',
  legendary: '#ffc83d',
};

/** Body grid sizes allowed (square). 12 is the recommended size. */
export const BODY_SIZES: readonly number[] = [8, 10, 12, 14, 16];
/** Orbit sprite grids: square, at most this size. */
export const ORBIT_GRID_MAX = 7;

/** Under this ball diameter (device px) only the body colours and a plain trail are drawn (spec §1 Performance). */
export const LOD_PX = 6;

/**
 * Footprint caps (owner, 2026-12-18: "one ball never dominates the screen"). All in ball
 * diameters. The validator reports anything above them as an error and the renderer clamps
 * at draw time, so no data can exceed them. A ball plus its effects stays within about
 * 2.5 diameters across; bigger rarities get impact from colour, shimmer, motion and sparkle,
 * not from size.
 */
export const FOOTPRINT = {
  /** Trail width at the ball (it always tapers to a point and fades out). */
  trailWidth: 1,
  /** Glow reach beyond the ball's rim (`body.glow.radius`). */
  glowReach: 0.75,
  /** pulseRing: largest ring diameter (`aura.size`), i.e. radius 1.25 from the centre. */
  ringSize: 2.5,
  /** rays: reach from the centre (`aura.size`). */
  raysReach: 1.25,
  /** halo: circle radius (`aura.size`). */
  haloRadius: 1.1,
  /** flicker: reach outside the rim (`aura.size`). */
  flickerReach: 0.6,
  /** Orbit circle radius (`orbit.radius`). */
  orbitRadius: 1.1,
  /** Orbit sprite size (`orbit.size`). */
  orbitSize: 0.35,
  /** Particle size: bounce, ambient, breakBurst, halo dot (`size` / `dot`). */
  particleSize: 0.35,
} as const;

/** Lowest rarity per trail kind. */
export const TRAIL_MIN_RARITY: Readonly<Record<TrailKind, Rarity>> = {
  plain: 'common',
  twoTone: 'uncommon',
  tapered: 'uncommon',
  dashed: 'uncommon',
  ribbon: 'rare',
  dots: 'rare',
  sparkle: 'rare',
  glow: 'epic',
  embers: 'epic',
  bubbles: 'epic',
  pixelDust: 'epic',
  zigzag: 'epic',
  rainbow: 'legendary',
  afterimage: 'legendary',
  doubleHelix: 'legendary',
  comet: 'legendary',
};

/** Trail colours used per kind: [min, max]. */
export const TRAIL_COLORS: Readonly<Record<TrailKind, readonly [number, number]>> = {
  plain: [1, 2], // outer, optional brighter core
  twoTone: [2, 3], // left stripe, right stripe, optional core
  tapered: [1, 2], // body, optional head colour
  dashed: [1, 2], // dashes, optional core line
  ribbon: [1, 2], // ribbon, optional edge highlight
  dots: [1, 3], // dot colours (alternating)
  sparkle: [2, 3], // line, twinkles, optional second twinkle colour
  glow: [2, 3], // wide haze, middle, optional hot core
  embers: [2, 3], // line, ember colours
  bubbles: [1, 2], // bubble rims, optional faint wake
  pixelDust: [1, 4], // dust colours
  zigzag: [1, 2], // zigzag line, optional glow under it
  rainbow: [3, 7], // bands, front to back
  afterimage: [1, 1], // faint line under the ghost copies
  doubleHelix: [2, 3], // strand A, strand B, optional core
  comet: [3, 4], // haze, body, hot core, optional spark colour
};

/** Lowest rarity per effect. */
export const EFFECT_MIN_RARITY: Readonly<Record<keyof SkinEffects, Rarity>> = {
  bounce: 'rare',
  aura: 'epic',
  ambient: 'epic',
  breakTint: 'epic',
  orbit: 'legendary',
  breakBurst: 'legendary',
  spawn: 'legendary',
};

/** Body features and their lowest rarity. */
export const BODY_MIN_RARITY = { outline: 'uncommon', anim: 'rare', glow: 'epic' } as const satisfies Record<string, Rarity>;

/**
 * Particle shapes. The game draws them as smooth anti-aliased vector shapes
 * (src/ui/skins/shapes.ts); these masks are only a rough reference of each
 * shape ('#' = colour) and the list of valid shape names.
 */
export const SHAPE_MASKS: Readonly<Record<ParticleShape, readonly string[]>> = {
  square: ['##', '##'],
  dot: ['#'],
  plus: ['.#.', '###', '.#.'],
  cross: ['#.#', '.#.', '#.#'],
  star: ['..#..', '..#..', '#####', '.###.', '##.##'],
  heart: ['##.##', '#####', '#####', '.###.', '..#..'],
  spark: ['..#..', '..#..', '##.##', '..#..', '..#..'],
  ring: ['.###.', '#...#', '#...#', '#...#', '.###.'],
  ember: ['.#', '##'],
  snow: ['#.#.#', '.###.', '##.##', '.###.', '#.#.#'],
  diamond: ['..#..', '.###.', '#####', '.###.', '..#..'],
  drop: ['..#..', '.###.', '#####', '#####', '.###.'],
  note: ['..##', '..#.', '..#.', '###.', '###.'],
  bolt: ['..##', '.##.', '####', '.##.', '##..'],
  skull: ['.###.', '#####', '#.#.#', '#####', '.#.#.'],
  coin: ['.##.', '####', '####', '.##.'],
};

export const PARTICLE_SHAPES = Object.keys(SHAPE_MASKS) as ParticleShape[];

/**
 * Readability (spec §1): the hue family most body pixels must stay in, per
 * class, as HSL ranges (h in degrees, s and l in 0–1). A pixel is in the
 * family when it matches any range.
 */
export interface HslRange {
  h?: readonly [number, number];
  s?: readonly [number, number];
  l?: readonly [number, number];
}

export const CLASS_FAMILY: Readonly<Record<SkinClass, { label: string; ranges: readonly HslRange[] }>> = {
  basic: { label: 'white / light neutral', ranges: [{ s: [0, 0.3], l: [0.75, 1] }, { l: [0.9, 1] }] },
  bouncy: { label: 'green', ranges: [{ h: [75, 165], s: [0.3, 1], l: [0.15, 0.92] }] },
  burning: { label: 'yellow / orange', ranges: [{ h: [15, 62], s: [0.5, 1], l: [0.35, 0.95] }] },
  drill: { label: 'steel grey-blue', ranges: [{ h: [180, 260], s: [0, 0.4], l: [0.45, 0.9] }, { s: [0, 0.12], l: [0.45, 0.9] }] },
  splitter: { label: 'purple', ranges: [{ h: [250, 315], s: [0.25, 1], l: [0.12, 0.9] }] },
  seeker: { label: 'cyan', ranges: [{ h: [170, 212], s: [0.4, 1], l: [0.2, 0.92] }] },
  midas: { label: 'dark gold', ranges: [{ h: [22, 58], s: [0.35, 1], l: [0.12, 0.62] }] },
  explosive: { label: 'red / bomb black', ranges: [{ h: [335, 360], s: [0.3, 1], l: [0.1, 0.8] }, { h: [0, 18], s: [0.3, 1], l: [0.1, 0.8] }, { l: [0, 0.2] }] },
  heavy: { label: 'dark grey', ranges: [{ s: [0, 0.3], l: [0.12, 0.52] }] },
};

/** Box skins per class and rarity (spec §1 "Count per class"). */
export const SKIN_COUNT_TARGET: Readonly<Record<Rarity, number>> = { common: 8, uncommon: 5, rare: 4, epic: 2, legendary: 1 };

/** Longest skin name (spec §6). */
export const NAME_MAX = 18;
