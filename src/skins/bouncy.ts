/**
 * Bouncy box skins (content session for "bouncy"; docs/specs/skins.md §1).
 *
 * Put this class's 20 box skins here: 8 common, 5 uncommon, 4 rare, 2 epic,
 * 1 legendary. Each is a plain SkinDef with `cls: 'bouncy'`, `source: 'box'` and
 * an id 'bouncy.<slug>'. Keep the bouncy hue family and class mark (readability rule)
 * and climb the rarity ladder. Format, kinds and copyable examples:
 * src/skins/README.md and src/skins/examples.ts. Names and flavour text go in
 * src/text/skins/bouncy.ts. Check with `npm run skins:check -- bouncy` and look at
 * them in the skin lab (/bounce-breaker/skinlab.html?cls=bouncy).
 */
import { recolour, shift } from './grid';
import type { PixelGrid, SkinDef } from './types';

// ------------------------------------------------------------ helpers
// Patterns below are drawn as full 12 × 12 squares; `ball` cuts them to the
// round template, paints a 1-px rim and stamps overlays (the shine) on top.
// Runs once when this file loads, never in the game loop.

const ROUND: PixelGrid = [
  '....####....',
  '..########..',
  '.##########.',
  '.##########.',
  '############',
  '############',
  '############',
  '############',
  '.##########.',
  '.##########.',
  '..########..',
  '....####....',
];
const inside = (x: number, y: number): boolean => ROUND[y]?.[x] === '#';
const edge = (x: number, y: number): boolean => !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);

/** Cuts a 12 × 12 pattern to the ball, paints `rim` on the edge and stamps `top` (non-'.' cells) last. */
function ball(p: PixelGrid, rim?: string, top?: PixelGrid): string[] {
  return ROUND.map((row, y) =>
    [...row]
      .map((t, x) => {
        if (t !== '#') return '.';
        const o = top?.[y]?.[x];
        if (o !== undefined && o !== '.' && o !== ' ') return o;
        if (rim !== undefined && edge(x, y)) return rim;
        return p[y]![x]!;
      })
      .join(''),
  );
}

/** A 12 × 12 overlay with `ch` at the given [row, col] cells. */
function cells(ch: string, at: readonly (readonly [number, number])[]): string[] {
  const g = Array.from({ length: 12 }, () => [...'............']);
  for (const [y, x] of at) g[y]![x] = ch;
  return g.map((r) => r.join(''));
}

/** The Bouncy class mark: a 3 × 2 pale shine block in the upper-left quarter. */
const SHINE = cells('h', [
  [2, 2],
  [2, 3],
  [2, 4],
  [3, 2],
  [3, 3],
  [3, 4],
]);
/** Same shine one column further left (for skins whose pattern starts at column 4). */
const SHINE_LEFT = cells('h', [
  [2, 1],
  [2, 2],
  [2, 3],
  [3, 1],
  [3, 2],
  [3, 3],
]);
/** Shine with the lower-right pixel left out (keeps a pattern pixel there). */
const SHINE_L = cells('h', [
  [2, 2],
  [2, 3],
  [2, 4],
  [3, 2],
  [3, 3],
]);

/** Merges overlays (later ones win). */
function stack(...gs: PixelGrid[]): string[] {
  return Array.from({ length: 12 }, (_, y) =>
    Array.from({ length: 12 }, (_, x) => {
      let c = '.';
      for (const g of gs) {
        const o = g[y]?.[x];
        if (o !== undefined && o !== '.') c = o;
      }
      return c;
    }).join(''),
  );
}

// ============================================================ COMMON

/** 1 Tennis: grass-green felt, one pale S-curved seam, darker felt lower right. */
function tennis(): string[] {
  const g = Array.from({ length: 12 }, (_, y) => [...'gggggggggggg'].map((c, x) => (x + y > 15 ? 'f' : c)));
  let prev = -1;
  for (let y = 0; y < 12; y++) {
    const x = Math.round(5.5 + 2.6 * Math.sin((2 * Math.PI * (y + 0.5)) / 12));
    const from = prev < 0 ? x : Math.min(prev, x);
    const to = prev < 0 ? x : Math.max(prev, x);
    for (let i = from; i <= to; i++) g[y]![i] = 'w';
    prev = x;
  }
  return g.map((r) => r.join(''));
}
const TENNIS = ball(tennis(), 'k', SHINE);

/** 2 Lime: citrus slice, pale pith ring and a little pale X in the middle. */
const LIME = ball(
  [
    'pppppppppppp',
    'pppppppppppp',
    'ppppggllpppp',
    'pppgggllgppp',
    'ppggpggpggpp',
    'ppgggppgggpp',
    'ppgggppgggpp',
    'ppggpggpggpp',
    'pppgllgggppp',
    'ppppggggpppp',
    'pppppppppppp',
    'pppppppppppp',
  ],
  'k',
  SHINE,
);

