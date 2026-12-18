/**
 * Burning box skins (content session for "burning"; docs/specs/skins.md §1).
 * 8 common, 5 uncommon, 4 rare, 2 epic, 1 legendary. Concepts:
 * qa/skins/burning/concepts.md. Names and flavour: src/text/skins/burning.ts.
 *
 * Rules every body follows: bright yellow / orange main colours (lightness
 * ≥ 0.6, so nothing reads as Midas dark gold), little or no red (Explosive),
 * and the Burning flame mark (a pale round heart sitting low with a thin
 * tongue rising to the top) on every skin. Hand-drawn bodies are literal
 * grids; patterned ones are built once at load by `grid()` (never in the
 * game loop), with the flame mark laid on top so it always stays upright.
 */
import type { PixelGrid, SkinDef } from './types';

// ------------------------------------------------------------ helpers

const N = 12;
const C = (N - 1) / 2;
type Paint = (x: number, y: number) => string;

const inDisc = (x: number, y: number): boolean => (x - C) ** 2 + (y - C) ** 2 <= (N / 2) ** 2;
/** Disc pixel touching the outside. */
const isEdge = (x: number, y: number): boolean =>
  inDisc(x, y) && (!inDisc(x - 1, y) || !inDisc(x + 1, y) || !inDisc(x, y - 1) || !inDisc(x, y + 1));
/** Edge pixel on the bottom-right (shadow side, light comes from the top-left). */
const isRimBR = (x: number, y: number): boolean => isEdge(x, y) && x - C + (y - C) > 2;
/** Second ring: inside pixel next to an edge pixel. */
const isRing2 = (x: number, y: number): boolean =>
  inDisc(x, y) && !isEdge(x, y) && (isEdge(x - 1, y) || isEdge(x + 1, y) || isEdge(x, y - 1) || isEdge(x, y + 1));
const polar = (x: number, y: number): { r: number; a: number } => {
  const a = Math.atan2(y - C, x - C);
  return { r: Math.hypot(x - C, y - C), a: a < 0 ? a + Math.PI * 2 : a };
};

/** A 12 × 12 ball painted by `f` (outside the disc stays see-through). Runs once at load. */
function grid(f: Paint): string[] {
  const rows: string[] = [];
  for (let y = 0; y < N; y++) {
    let row = '';
    for (let x = 0; x < N; x++) row += inDisc(x, y) ? f(x, y) : '.';
    rows.push(row);
  }
  return rows;
}

/** Lays `top` over `base` ('.' in `top` keeps the base pixel). */
function over(base: PixelGrid, top: PixelGrid): string[] {
  return base.map((row, y) => [...row].map((ch, x) => (ch === '.' ? '.' : top[y]?.[x] && top[y]![x] !== '.' ? top[y]![x]! : ch)).join(''));
}

/** Sets every edge pixel to `ch`, except characters in `keep` (a darker 1-px rim so pale bodies separate from bright pictures). */
function rimAll(rows: PixelGrid, ch: string, keep = ''): string[] {
  return rows.map((row, y) => [...row].map((c, x) => (c !== '.' && isEdge(x, y) && !keep.includes(c) ? ch : c)).join(''));
}

/** The class flame mark: tongue from row 1, round heart rows 5–8 ('p' pale, 'h' hot pixel). */
const MARK: PixelGrid = [
  '............',
  '......p.....',
  '......p.....',
  '.....pp.....',
  '.....pp.....',
  '....pppp....',
  '....phpp....',
  '....pppp....',
  '.....pp.....',
  '............',
  '............',
  '............',
];

// ------------------------------------------------------------ commons

const CANDLE_WAX: SkinDef = {
  id: 'burning.candle-wax',
  cls: 'burning',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    // Cream wax top with three 2-px drips running onto an orange base, a dark rim, and a small deep-orange flame on the wax.
    rows: over(
      rimAll(
        grid((x, y) => {
          const drip = ((x === 3 || x === 4) && y <= 9) || ((x === 9 || x === 10) && y <= 8) || ((x === 5 || x === 6) && y <= 7);
          return y <= 5 || drip ? 'w' : 'o';
        }),
        'r',
      ),
      [
        '............',
        '......f.....',
        '......f.....',
        '.....ff.....',
        '....ffff....',
        '....fyyf....',
        '............',
        '............',
        '............',
        '............',
        '............',
        '............',
      ],
    ),
    palette: { w: '#fff0b0', o: '#ffa52a', f: '#e05a04', y: '#ffd23a', r: '#c85000' },
    lod: { fill: '#ffd84d', rim: '#e05a04' },
  },
  trail: { kind: 'plain', colors: ['rgba(255,214,110,0.32)', 'rgba(255,246,200,0.5)'] },
};

