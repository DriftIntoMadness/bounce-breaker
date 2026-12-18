/**
 * Splitter box skins (content session for "splitter"; docs/specs/skins.md §1).
 *
 * Put this class's 20 box skins here: 8 common, 5 uncommon, 4 rare, 2 epic,
 * 1 legendary. Each is a plain SkinDef with `cls: 'splitter'`, `source: 'box'` and
 * an id 'splitter.<slug>'. Keep the splitter hue family and class mark (readability rule)
 * and climb the rarity ladder. Format, kinds and copyable examples:
 * src/skins/README.md and src/skins/examples.ts. Names and flavour text go in
 * src/text/skins/splitter.ts. Check with `npm run skins:check -- splitter` and look at
 * them in the skin lab (/bounce-breaker/skinlab.html?cls=splitter).
 *
 * Concepts: qa/skins/splitter/concepts.md. Every skin keeps a dark split line
 * (the class mark) and defines its minis (`body.mini`) from its own colours.
 * The helpers below run once when this file loads, never in the game loop.
 */
import type { SkinDef } from './types';

// ------------------------------------------------------------------ helpers

/** The 12 × 12 round template ('#' = inside the ball). */
const T12 = [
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

const inside = (x: number, y: number): boolean => y >= 0 && y < 12 && x >= 0 && x < 12 && T12[y]![x] === '#';

/** Cuts a full 12 × 12 drawing to the round template. */
function ball(rows: readonly string[]): string[] {
  return rows.map((r, y) => [...r].map((c, x) => (inside(x, y) ? c : '.')).join(''));
}

/**
 * Paints the ball's outer edge pixels with `ch` where `where(x, y)` is true
 * (e.g. only the lower right, for a shaded rim). Characters in `keep` stay.
 */
function edge(rows: readonly string[], ch: string, where: (x: number, y: number) => boolean, keep = ''): string[] {
  return rows.map((r, y) =>
    [...r]
      .map((c, x) => {
        if (!inside(x, y) || keep.includes(c) || !where(x, y)) return c;
        const isEdge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
        return isEdge ? ch : c;
      })
      .join(''),
  );
}

/** Builds a 12 × 12 grid from a function of (x, y). */
function gen(f: (x: number, y: number) => string): string[] {
  const out: string[] = [];
  for (let y = 0; y < 12; y++) {
    let row = '';
    for (let x = 0; x < 12; x++) row += inside(x, y) ? f(x, y) : '.';
    out.push(row);
  }
  return out;
}

const lowerRight = (x: number, y: number): boolean => x + y >= 12;

// ================================================================== COMMON

/** 1. Plum: a curved natural groove is the split line; dusty bloom, dark stem. */
const PLUM_GROOVE = [6, 6, 5, 5, 4, 4, 4, 4, 5, 5, 6, 6];
const PLUM = gen((x, y) => {
  const g = PLUM_GROOVE[y]!;
  if (y === 0 && (x === 5 || x === 6)) return 'k';
  if (x === g) return 'd';
  if (x === g + 1) return 'm';
  const lx = x - 2.6;
  const ly = y - 3.2;
  const dl = lx * lx + ly * ly;
  if (dl < 1.6) return 'h';
  if (dl < 5.5) return 'b';
  if (x + y >= 15 || (x + y >= 13 && (x === 0 || x === 11 || y === 11))) return 'r';
  return 'p';
});

/** 2. Zipper: a dark zipper track with light teeth between two fabric tapes. */
const ZIPPER = edge(
  ball([
    'ffhhkdtkffff',
    'fhhfktdkffff',
    'fhffkdtkffff',
    'hfffktdkffff',
    'ffffkdtkffff',
    'ffffktdkffff',
    'ffffkdtkffff',
    'ffffktdkffff',
    'ffffkdtkfffs',
    'ffffktdkffss',
    'ffffkdtkfsss',
    'ffffktdkssss',
  ]),
  's',
  lowerRight,
  'kdt',
);

/** 3. Harlequin: staggered light diamonds on violet, split by a dark seam. */
const HARLEQUIN = gen((x, y) => {
  if (x === 5 || x === 6) return 'd';
  const left = x < 5;
  const cx = left ? 2 : 9;
  const ys = left ? [1.5, 5.5, 9.5] : [-0.5, 3.5, 7.5, 11.5];
  return ys.some((c) => Math.abs(x - cx) + Math.abs(y - c) <= 2) ? 'R' : 'L';
});

/** 4. Cracked egg: a pale shell broken in two pieces; a straight gap with chipped shell edges, the right piece a shade darker. */
const EGG_SPECKS = [[2, 6], [3, 6], [8, 2], [9, 2], [3, 9], [8, 8], [9, 8], [1, 4]];
const EGG_CHIPS = [[5, 2], [5, 3], [6, 6], [6, 7], [5, 9]];
const EGG = gen((x, y) => {
  if (EGG_CHIPS.some(([a, b]) => a === x && b === y)) return 'n';
  if (x === 5 || x === 6) return 'd';
  if (EGG_SPECKS.some(([sx, sy]) => sx === x && sy === y)) return 's';
  if (x >= 2 && x <= 3 && y >= 2 && y <= 3) return 'h';
  if (x === 4 || x === 7) return 'n';
  if (x + y >= 15) return 'm';
  return x > 6 ? 'f' : 'e';
});

/** 5. Big brain: mirrored curly folds, a deep fissure between the two halves. */
const BRAIN_HALF = ['bbbbb', 'bbfbb', 'ffbff', 'bbbbb', 'fbbbf', 'bfffb', 'bbbbb', 'bbfbb', 'ffbff', 'bbbbb', 'fbbbf', 'bfffb'];
const BRAIN = edge(
  ball(
    BRAIN_HALF.map((h, y) => {
      const l = [...h].map((c, x) => (c === 'b' && x + y <= 4 ? 'h' : c)).join('');
      return `${l}dd${[...h].reverse().join('')}`;
    }),
  ),
  's',
  lowerRight,
  'df',
);

/** 6. Beetle: dark head, two shiny wing cases, the seam between them. */
const BEETLE = edge(
  ball([
    'kkkkkkkkkkkk',
    'kkkllkkllkkk',
    'kkkkkkkkkkkk',
    'wsswwddwwssw',
    'wsswwddwwssw',
    'wswwwddwwwsw',
    'wwwwwddwwwww',
    'wwwwwddwwwww',
    'wwwwwddwwwww',
    'wwwwwddwwwww',
    'wwwwwddwwwww',
    'wwwwwddwwwww',
  ]),
  'm',
  (_x, y) => y >= 6,
  'dk',
);

/** 7. Jam cookie: two biscuits, a dark jam band between them. */
const COOKIE = edge(
  ball([
    'cccccccccccc',
    'chhccccccccc',
    'chcoccoccocc',
    'cccccccccccc',
    'eeeeeeeeeeee',
    'jjjgjjjjjjjj',
    'jjjjjjjjgjjj',
    'eeeeeeeeeeee',
    'cccccccccccc',
    'ccoccoccoccc',
    'cccccccccccc',
    'cccccccccccc',
  ]),
  's',
  (x, y) => lowerRight(x, y) && (y < 4 || y > 7),
  'ej',
);

/** 8. Clam: ridged shells meeting in a wavy dark lip. */
const CLAM = edge(
  ball([
    'mmmmrmmrmmmm',
    'mhhrmmmmrmmm',
    'mhrmmmmmmrmm',
    'mrmmmmmmmmrm',
    'rmmmmmmmmmmr',
    'mmdddmmmdddm',
    'dddddddddddd',
    'ddmmmdddmmmd',
    'mrmmrmmrmmrm',
    'mmrmmrrmmrmm',
    'mmmrmrrmrmmm',
    'mmmmrrrrmmmm',
  ]),
  's',
  (x, y) => lowerRight(x, y) && y > 7,
  'dr',
);

// ================================================================ UNCOMMON

/** 9. Geode: an amethyst geode cut open face-on (rock ring, crystal points, bright core), a straight cut through the middle. */
const GEODE = gen((x, y) => {
  if (x === 5) return 'd';
  const dx = x - 5.5;
  const dy = y - 5.5;
  const r = Math.sqrt(dx * dx + dy * dy);
  if (r > 4.1) return 'c';
  if (r > 2.9) return Math.cos(8 * Math.atan2(dy, dx)) > 0.1 ? 'p' : 'v';
  if (r > 1.7) return 'a';
  return r > 0.8 ? 'l' : 'w';
});

/** 10. Patchwork: four fabric patches, the main seam cross-stitched. */
const PATCH = ball([
  'AAAAAddBBBBB',
  'AAhAAxxBBBBB',
  'AAAAAddBBbBB',
  'AAAAAddBBBBB',
  'AAAAAxxBbBBB',
  'AAAAAddBBBBB',
  'kkxkkddkkxkk',
  'CCCCCddDDDDD',
  'CcCCCxxDDDDD',
  'CCCCCddDDDDD',
  'CCCcCddDDDDD',
  'CCCCCxxDDDDD',
]);

/** 11. Domino: an ivory-lilac tile standing up, two pips | three pips, the divider bar is the split line. */
const DOMINO = ball([
  'tttttddttttt',
  'tthttddtpptt',
  'thpptddtpptt',
  'ttpptddttttt',
  'tttttddttttt',
  'tttttddtppts',
  'tttttddtppts',
  'ttpptddtttts',
  'ttpptddtttss',
  'tttttddtppss',
  'tttttddtppss',
  'tttttddsssss',
]);

/** 12. Stained glass: a rose window, diagonal leads, a thick central lead line. */
const GLASS = edge(
  gen((x, y) => {
    if (x === 5 || x === 6) return 'd';
    const dx = x - 5.5;
    const dy = y - 5.5;
    if (Math.abs(Math.abs(dx) - Math.abs(dy)) < 0.6) return 'd';
    const left = dx < 0;
    if (Math.abs(dy) > Math.abs(dx)) return dy < 0 ? (left ? 'B' : 'A') : left ? 'A' : 'R';
    return left ? 'C' : 'B';
  }),
  'k',
  () => true,
  'd',
);

/** 13. Twins: two faces back to back, each looking outward. */
const TWINS = ball([
  'LLLLLddRRRRR',
  'LLLLLddRRRRR',
  'LLLLLddRRRRR',
  'LLLLLddRRRRR',
  'LwLwLddReReR',
  'LwLwLddReReR',
  'LLLLLddRRRRR',
  'LwLLwddeRReR',
  'LLwwLddReeRR',
  'LLLLLddRRRRR',
  'LLLLLddRRRRR',
  'LLLLLddRRRRR',
]);

// ==================================================================== RARE

/** 14. Chomper: a round critter with big eyes and a wide jaw (the split) that chomps. */
const CHOMP_TOP = ['vvvvvvvvvvvv', 'vhwwwvvwwwvv', 'vhwkwvvwkwvv', 'vvwwwvvwwwvv', 'vvvvvvvvvvvv'];
const CHOMP_OPEN = ball([...CHOMP_TOP, 'ddffddddffdd', 'dddfddddfddd', 'dddddddddddd', 'ddtttttttddd', 'vdddttttdddv', 'vvvvvvvsssss', 'vvvvvsssssss']);
const CHOMP_HALF = ball([...CHOMP_TOP, 'vvvvvvvvvvvv', 'ddffddddffdd', 'dddddddddddd', 'vddttttttddv', 'vvvvvvvvvsss', 'vvvvvvvsssss', 'vvvvvsssssss']);
const CHOMP_SHUT = ball([...CHOMP_TOP, 'vvvvvvvvvvvv', 'vvvvvvvvvvvv', 'dddddddddddd', 'dddfddddfddd', 'vvvvvvvvvsss', 'vvvvvvvsssss', 'vvvvvsssssss']);

/**
 * 15. Butterfly: two wings either side of a dark body (the split line). The waist between the
 * big pale-tipped upper wings and the magenta lower wings is cut out (12 see-through pixels),
 * so the outline itself is a butterfly; on the flap the pale tips turn to the dark underside.
 */
const wingRows = (left: readonly string[]): string[] => left.map((l) => l + 'kk' + [...l].reverse().join(''));
const WINGS_A = wingRows(['....b', '..bpu', '.bppu', '.bppu', 'bpuuu', '..buu', '..bbu', '..blu', '.blll', '.bpll', '..bll', '....b']);
const WINGS_B = wingRows(['....b', '..bsu', '.bspu', '.bspu', 'bsuuu', '..buu', '..bbu', '..blu', '.bsll', '.bsll', '..bsl', '....b']);
const WINGS_C = wingRows(['....b', '..bsu', '.bssu', '.bssu', 'bssuu', '..bsu', '..bbu', '..bsu', '.bssl', '.bssl', '..bsl', '....b']);

/** 16. Rune stone: vivid violet stone split by a glowing forked glyph (white-lilac core); the glow runs along it. */
const RUNE_UP = [[4, 4], [3, 3], [2, 2], [7, 4], [8, 3], [9, 2]];
const RUNE_DOWN = [[7, 8], [8, 9], [4, 8], [3, 9]];
function rune(f: number): string[] {
  return gen((x, y) => {
    if ((x === 5 || x === 6) && y >= 1 && y <= 10) {
      if (x === 6) return 'g';
      return Math.floor(y / 4) === f ? 'w' : 'c';
    }
    if (RUNE_UP.some(([a, b]) => a === x && b === y)) return f === 0 ? 'w' : 'c';
    if (RUNE_DOWN.some(([a, b]) => a === x && b === y)) return f === 2 ? 'w' : 'c';
    if ((x === 4 || x === 7) && y >= 1 && y <= 10) return 'k';
    if (x + y <= 4) return 'l';
    if (x + y >= 15) return 'm';
    return 's';
  });
}
const RUNE_A = rune(0);
const RUNE_B = rune(1);
const RUNE_C = rune(2);

/**
 * 17. Double spin: two big wheels (pale lilac face, small white hub, mid-lilac rim), each with a
 * violet notch on its rim turning the opposite way; a pale line runs the full height
 * of the gap, right next to the dark split line.
 */
const SPIN_NOTCH = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];
function spin(f: number): string[] {
  return gen((x, y) => {
    if (x === 5) return 'S';
    if (x === 6) return 'd';
    const left = x < 5;
    const dx = x - (left ? 2 : 9);
    const dy = y - 5.5;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < 1) return 'h';
    if (d < 1.9) return 'p';
    if (d < 2.9) {
      // Left disc turns clockwise, right disc anticlockwise, half a turn apart.
      const target = SPIN_NOTCH[left ? f : (6 - f) % 4]!;
      let diff = Math.abs(Math.atan2(dy, dx) - target);
      if (diff > Math.PI) diff = 2 * Math.PI - diff;
      return diff < 0.5 ? 'k' : 'o';
    }
    const isEdge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
    return isEdge ? 'r' : 'v';
  });
}
const SPIN_A = spin(0);
const SPIN_B = spin(1);
const SPIN_C = spin(2);
const SPIN_D = spin(3);

