/**
 * Ball skin data format (docs/specs/skins.md §1). Pure data: no functions,
 * no classes, so 180+ skins can be written by hand as plain objects.
 * See src/skins/README.md for the artist's guide (examples of every kind).
 *
 * Units:
 * - Sizes and distances are in **ball diameters** (1 = the ball's own size),
 *   so a skin looks the same at every zoom. The ball's size itself comes from
 *   BALL_LOOKS[cls].diameter; a skin never changes it.
 * - Speeds are in ball diameters per second, times in seconds.
 * - Colours: '#rgb', '#rrggbb', '#rrggbbaa', 'rgb(r,g,b)' or 'rgba(r,g,b,a)'.
 */
import type { BallClassKey, Rarity } from '../config/balance';

export type { Rarity };

/** A ball class that has skins (the Splitter's mini is not one: it uses a small Splitter look). */
export type SkinClass = Exclude<BallClassKey, 'mini'>;

/** Every skinnable class, in collection-tab order. */
export const SKIN_CLASSES: readonly SkinClass[] = ['basic', 'bouncy', 'burning', 'drill', 'splitter', 'seeker', 'midas', 'explosive', 'heavy'];

/**
 * Where a skin comes from. 'example' = the artists' reference skins
 * (src/skins/examples.ts): shown in the skin lab only, never in a box.
 */
export type SkinSource = 'default' | 'box' | 'achievement' | 'example';

export type Color = string;

/** A pixel grid: equal-length rows, one character per pixel; '.' (or ' ') is see-through. */
export type PixelGrid = readonly string[];

// ------------------------------------------------------------------ body

/**
 * Hand-drawn pixel body. The grid is square (BODY_SIZES), scaled with
 * nearest-neighbour to the ball's size and cut to a circle. Draw a round
 * ball that fills the grid edge to edge.
 */
export interface PixelBody {
  kind: 'pixels';
  /** Frame 1 (and the only frame unless `anim` is set). */
  rows: PixelGrid;
  /** Character → colour. Every character used in a grid (except '.' and ' ') must be here. */
  palette: Readonly<Record<string, Color>>;
  /** Rare+: more frames, played after `rows` in a loop (2–4 frames in total). */
  anim?: {
    /** Frames 2, 3, 4 (same size as `rows`). Tip: rot90/flipX in src/skins/grid.ts make spins. */
    frames: readonly PixelGrid[];
    /** Frames per second (1–20). */
    fps: number;
    /** Play forwards then backwards (1-2-3-2-1…) instead of looping. */
    pingPong?: boolean;
  };
  /** Uncommon+: a 1-device-pixel highlight ring on the ball's edge. */
  outline?: Color;
  /** Epic+: a soft glow behind the ball. */
  glow?: GlowDef;
  /** Look when the ball is tiny on screen (under LOD_PX). Default: the grid's most used colour and edge colour. */
  lod?: { fill: Color; rim?: Color };
  /** Splitter skins only: the minis' look (a small plain ball). Default: `lod`. */
  mini?: MiniLook;
}

/** Today's vector look (a filled circle, optional rim, one class mark). The Default skins use this. */
export type ClassicDetail = 'none' | 'core' | 'flame' | 'split' | 'steel' | 'eye' | 'shine';

export interface ClassicBody {
  kind: 'classic';
  fill: Color;
  rim: Color | null;
  /** Mark colour (core dot, flame tip, split line, steel glint, pupil, shine). */
  accent: Color;
  detail: ClassicDetail;
  /** Midas: one pixel block hopping round the rim, shown half the time. */
  sparkle?: Color;
  mini?: MiniLook;
}

export type SkinBody = PixelBody | ClassicBody;

export interface MiniLook {
  fill: Color;
  rim?: Color;
  trail?: Color;
  trailCore?: Color;
}

export interface GlowDef {
  color: Color;
  /** Glow reach beyond the ball's edge, in diameters (0.1–0.75: FOOTPRINT.glowReach). */
  radius: number;
  /** Pulses per second (0 or absent: steady). */
  pulse?: number;
}

// ----------------------------------------------------------------- trail

/** Trail kinds; the minimum rarity of each is in TRAIL_MIN_RARITY (catalog.ts). */
export type TrailKind =
  | 'plain'
  | 'twoTone'
  | 'tapered'
  | 'dashed'
  | 'ribbon'
  | 'dots'
  | 'sparkle'
  | 'glow'
  | 'embers'
  | 'bubbles'
  | 'pixelDust'
  | 'zigzag'
  | 'rainbow'
  | 'afterimage'
  | 'doubleHelix'
  | 'comet';

export interface TrailDef {
  kind: TrailKind;
  /** Colours; how many each kind uses is in TRAIL_COLORS (catalog.ts). Use alpha for faint trails. */
  colors: readonly Color[];
  /** Width at the ball in ball diameters (0.15–1: FOOTPRINT.trailWidth; default 0.9). Always tapers and fades. */
  width?: number;
  /** Length × the game's trail length (0.4–1.8; default 1). */
  length?: number;
  /** ribbon / zigzag / doubleHelix / bubbles: waves per second (0–8; default 2). */
  wave?: number;
  /** dots / sparkle / bubbles / pixelDust / afterimage: how many (1–8; default by kind). */
  count?: number;
}

// --------------------------------------------------------------- effects