const SUNNY_GRIN: SkinDef = {
  id: 'burning.sunny-grin',
  cls: 'burning',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: rimAll([
      '....llfl....',
      '..llllfsss..',
      '.llllffssss.',
      '.lllffffsss.',
      'lllllffsssss',
      'llleesseesss',
      'llleesseessr',
      'sssesssssesr',
      '.sseeeeeesr.',
      '.sssseeessr.',
      '..ssssssrr..',
      '....srrr....',
    ], 'r', 'fe'),
    palette: { l: '#fff0a0', s: '#ffe066', e: '#c85000', f: '#fff6c8', r: '#f26a0a' },
    lod: { fill: '#ffd23a', rim: '#ff8c1a' },
  },
  trail: { kind: 'plain', colors: ['rgba(255,210,58,0.3)'] },
};

const HOTROD_DECAL: SkinDef = {
  id: 'burning.hotrod-decal',
  cls: 'burning',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....yypy....',
      '..yyyypyyy..',
      '.yyyyppyyyy.',
      '.yyyyppyyyy.',
      'yytyppppyyyy',
      'ytttppppytyy',
      'ytmppppppmty',
      'tmmppppppmmt',
      '.ttmppppmtt.',
      '.ootmppmtoo.',
      '..oooooooo..',
      '....oooo....',
    ],
    palette: { y: '#ffe066', p: '#fff6c8', t: '#f26a0a', m: '#ffb52e', o: '#e85d04' },
    lod: { fill: '#ffd84d', rim: '#e85d04' },
  },
  trail: { kind: 'plain', colors: ['rgba(255,140,26,0.3)', 'rgba(255,224,102,0.5)'] },
};

/**
 * Honeycomb: closed hex cells (4 wide, 3 tall, corners cut) with 1-px deep-orange walls, rows offset.
 * Wall rows and columns avoid grid rows/columns 2 and 8, which vanish when the ball is drawn at 10 px.
 */
const HONEY_LIT: ReadonlyArray<readonly [number, number]> = [
  [3, 1], [3, 2], [3, 3], [3, 4], [4, 4], [2, 5], [3, 5], [4, 5], [5, 5], [3, 6], [4, 6],
];
const HONEYCOMB: SkinDef = {
  id: 'burning.honeycomb',
  cls: 'burning',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: grid((x, y) => {
      if (HONEY_LIT.some(([a, b]) => a === x && b === y)) return 'p';
      const band = Math.floor(y / 4);
      const lr = y % 4;
      const cx = (x + (band % 2) * 3) % 5;
      if (lr === 3 || cx === 4) return 'w';
      if ((lr === 0 || lr === 2) && (cx === 0 || cx === 3)) return 'w';
      return x + y > 14 ? 'b' : 'c';
    }),
    palette: { c: '#ffe066', b: '#ffc933', w: '#e8690a', p: '#fff8dc' },
    lod: { fill: '#ffd84d', rim: '#e8690a' },
  },
  trail: { kind: 'plain', colors: ['rgba(255,214,90,0.32)'] },
};

const MARIGOLD: SkinDef = {
  id: 'burning.marigold',
  cls: 'burning',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    // A 2-px ring of 8 orange petals with deep-orange notches, a plain yellow centre, the flame as the flower's heart.
    rows: over(
      grid((x, y) => {
        if (isEdge(x, y) || isRing2(x, y)) {
          const f = ((polar(x, y).a / (Math.PI * 2)) * 8 + 0.06) % 1;
          return f < 0.62 ? 'a' : 'n';
        }
        return 'b';
      }),
      MARK.map((r) => r.slice(1) + '.'),
    ),
    palette: { a: '#ffb52e', n: '#e05a04', b: '#ffe066', p: '#fff8dc', h: '#fffbe6' },
    lod: { fill: '#ffd23a', rim: '#e05a04' },
  },
  trail: { kind: 'plain', colors: ['rgba(255,190,70,0.3)', 'rgba(255,236,150,0.45)'] },
};

const PAPER_LANTERN: SkinDef = {
  id: 'burning.paper-lantern',
  cls: 'burning',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....kkkk....',
      '..kkkkpkkk..',
      '.ddddgpgddd.',
      '.kkkkkpkkkk.',
      'ddgggppgggde',
      'dgggppppggee',
      'dgggphppggee',
      'dgggppppggee',
      '.ddggppggee.',
      '.kkkkkkkkkk.',
      '..kkkkkkkk..',
      '....kkkk....',
    ],
    palette: { k: '#e8690a', d: '#ffe066', g: '#ffec8a', e: '#ffcf33', p: '#fff8dc', h: '#fffbe6' },
    lod: { fill: '#ffd84d', rim: '#e8690a' },
  },
  trail: { kind: 'plain', colors: ['rgba(255,216,77,0.28)'] },
};