// ==================================================================== EPIC

/**
 * 18. Void rift: a deep violet void inside a lit violet portal rim (light top-left, shadow
 * bottom-right), torn by a bright white-lilac zig-zag with a lilac edge and a soft glow band.
 * Small branch cracks flicker off the tear and three plus-shaped stars twinkle in turn.
 */
const RIFT_X = [6, 6, 5, 5, 4, 4, 5, 5, 6, 6, 5, 5];
const RIFT_STARS: readonly (readonly [number, number])[] = [[2, 7], [8, 3], [9, 7]];
const RIFT_BRANCH: readonly (readonly (readonly [number, number])[])[] = [
  [[6, 4], [7, 4], [8, 5]],
  [[4, 9], [3, 9]],
  [[8, 8], [9, 9]],
];
function rift(f: number): string[] {
  return gen((x, y) => {
    const rx = RIFT_X[y]!;
    if (x === rx) return 'e';
    if (x === rx - 1 || x === rx + 1) return 'g';
    const isEdge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
    if (isEdge) return x + y <= 11 ? 'R' : 'r';
    if (RIFT_BRANCH[f]!.some(([bx, by]) => bx === x && by === y)) return 'g';
    for (let i = 0; i < RIFT_STARS.length; i++) {
      const [sx, sy] = RIFT_STARS[i]!;
      const bright = i === f;
      const m = Math.abs(x - sx) + Math.abs(y - sy);
      if (m === 0) return bright ? 'w' : 'p';
      if (m === 1) return bright ? 'p' : 'q';
    }
    return Math.abs(x - rx) === 2 ? 'n' : 'v';
  });
}
const RIFT_A = rift(0);
const RIFT_B = rift(1);
const RIFT_C = rift(2);

