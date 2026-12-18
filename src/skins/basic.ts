/**
 * Basic box skins (content session for "basic"; docs/specs/skins.md §1).
 * 8 common, 5 uncommon, 4 rare, 2 epic, 1 legendary. Concepts:
 * qa/skins/basic/concepts.md. Names and flavour: src/text/skins/basic.ts.
 *
 * Bodies are built once at load by `ball()`: a round disc of `w` (fill) with an
 * `s` shade crescent on the bottom-right, then a hand-drawn overlay on top
 * (overlay '.' = keep the disc, '_' = see-through). Every body stays mostly white / light neutral.
 */
import { rot90 } from './grid';
import type { PixelGrid, SkinDef } from './types';

type Paint = (x: number, y: number, n: number) => string | null;
type Overlay = PixelGrid | Paint;

interface BallOpts {
  /** Overlay chars replaced inside the shade crescent (e.g. darker dimples). */
  shadeOver?: Readonly<Record<string, string>>;
  /** Grid cells forced see-through (ghost hem). */
  cut?: (x: number, y: number, n: number) => boolean;
}

const inDisc = (x: number, y: number, n: number): boolean => {
  const c = (n - 1) / 2;
  return (x - c) ** 2 + (y - c) ** 2 <= (n / 2) ** 2;
};
const inShade = (x: number, y: number, n: number): boolean => {
  const c = (n - 1) / 2;
  const r = n / 2;
  const dx = x - c;
  const dy = y - c;
  return Math.hypot(dx, dy) > r - 1.5 && dx + dy > r * 0.6;
};

/** An n × n ball: disc of 'w', shade 's', overlay on top. Runs once at load. */
function ball(n: number, over?: Overlay, opts: BallOpts = {}): string[] {
  const rows: string[] = [];
  for (let y = 0; y < n; y++) {
    let row = '';
    for (let x = 0; x < n; x++) {
      const o = typeof over === 'function' ? over(x, y, n) : over?.[y]?.[x];
      if (!inDisc(x, y, n) || opts.cut?.(x, y, n) || o === '_') {
        row += '.';
        continue;
      }
      const shade = inShade(x, y, n);
      let ch = shade ? 's' : 'w';
      if (o && o !== '.' && o !== ' ') ch = shade ? (opts.shadeOver?.[o] ?? o) : o;
      row += ch;
    }
    rows.push(row);
  }
  return rows;
}

/** Repaints every opaque pixel that touches a see-through one (or the grid edge) with `ch`. */
function rim(rows: readonly string[], ch: string, keep = ''): string[] {
  const n = rows.length;
  const open = (x: number, y: number): boolean => x < 0 || y < 0 || x >= n || y >= n || rows[y]![x] === '.';
  return rows.map((r, y) =>
    [...r].map((c, x) => (c !== '.' && !keep.includes(c) && (open(x - 1, y) || open(x + 1, y) || open(x, y - 1) || open(x, y + 1)) ? ch : c)).join(''),
  );
}

/** Polar helpers for procedural overlays (angle 0 = right, clockwise, 0..2π). */
const polar = (x: number, y: number, n: number): { r: number; a: number } => {
  const c = (n - 1) / 2;
  const a = Math.atan2(y - c, x - c);
  return { r: Math.hypot(x - c, y - c), a: a < 0 ? a + Math.PI * 2 : a };
};

/** The tiny look of every Basic skin: obviously white. */
const LOD = { fill: '#f4f4f4', rim: '#c3c7cf' } as const;

// ============================================================== commons

/** Seams ")(" with dark V stitches on both sides. */
const BASEBALL: SkinDef = {
  id: 'basic.baseball',
  cls: 'basic',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: ball(
      12,
      [
        '............',
        '............',
        '.r........r.',
        '.prp....prp.',
        '...r....r...',
        '..prp..prp..',
        '...r....r...',
        '..prp..prp..',
        '..r......r..',
        '.rp......pr.',
        '............',
        '............',
      ],
      { shadeOver: { r: 'q' } },
    ),
    palette: { w: '#fbf9f4', s: '#d6d0c4', r: '#d8342c', q: '#b02a24', p: '#ec7a70' },
    lod: LOD,
  },
  trail: { kind: 'plain', colors: ['rgba(240,226,214,0.34)'] },
};