/** 3 Frog: two bulging eyes on top, a wide smile, pale belly, glossy cheek. */
const FROG = ball(
  [
    'gggggggggggg',
    'gggggggggggg',
    'gggggggggggg',
    'gggggggggggg',
    'gggggggggggg',
    'gggggggggggg',
    'gggggggggggg',
    'ggbggggggbgg',
    'gggbbbbbbggg',
    'llllllllllll',
    'llllllllllll',
    'llllllllllll',
  ],
  'k',
  [
    '............',
    '...ww..ww...',
    '...wb..bw...',
    '............',
    '..hhh.......',
    '..hhh.......',
    '............',
    '............',
    '............',
    '............',
    '............',
    '............',
  ],
);

/** 4 Watermelon: bold rind stripes curving from pole to pole. */
function melon(): string[] {
  const rows: string[] = [];
  for (let y = 0; y < 12; y++) {
    const half = Math.sqrt(Math.max(0.01, 36 - (y + 0.5 - 6) ** 2));
    let row = '';
    for (let x = 0; x < 12; x++) {
      const u = Math.max(-1, Math.min(1, (x + 0.5 - 6) / half));
      const band = Math.min(6, Math.floor(((u + 1) / 2) * 7));
      row += band % 2 === 1 ? 'd' : 'g';
    }
    rows.push(row);
  }
  return rows;
}
const WATERMELON = ball(melon(), 'k', stack(cells('p', [[1, 5], [1, 6]]), SHINE));

/** 5 Kiwi: bright flesh, ring of dark seeds, cream centre, olive skin. */
const KIWI = ball(
  [
    'gggggggggggg',
    'gggggggggggg',
    'gggggggggggg',
    'ggggsggsgggg',
    'gggsllllsggg',
    'ggsllccllsgg',
    'ggsllccllsgg',
    'gggsllllsggg',
    'ggggsggsgggg',
    'gggggggggggg',
    'gggggggggggg',
    'gggggggggggg',
  ],
  'k',
  SHINE_L,
);

/** 6 Clover: one bold dark four-leaf clover (round leaves, a stem) on light green. */
const CLOVER = ball(
  [
    'mmmmmmmmmmmm',
    'mmmmmmmmmmmm',
    'mmmmmddmmmmm',
    'mmmmddddmmmm',
    'mmmdmddmdmmm',
    'mmddddddddmm',
    'mmddddddddmm',
    'mmmdmddmdmmm',
    'mmmmddddmmmm',
    'mmmmmddmdmmm',
    'mmmmmmmmdmmm',
    'mmmmmmmmmmmm',
  ],
  'k',
  SHINE_LEFT,
);

/** 7 Turtle: pale hexagon centre plate, six plates round it, thin seams. */
const TURTLE = ball(
  [
    'pppppssppppp',
    'pppppssppppp',
    'pppppssppppp',
    'ppppsllspppp',
    'psssllllsssp',
    'pppsllllsppp',
    'pppsllllsppp',
    'psssllllsssp',
    'ppppsllspppp',
    'pppppssppppp',
    'pppppssppppp',
    'pppppssppppp',
  ],
  'k',
  SHINE_L,
);

/** 8 Playground: light top, dark bottom, a pale band, rows of dimples. */
const PLAYGROUND = ball(
  [
    'aaaaaaaaaaaa',
    'aaaaeaaeaaaa',
    'aaaaaaaaaaaa',
    'aaaaaeaaeaaa',
    'aaaaaaaaaaaa',
    'cccccccccccc',
    'cccccccccccc',
    'bbbbbbbbbbbb',
    'bbbfbbfbbfbb',
    'bbbbbbbbbbbb',
    'bbbbfbbfbbbb',
    'bbbbbbbbbbbb',
  ],
  'k',
  SHINE,
);

// ========================================================== UNCOMMON

/** 9 Slime: lime goo, one round gloss, two hollow bubble rings, one drip into the darker bottom. */
const SLIME = ball(
  [
    'gggggggggggg',
    'ggggggggoggg',
    'gggggggogogg',
    'ggggggggoggg',
    'gggggggooggg',
    'ggggggoggogg',
    'ggggggoggogg',
    'gggggggooggg',
    'gggggggggggg',
    'ddddggdddddd',
    'ddddggdddddd',
    'dddddddddddd',
  ],
  'k',
  cells('h', [
    [2, 3],
    [2, 4],
    [3, 2],
    [3, 3],
    [3, 4],
    [4, 2],
    [4, 3],
  ]),
);