const KNIT_FLAME: SkinDef = {
  id: 'burning.knit-flame',
  cls: 'burning',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    // Knitted stripes: wide V rows, 3 px tall, orange / pale yellow, split by a 1-px deep-orange seam; a small white-hot flame stitched in.
    rows: over(
      grid((x, y) => {
        const v = y - Math.floor(Math.abs(x - C) * 0.5) + 9;
        if (v % 4 === 0) return 's';
        return Math.floor(v / 4) % 2 === 0 ? 'a' : 'b';
      }),
      [
        '............',
        '............',
        '............',
        '......p.....',
        '.....pp.....',
        '.....pp.....',
        '....pppp....',
        '.....pp.....',
        '............',
        '............',
        '............',
        '............',
      ],
    ),
    palette: { a: '#ffb52e', b: '#ffe066', s: '#e8690a', p: '#fffdf2' },
    lod: { fill: '#ffd23a', rim: '#e8690a' },
  },
  trail: { kind: 'plain', colors: ['rgba(255,207,64,0.3)', 'rgba(255,242,184,0.45)'] },
};

const CITRUS_SLICE: SkinDef = {
  id: 'burning.citrus-slice',
  cls: 'burning',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    // Six big wedges (orange / yellow) inside a dark rind; a small pale flame at the core.
    rows: over(
      grid((x, y) => {
        if (isEdge(x, y)) return 'o';
        const t = (polar(x, y).a + Math.PI / 2) % (Math.PI * 2);
        return Math.floor(t / (Math.PI / 3)) % 2 === 0 ? 'a' : 'b';
      }),
      [
        '............',
        '............',
        '............',
        '......p.....',
        '......p.....',
        '.....pp.....',
        '.....pp.....',
        '............',
        '............',
        '............',
        '............',
        '............',
      ],
    ),
    palette: { o: '#d85a04', a: '#ff9a1f', b: '#ffe066', p: '#fff8dc' },
    lod: { fill: '#ffc94a', rim: '#d85a04' },
  },
  trail: { kind: 'plain', colors: ['rgba(255,200,60,0.3)'] },
};

// ------------------------------------------------------------ uncommons

const FIRE_OPAL: SkinDef = {
  id: 'burning.fire-opal',
  cls: 'burning',
  rarity: 'uncommon',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: over(
      grid((x, y) => {
        const dx = x - C;
        const dy = y - C;
        if (Math.abs(dx) + Math.abs(dy) <= 3.5) return 't';
        if (dy < 0) return dx < 0 ? 'l' : 's';
        return dx < 0 ? 'c' : 'o';
      }),
      // A big diamond table facet with the flame inside; four bold facet planes (pale / yellow / orange / deep orange) round it.
      [
        '............',
        '............',
        '............',
        '......p.....',
        '.....pp.....',
        '....pppp....',
        '....phpp....',
        '.....pp.....',
        '............',
        '............',
        '............',
        '............',
      ],
    ),
    palette: { t: '#ffcf40', l: '#fff0a0', s: '#ffe066', c: '#ff9a1f', o: '#e05a04', p: '#fff8dc', h: '#fffbe6' },
    outline: '#ffe680',
    lod: { fill: '#ffd23a', rim: '#f26a0a' },
  },
  trail: { kind: 'tapered', colors: ['rgba(255,190,60,0.4)', 'rgba(255,244,192,0.75)'], width: 1 },
};

const FOX_KIT: SkinDef = {
  id: 'burning.fox-kit',
  cls: 'burning',
  rarity: 'uncommon',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....ffpf....',
      '..kfffpffk..',
      '.kikffpfkik.',
      '.kkccppcckk.',
      'fccccppccccf',
      'fceccppccecf',
      'fcceppppeccf',
      'fwwcppppcwwf',
      '.wwwcppcwww.',
      '.fwwweewwwf.',
      '..ffwwwwff..',
      '....ffff....',
    ],
    palette: { f: '#ffb52e', c: '#ffcf40', k: '#f26a0a', i: '#fff2b8', p: '#fff6c8', e: '#a84400', w: '#ffe9a0' },
    lod: { fill: '#ffc23a', rim: '#f26a0a' },
    outline: '#ffe9a8',
  },
  trail: { kind: 'twoTone', colors: ['rgba(255,181,46,0.4)', 'rgba(255,242,184,0.4)'], width: 1 },
};

