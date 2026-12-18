/**
 * How each ball class looks (phase 4 §4): sprite colours, drawn size, an
 * optional detail, trail colours. Indexed by class id (economy.ts CLS_*).
 * Unknown ids fall back to Basic. Pure data; the renderer pre-renders one
 * sprite per class and wear stage from this table.
 */
export type BallDetail = 'none' | 'core' | 'flame' | 'split' | 'steel' | 'eye' | 'shine';

export interface BallLook {
  fill: string;
  /** Outer ring colour (null: none). */
  rim: string | null;
  /** Detail colour (core dot, flame tip, split line, steel glint, pupil, shine). */
  accent: string;
  detail: BallDetail;
  /** Drawn diameter in cells. */
  diameter: number;
  /** Trail: wide faint stroke, narrow brighter stroke. */
  trail: string;
  trailCore: string;
}

export const BALL_LOOKS: readonly BallLook[] = [
  // 0 Basic: plain white.
  { fill: '#ffffff', rim: null, accent: '#ffffff', detail: 'none', diameter: 0.5, trail: 'rgba(255,255,255,0.22)', trailCore: 'rgba(255,255,255,0.4)' },
  // 1 Heavy: dark steel with a light rim (unchanged).
  { fill: '#5a5f6e', rim: '#c9cfdb', accent: '#c9cfdb', detail: 'none', diameter: 0.7, trail: 'rgba(201,207,219,0.2)', trailCore: 'rgba(201,207,219,0.38)' },
  // 2 Explosive: orange-red with a hot yellow core.
  { fill: '#ff5a1f', rim: '#8a1600', accent: '#ffd27a', detail: 'core', diameter: 0.58, trail: 'rgba(255,90,31,0.24)', trailCore: 'rgba(255,170,80,0.45)' },
  // 3 Bouncy: bright green.
  { fill: '#52ff6e', rim: '#0f6b2a', accent: '#d8ffe0', detail: 'shine', diameter: 0.5, trail: 'rgba(82,255,110,0.22)', trailCore: 'rgba(200,255,210,0.45)' },
  // 4 Burning: flame (yellow core, orange body, red rim).
  { fill: '#ff9a1a', rim: '#d8261a', accent: '#fff1a8', detail: 'flame', diameter: 0.55, trail: 'rgba(255,110,26,0.28)', trailCore: 'rgba(255,220,90,0.5)' },
  // 5 Splitter: purple with a dark split line.
  { fill: '#a35cff', rim: '#4a1a8a', accent: '#2a0a52', detail: 'split', diameter: 0.58, trail: 'rgba(163,92,255,0.22)', trailCore: 'rgba(210,170,255,0.42)' },
  // 6 Drill: grey steel with a bright glint.
  { fill: '#9aa6b8', rim: '#3c4452', accent: '#eef3fa', detail: 'steel', diameter: 0.5, trail: 'rgba(170,184,204,0.2)', trailCore: 'rgba(230,238,248,0.4)' },
  // 7 Seeker: cyan with a little eye.
  { fill: '#36e0ff', rim: '#0b5a6e', accent: '#06222a', detail: 'eye', diameter: 0.6, trail: 'rgba(54,224,255,0.22)', trailCore: 'rgba(180,244,255,0.42)' },
  // 8 Midas: gold with a shine.
  { fill: '#ffcc2a', rim: '#9a6200', accent: '#fff6c8', detail: 'shine', diameter: 0.58, trail: 'rgba(255,204,42,0.24)', trailCore: 'rgba(255,240,170,0.45)' },
  // 9 Mini (splitter child): small light purple.
  { fill: '#c99aff', rim: null, accent: '#c99aff', detail: 'none', diameter: 0.32, trail: 'rgba(201,154,255,0.2)', trailCore: 'rgba(225,200,255,0.38)' },
];

export function ballLook(cls: number): BallLook {
  return BALL_LOOKS[cls] ?? BALL_LOOKS[0]!;
}