/** 10 Trampoline: dark mat, ring of pale springs, bright frame. */
const TRAMPOLINE = ball(
  [
    'ffffffffffff',
    'ffffffffffff',
    'ffffffsfffff',
    'ffffmmmmffff',
    'fffmmmmmmsff',
    'ffsmmnnmmfff',
    'fffmmnnmmsff',
    'ffsmmmmmmfff',
    'ffffmmmmsfff',
    'ffffsfsfffff',
    'ffffffffffff',
    'ffffffffffff',
  ],
  'k',
  SHINE,
);

/** 11 Jade: a carved jade bi-disc: rich green stone, a pale carved ring and groove, a darker centre hole. */
function jade(): string[] {
  const rows: string[] = [];
  for (let y = 0; y < 12; y++) {
    let row = '';
    for (let x = 0; x < 12; x++) {
      const r = Math.hypot(x + 0.5 - 6, y + 0.5 - 6);
      row += r < 1.5 ? 'c' : r < 2.3 ? 'v' : r < 3.4 ? 'j' : r < 4.2 ? 'v' : r < 4.9 ? 'd' : 'j';
    }
    rows.push(row);
  }
  return rows;
}
const JADE = ball(jade(), 'k', SHINE);

/** 12 Lily pad: a round pad with radial veins, the classic notch cut out on the right, a small blossom. */
const LILY_P = [
  'pppppvpppppp',
  'pvpppvpppvpp',
  'ppvppvppvppp',
  'pppvpvpvppnn',
  'ppppvvvpnnnn',
  'ppppvvnnnnnn',
  'ppppvvnnnnnn',
  'ppppvvvpnnnn',
  'pppvpvpvppnn',
  'ppvppvppvppp',
  'pvpppvpppvpp',
  'pppppvpppppp',
];
const LILY = ball(LILY_P, 'k', stack(cells('f', [[9, 3], [9, 4], [10, 3]]), cells('y', [[10, 4]]), SHINE));

/** 13 Bamboo: three culms with pale nodes at staggered heights. */
const BAMBOO = ball(
  [
    'bbcdbbbcdbbc',
    'bbcdbbbcdbbc',
    'bbcdbbbcdbbc',
    'bbcdbbbcdnnn',
    'nnndbbbcdbbc',
    'bbcdbbbcdbbc',
    'bbcdnnnndbbc',
    'bbcdbbbcdbbc',
    'bbcdbbbcdnnn',
    'nnndbbbcdbbc',
    'bbcdbbbcdbbc',
    'bbcdbbbcdbbc',
  ],
  'k',
  cells('h', [
    [2, 4],
    [2, 5],
    [2, 6],
    [3, 4],
    [3, 5],
    [3, 6],
  ]),
);

// ============================================================== RARE

/** 14 Emerald: cut gem facets around a pale table; a glint sweeps across. */
const EMERALD_P = [
  'abbbbbbbbbbc',
  'aabbbbbbbbcc',
  'aaabbbbbbccc',
  'aaabttttcccc',
  'aaattuuttccc',
  'aaatuuuutccc',
  'aaatuuuutccc',
  'aaattuuttccc',
  'aaadttttdccc',
  'aaaddddddccc',
  'aaddddddddcc',
  'addddddddddc',
];
/** The table with a 2-px diagonal glint where row + col is k or k + 1. */
const glint = (k: number): string[] =>
  EMERALD_P.map((r, y) => [...r].map((ch, x) => ((ch === 't' || ch === 'u') && (x + y === k || x + y === k + 1) ? 'w' : ch)).join(''));
const EMERALD = [EMERALD_P, glint(8), glint(11), glint(14)].map((g) => ball(g, 'k', SHINE));