const GOLF: SkinDef = {
  id: 'basic.golf',
  cls: 'basic',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: ball(
      12,
      [
        '............',
        '...d...d....',
        '............',
        '.d...d...d..',
        '............',
        '...d...d...d',
        'llllllllllll',
        '.d...d...d..',
        '............',
        '...d...d....',
        '.....d......',
        '............',
      ],
      { shadeOver: { d: 'e', l: 'm' } },
    ),
    palette: { w: '#fcfcfc', s: '#d3d7de', d: '#aab0bc', e: '#959cab', l: '#e23b3b', m: '#b82c2c' },
    lod: LOD,
  },
  trail: { kind: 'plain', colors: ['rgba(230,236,245,0.32)'] },
};

const ONIGIRI: SkinDef = {
  id: 'basic.onigiri',
  cls: 'basic',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: ball(12, [
      '............',
      '............',
      '.......gg...',
      '...gg.......',
      '........gg..',
      '..gg........',
      '......gg....',
      '............',
      'mmmmmmmmmmmm',
      'nnnnnnnnnnnn',
      'nnnnnnnnnnnn',
      '............',
    ]),
    palette: { w: '#fdfcf9', s: '#d9d6cd', g: '#d3cfc3', n: '#3f5c4d', m: '#557563' },
    lod: LOD,
  },
  trail: { kind: 'plain', colors: ['rgba(240,240,235,0.32)'] },
};

/** Snowball: a lumpy silhouette (bites out of the rim) and bold icy chunks. */
const SNOWBALL: SkinDef = {
  id: 'basic.snowball',
  cls: 'basic',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: ball(
      12,
      [
        '....._......',
        '............',
        '.......bb...',
        '_.bb....bb..',
        '..bb........',
        '..........._',
        '_....bb.....',
        '.....bbb.bb.',
        '..bb.....bb.',
        '..bbb......_',
        '.......bb...',
        '....._......',
      ],
      { shadeOver: { b: 'c' } },
    ),
    palette: { w: '#ffffff', s: '#a9c3e0', b: '#bcd4ee', c: '#8eb0d8' },
    lod: LOD,
  },
  trail: { kind: 'plain', colors: ['rgba(215,232,250,0.38)'] },
};

const EGGSHELL: SkinDef = {
  id: 'basic.eggshell',
  cls: 'basic',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: ball(12, [
      '............',
      '............',
      '.......k....',
      '...k........',
      '............',
      '........k...',
      '....k.......',
      '............',
      '..k.....k...',
      '......k.....',
      '...k........',
      '............',
    ]),
    palette: { w: '#fcfcfc', s: '#d9dade', k: '#8e6a4c' },
    lod: LOD,
  },
  trail: { kind: 'plain', colors: ['rgba(245,238,225,0.32)'] },
};

const SMILEY: SkinDef = {
  id: 'basic.smiley',
  cls: 'basic',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: ball(12, [
      '............',
      '............',
      '............',
      '....e..e....',
      '....e..e....',
      '............',
      '.cc......cc.',
      '..e......e..',
      '...e....e...',
      '....eeee....',
      '............',
      '............',
    ]),
    palette: { w: '#fbfbf8', s: '#dcdde3', e: '#2c3148', c: '#f5b8c8' },
    lod: LOD,
  },
  trail: { kind: 'plain', colors: ['rgba(240,240,248,0.32)'] },
};

const PEPPERMINT: SkinDef = {
  id: 'basic.peppermint',
  cls: 'basic',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: ball(12, (x, y, n) => {
      const { r, a } = polar(x, y, n);
      if (r < 1.3) return null;
      const t = (((a - r * 0.32) / (Math.PI * 2)) * 4 + 8) % 1;
      if (t < 0.24) return 'r';
      if (t < 0.32) return 'p';
      return null;
    }),
    palette: { w: '#fdfbfb', s: '#e2dade', r: '#df3b4b', p: '#f6b3bd' },
    lod: LOD,
  },
  trail: { kind: 'plain', colors: ['rgba(255,220,226,0.34)'] },
};