const CAUTION_STRIPE: SkinDef = {
  id: 'burning.caution-stripe',
  cls: 'burning',
  rarity: 'uncommon',
  source: 'box',
  body: {
    kind: 'pixels',
    // A "hot surface" sign: a big pale warning triangle with a deep-orange border and a flame pictogram, on calm yellow
    // with an orange base. The border is 2 px wherever a 1-px edge would sit on grid column 2 or 8 (lost at 10 px).
    rows: [
      '....yyyy....',
      '..yyykkyyy..',
      '.yyykkkkyyy.',
      '.yyykttkyyy.',
      'yyykktfkkyyy',
      'yykktfftkkyy',
      'yykktfftkkyy',
      'ykktfffftkky',
      '.kkttffttkk.',
      '.kkkkkkkkkk.',
      '..oooooooo..',
      '....oooo....',
    ],
    palette: { y: '#ffe066', k: '#c85000', t: '#fff6c8', f: '#f26a0a', o: '#ff9a1f' },
    outline: '#ffe680',
    lod: { fill: '#ffd23a', rim: '#c85000' },
  },
  trail: { kind: 'dashed', colors: ['rgba(255,210,58,0.5)', 'rgba(232,105,10,0.4)'] },
};

const LAVA_LAMP: SkinDef = {
  id: 'burning.lava-lamp',
  cls: 'burning',
  rarity: 'uncommon',
  source: 'box',
  body: {
    kind: 'pixels',
    // Light-top to deep-bottom orange, a tall rising blob on the right, a small round blob on the left, a small flame low down.
    rows: [
      '....aaaa....',
      '..aaaaagga..',
      '.aaaaagggga.',
      '.aaaaagggga.',
      'bbggbbggggbb',
      'bggggbggggbb',
      'bggggbbggbbb',
      'bbggbbpbbbbb',
      '.ccccppcccc.',
      '.cccppppccr.',
      '..cccppccr..',
      '....crrr....',
    ],
    palette: { a: '#ffc23a', b: '#ff9a1f', c: '#f26a0a', r: '#d85a04', g: '#ffe680', p: '#fff8dc' },
    outline: '#ffe680',
    lod: { fill: '#ffb43a', rim: '#d85a04' },
  },
  trail: { kind: 'tapered', colors: ['rgba(255,201,74,0.4)', 'rgba(255,232,128,0.6)'], width: 0.9 },
};

const DRAGON_SCALE: SkinDef = {
  id: 'burning.dragon-scale',
  cls: 'burning',
  rarity: 'uncommon',
  source: 'box',
  body: {
    kind: 'pixels',
    // Fish-scale / roof-tile pattern: 4-px scallop arcs in deep orange, rows offset by half a scale, each scale
    // pale at the top and warmer at the bottom. Arc rows sit on grid rows that survive the 10-px shrink.
    rows: over(
      grid((x, y) => {
        const band = Math.floor(y / 3);
        const lr = y % 3; // 0 arc ends, 1 arc bottom, 2 top of the next scale
        const cx = (x + (band % 2) * 2) % 4;
        if (lr === 0) return cx === 0 || cx === 3 ? 'e' : 'b';
        if (lr === 1) return cx === 1 || cx === 2 ? 'e' : 'b';
        return cx === 0 || cx === 3 ? 'a' : 'b';
      }),
      [
        '............',
        '............',
        '............',
        '......p.....',
        '......p.....',
        '.....pp.....',
        '....pppp....',
        '....pppp....',
        '.....pp.....',
        '............',
        '............',
        '............',
      ],
    ),
    palette: { a: '#ffe066', b: '#ffb52e', e: '#ec7412', p: '#fff8dc' },
    outline: '#ffe066',
    lod: { fill: '#ffc23a', rim: '#d85a04' },
  },
  trail: { kind: 'twoTone', colors: ['rgba(255,207,64,0.4)', 'rgba(255,154,31,0.4)', 'rgba(255,242,184,0.4)'] },
};

// ------------------------------------------------------------ rares