/** 15 Sprout: a light seed ball; a "Y" sprout whose two leaves flap up and down in turn. */
const SPROUT_P = [
  'mmmmmmmmmmmm',
  'mmmmmmmmmmmm',
  'mmmmmmmmmmmm',
  'mmmmmmmmmmmm',
  'mmmmmmmmmmmm',
  'mmmmmmmmmmmm',
  'mmmmmmmmmmmm',
  'mmmmmmmmmmmm',
  'dddddddddddd',
  'dddsdddddsdd',
  'dddddddddddd',
  'ddddddsddddd',
];
const STEM: [number, number][] = [[4, 7], [5, 7], [6, 7], [7, 7], [8, 7]];
const L_UP: [number, number][] = [[1, 5], [2, 5], [2, 6], [3, 5], [3, 6], [4, 6]];
const R_UP: [number, number][] = [[1, 9], [2, 8], [2, 9], [3, 8], [3, 9], [4, 8]];
const L_DOWN: [number, number][] = [[4, 6], [5, 4], [5, 5], [5, 6], [6, 3], [6, 4]];
const R_DOWN: [number, number][] = [[4, 8], [5, 8], [5, 9], [5, 10], [6, 10], [6, 11]];
/** Leaves with a dark 1-px edge below and beside them, so they stand out from the seed. */
function sprout(l: [number, number][], r: [number, number][]): string[] {
  const leaf = new Set([...l, ...r].map(([y, x]) => y * 12 + x));
  const edgeCells: [number, number][] = [];
  for (const k of leaf) {
    const y = Math.floor(k / 12);
    const x = k % 12;
    for (const [dy, dx] of [[1, 0], [0, -1], [0, 1]] as const) {
      const n = (y + dy) * 12 + x + dx;
      if (!leaf.has(n) && y + dy < 8 && !(y + dy <= 3 && x + dx <= 3)) edgeCells.push([y + dy, x + dx]);
    }
  }
  return ball(SPROUT_P, 'k', stack(cells('e', [...STEM, ...edgeCells]), cells('l', [...l, ...r]), SHINE_LEFT));
}
const SPROUT = [sprout(L_UP, R_UP), sprout(L_DOWN, R_UP), sprout(L_UP, R_UP), sprout(L_UP, R_DOWN)];

/** 16 Super-ball: a light and a dark half split by a pale stripe band with a dark star on it; the band turns (spin). */
function superball(deg: number): string[] {
  const t = (deg * Math.PI) / 180;
  const nx = -Math.sin(t);
  const ny = Math.cos(t);
  const rows: string[] = [];
  for (let y = 0; y < 12; y++) {
    let row = '';
    for (let x = 0; x < 12; x++) {
      const dx = x + 0.5 - 6;
      const dy = y + 0.5 - 6;
      const d = dx * nx + dy * ny;
      let c = d < 0 ? 'a' : 'b';
      if (Math.abs(d) < 1.6) c = 'w';
      else if (Math.abs(d) < 2.4) c = 'c';
      if ((Math.abs(dx) < 0.6 && Math.abs(dy) < 1.6) || (Math.abs(dy) < 0.6 && Math.abs(dx) < 1.6)) c = 's';
      row += c;
    }
    rows.push(row);
  }
  return rows;
}
const SUPERBALL = [30, 75, 120, 165].map((d) => ball(superball(d), 'k', SHINE));

/** 17 Circuit: a chip with pins and traces; three big LEDs light up in turn. */
const CIRCUIT_P = [
  'pppppppppppp',
  'pppppppppppp',
  'pppppptxxppp',
  'pppppptxxppp',
  'ppppccccpppp',
  'ppptcccctttp',
  'ptttcccctppp',
  'ppppccccpppp',
  'ppyyptppzzpp',
  'ppyyttttzzpp',
  'pppppppppppp',
  'pppppppppppp',
];
const CIRCUIT = [
  recolour(CIRCUIT_P, { x: 'L', y: 'o', z: 'o' }),
  recolour(CIRCUIT_P, { x: 'o', y: 'o', z: 'L' }),
  recolour(CIRCUIT_P, { x: 'o', y: 'L', z: 'o' }),
  recolour(CIRCUIT_P, { x: 'L', y: 'L', z: 'L' }),
].map((g) => ball(g, 'k', SHINE));

// ============================================================== EPIC

/** 18 Aurora: dark green night with a waving curtain of light (shifts sideways). */
const AURORA_P = [
  'nnnnnnnncccn',
  'nnnnnnncaaac',
  'cnnnnncaaaaa',
  'acnnncaabbba',
  'aacccaabdddb',
  'baaaaabdnnnd',
  'dbaaabdnnnnn',
  'ndbbbdnnnnnn',
  'nndddnnnnnnn',
  'nnnnnnnnwnnn',
  'nnnwnnnnnnnn',
  'nnnnnnnnnnnn',
];
const AURORA = [0, 3, 6, 9].map((dx) => ball(shift(AURORA_P, dx, 0), undefined, SHINE));