/** Half-dipped cake pop: a pink icing cap with drips and sprinkles over a white bottom. */
const SPRINKLES: SkinDef = {
  id: 'basic.sprinkles',
  cls: 'basic',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: ball(12, [
      '....iiii....',
      '..iiyiibii..',
      '.ibiiiiiiyi.',
      '.iiiiiiibii.',
      'iyiiiiiiiiii',
      '.jj..jj...j.',
      '..j...j.....',
      '............',
      '............',
      '............',
      '............',
      '............',
    ]),
    palette: { w: '#ffffff', s: '#d9d6d8', i: '#ffcfe2', j: '#f58fb8', y: '#ffc933', b: '#3fa8f5' },
    lod: LOD,
  },
  trail: { kind: 'plain', colors: ['rgba(255,190,215,0.36)'] },
};

// ============================================================ uncommons

const SOCCER: SkinDef = {
  id: 'basic.soccer',
  cls: 'basic',
  rarity: 'uncommon',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: ball(12, [
      '.....kk.....',
      '.....gg.....',
      '.....gg.....',
      '....g..g....',
      '...g.kk.g...',
      'kgg.kkkk.ggk',
      'k...kkkk...k',
      '.....kk.....',
      '....g..g....',
      '...g....g...',
      '..kk....kk..',
      '....k..k....',
    ]),
    palette: { w: '#fbfbfb', s: '#d3d7de', k: '#2f3440', g: '#a2a9b6' },
    outline: '#ffffff',
    lod: LOD,
  },
  trail: { kind: 'twoTone', colors: ['rgba(255,255,255,0.34)', 'rgba(120,128,145,0.38)'], width: 0.8 },
};

const PORCELAIN: SkinDef = {
  id: 'basic.porcelain',
  cls: 'basic',
  rarity: 'uncommon',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: ball(12, [
      '............',
      '............',
      '.....cc.....',
      '....cllc....',
      '..c.cllc.c..',
      '.cllccccllc.',
      '.cllccccllc.',
      '..c.cllc.c..',
      '....cllc....',
      '.....cc.....',
      '............',
      '............',
    ]),
    palette: { w: '#fbfcff', s: '#dfe4ee', c: '#2c5cae', l: '#9fbde8' },
    outline: '#ffffff',
    lod: LOD,
  },
  trail: { kind: 'tapered', colors: ['rgba(70,120,205,0.42)', 'rgba(255,255,255,0.75)'], width: 0.8 },
};

const CLOUD: SkinDef = {
  id: 'basic.cloud',
  cls: 'basic',
  rarity: 'uncommon',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: ball(12, (x, y) => {
      // Puffy underside: scallops of three puffs, a soft line on the edge.
      const p = Math.min(Math.abs(x - 1.5), Math.abs(x - 5.5), Math.abs(x - 9.5));
      const edge = 6 + (p * p) / 2;
      if (y > edge + 1) return 'b';
      if (y > edge) return 'g';
      // A smaller top puff line.
      const q = Math.min(Math.abs(x - 3.5), Math.abs(x - 7.5));
      if (y === Math.round(2.5 + (q * q) / 2) && q < 2.2) return 'g';
      return null;
    }, { shadeOver: { b: 's' } }),
    palette: { w: '#ffffff', s: '#b1c3da', g: '#8aa1bf', b: '#dce6f3' },
    outline: '#ffffff',
    lod: LOD,
  },
  trail: { kind: 'tapered', colors: ['rgba(235,242,252,0.45)', 'rgba(255,255,255,0.85)'], width: 0.8 },
};

const NOTEBOOK: SkinDef = {
  id: 'basic.notebook',
  cls: 'basic',
  rarity: 'uncommon',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: ball(12, [
      '...r........',
      '...r........',
      'bbbrbbbbbbbb',
      '...r........',
      '...r....p...',
      'bbbrbbbpbbbb',
      '...r.pp.....',
      '...r..p.....',
      'bbbrbbbbbbbb',
      '...r........',
      '...r........',
      '...r........',
    ]),
    palette: { w: '#fdfdfb', s: '#e0e0dc', b: '#a9c9ec', r: '#ea7c86', p: '#5e6474' },
    outline: '#ffffff',
    lod: LOD,
  },
  trail: { kind: 'dashed', colors: ['rgba(110,118,135,0.55)', 'rgba(150,190,236,0.45)'], width: 0.7 },
};