/** Flicker wick: a deep orange ball; a tall pale tongue leans left (throwing a 2-px fleck), then right. */
const WICK_BOTTOM = [
  'oooyphppyooo',
  '.ooyppppyod.',
  '.oooyppyodd.',
  '..oooddddd..',
  '....dddd....',
];
const WICK_L = [
  '....oooo....',
  '..oyoooooo..',
  '.ooypoooooo.',
  '.ooyppooopo.',
  'oooyppyoopoo',
  'ooooyppyoooo',
  'ooooypppyooo',
  ...WICK_BOTTOM,
];
const WICK_R = [
  '....oooo....',
  '..ooooooyo..',
  '.oooooopyoo.',
  '.oooooppyoo.',
  'oooooyppyooo',
  'ooooyppyoooo',
  'oooypppyoooo',
  ...WICK_BOTTOM,
];
const FLICKER_WICK: SkinDef = {
  id: 'burning.flicker-wick',
  cls: 'burning',
  rarity: 'rare',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: WICK_L,
    palette: { o: '#f5820f', d: '#d85a04', y: '#ffd84d', p: '#fff6c8', h: '#fffbe6' },
    anim: { frames: [WICK_R], fps: 5 },
    outline: '#ffe9a8',
    lod: { fill: '#ff9a1f', rim: '#d85a04' },
  },
  trail: { kind: 'ribbon', colors: ['rgba(255,150,30,0.45)', 'rgba(255,240,170,0.7)'], wave: 3 },
  effects: {
    bounce: { shape: 'spark', colors: ['#fff2b8', '#ffcf40'], count: 5, speed: 5, size: 0.28, life: 0.3, gravity: -1 },
  },
};

/** Sparkler: a ring of crackle arcs turns round the rim; the big tip twinkle switches between + and x. */
const SPARK_PLUS: Array<[number, number]> = [[6, 0], [6, 1], [4, 2], [5, 2], [6, 2], [7, 2], [8, 2], [6, 3]];
const SPARK_X: Array<[number, number]> = [[5, 1], [7, 1], [6, 2], [5, 3], [7, 3]];
const SPARK_HEART: Array<[number, number]> = [
  [6, 4], [5, 5], [6, 5], [4, 6], [5, 6], [6, 6], [7, 6], [4, 7], [5, 7], [6, 7], [7, 7], [5, 8], [6, 8],
];
function sparkler(twinkle: Array<[number, number]>, step: number): string[] {
  const has = (list: Array<[number, number]>, x: number, y: number): boolean => list.some(([a, b]) => a === x && b === y);
  return grid((x, y) => {
    if (has(twinkle, x, y)) return 'w';
    if (has(SPARK_HEART, x, y)) return 'p';
    if (isEdge(x, y) || isRing2(x, y)) {
      const seg = Math.floor((polar(x, y).a / (Math.PI * 2)) * 12);
      if ((seg + step) % 3 === 0 && isRing2(x, y)) return 'c';
      return isEdge(x, y) ? 'r' : 'o';
    }
    return 'y';
  });
}
const SPARKLER: SkinDef = {
  id: 'burning.sparkler',
  cls: 'burning',
  rarity: 'rare',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: sparkler(SPARK_PLUS, 0),
    palette: { y: '#ffe066', o: '#f5820f', r: '#e05a04', p: '#fff2b8', c: '#fff8dc', w: '#fffbe6' },
    anim: { frames: [sparkler(SPARK_X, 1), sparkler(SPARK_PLUS, 2)], fps: 9 },
    outline: '#fff2b8',
    lod: { fill: '#ffd23a', rim: '#f5820f' },
  },
  trail: { kind: 'sparkle', colors: ['rgba(255,214,90,0.35)', '#fff8dc', '#ffcf40'], count: 5 },
  effects: {
    bounce: { shape: 'star', colors: ['#ffffff', '#ffe066', '#ffb52e'], count: 7, speed: 6, size: 0.28, life: 0.35 },
  },
};

/**
 * Fire hoop: a ring of fire. Eight flame tongues on the rim point outward and travel round the ring
 * (4 frames); a wide dark band, then a calm orange disc with the pale flame mark upright in the middle.
 */