/** 19 Volt: electric green ball, a lightning bolt crackling in three shapes. */
const VOLT_P = [
  'gggggggggggg',
  'gggggggggggg',
  'gggggggggggg',
  'gggggggggggg',
  'gggggggggggg',
  'gggggggggggd',
  'ggggggggggdd',
  'gggggggggddd',
  'ggggggggdddd',
  'gggggggddddd',
  'ggggggdddddd',
  'gggggddddddd',
];
const BOLT_A: [number, number][] = [
  [1, 8], [2, 7], [3, 6], [4, 6], [4, 7], [4, 8], [5, 7], [6, 6], [7, 5], [7, 6], [7, 7], [8, 6], [9, 5], [10, 5],
];
const BOLT_B: [number, number][] = BOLT_A.map(([y, x]) => [11 - y, x + 1]);
const BOLT_C: [number, number][] = [
  [6, 1], [5, 2], [5, 3], [6, 4], [6, 5], [5, 6], [5, 7], [6, 8], [6, 9], [5, 10],
];
const VOLT = [BOLT_A, BOLT_B, BOLT_C].map((b) => ball(VOLT_P, 'k', stack(cells('w', b), SHINE)));

// ========================================================= LEGENDARY

/** 20 Living world: a deep green ocean planet with bold lighter continents that turn, a white cloud arc,
 *  a dark night crescent lower right and a bright lit rim upper left. */
const WORLD_P = [
  'nnnnnnnnnnnn',
  'nnnnnnnnnnnn',
  'nnnnnllnnnnn',
  'nnnnllllnnnn',
  'nnnllflllnnn',
  'nnnlfffllnnn',
  'nnnnlfllnnnn',
  'nnnnnlnnlnnn',
  'nnlnnnllllnn',
  'nnllnnlfflnn',
  'nnnnnnllnnnn',
  'nnnnnnnnnnnn',
];
const CLOUD_ARC = cells('w', [[1, 6], [1, 7], [2, 8], [2, 9], [3, 9], [3, 10], [4, 10]]);
/** Night side: the lower right of the sphere darker (light from the upper left). */
const NIGHT: Readonly<Record<string, string>> = { l: 'f', f: 'g', n: 'z', };
const night = (g: PixelGrid): string[] =>
  g.map((r, y) => [...r].map((ch, x) => (Math.hypot(x + 0.5 - 3.5, y + 0.5 - 3.5) > 6.6 ? (NIGHT[ch] ?? ch) : ch)).join(''));
/** Lit rim on the upper-left of the edge, dark rim on the rest. */
const litRim = (g: PixelGrid): string[] =>
  g.map((r, y) => [...r].map((ch, x) => (ch === 'k' && x + y < 10 ? 'r' : ch)).join(''));
/** The continents sway one pixel at a time under the still cloud arc (played forwards and back). */
const WORLD = [0, 1, 2].map((dx) => litRim(ball(night(stack(shift(WORLD_P, dx, 0), CLOUD_ARC)), 'k', SHINE)));
const MOON = ['..bbb..', '.baaab.', 'baacaab', 'baaaaab', 'bacaaab', '.baaab.', '..bbb..'];
const LEAF = ['....aaa', '...aaaa', '..aawaa', '.aawaa.', 'aawaa..', 'awaa...', 'w......'];
const STAR = ['...a...', '...a...', '..aba..', 'aabbbaa', '..aba..', '...a...', '...a...'];

// ============================================================= SKINS

const SH = '#f4fff4';