/** Toasted marshmallow on a stick: pale top, golden-brown toasted bottom, the stick poking in. */
const MARSHMALLOW: SkinDef = {
  id: 'basic.marshmallow',
  cls: 'basic',
  rarity: 'uncommon',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: ball(12, [
      '....pppp....',
      '..pphhpppp..',
      '.pphhwwwwpp.',
      '.wwwwwwwwww.',
      'wwwwwwwwwwww',
      'kkkkwwwwwwww',
      'jjjjwwwwwwww',
      'wwwwwwwwwwww',
      '.tttwwwwttt.',
      '.uutttttttu.',
      '..uuuttuuu..',
      '....uuuu....',
    ]),
    palette: { w: '#fffdfb', p: '#f8dfe6', h: '#ffffff', t: '#e8b878', u: '#b9783e', k: '#b88a5a', j: '#8c6440' },
    outline: '#ffffff',
    lod: LOD,
  },
  trail: { kind: 'twoTone', colors: ['rgba(255,250,246,0.38)', 'rgba(220,160,95,0.42)'], width: 0.8 },
};

// ================================================================ rares

/** Disco: bright mirror tiles, a big white glint and coloured flecks sweep across. */
const DISCO_TILES = (x: number, y: number): string | null => {
  if (x % 4 === 1 || y % 4 === 1) return 'g';
  return ((x >> 2) + (y >> 2)) % 2 === 0 ? 'v' : null;
};
const discoFrame = (glints: readonly (readonly [number, number, string])[]): string[] =>
  ball(
    12,
    (x, y) => {
      for (const [gx, gy, c] of glints) {
        if (c === 'h' && Math.abs(x - gx) + Math.abs(y - gy) <= 1) return 'h';
        if (c === 'h' && Math.abs(x - gx) === 2 && y === gy) return 'h';
        if (c === 'h' && Math.abs(y - gy) === 2 && x === gx) return 'h';
        if (c !== 'h' && (x === gx || x === gx + 1) && (y === gy || y === gy + 1)) return c;
      }
      return DISCO_TILES(x, y);
    },
    { shadeOver: { v: 's', g: 'k' } },
  );
const DISCO_A = discoFrame([[3, 3, 'h'], [7, 7, 'p'], [2, 8, 'b']]);
const DISCO_B = discoFrame([[6, 3, 'h'], [2, 7, 'p'], [8, 6, 'b']]);
const DISCO_C = discoFrame([[8, 5, 'h'], [4, 8, 'p'], [6, 2, 'b']]);
const DISCO: SkinDef = {
  id: 'basic.disco',
  cls: 'basic',
  rarity: 'rare',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: DISCO_A,
    palette: { w: '#ffffff', v: '#f4f6f9', g: '#e2e5ea', s: '#e6e8ec', k: '#c8ccd3', h: '#fff0a0', p: '#ff9fd2', b: '#8fd2ff' },
    anim: { frames: [DISCO_B, DISCO_C], fps: 6 },
    outline: '#ffffff',
    lod: LOD,
  },
  trail: { kind: 'sparkle', colors: ['rgba(235,238,245,0.3)', 'rgba(255,255,255,0.85)', 'rgba(255,159,210,0.8)'], count: 6, width: 0.7, length: 1.1 },
  effects: {
    bounce: { shape: 'spark', colors: ['#ffffff', '#ff9fd2', '#8fd2ff'], count: 6, speed: 5.5, size: 0.3, life: 0.35 },
  },
};