function fireHoop(step: number): string[] {
  return over(
    grid((x, y) => {
      const { r, a } = polar(x, y);
      if (r < 2.6) return 'd';
      if (!isEdge(x, y) && !isRing2(x, y)) return 'k';
      const f = (((a / (Math.PI * 2)) * 8 + step / 4) % 1 + 1) % 1;
      if (isEdge(x, y)) return f > 0.2 && f < 0.65 ? 'y' : 'o';
      return f > 0.3 && f < 0.55 ? 'w' : 'y';
    }),
    [
      '............',
      '............',
      '............',
      '......p.....',
      '.....pp.....',
      '....pppp....',
      '....phpp....',
      '.....pp.....',
      '............',
      '............',
      '............',
      '............',
    ],
  );
}
const FIRE_HOOP: SkinDef = {
  id: 'burning.fire-hoop',
  cls: 'burning',
  rarity: 'rare',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: fireHoop(0),
    palette: { y: '#ffe066', w: '#fff2b8', o: '#ffa52a', k: '#b84a00', d: '#ff9a1f', p: '#fff6c8', h: '#fffbe6' },
    anim: { frames: [fireHoop(1), fireHoop(2), fireHoop(3)], fps: 8 },
    outline: '#ffe680',
    lod: { fill: '#ffb43a', rim: '#c85000' },
  },
  trail: { kind: 'sparkle', colors: ['rgba(255,190,60,0.35)', '#fff2b8', '#ffd84d'], count: 6 },
  effects: {
    bounce: { shape: 'ember', colors: ['#ffe066', '#ff9a1f', '#fff2b8'], count: 8, speed: 6, size: 0.28, life: 0.35, gravity: -1 },
  },
};

/**
 * Hearth sprite: a deep orange fire creature. A huge flame tuft fills the top third (it flickers big / small),
 * two big googly eyes with white and dark pupils (they look right, look left, blink), a tiny 'o' mouth.
 */
const SPRITE_TUFT_BIG = [
  '....yypy....',
  '..yyyypyyy..',
  '.syyyppyyys.',
  '.syyppppyys.',
  'ssyyyppyyyss',
];
const SPRITE_TUFT_SMALL = [
  '....ssps....',
  '..ssyypyss..',
  '.ssyyppyyss.',
  '.syyppppyys.',
  'ssyyyppyyyss',
];
const SPRITE_FACE = (eyes: readonly [string, string, string]): string[] => [
  ...eyes,
  '.ssssssssss.',
  '.sssskksssr.',
  '..ssssssrr..',
  '....srrr....',
];
const SPRITE_LOOK_R = SPRITE_FACE(['swwwwsswwwws', 'swwkksswwkks', 'swwkksswwkks']);
const SPRITE_LOOK_L = SPRITE_FACE(['swwwwsswwwws', 'skkwwsskkwws', 'skkwwsskkwws']);
const SPRITE_BLINK = SPRITE_FACE(['ssssssssssss', 'skkkksskkkks', 'ssssssssssss']);
const SPRITE_OPEN = [...SPRITE_TUFT_BIG, ...SPRITE_LOOK_R];
const HEARTH_SPRITE: SkinDef = {
  id: 'burning.hearth-sprite',
  cls: 'burning',
  rarity: 'rare',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: SPRITE_OPEN,
    palette: { s: '#f5820f', r: '#c85000', y: '#ffd84d', p: '#fff6c8', w: '#fffcf0', k: '#5c1e00' },
    anim: { frames: [[...SPRITE_TUFT_SMALL, ...SPRITE_LOOK_L], [...SPRITE_TUFT_BIG, ...SPRITE_BLINK]], fps: 4 },
    outline: '#fff2b8',
    lod: { fill: '#f5820f', rim: '#c85000' },
  },
  trail: { kind: 'ribbon', colors: ['rgba(255,210,58,0.4)', 'rgba(255,246,200,0.65)'], wave: 5, width: 0.8 },
  effects: {
    bounce: { shape: 'ember', colors: ['#ffe066', '#ff9a1f'], count: 5, speed: 4, size: 0.3, life: 0.4, gravity: -1.5 },
  },
};

// ------------------------------------------------------------ epics