export const BOUNCY_SKINS: readonly SkinDef[] = [
  // ---------------------------------------------------------- common
  {
    id: 'bouncy.tennis',
    cls: 'bouncy',
    rarity: 'common',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: TENNIS,
      palette: { g: '#72dc46', f: '#4cb63a', w: '#d2f7b8', k: '#2a6a1c', h: SH },
      lod: { fill: '#72dc46', rim: '#2a6a1c' },
    },
    trail: { kind: 'plain', colors: ['rgba(114,220,70,0.28)', 'rgba(210,247,184,0.4)'] },
  },
  {
    id: 'bouncy.lime',
    cls: 'bouncy',
    rarity: 'common',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: LIME,
      palette: { g: '#56d23c', l: '#8eee6a', p: '#c2f4a6', k: '#1e6a1a', h: SH },
      lod: { fill: '#56d23c', rim: '#1e6a1a' },
    },
    trail: { kind: 'plain', colors: ['rgba(86,210,60,0.28)'] },
  },
  {
    id: 'bouncy.frog',
    cls: 'bouncy',
    rarity: 'common',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: FROG,
      palette: { g: '#4cd65a', l: '#9cec84', w: '#f2ffe6', b: '#143f1a', k: '#0f5a22', h: SH },
      lod: { fill: '#4cd65a', rim: '#0f5a22' },
    },
    trail: { kind: 'plain', colors: ['rgba(76,214,90,0.26)'] },
  },
  {
    id: 'bouncy.watermelon',
    cls: 'bouncy',
    rarity: 'common',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: WATERMELON,
      palette: { g: '#7ae866', d: '#1f7f30', p: '#c8f0a0', k: '#0d4a1c', h: SH },
      lod: { fill: '#3fae44', rim: '#0d4a1c' },
    },
    trail: { kind: 'plain', colors: ['rgba(31,122,46,0.35)', 'rgba(110,224,92,0.42)'] },
  },
  {
    id: 'bouncy.kiwi',
    cls: 'bouncy',
    rarity: 'common',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: KIWI,
      palette: { g: '#5ade44', l: '#a4f07e', c: '#e2f6c6', s: '#173d14', k: '#4a5a1c', h: SH },
      lod: { fill: '#5ade44', rim: '#4a5a1c' },
    },
    trail: { kind: 'plain', colors: ['rgba(90,222,68,0.26)', 'rgba(226,246,198,0.35)'] },
  },
  {
    id: 'bouncy.clover',
    cls: 'bouncy',
    rarity: 'common',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: CLOVER,
      palette: { m: '#7cea86', d: '#168a36', k: '#0f5a22', h: SH },
      lod: { fill: '#5ad86c', rim: '#0f5a22' },
    },
    trail: { kind: 'plain', colors: ['rgba(78,216,102,0.28)'] },
  },
  {
    id: 'bouncy.turtle',
    cls: 'bouncy',
    rarity: 'common',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: TURTLE,
      palette: { p: '#74ce4e', l: '#b0ee7c', s: '#2e6a22', k: '#24561a', h: SH },
      lod: { fill: '#74ce4e', rim: '#24561a' },
    },
    trail: { kind: 'plain', colors: ['rgba(92,186,60,0.3)'] },
  },
  {
    id: 'bouncy.playground',
    cls: 'bouncy',
    rarity: 'common',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: PLAYGROUND,
      palette: { a: '#6cf080', e: '#48cc62', c: '#c4f7b4', b: '#2cb04c', f: '#1c8a3a', k: '#0f5a24', h: SH },
      lod: { fill: '#4cd468', rim: '#0f5a24' },
    },
    trail: { kind: 'plain', colors: ['rgba(108,240,128,0.25)', 'rgba(196,247,180,0.42)'] },
  },

  // -------------------------------------------------------- uncommon
  {
    id: 'bouncy.slime',
    cls: 'bouncy',
    rarity: 'uncommon',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: SLIME,
      palette: { g: '#80ea50', d: '#3c9e2e', o: '#e4ffc8', k: '#1a5a16', h: '#ffffff' },
      outline: '#d4ffa8',
      lod: { fill: '#72e04a', rim: '#1a5a16' },
    },
    trail: { kind: 'tapered', colors: ['rgba(114,224,74,0.38)', 'rgba(216,255,184,0.55)'], width: 0.8 },
  },
  {
    id: 'bouncy.trampoline',
    cls: 'bouncy',
    rarity: 'uncommon',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: TRAMPOLINE,
      palette: { f: '#48dc5c', s: '#dafad2', m: '#164a22', n: '#2e8a44', k: '#0d5a20', h: SH },
      outline: '#a8ffb4',
      lod: { fill: '#48dc5c', rim: '#0d5a20' },
    },
    trail: { kind: 'dashed', colors: ['rgba(72,220,92,0.42)', 'rgba(218,250,210,0.3)'], width: 0.7 },
  },
  {
    id: 'bouncy.jade',
    cls: 'bouncy',
    rarity: 'uncommon',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: JADE,
      palette: { j: '#34b050', v: '#aef0b8', d: '#1a7a32', c: '#0f5c24', k: '#0b4a1c', h: '#f0fff2' },
      outline: '#aef0b8',
      lod: { fill: '#34b050', rim: '#0b4a1c' },
    },
    trail: { kind: 'twoTone', colors: ['rgba(52,176,80,0.36)', 'rgba(174,240,184,0.36)'], width: 0.8 },
  },
  {
    id: 'bouncy.lilypad',
    cls: 'bouncy',
    rarity: 'uncommon',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: LILY,
      palette: { p: '#5fd86a', v: '#2a9a46', n: '#0f4a28', f: '#ff9ad5', y: '#fff2a8', k: '#14501f', h: SH },
      outline: '#b8f5a8',
      lod: { fill: '#5fd86a', rim: '#14501f' },
    },
    trail: { kind: 'twoTone', colors: ['rgba(95,216,106,0.36)', 'rgba(184,245,168,0.34)'], width: 0.8 },
  },
  {
    id: 'bouncy.bamboo',
    cls: 'bouncy',
    rarity: 'uncommon',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: BAMBOO,
      palette: { b: '#62d04c', c: '#3c9e36', d: '#17561a', n: '#c4eea0', k: '#134a16', h: SH },
      outline: '#c4f5a8',
      lod: { fill: '#62d04c', rim: '#134a16' },
    },
    trail: { kind: 'tapered', colors: ['rgba(98,208,76,0.36)', 'rgba(196,238,160,0.5)'], width: 0.8 },
  },

  // ------------------------------------------------------------ rare
  {
    id: 'bouncy.emerald',
    cls: 'bouncy',
    rarity: 'rare',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: EMERALD[0]!,
      palette: { a: '#24b04a', b: '#62f080', c: '#117a32', d: '#0b5e26', t: '#58d874', u: '#aaf7b8', w: '#f4fff6', k: '#0a4a20', h: '#eefff0' },
      anim: { frames: EMERALD.slice(1), fps: 7 },
      outline: '#b8ffc6',
      lod: { fill: '#2ecc58', rim: '#0a4a20' },
    },
    trail: { kind: 'sparkle', colors: ['rgba(70,224,100,0.3)', '#f2fff4', '#8cf5a0'], count: 4, width: 0.7 },
    effects: {
      bounce: { shape: 'diamond', colors: ['#f2fff4', '#62f080'], count: 5, speed: 5, size: 0.28, life: 0.35 },
    },
  },
  {
    id: 'bouncy.sprout',
    cls: 'bouncy',
    rarity: 'rare',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: SPROUT[0]!,
      palette: { m: '#56c468', d: '#3a9e4e', s: '#2e8a42', l: '#a6ff7e', e: '#165a24', k: '#145a24', h: SH },
      anim: { frames: SPROUT.slice(1), fps: 5 },
      outline: '#c8ffb0',
      lod: { fill: '#5ccc6c', rim: '#145a24' },
    },
    trail: { kind: 'dots', colors: ['rgba(166,255,126,0.7)', 'rgba(92,204,108,0.6)', 'rgba(228,255,208,0.7)'], count: 6, width: 0.7 },
    effects: {
      bounce: { shape: 'drop', colors: ['#a6ff7e', '#ffffff', '#7ae866'], count: 7, speed: 6, size: 0.32, life: 0.5, gravity: 9 },
    },
  },
  {
    id: 'bouncy.superball',
    cls: 'bouncy',
    rarity: 'rare',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: SUPERBALL[0]!,
      palette: { a: '#90ff9c', b: '#3ee062', c: '#149a40', w: '#d8ffc8', s: '#0e6a2a', k: '#0a5220', h: '#f0fff2' },
      anim: { frames: SUPERBALL.slice(1), fps: 10 },
      outline: '#c8ffd0',
      lod: { fill: '#3ee062', rim: '#0a5220' },
    },
    trail: { kind: 'ribbon', colors: ['rgba(62,224,98,0.32)', 'rgba(144,255,156,0.55)'], wave: 3, width: 0.8 },
    effects: {
      bounce: { shape: 'star', colors: ['#e4ffe8', '#90ff9c'], count: 6, speed: 6.5, size: 0.3, life: 0.35 },
    },
  },
  {
    id: 'bouncy.circuit',
    cls: 'bouncy',
    rarity: 'rare',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: CIRCUIT[0]!,
      palette: { p: '#26a044', t: '#a8f4b2', c: '#13421f', L: '#e2ffa0', o: '#1a5a2a', k: '#0a4a1c', h: SH },
      anim: { frames: CIRCUIT.slice(1), fps: 4 },
      outline: '#a8f4b2',
      lod: { fill: '#26a044', rim: '#0a4a1c' },
    },
    trail: { kind: 'dots', colors: ['rgba(226,255,160,0.7)', 'rgba(168,244,178,0.6)', 'rgba(38,160,68,0.6)'], count: 6, width: 0.7 },
    effects: {
      bounce: { shape: 'spark', colors: ['#e2ffa0', '#ffffff', '#a8f4b2'], count: 8, speed: 7.5, size: 0.32, life: 0.4 },
    },
  },

  // ------------------------------------------------------------ epic
  {
    id: 'bouncy.aurora',
    cls: 'bouncy',
    rarity: 'epic',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: AURORA[0]!,
      palette: { n: '#0f4a2c', c: '#1f8a52', a: '#3cf09c', b: '#b0ffd2', d: '#1aa462', w: '#cfffe4', h: '#eafff2' },
      anim: { frames: AURORA.slice(1), fps: 4 },
      outline: '#8cffc0',
      glow: { color: 'rgba(80,255,175,0.6)', radius: 0.55, pulse: 1 },
      lod: { fill: '#2ccc80', rim: '#0f4a2c' },
    },
    trail: { kind: 'glow', colors: ['rgba(70,240,150,0.18)', 'rgba(150,255,200,0.38)', 'rgba(240,255,248,0.65)'], width: 0.8, length: 1.4 },
    effects: {
      bounce: { shape: 'ring', colors: ['#b0ffd2', '#3cf09c', '#ffffff'], count: 9, speed: 6, size: 0.3, life: 0.45 },
      aura: { kind: 'halo', shape: 'star', colors: ['#b0ffd2', '#ffffff', '#3cf09c'], count: 6, size: 0.9, speed: 0.5, dot: 0.22 },
      ambient: { shape: 'snow', colors: ['#b0ffd2', '#5cffb0', '#ffffff'], rate: 8, size: 0.28, speed: 0.5, life: 1.2, gravity: -0.8, spread: 0.6 },
      breakTint: { colors: ['#c8ffe0', '#5cffb0', '#ffffff'], count: 6, shape: 'star' },
    },
  },
  {
    id: 'bouncy.volt',
    cls: 'bouncy',
    rarity: 'epic',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: VOLT[0]!,
      palette: { g: '#22cc4c', d: '#128c34', w: '#f6ffe8', k: '#0a5a1e', h: SH },
      anim: { frames: VOLT.slice(1), fps: 10 },
      outline: '#d2ffb0',
      glow: { color: 'rgba(160,255,120,0.6)', radius: 0.55, pulse: 3 },
      lod: { fill: '#2ee058', rim: '#0a5a1e' },
    },
    trail: { kind: 'zigzag', colors: ['rgba(240,255,210,0.85)', 'rgba(90,255,120,0.3)'], wave: 5, width: 0.8, length: 1.4 },
    effects: {
      bounce: { shape: 'bolt', colors: ['#f2ffe2', '#a8ff70', '#ffffff'], count: 9, speed: 8, size: 0.3, life: 0.35 },
      aura: { kind: 'flicker', colors: ['#d8ffaa', '#ffffff', '#52ff6e'], count: 7, size: 0.45, speed: 14 },
      ambient: { shape: 'bolt', colors: ['#d8ffaa', '#ffffff', '#52ff6e'], rate: 8, size: 0.28, speed: 1.6, life: 0.5, spread: 0.6 },
      breakTint: { colors: ['#d8ffaa', '#ffffff', '#52ff6e'], count: 6, shape: 'bolt' },
    },
  },

  // ------------------------------------------------------- legendary
  {
    id: 'bouncy.living-world',
    cls: 'bouncy',
    rarity: 'legendary',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: WORLD[0]!,
      palette: {
        n: '#159a5a',
        z: '#0a4a2c',
        l: '#a8f86c',
        f: '#5cd44a',
        g: '#2f9a36',
        w: '#ffffff',
        k: '#0b4c30',
        r: '#c0ffd4',
        h: '#ffffff',
      },
      anim: { frames: WORLD.slice(1), fps: 3, pingPong: true },
      outline: '#e8fff0',
      glow: { color: 'rgba(120,255,170,0.65)', radius: 0.65, pulse: 1.2 },
      lod: { fill: '#3cc878', rim: '#0b4c30' },
    },
    trail: { kind: 'comet', colors: ['rgba(80,255,150,0.07)', 'rgba(150,255,190,0.26)', 'rgba(245,255,250,0.6)'], width: 0.65, length: 1.4 },
    effects: {
      bounce: { shape: 'ring', colors: ['#e8fff0', '#52ff6e', '#ffffff'], count: 8, speed: 7, size: 0.3, life: 0.45 },
      aura: { kind: 'rays', color: 'rgba(190,255,215,0.45)', count: 10, size: 0.9, speed: 0.3 },
      ambient: { shape: 'star', colors: ['#e8fff0', '#52ff6e', '#ffffff'], rate: 6, size: 0.28, speed: 0.5, life: 1.2, gravity: -0.8, spread: 0.6 },
      breakTint: { colors: ['#a8f86c', '#ffffff', '#52ff6e'], count: 6, shape: 'star' },
      orbit: {
        sprites: [
          { rows: MOON, palette: { a: '#ffffff', b: '#b8d0b4', c: '#9ab89a' } },
          { rows: LEAF, palette: { a: '#7cff6a', w: '#ffffff' } },
          { rows: STAR, palette: { a: '#b8ffc8', b: '#ffffff' } },
        ],
        radius: 0.75,
        speed: 0.6,
        size: 0.3,
        tilt: 0.45,
        smear: true,
      },
      breakBurst: { shape: 'star', colors: ['#a8f86c', '#52ff6e', '#ffffff'], count: 12, speed: 9, size: 0.32, life: 0.5, ring: true, flash: 'rgba(210,255,225,0.7)' },
      spawn: { kind: 'implode', colors: ['#e8fff0', '#52ff6e', '#ffffff'], duration: 0.9, count: 24 },
    },
  },
];