/** Snow globe: near-white glass, a small pine on snowy ground, a wooden base, flakes falling. */
const GLOBE_FLAKES: readonly (readonly [number, number])[] = [
  [3, 0], [8, 1], [5, 2], [2, 3], [9, 3], [7, 4], [3, 5], [9, 6],
];
const globeFrame = (k: number): string[] =>
  ball(12, (x, y) => {
    if (y >= 10) return y === 10 ? 'b' : 'd';
    if (y >= 8 || (y === 7 && (x <= 3 || x >= 8))) return 'g';
    if (y === 4 && (x === 5 || x === 6)) return 'k';
    if (y === 5 && x >= 4 && x <= 7) return 'k';
    if (y === 6 && x >= 3 && x <= 8) return 'k';
    if (y === 7 && (x === 5 || x === 6)) return 't';
    if ((x === 2 && y === 3) || (x === 3 && y === 2)) return 'h';
    for (const [fx, fy] of GLOBE_FLAKES) if (x === fx && y === (fy + k * 2) % 8) return 'f';
    return null;
  }, { shadeOver: { g: 's' } });
const SNOWGLOBE: SkinDef = {
  id: 'basic.snowglobe',
  cls: 'basic',
  rarity: 'rare',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: globeFrame(0),
    palette: { w: '#eaf2fb', s: '#c9d9ea', g: '#ffffff', k: '#4c7a6a', t: '#8a6a4e', h: '#ffffff', f: '#ffffff', b: '#a77c55', d: '#7d5a3c' },
    anim: { frames: [globeFrame(1), globeFrame(2), globeFrame(3)], fps: 4 },
    outline: '#ffffff',
    lod: LOD,
  },
  trail: { kind: 'dots', colors: ['rgba(255,255,255,0.7)', 'rgba(207,228,251,0.6)'], count: 6, width: 0.7, length: 1.1 },
  effects: {
    bounce: { shape: 'snow', colors: ['#ffffff', '#d8eafc'], count: 5, speed: 4, size: 0.3, life: 0.45, gravity: 4 },
  },
};

/**
 * Yarn: thick white strands wound one way (1-px grooves between 3-px strands),
 * a 2-px pink wrap crossing them with its loose tail curling off the bottom-left;
 * a shine runs along the pink wrap (the strands stay still).
 */
const yarnFrame = (k: number): string[] =>
  ball(12, (x, y, n) => {
    const c = (n - 1) / 2;
    const ox = c - 5;
    const oy = c + 5;
    // Pink thread: a 2-px band wound straight across the strands, with a loose curl at the bottom-left.
    if ((x === 1 && y === 8) || (x === 1 && y === 9) || (x === 2 && y === 10) || (x === 3 && y === 10)) return 'x';
    const along = x - ox - (y - oy); // grows towards the top-right
    if (Math.abs(x - ox + (y - oy)) <= 1 && along > 4) return Math.round(along) % 3 === k ? 'q' : 'x';
    // Strands: arcs round the bottom-left corner, 1-px grooves between 2-px strands.
    return Math.floor(Math.hypot(x - ox, y - oy)) % 3 === 0 ? 'g' : null;
  }, { shadeOver: { g: 'k', q: 'x' } });
const YARN: SkinDef = {
  id: 'basic.yarn',
  cls: 'basic',
  rarity: 'rare',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: yarnFrame(0),
    palette: { w: '#fefefe', s: '#dcd9d3', g: '#bdb6ab', k: '#a49c90', x: '#ec7f9a', q: '#ffd0dc' },
    anim: { frames: [yarnFrame(1), yarnFrame(2)], fps: 5 },
    outline: '#ffffff',
    lod: LOD,
  },
  trail: { kind: 'ribbon', colors: ['rgba(240,140,166,0.6)', 'rgba(255,255,255,0.55)'], width: 0.55, wave: 3, length: 1.1 },
  effects: {
    bounce: { shape: 'dot', colors: ['#ffffff', '#f6c3cf'], count: 5, speed: 3.5, size: 0.25, life: 0.4, gravity: 3 },
  },
};

/** Clock: ticks at 12/3/6/9, a fixed hour hand, the red minute hand goes round. */
const CLOCK_HAND = [
  '............',
  '............',
  '............',
  '............',
  '............',
  '.......rrr..',
  '............',
  '............',
  '............',
  '............',
  '............',
  '............',
];
const clockFrame = (hand: readonly string[]): string[] =>
  ball(12, (x, y) => {
    const h = hand[y]?.[x];
    if (h && h !== '.') return h;
    if ((x === 5 || x === 6) && (y === 5 || y === 6)) return 'k';
    if ((x === 4 && y === 4) || (x === 3 && y === 3)) return 'k';
    if (((x === 5 || x === 6) && (y === 0 || y === 11)) || ((y === 5 || y === 6) && (x === 0 || x === 11))) return 't';
    return null;
  });