/** Solar flare: a bright disc with a dark limb; the flare arc on the right shoots up and falls back, the limb flashes on frame 3. */
const FLARE_A = [
  '............',
  '.........p..',
  '.........p..',
  '.........p..',
  '.......pp...',
  '.....qq.....',
  '....qqqq....',
  '....qhqq....',
  '.....qq.....',
  '............',
  '............',
  '............',
];
const FLARE_B = [
  '............',
  '............',
  '............',
  '.........p..',
  '.......pp...',
  '.....qq.....',
  '....qqqq....',
  '....qqhq....',
  '.....qq.....',
  '............',
  '............',
  '............',
];
function solar(f: number, mark: PixelGrid): string[] {
  return over(
    grid((x, y) => {
      if (isEdge(x, y)) return f === 2 ? 'l' : 'e';
      if (isRing2(x, y)) return f === 2 ? 's' : 'l';
      const { r } = polar(x, y);
      if (r < 2.4) return 'c';
      const i = Math.floor((x + f) / 2);
      const j = Math.floor((y + (f % 2)) / 2);
      return (i + j + f) % 2 === 0 ? 'y' : 's';
    }),
    mark,
  );
}
const SOLAR_FLARE: SkinDef = {
  id: 'burning.solar-flare',
  cls: 'burning',
  rarity: 'epic',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: solar(0, FLARE_A),
    palette: { c: '#fff2b8', y: '#ffe680', s: '#ffd84d', l: '#ff9a1f', e: '#e05a04', p: '#fffbe6', q: '#fffdf2', h: '#fff2b8' },
    anim: { frames: [solar(1, FLARE_A), solar(2, FLARE_B)], fps: 6, pingPong: true },
    outline: '#ffe680',
    glow: { color: 'rgba(255,210,90,0.7)', radius: 0.55, pulse: 1.3 },
    lod: { fill: '#ffe066', rim: '#e05a04' },
  },
  trail: { kind: 'glow', colors: ['rgba(255,140,20,0.14)', 'rgba(255,210,70,0.3)', 'rgba(255,250,220,0.55)'], width: 0.8, length: 1.2 },
  effects: {
    bounce: { shape: 'star', colors: ['#ffffff', '#ffe066'], count: 12, speed: 6, size: 0.3, life: 0.4 },
    aura: { kind: 'rays', color: 'rgba(255,225,120,0.45)', count: 10, size: 1.15, speed: 0.35 },
    ambient: { shape: 'spark', colors: ['#fff2b8', '#ffd23a'], rate: 15, size: 0.28, speed: 0.7, life: 1.1, gravity: -1, spread: 0.5 },
    breakTint: { colors: ['#fff2b8', '#ffd23a'], count: 6, shape: 'spark' },
  },
};

/** Bluecore blaze: yellow tongues flicker over an orange body; the flame's heart burns blue-white. */
const BLAZE_CORE_BIG = [
  '............',
  '......p.....',
  '......p.....',
  '.....pp.....',
  '.....pp.....',
  '.....pp.....',
  '.....bbb....',
  '....bbhbb...',
  '....bhhhb...',
  '.....bbb....',
  '............',
  '............',
];
const BLAZE_CORE_SMALL = BLAZE_CORE_BIG.map((r, y) => (y === 7 ? '....bbbbb...' : y === 8 ? '....bbhbb...' : r));
function blaze(tips: readonly number[], core: PixelGrid): string[] {
  const cols = [1, 3, 8, 10];
  return over(
    grid((x, y) => {
      if (isRimBR(x, y)) return 'r';
      if (y >= 9) return 's';
      for (let i = 0; i < cols.length; i++) {
        const c = cols[i]!;
        const tip = tips[i]!;
        if ((x === c && y >= tip) || (x === c + 1 && y >= tip + 2)) return y >= tip + 3 ? 's' : 'y';
      }
      return 'o';
    }),
    core,
  );
}
const BLUECORE_BLAZE: SkinDef = {
  id: 'burning.bluecore-blaze',
  cls: 'burning',
  rarity: 'epic',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: blaze([5, 2, 3, 5], BLAZE_CORE_BIG),
    palette: { o: '#f5820f', y: '#ffe680', s: '#ffd23a', r: '#e05a04', p: '#fff8dc', b: '#8ec8ff', h: '#d4ecff' },
    anim: {
      frames: [blaze([4, 3, 2, 4], BLAZE_CORE_SMALL), blaze([5, 1, 3, 3], BLAZE_CORE_BIG), blaze([3, 2, 4, 5], BLAZE_CORE_SMALL)],
      fps: 8,
    },
    outline: '#fff2b8',
    glow: { color: 'rgba(255,195,80,0.7)', radius: 0.55, pulse: 2 },
    lod: { fill: '#ffd23a', rim: '#e05a04' },
  },
  trail: { kind: 'embers', colors: ['rgba(255,170,40,0.3)', '#ffe066', '#cfe8ff'], width: 0.8, length: 1.2 },
  effects: {
    bounce: { shape: 'spark', colors: ['#ffffff', '#cfe8ff', '#ffe066'], count: 12, speed: 7, size: 0.28, life: 0.4 },
    aura: { kind: 'flicker', colors: ['#ffd23a', '#ffb52e', '#fff2b8'], count: 7, size: 0.4, speed: 10 },
    ambient: { shape: 'ember', colors: ['#ffe066', '#ffb52e'], rate: 15, size: 0.28, speed: 0.8, life: 1.1, gravity: -1.5, spread: 0.5 },
    breakTint: { colors: ['#ffd23a', '#cfe8ff'], count: 6, shape: 'ember' },
  },
};

// ------------------------------------------------------------ legendary