/** 19. Nebula: a spiral galaxy, two bright arms curling out of a white core; the arms are the two halves. */
function nebula(phase: number, stars: readonly (readonly [number, number])[]): string[] {
  return gen((x, y) => {
    const dx = x - 5.5;
    const dy = y - 5.5;
    const r = Math.sqrt(dx * dx + dy * dy);
    if (r < 1) return 'w';
    if (r < 1.9) return 'c';
    if (stars.some(([sx, sy]) => sx === x && sy === y)) return 'w';
    const a = Math.atan2(dy, dx);
    const v = Math.cos(2 * (a - r * 0.55) - phase * (Math.PI / 3));
    if (v > 0.6) return 'o';
    if (v > 0.1) return 'v';
    return 'p';
  });
}
const NEB_A = nebula(0, [[1, 4], [9, 9]]);
const NEB_B = nebula(1, [[2, 9], [9, 2]]);
const NEB_C = nebula(2, [[10, 6], [3, 1]]);

// =============================================================== LEGENDARY

/** 20. Twin star: two big four-point stars with white cores either side of a glowing seam, gold tips. */
const TWIN_PTS: Record<string, string> = {
  '0,2': 'y', '0,3': 'P', '0,4': 'P', '0,5': 'w', '0,6': 'w', '0,7': 'P', '0,8': 'P', '0,9': 'y',
  '-1,4': 'P', '1,4': 'P', '-1,7': 'P', '1,7': 'P',
  '-1,5': 'w', '1,5': 'w', '-1,6': 'w', '1,6': 'w',
  '-2,5': 'P', '2,5': 'P', '-2,6': 'P', '2,6': 'P',
};
function twinStar(f: number): string[] {
  return gen((x, y) => {
    if (x === 5 || x === 6) {
      const pulseY = (f * 3 + (x === 5 ? 1 : 7)) % 12;
      return y === pulseY ? 'e' : 'd';
    }
    const left = x < 5;
    const dx = x - (left ? 2 : 9);
    const p = TWIN_PTS[`${dx},${y}`];
    if (p) return p;
    // twinkle: diagonal sparkle pixels on alternate frames (opposite on each star)
    const tw = (f + (left ? 0 : 2)) % 4;
    if (Math.abs(dx) === 2 && (y === 3 || y === 8) && tw < 2) return 'y';
    if (Math.abs(dx) === 1 && (y === 3 || y === 8) && tw === 1) return 'P';
    const isEdge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
    if (isEdge) return 'M';
    return 'L';
  });
}
const TWIN = [twinStar(0), twinStar(1), twinStar(2), twinStar(3)];
const STAR5 = ['..a..', '.aba.', 'abbba', '.aba.', '..a..'];