const HAND_1 = CLOCK_HAND;
const HAND_2 = rot90(HAND_1);
const HAND_3 = rot90(HAND_2);
const HAND_4 = rot90(HAND_3);
const CLOCK: SkinDef = {
  id: 'basic.clock',
  cls: 'basic',
  rarity: 'rare',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: clockFrame(HAND_4),
    palette: { w: '#fcfcfd', s: '#d9dbe1', k: '#2e3342', t: '#7c8294', r: '#d9443a' },
    anim: { frames: [clockFrame(HAND_1), clockFrame(HAND_2), clockFrame(HAND_3)], fps: 2 },
    outline: '#ffffff',
    lod: LOD,
  },
  trail: { kind: 'dots', colors: ['rgba(255,255,255,0.7)', 'rgba(201,205,216,0.6)', 'rgba(240,138,128,0.7)'], count: 6, width: 0.7, length: 1.1 },
  effects: {
    bounce: { shape: 'note', colors: ['#ffffff', '#ffb3ab'], count: 4, speed: 4, size: 0.32, life: 0.45, gravity: -2 },
  },
};

// ================================================================ epics

/**
 * Ghost: a sheet-ghost silhouette inside the ball: wavy see-through hem, little
 * arm nubs on both sides, a soft lavender-grey edge so it shows on white, tall
 * eyes and a small "O" mouth. The hem ripples (4 frames).
 */
const ghostFrame = (k: number, mouthBig: boolean): string[] =>
  rim(
    ball(
      16,
      (x, y) => {
        // Round 2x2 eyes in deep slate-indigo with a white glint.
        if ((y === 6 || y === 7) && (x === 4 || x === 5 || x === 10 || x === 11)) return y === 6 && (x === 4 || x === 10) ? 'h' : 'e';
        // Pink blush and a small pink mouth ("ooh" when open).
        if (y === 8 && (x === 2 || x === 3 || x === 12 || x === 13)) return 'p';
        if (mouthBig ? (y === 9 || y === 10) && (x === 7 || x === 8) : y === 10 && (x === 7 || x === 8)) return 'm';
        if ((x === 4 && y === 2) || (x === 3 && y === 3)) return 'h';
        return null;
      },
      {
        shadeOver: { h: 'w' },
        cut: (x, y) => {
          if (y === 15) return true;
          if (y === 14) return ((x + k) & 3) < 2;
          if (y === 13) return ((x + k) & 3) === 0 && x > 3 && x < 12;
          // Arm nubs: a notch under each arm.
          if ((y === 11 && (x === 0 || x === 15)) || (y === 12 && (x === 1 || x === 14))) return true;
          return false;
        },
      },
    ),
    'o',
    'ehmp',
  );
const GHOST: SkinDef = {
  id: 'basic.ghost',
  cls: 'basic',
  rarity: 'epic',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: ghostFrame(0, true),
    palette: { w: '#ffffff', s: '#e2e2ec', o: '#a9a5c4', e: '#3a3a6e', h: '#ffffff', m: '#e07a9c', p: '#ffc4d6' },
    anim: { frames: [ghostFrame(1, true), ghostFrame(2, false), ghostFrame(3, false)], fps: 5 },
    outline: 'rgba(255,255,255,0.15)',
    glow: { color: 'rgba(170,145,255,0.7)', radius: 0.55, pulse: 0.9 },
    lod: LOD,
  },
  trail: { kind: 'pixelDust', colors: ['rgba(255,255,255,0.75)', 'rgba(224,220,255,0.65)', 'rgba(180,170,242,0.6)', 'rgba(159,224,255,0.55)'], count: 6, width: 0.8, length: 1.2 },
  effects: {
    bounce: { shape: 'ring', colors: ['#ffffff', '#d9d4ff'], count: 6, speed: 5, size: 0.32, life: 0.45 },
    aura: { kind: 'pulseRing', color: 'rgba(185,165,255,0.6)', size: 2.2, speed: 0.9, width: 0.06 },
    ambient: { shape: 'ring', colors: ['#ffffff', '#e4deff', '#c9c0f6'], rate: 4, size: 0.24, speed: 0.5, life: 1.0, gravity: -1.2, spread: 0.5 },
    breakTint: { colors: ['#ffffff', '#cfc6f6'], count: 4, shape: 'ring' },
  },
};