/** Inferno comet: a near-white comet head low on the left, a thick swirling tail wrapping up to the right, pale sparks that jump. */
const COMET_SPARKS: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [[3, 3], [3, 4], [10, 6], [10, 7]],
  [[1, 5], [1, 6], [9, 9], [9, 10]],
  [[3, 1], [4, 1], [10, 4], [10, 5]],
  [[1, 3], [1, 4], [7, 10], [7, 11]],
];
function comet(step: number, flash: boolean): string[] {
  const sparks = COMET_SPARKS[step]!;
  return grid((x, y) => {
    if (sparks.some(([a, b]) => a === x && b === y)) return 'k';
    const hd = Math.hypot(x - 3.5, y - 8);
    if (hd < (flash ? 1.6 : 1.1)) return 'h';
    if (hd < 2.3) return 'w';
    if (hd < 2.9) return 'g';
    const t = x - y; // about -4.5 at the head, +7 at the far end of the tail
    const mid = 11.3 - Math.max(0, t - 3) * 0.7;
    const half = 1.9 - 0.1 * (t + 4.5);
    const d = Math.abs(x + y - mid);
    if (t >= -3 && d <= half) return d <= half * 0.45 && (((t + step) % 3) + 3) % 3 !== 0 ? 'y' : 's';
    if (isRimBR(x, y)) return 'r';
    return 'b';
  });
}
const WISP = ['...a...', '...a...', '..aba..', '..aba..', '.abbba.', '.abbba.', '..aaa..'];
const INFERNO_COMET: SkinDef = {
  id: 'burning.inferno-comet',
  cls: 'burning',
  rarity: 'legendary',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: comet(0, false),
    palette: { b: '#f26a0a', s: '#ffc23a', y: '#ffe066', g: '#ffe680', w: '#fff8d8', h: '#fffbe6', k: '#fff6c8', r: '#c85000' },
    anim: { frames: [comet(1, false), comet(2, true), comet(3, false)], fps: 8 },
    outline: '#ffe680',
    glow: { color: 'rgba(255,215,100,0.8)', radius: 0.65, pulse: 1.6 },
    lod: { fill: '#ffd23a', rim: '#d85a04' },
  },
  trail: {
    kind: 'comet',
    colors: ['rgba(255,120,20,0.14)', 'rgba(255,190,50,0.3)', 'rgba(255,248,215,0.6)', '#ffe066'],
    width: 1,
    length: 1.3,
  },
  effects: {
    bounce: { shape: 'star', colors: ['#ffffff', '#ffe066', '#ffb52e'], count: 14, speed: 7, size: 0.3, life: 0.45 },
    aura: { kind: 'pulseRing', color: 'rgba(255,220,120,0.4)', size: 2.1, speed: 1.1, width: 0.05 },
    ambient: { shape: 'spark', colors: ['#fff2b8', '#ffd23a', '#ff9a1f'], rate: 18, size: 0.28, speed: 0.9, life: 1.2, gravity: -1.2, spread: 0.6 },
    breakTint: { colors: ['#ffe066', '#ffb52e'], count: 6, shape: 'ember' },
    orbit: {
      sprites: [
        { rows: WISP, palette: { a: '#ffe066', b: '#fff8dc' } },
        { rows: WISP, palette: { a: '#ffb52e', b: '#ffe680' } },
        { rows: WISP, palette: { a: '#fff2b8', b: '#ffffff' } },
      ],
      radius: 0.8,
      speed: 0.9,
      size: 0.32,
      tilt: 0.4,
      smear: true,
    },
    breakBurst: {
      shape: 'ember',
      colors: ['#fff2b8', '#ffd23a', '#ff9a1f'],
      count: 16,
      speed: 9,
      size: 0.3,
      life: 0.45,
      ring: true,
      flash: 'rgba(255,230,160,0.8)',
    },
    spawn: { kind: 'pillar', colors: ['#fff2b8', '#ffd23a', '#ff9a1f'], duration: 0.7, count: 16 },
  },
};

export const BURNING_SKINS: readonly SkinDef[] = [
  CANDLE_WAX,
  SUNNY_GRIN,
  HOTROD_DECAL,
  HONEYCOMB,
  MARIGOLD,
  PAPER_LANTERN,
  KNIT_FLAME,
  CITRUS_SLICE,
  FIRE_OPAL,
  FOX_KIT,
  CAUTION_STRIPE,
  LAVA_LAMP,
  DRAGON_SCALE,
  FLICKER_WICK,
  SPARKLER,
  FIRE_HOOP,
  HEARTH_SPRITE,
  SOLAR_FLARE,
  BLUECORE_BLAZE,
  INFERNO_COMET,
];