// ================================================================== SKINS

export const SPLITTER_SKINS: readonly SkinDef[] = [
  // ---------------------------------------------------------------- common
  {
    id: 'splitter.plum',
    cls: 'splitter',
    rarity: 'common',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: PLUM,
      palette: { p: '#8a2aa8', b: '#a84cc4', h: '#d49ae6', d: '#2a0838', m: '#561870', r: '#62207e', k: '#3a1630' },
      lod: { fill: '#8a2aa8', rim: '#2a0838' },
      mini: { fill: '#a84cc4', rim: '#2a0838', trail: 'rgba(150,60,190,0.22)', trailCore: 'rgba(212,154,230,0.4)' },
    },
    trail: { kind: 'plain', colors: ['rgba(150,60,190,0.26)', 'rgba(212,154,230,0.42)'] },
  },
  {
    id: 'splitter.zipper',
    cls: 'splitter',
    rarity: 'common',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: ZIPPER,
      palette: { f: '#4a2890', h: '#6a44b0', s: '#38186e', k: '#2e1460', d: '#12052a', t: '#e8d8ff' },
      lod: { fill: '#4a2890', rim: '#12052a' },
      mini: { fill: '#6a44b0', rim: '#e8d8ff', trail: 'rgba(90,56,170,0.26)', trailCore: 'rgba(232,216,255,0.4)' },
    },
    trail: { kind: 'plain', colors: ['rgba(90,56,170,0.3)', 'rgba(232,216,255,0.42)'] },
  },
  {
    id: 'splitter.harlequin',
    cls: 'splitter',
    rarity: 'common',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: HARLEQUIN,
      palette: { L: '#6a2ab8', R: '#c09af8', d: '#1a0630' },
      lod: { fill: '#8e56d8', rim: '#1a0630' },
      mini: { fill: '#b080f4', rim: '#6a2ab8', trail: 'rgba(140,90,220,0.22)', trailCore: 'rgba(176,128,244,0.4)' },
    },
    trail: { kind: 'plain', colors: ['rgba(176,128,244,0.26)', 'rgba(106,42,184,0.5)'] },
  },
  {
    id: 'splitter.cracked-egg',
    cls: 'splitter',
    rarity: 'common',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: EGG,
      palette: { e: '#dccaf6', f: '#c8b0ee', n: '#ece0fc', h: '#f4ecff', s: '#a888dc', m: '#ae92e0', d: '#2a0a52' },
      lod: { fill: '#dccaf6', rim: '#2a0a52' },
      mini: { fill: '#dccaf6', rim: '#a888dc', trail: 'rgba(220,202,246,0.22)', trailCore: 'rgba(244,236,255,0.42)' },
    },
    trail: { kind: 'plain', colors: ['rgba(200,176,240,0.24)', 'rgba(244,236,255,0.42)'] },
  },
  {
    id: 'splitter.big-brain',
    cls: 'splitter',
    rarity: 'common',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: BRAIN,
      palette: { b: '#c47ae6', h: '#e4b8f6', f: '#8a3cb4', s: '#a85cd0', d: '#3a0c52' },
      lod: { fill: '#c47ae6', rim: '#3a0c52' },
      mini: { fill: '#c47ae6', rim: '#3a0c52', trail: 'rgba(196,122,230,0.22)', trailCore: 'rgba(228,184,246,0.4)' },
    },
    trail: { kind: 'plain', colors: ['rgba(196,122,230,0.26)', 'rgba(228,184,246,0.42)'] },
  },
  {
    id: 'splitter.beetle',
    cls: 'splitter',
    rarity: 'common',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: BEETLE,
      palette: { k: '#140830', l: '#b0a0ff', w: '#40249a', s: '#9a80ff', m: '#2c1870', d: '#0c0420' },
      lod: { fill: '#40249a', rim: '#9a80ff' },
      mini: { fill: '#5a3cc0', rim: '#9a80ff', trail: 'rgba(80,50,180,0.26)', trailCore: 'rgba(154,128,255,0.42)' },
    },
    trail: { kind: 'plain', colors: ['rgba(80,50,180,0.3)', 'rgba(154,128,255,0.42)'] },
  },
  {
    id: 'splitter.jam-cookie',
    cls: 'splitter',
    rarity: 'common',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: COOKIE,
      palette: { c: '#5e3498', h: '#7a50b4', o: '#3e1c70', e: '#1e0838', s: '#4c2680', j: '#d65ad6', g: '#f0a0f0' },
      lod: { fill: '#5e3498', rim: '#d65ad6' },
      mini: { fill: '#d65ad6', rim: '#1e0838', trail: 'rgba(200,80,200,0.24)', trailCore: 'rgba(240,160,240,0.42)' },
    },
    trail: { kind: 'plain', colors: ['rgba(110,60,170,0.3)', 'rgba(214,90,214,0.45)'] },
  },
  {
    id: 'splitter.clam',
    cls: 'splitter',
    rarity: 'common',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: CLAM,
      palette: { m: '#8e58c8', h: '#b88ae8', r: '#6a38a6', s: '#6f40aa', d: '#2a0a52' },
      lod: { fill: '#8e58c8', rim: '#2a0a52' },
      mini: { fill: '#a774dc', rim: '#2a0a52', trail: 'rgba(142,88,200,0.22)', trailCore: 'rgba(184,138,232,0.4)' },
    },
    trail: { kind: 'plain', colors: ['rgba(142,88,200,0.26)', 'rgba(184,138,232,0.42)'] },
  },

  // -------------------------------------------------------------- uncommon
  {
    id: 'splitter.geode',
    cls: 'splitter',
    rarity: 'uncommon',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: GEODE,
      palette: { c: '#4a1a72', v: '#7a40d8', a: '#a468ff', p: '#d8bcff', l: '#ead8ff', w: '#ffffff', d: '#1a0630' },
      outline: '#e0c8ff',
      lod: { fill: '#9a5cff', rim: '#4a1a6e' },
      mini: { fill: '#9a5cff', rim: '#4a1a6e', trail: 'rgba(154,92,255,0.22)', trailCore: 'rgba(210,178,255,0.42)' },
    },
    trail: { kind: 'twoTone', colors: ['rgba(154,92,255,0.34)', 'rgba(210,178,255,0.38)'], width: 0.8 },
  },
  {
    id: 'splitter.patchwork',
    cls: 'splitter',
    rarity: 'uncommon',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: PATCH,
      palette: {
        A: '#8048d0',
        B: '#b994f0',
        C: '#6030a8',
        D: '#a07ae0',
        h: '#a070f0',
        b: '#9a74dc',
        c: '#7a48c0',
        k: '#4a2088',
        d: '#24083e',
        x: '#e6d4ff',
      },
      outline: '#e6d4ff',
      lod: { fill: '#9a70e0', rim: '#24083e' },
      mini: { fill: '#b994f0', rim: '#6030a8', trail: 'rgba(185,148,240,0.22)', trailCore: 'rgba(230,212,255,0.4)' },
    },
    trail: { kind: 'dashed', colors: ['rgba(185,148,240,0.55)', 'rgba(96,48,168,0.5)'], width: 0.7 },
  },
  {
    id: 'splitter.domino',
    cls: 'splitter',
    rarity: 'uncommon',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: DOMINO,
      palette: { t: '#c8b0f4', h: '#e4d8fc', s: '#a488dc', p: '#2a0a52', d: '#2a0a52' },
      outline: '#ffffff',
      lod: { fill: '#c8b0f4', rim: '#2a0a52' },
      mini: { fill: '#c8b0f4', rim: '#2a0a52', trail: 'rgba(200,176,244,0.24)', trailCore: 'rgba(255,255,255,0.42)' },
    },
    trail: { kind: 'tapered', colors: ['rgba(200,176,244,0.42)', 'rgba(255,255,255,0.5)'], width: 0.8 },
  },
  {
    id: 'splitter.stained-glass',
    cls: 'splitter',
    rarity: 'uncommon',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: GLASS,
      palette: { A: '#8a4ae0', B: '#c4a0ff', C: '#5a24a8', R: '#c060e0', d: '#1e0a3a', k: '#3a1670' },
      outline: '#f0e0ff',
      lod: { fill: '#8a4ae0', rim: '#1e0a3a' },
      mini: { fill: '#b88cff', rim: '#1e0a3a', trail: 'rgba(138,74,224,0.22)', trailCore: 'rgba(184,140,255,0.42)' },
    },
    trail: { kind: 'twoTone', colors: ['rgba(138,74,224,0.36)', 'rgba(184,140,255,0.36)', 'rgba(240,224,255,0.45)'], width: 0.8 },
  },
  {
    id: 'splitter.twins',
    cls: 'splitter',
    rarity: 'uncommon',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: TWINS,
      palette: { L: '#7a40d8', R: '#c9a4ff', d: '#2a0a52', w: '#f0e6ff', e: '#2a0a52' },
      outline: '#e8d8ff',
      lod: { fill: '#a070ec', rim: '#2a0a52' },
      mini: { fill: '#c9a4ff', rim: '#5a22a8', trail: 'rgba(160,112,236,0.22)', trailCore: 'rgba(201,164,255,0.42)' },
    },
    trail: { kind: 'tapered', colors: ['rgba(122,64,216,0.4)', 'rgba(201,164,255,0.5)'], width: 0.8 },
  },

  // ------------------------------------------------------------------ rare
  {
    id: 'splitter.chomper',
    cls: 'splitter',
    rarity: 'rare',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: CHOMP_SHUT,
      palette: { v: '#9a5ae8', h: '#c49cff', s: '#7038c8', w: '#ffffff', k: '#1a0630', d: '#24083e', f: '#f4ecff', t: '#d058d0' },
      anim: { frames: [CHOMP_HALF, CHOMP_OPEN], fps: 7, pingPong: true },
      outline: '#d8c0ff',
      lod: { fill: '#9a5ae8', rim: '#24083e' },
      mini: { fill: '#b07cf0', rim: '#24083e', trail: 'rgba(154,90,232,0.24)', trailCore: 'rgba(208,88,208,0.42)' },
    },
    trail: { kind: 'dots', colors: ['rgba(176,124,240,0.6)', 'rgba(208,88,208,0.55)', 'rgba(244,236,255,0.65)'], count: 5, width: 0.6 },
    effects: {
      bounce: { shape: 'square', colors: ['#f4ecff', '#d058d0', '#b07cf0'], count: 5, speed: 5, size: 0.25, life: 0.35, gravity: 8 },
    },
  },
  {
    id: 'splitter.butterfly',
    cls: 'splitter',
    rarity: 'rare',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: WINGS_A,
      palette: { k: '#1e0840', b: '#4a1a9c', s: '#5e26b8', u: '#9a5cf6', p: '#e8d2ff', l: '#c84ee0' },
      anim: { frames: [WINGS_B, WINGS_C], fps: 8, pingPong: true },
      outline: '#ecd8ff',
      lod: { fill: '#9050f0', rim: '#1e0840' },
      mini: { fill: '#e0c4ff', rim: '#7a2cb8', trail: 'rgba(192,80,224,0.26)', trailCore: 'rgba(240,226,255,0.45)' },
    },
    trail: { kind: 'sparkle', colors: ['rgba(192,80,224,0.3)', 'rgba(255,255,255,0.8)', 'rgba(224,196,255,0.75)'], count: 5, width: 0.7, length: 1.2 },
    effects: {
      bounce: { shape: 'diamond', colors: ['#ffffff', '#e0c4ff', '#d070f0'], count: 7, speed: 6, size: 0.3, life: 0.4, gravity: 2 },
    },
  },
  {
    id: 'splitter.rune-stone',
    cls: 'splitter',
    rarity: 'rare',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: RUNE_A,
      palette: { s: '#7434dc', l: '#9a62f6', m: '#5420b0', k: '#2c0a6a', c: '#d6a8ff', w: '#ffffff', g: '#a860ff' },
      anim: { frames: [RUNE_B, RUNE_C], fps: 3 },
      outline: '#e6c4ff',
      lod: { fill: '#7434dc', rim: '#d6a8ff' },
      mini: { fill: '#d6a8ff', rim: '#5420b0', trail: 'rgba(160,96,240,0.26)', trailCore: 'rgba(230,196,255,0.45)' },
    },
    trail: { kind: 'dots', colors: ['rgba(255,255,255,0.65)', 'rgba(214,168,255,0.6)', 'rgba(168,96,255,0.55)'], count: 6, width: 0.6 },
    effects: {
      bounce: { shape: 'diamond', colors: ['#e6c4ff', '#b8a8de'], count: 5, speed: 5, size: 0.28, life: 0.4 },
    },
  },
  {
    id: 'splitter.double-spin',
    cls: 'splitter',
    rarity: 'rare',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: SPIN_A,
      palette: { v: '#8248e8', o: '#a878f8', p: '#d4b8ff', h: '#ffffff', k: '#6230c4', r: '#5a26b8', d: '#1e0840', S: '#f0e6ff' },
      anim: { frames: [SPIN_B, SPIN_C, SPIN_D], fps: 10 },
      outline: '#e0ccff',
      lod: { fill: '#a070f0', rim: '#1a0634' },
      mini: { fill: '#e0ccff', rim: '#4a1ca0', trail: 'rgba(196,156,255,0.24)', trailCore: 'rgba(240,230,255,0.42)' },
    },
    trail: { kind: 'ribbon', colors: ['rgba(196,156,255,0.5)', 'rgba(130,72,224,0.7)'], width: 0.5, wave: 2.5 },
    effects: {
      bounce: { shape: 'ring', colors: ['#e0ccff', '#ffffff'], count: 5, speed: 5, size: 0.3, life: 0.35 },
    },
  },

  // ------------------------------------------------------------------ epic
  {
    id: 'splitter.void-rift',
    cls: 'splitter',
    rarity: 'epic',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: RIFT_A,
      palette: { v: '#22093f', n: '#3e1474', q: '#40197c', R: '#b07cff', r: '#6a34c8', g: '#b47cff', e: '#f6ecff', w: '#ffffff', p: '#c8a0ff' },
      anim: { frames: [RIFT_B, RIFT_C], fps: 8 },
      outline: '#c89cff',
      glow: { color: 'rgba(176,104,255,0.55)', radius: 0.45, pulse: 1.6 },
      lod: { fill: '#2a0e52', rim: '#b47cff' },
      mini: { fill: '#f0dcff', rim: '#7a3ee8', trail: 'rgba(170,100,255,0.3)', trailCore: 'rgba(244,228,255,0.55)' },
    },
    trail: { kind: 'zigzag', colors: ['rgba(224,196,255,0.6)', 'rgba(150,80,255,0.25)'], width: 0.7, length: 1.2, wave: 3 },
    effects: {
      bounce: { shape: 'bolt', colors: ['#f4e4ff', '#b47cff', '#ffffff'], count: 9, speed: 6, size: 0.3, life: 0.35 },
      aura: { kind: 'flicker', colors: ['#f4e4ff', '#a860ff'], count: 7, size: 0.28, speed: 12 },
      ambient: { shape: 'spark', colors: ['#f4e4ff', '#b47cff', '#ffffff'], rate: 9, size: 0.28, speed: 0.6, life: 0.6, gravity: -1, spread: 0.4 },
      breakTint: { colors: ['#b47cff', '#f4e4ff'], count: 4, shape: 'diamond' },
    },
  },
  {
    id: 'splitter.nebula',
    cls: 'splitter',
    rarity: 'epic',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: NEB_A,
      palette: { p: '#2a1470', v: '#7a3ce0', o: '#d07cff', c: '#f6d0ff', w: '#ffffff' },
      anim: { frames: [NEB_B, NEB_C], fps: 5 },
      outline: '#e8c0ff',
      glow: { color: 'rgba(210,120,255,0.5)', radius: 0.45, pulse: 0.8 },
      lod: { fill: '#7a3ce0', rim: '#f6d0ff' },
      mini: { fill: '#d07cff', rim: '#2a1470', trail: 'rgba(208,124,255,0.28)', trailCore: 'rgba(246,208,255,0.5)' },
    },
    trail: { kind: 'glow', colors: ['rgba(122,60,224,0.16)', 'rgba(208,124,255,0.3)', 'rgba(255,236,255,0.6)'], width: 0.8, length: 1.2 },
    effects: {
      bounce: { shape: 'star', colors: ['#ffffff', '#f6d0ff', '#d07cff'], count: 9, speed: 6, size: 0.3, life: 0.4 },
      aura: { kind: 'halo', shape: 'star', colors: ['#f6d0ff', '#ffffff'], count: 5, size: 0.9, speed: 0.5, dot: 0.18 },
      ambient: { shape: 'star', colors: ['#ffffff', '#f6d0ff', '#d07cff'], rate: 8, size: 0.26, speed: 0.3, life: 0.9, spread: 0.5 },
      breakTint: { colors: ['#d07cff', '#ffffff'], count: 4, shape: 'star' },
    },
  },

  // ------------------------------------------------------------- legendary
  {
    id: 'splitter.twin-star',
    cls: 'splitter',
    rarity: 'legendary',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: TWIN[0]!,
      palette: { L: '#8a40f0', M: '#5a22c0', P: '#e0c4ff', w: '#ffffff', y: '#ffd86a', d: '#1a0634', e: '#ffe9a0' },
      anim: { frames: [TWIN[1]!, TWIN[2]!, TWIN[3]!], fps: 8 },
      outline: '#ffd36e',
      glow: { color: 'rgba(196,136,255,0.55)', radius: 0.5, pulse: 1.5 },
      lod: { fill: '#c89cff', rim: '#ffd36e' },
      mini: { fill: '#e0c4ff', rim: '#ffd36e', trail: 'rgba(190,130,255,0.3)', trailCore: 'rgba(255,236,170,0.55)' },
    },
    trail: { kind: 'doubleHelix', colors: ['rgba(154,80,255,0.6)', 'rgba(255,216,106,0.6)', 'rgba(255,255,255,0.45)'], width: 0.8, length: 1.3, wave: 3 },
    effects: {
      bounce: { shape: 'star', colors: ['#e2c8ff', '#ffffff', '#ffd86a'], count: 10, speed: 7, size: 0.3, life: 0.4 },
      aura: { kind: 'rays', color: 'rgba(210,170,255,0.35)', count: 8, size: 1.1, speed: 0.25 },
      ambient: { shape: 'spark', colors: ['#ffffff', '#e2c8ff', '#ffd86a'], rate: 9, size: 0.28, speed: 0.6, life: 0.7, gravity: -1, spread: 0.4 },
      breakTint: { colors: ['#e2c8ff', '#9a50ff'], count: 3, shape: 'star' },
      orbit: {
        sprites: [
          { rows: STAR5, palette: { a: '#9a50ff', b: '#f4eaff' } },
          { rows: STAR5, palette: { a: '#d8b8ff', b: '#ffffff' } },
        ],
        radius: 0.78,
        speed: 0.9,
        size: 0.24,
        tilt: 0.5,
        smear: true,
      },
      breakBurst: { shape: 'star', colors: ['#9a50ff', '#e2c8ff', '#ffffff', '#ffd86a'], count: 12, speed: 8, size: 0.3, life: 0.45, ring: true, flash: 'rgba(230,200,255,0.85)' },
      spawn: { kind: 'implode', colors: ['#e2c8ff', '#9a50ff', '#ffffff'], duration: 0.7, count: 16 },
    },
  },
];