/**
 * Dandelion clock: a calm, bright white puff. 8 thin warm-grey spokes from a
 * small warm centre, each ending in a seed dot under its white tuft; see-through
 * notches between the tufts make a scalloped edge. One seed after another
 * floats away: its spoke fades out (4 frames).
 */
const SEEDS = 8;
/** See-through notches between the tufts: a 2-deep V at each of the 8 gaps (16 pixels). */
const NOTCH = new Set<number>();
for (let i = 0; i < SEEDS; i++) {
  const a = ((i + 0.5) / SEEDS) * Math.PI * 2;
  for (const t of [7.0, 6.1]) NOTCH.add(Math.round(7.5 + Math.sin(a) * t) * 16 + Math.round(7.5 + Math.cos(a) * t));
}
const dandelionFrame = (gone: number): string[] => {
  const n = 16;
  const c = (n - 1) / 2;
  const marks = new Map<number, string>();
  for (let i = 0; i < SEEDS; i++) {
    if (i === gone || i === gone + 4) continue;
    const a = (i / SEEDS) * Math.PI * 2;
    for (let t = 2.2; t <= 5.4; t += 0.2) marks.set(Math.round(c + Math.sin(a) * t) * n + Math.round(c + Math.cos(a) * t), 'k');
  }
  return ball(n, (x, y) => {
    const { r } = polar(x, y, n);
    if (r < 1) return 'c';
    if (r < 1.6) return 'd';
    const m = marks.get(y * n + x);
    if (m) return m;
    return NOTCH.has(y * n + x) ? '_' : null;
  });
};
const DANDELION: SkinDef = {
  id: 'basic.dandelion',
  cls: 'basic',
  rarity: 'epic',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: dandelionFrame(0),
    palette: { w: '#fefefc', s: '#e4e1d8', k: '#b8a98c', c: '#d18a2c', d: '#f2cf8c' },
    anim: { frames: [dandelionFrame(1), dandelionFrame(2), dandelionFrame(3)], fps: 3 },
    outline: 'rgba(255,255,255,0.15)',
    glow: { color: 'rgba(255,190,90,0.65)', radius: 0.55, pulse: 0.7 },
    lod: LOD,
  },
  trail: { kind: 'embers', colors: ['rgba(255,226,150,0.45)', 'rgba(255,255,255,0.85)', 'rgba(255,210,122,0.8)'], width: 0.75, length: 1.2 },
  effects: {
    bounce: { shape: 'plus', colors: ['#ffffff', '#fff1c4'], count: 7, speed: 4.5, size: 0.3, life: 0.55, gravity: -1.5 },
    aura: { kind: 'halo', shape: 'plus', colors: ['#ffffff', '#ffe9a8'], count: 6, size: 0.9, speed: 0.22, dot: 0.2 },
    ambient: { shape: 'plus', colors: ['#ffffff', '#fff1c4', '#ecc272'], rate: 4, size: 0.24, speed: 0.6, life: 1.2, gravity: -0.9, spread: 0.55 },
    breakTint: { colors: ['#fffdf4', '#ffe7a6'], count: 4, shape: 'plus' },
  },
};

// ============================================================ legendary

/**
 * Seraph: a pearl between two filled white feathered wings (gold inner edges,
 * scalloped tips) on a pale sky, a thick bright halo ring on top.
 * The wings beat up and down (3 frames, ping-pong).
 */