/** Particle shapes (small smooth vector shapes, src/ui/skins/shapes.ts). */
export type ParticleShape = 'square' | 'dot' | 'plus' | 'cross' | 'star' | 'heart' | 'spark' | 'ring' | 'ember' | 'snow' | 'diamond' | 'drop' | 'note' | 'bolt' | 'skull' | 'coin';

/** A burst of particles (bounce, break burst). */
export interface BurstDef {
  shape: ParticleShape;
  colors: readonly Color[];
  /** Particles per burst (1–16). */
  count: number;
  /** Start speed in diameters per second (0.5–20). */
  speed: number;
  /** Particle size in diameters (0.1–0.8). */
  size: number;
  /** Seconds (0.1–1.5; default 0.4). */
  life?: number;
  /** Downward pull, diameters/s² (negative rises; −40…40; default 0). */
  gravity?: number;
}

/** Rare+: a small burst when the ball bounces off a wall or a pixel. */
export type BounceDef = BurstDef;

/** Legendary: a custom burst when the ball breaks a pixel, plus an optional flash. */
export interface BreakBurstDef extends BurstDef {
  /** Even ring instead of random directions. */
  ring?: boolean;
  /** A short flash disc on the broken pixel. */
  flash?: Color;
}

/** Epic+: the pixel-break particles of this ball take these colours. */
export interface BreakTintDef {
  colors: readonly Color[];
  /** Extra tinted fragments per break (1–6; default 3). */
  count?: number;
  shape?: ParticleShape;
}

/** Epic+: something around the ball all the time. */
export type AuraDef =
  | {
      kind: 'pulseRing';
      color: Color;
      /** Ring grows to this many diameters (1.1–3). */
      size: number;
      /** Rings per second (0.3–4). */
      speed: number;
      /** Line width in diameters (0.04–0.3; default 0.08). */
      width?: number;
    }
  | {
      kind: 'halo';
      /** Stamps circling the ball. */
      shape: ParticleShape;
      colors: readonly Color[];
      /** How many (2–8). */
      count: number;
      /** Circle radius in diameters (0.6–1.6). */
      size: number;
      /** Turns per second (−3…3; negative turns the other way). */
      speed: number;
      /** Stamp size in diameters (0.1–0.5; default 0.2). */
      dot?: number;
    }
  | {
      kind: 'rays';
      color: Color;
      /** Ray count (3–12). */
      count: number;
      /** Ray reach in diameters (0.7–2.5). */
      size: number;
      /** Turns per second (−2…2). */
      speed: number;
    }
  | {
      kind: 'flicker';
      /** Little flames / sparks dancing on the rim. */
      colors: readonly Color[];
      /** How many (3–10). */
      count: number;
      /** Reach outside the edge in diameters (0.1–0.8). */
      size: number;
      /** Flickers per second (2–20). */
      speed: number;
    };

/** Epic+: particles the ball gives off while it moves. */
export interface AmbientDef {
  shape: ParticleShape;
  colors: readonly Color[];
  /** Particles per second per ball (0.5–20). */
  rate: number;
  /** Size in diameters (0.1–0.6). */
  size: number;
  /** Drift speed in diameters per second (0–6). */
  speed: number;
  /** Seconds (0.2–2). */
  life: number;
  /** Downward pull, diameters/s² (negative rises; −40…40; default 0). */
  gravity?: number;
  /** Spawn distance from the centre in diameters (0–1; default 0.5 = on the edge). */
  spread?: number;
}

/** A little thing circling the ball (legendary). */
export type OrbitSprite =
  | { rows: PixelGrid; palette: Readonly<Record<string, Color>> }
  | { shape: ParticleShape; color: Color };

/** Legendary: 1–3 sprites circling the ball. */
export interface OrbitDef {
  sprites: readonly OrbitSprite[];
  /** Circle radius in diameters (0.6–1.1: FOOTPRINT.orbitRadius). */
  radius: number;
  /** Turns per second (−3…3). */
  speed: number;
  /** Sprite size in diameters (0.15–0.35: FOOTPRINT.orbitSize). */
  size: number;
  /** Vertical squash of the circle (0.3–1; default 1), for a tilted-ring look. */
  tilt?: number;
  /** A faint fading copy behind each sprite. */
  smear?: boolean;
}

/** Legendary: how the ball enters play. */
export interface SpawnDef {
  kind: 'ring' | 'implode' | 'spiral' | 'flash' | 'pillar';
  colors: readonly Color[];
  /** Seconds (0.2–1.2). */
  duration: number;
  /** implode / spiral particles (4–24; default 12). */
  count?: number;
}

export interface SkinEffects {
  bounce?: BounceDef;
  aura?: AuraDef;
  ambient?: AmbientDef;
  breakTint?: BreakTintDef;
  orbit?: OrbitDef;
  breakBurst?: BreakBurstDef;
  spawn?: SpawnDef;
}

// ------------------------------------------------------------------ skin

export interface SkinDef {
  /** '<class>.<slug>', e.g. 'basic.moonstone' (slug: a–z, 0–9, '-'). The Default is '<class>.default'. */
  id: string;
  cls: SkinClass;
  rarity: Rarity;
  source: SkinSource;
  /** Achievement id; required when source is 'achievement', absent otherwise. */
  achievement?: string;
  body: SkinBody;
  trail: TrailDef;
  effects?: SkinEffects;
}

/** Player-facing text of a skin (written by the writer in src/text/skins/<class>.ts). */
export interface SkinText {
  /** ≤ 18 characters, unique. */
  name: string;
  /** One line. */
  flavour: string;
}