/** Left wing (mirrored for the right): filled white feathers, gold inner edge, 3 feather scallops. */
const WING = [
  'o....',
  'vo...',
  'vvo..',
  'vvvo.',
  'vvvvo',
  'fvvvv',
  'vfvvf',
  'vvfvv',
  'fvvfv',
  'ovfvo',
  '.o.o.',
];
/** Pearl between the wings (rows 6–13, columns 4–11). */
const PEARL = [
  '...pp...',
  '..pccp..',
  '.pccppP.',
  '.pcpppP.',
  '.ppppPP.',
  '.pppPPP.',
  '..pPPP..',
  '...PP...',
];
const seraphFrame = (lift: number): string[] =>
  ball(16, (x, y) => {
    // Halo: an elliptical ring, 3 rows, bright gold with a pale top sheen.
    if (y === 0 && x >= 6 && x <= 9) return 'Y';
    if (y === 1 && x >= 4 && x <= 11) return x === 4 || x === 11 ? 'y' : 'Y';
    if (y === 2 && (x === 3 || x === 4 || x === 11 || x === 12)) return 'y';
    if (y === 3 && x >= 4 && x <= 11) return 'y';
    const mx = x < 8 ? x : 15 - x;
    const wing = WING[y - 4 + lift]?.[mx];
    if (wing && wing !== '.') return wing;
    const pearl = PEARL[y - 6]?.[x - 4];
    if (pearl && pearl !== '.') return pearl;
    return 'b';
  });
const FEATHER = ['....bbb', '...bbbb', '..bbabb', '.bbabb.', '.babb..', '.abb...', 'a......'];
const SERAPH: SkinDef = {
  id: 'basic.seraph',
  cls: 'basic',
  rarity: 'legendary',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: seraphFrame(0),
    palette: {
      b: '#e8eaf2', v: '#ffffff', f: '#e3dcc8', o: '#c99a35',
      p: '#fffaf0', P: '#ece4d2', c: '#ffffff', y: '#f2b928', Y: '#ffe27a',
    },
    anim: { frames: [seraphFrame(1), seraphFrame(2)], fps: 5, pingPong: true },
    outline: '#fff2b8',
    glow: { color: 'rgba(255,205,80,0.7)', radius: 0.6, pulse: 1.2 },
    lod: LOD,
  },
  trail: { kind: 'afterimage', colors: ['rgba(255,214,110,0.5)'], count: 4, width: 0.9, length: 1.2 },
  effects: {
    bounce: { shape: 'diamond', colors: ['#ffffff', '#ffe08a'], count: 8, speed: 6.5, size: 0.3, life: 0.45 },
    aura: { kind: 'pulseRing', color: 'rgba(255,228,140,0.6)', size: 2.2, speed: 1.2, width: 0.06 },
    ambient: { shape: 'diamond', colors: ['#ffffff', '#fff4d0', '#ffe08a'], rate: 4, size: 0.24, speed: 0.4, life: 1.2, gravity: 0.8, spread: 0.55 },
    breakTint: { colors: ['#fff8e0', '#f2b928'], count: 4, shape: 'diamond' },
    orbit: {
      sprites: [
        { rows: FEATHER, palette: { a: '#d49a2a', b: '#ffffff' } },
        { rows: FEATHER, palette: { a: '#d49a2a', b: '#fff7e2' } },
        { rows: FEATHER, palette: { a: '#d49a2a', b: '#ffffff' } },
      ],
      radius: 0.95,
      speed: 0.55,
      size: 0.32,
      tilt: 0.5,
      smear: true,
    },
    breakBurst: { shape: 'star', colors: ['#ffffff', '#ffe08a', '#f2b928'], count: 10, speed: 7, size: 0.26, life: 0.45, ring: true, flash: 'rgba(255,246,210,0.85)' },
    spawn: { kind: 'pillar', colors: ['#f6d36e', '#fff6d6', '#ffffff'], duration: 0.9, count: 16 },
  },
};

export const BASIC_SKINS: readonly SkinDef[] = [
  BASEBALL,
  GOLF,
  ONIGIRI,
  SNOWBALL,
  EGGSHELL,
  SMILEY,
  PEPPERMINT,
  SPRINKLES,
  SOCCER,
  PORCELAIN,
  CLOUD,
  NOTEBOOK,
  MARSHMALLOW,
  DISCO,
  SNOWGLOBE,
  YARN,
  CLOCK,
  GHOST,
  DANDELION,
  SERAPH,
];
