/**
 * Heavy box skins (content session for "heavy"; docs/specs/skins.md §1).
 *
 * Put this class's 20 box skins here: 8 common, 5 uncommon, 4 rare, 2 epic,
 * 1 legendary. Each is a plain SkinDef with `cls: 'heavy'`, `source: 'box'` and
 * an id 'heavy.<slug>'. Keep the heavy hue family and class mark (readability rule)
 * and climb the rarity ladder. Format, kinds and copyable examples:
 * src/skins/README.md and src/skins/examples.ts. Names and flavour text go in
 * src/text/skins/heavy.ts. Check with `npm run skins:check -- heavy` and look at
 * them in the skin lab (/bounce-breaker/skinlab.html?cls=heavy).
 */
import { recolour } from './grid';
import type { SkinDef } from './types';

// ---------------------------------------------------------------- helpers
// Run once when this file loads (never in the game loop).
//
// Every Heavy body is a 12 × 12 grey ball with a light rim (the class mark).
// Grids below are drawn on the circle template; `rim()` then paints the 32
// edge pixels: 'r' (lit, top-left) and 'q' (a dimmer light, bottom-right).
// Body values stay at lightness ≥ 0.2 almost everywhere (below that reads as
// Explosive's bomb black) and each skin has its own body value and `lod` fill,
// so they differ even as tiny dots.

const N = 12;

/** Pixel centre inside the ball's circle (same test as the engine). */
function inC(x: number, y: number): boolean {
  const dx = x + 0.5 - N / 2;
  const dy = y + 0.5 - N / 2;
  return dx * dx + dy * dy <= (N / 2) * (N / 2);
}

/** Inside the circle with a 4-neighbour outside it: the edge ring. */
function onEdge(x: number, y: number): boolean {
  if (!inC(x, y)) return false;
  return !inC(x + 1, y) || !inC(x - 1, y) || !inC(x, y + 1) || !inC(x, y - 1);
}

/** Paints the edge ring: lit on the top-left, `shade` on the bottom-right; characters in `keep` stay. */
function rim(g: readonly string[], lit = 'r', shade = 'q', keep = ''): string[] {
  return g.map((row, y) =>
    [...row]
      .map((ch, x) => {
        if (!onEdge(x, y) || keep.includes(ch)) return inC(x, y) ? ch : '.';
        const s = x + 0.5 - N / 2 + (y + 0.5 - N / 2);
        return s > 3 ? shade : lit;
      })
      .join(''),
  );
}

/** Builds a grid from a function of (x, y, dx, dy, r, angle); '.' outside the circle. */
function paint(fn: (x: number, y: number, dx: number, dy: number, r: number, a: number) => string): string[] {
  const out: string[] = [];
  for (let y = 0; y < N; y++) {
    let row = '';
    for (let x = 0; x < N; x++) {
      if (!inC(x, y)) {
        row += '.';
        continue;
      }
      const dx = x + 0.5 - N / 2;
      const dy = y + 0.5 - N / 2;
      row += fn(x, y, dx, dy, Math.sqrt(dx * dx + dy * dy), Math.atan2(dy, dx));
    }
    out.push(row);
  }
  return out;
}

/** The shared light rim colours (lit, shade). */
const RIM = { r: '#e6e3dc', q: '#aca8a1' };
const RIM_LOD = '#e6e3dc';

// ================================================================ COMMON

/** 1. Cast cannonball: a big specular highlight blob, a light casting seam. */
const CANNONBALL = rim([
  '....rrrr....',
  '..rrbbbbrr..',
  '.rbwhbbbbbr.',
  '.rbhhhbbbbr.',
  'rbbhhbbbbbbr',
  'rbbbbbbbbbmr',
  'rhhhhhhhhhmr',
  'rbbbbbbbbmmr',
  '.rbbbbbbmmr.',
  '.rbbbbmmmmr.',
  '..rrmmmmrr..',
  '....rrrr....',
]);

/** 2. Riveted plate: warm rusty iron, a ring of eight bright rivets round a hatch. */
const RIVETS = rim([
  '....rrrr....',
  '..rrbbbbrr..',
  '.rbbobbobbr.',
  '.rbbdbbdbbr.',
  'rbobccccbobr',
  'rbdbcddcbbdr',
  'rbbbcddcbbbr',
  'rbobccccbobr',
  '.rdbbbbbbdr.',
  '.rbbobbobbr.',
  '..rrdbbdrr..',
  '....rrrr....',
]);

/** 3. Granite boulder: light stone with chunky 2 × 2 light and dark speckles. */
const GRANITE = rim([
  '....rrrr....',
  '..rrbbllrr..',
  '.rbkkbbllbr.',
  '.rbkkbbbbbr.',
  'rbbbbbllbbbr',
  'rbllbbllbkkr',
  'rbllbbbbbkkr',
  'rbbbbkkbbbbr',
  '.rbbbkkbllr.',
  '.rbllbbbllr.',
  '..rrllbbrr..',
  '....rrrr....',
]);

/** 4. Bowling ball: dusky violet-grey, three finger holes, a light swirl. */
const BOWLING = rim([
  '....rrrr....',
  '..rrbbbbrr..',
  '.rbbbbkkbbr.',
  '.rbSbbkkbbr.',
  'rbSsbbbbkkbr',
  'rbSsbbbbkkbr',
  'rbSsbbkkbbbr',
  'rbbSsbkkbbbr',
  '.rbbSSsbbbr.',
  '.rbbbbSSsbr.',
  '..rrbbbbrr..',
  '....rrrr....',
]);

/** 5. Manhole cover: a bold ring, a 2-px cross of ribs and a centre boss in a dark frame. */
const MANHOLE = rim(
  paint((_x, _y, dx, dy, r) => {
    if (r < 1.6) return 'g';
    if (r > 4.4) return 'd';
    if (Math.abs(dx) < 1 || Math.abs(dy) < 1) return 'g';
    if (r > 2.9 && r < 3.7) return 'g';
    return 'b';
  }),
);

/** 6. Lump of coal: the darkest skin, faceted planes and three bright glints. */
const COAL = rim([
  '....rrrr....',
  '..rraaabrr..',
  '.raaaabbbbr.',
  '.raaagbbbbr.',
  'raaaacbbgbbr',
  'rccccccbbbbr',
  'rcccccccbbbr',
  'rcgcccbbbbgr',
  '.rccccbbbbr.',
  '.raaccbbbbr.',
  '..rraabbrr..',
  '....rrrr....',
]);

/** 7. Grumpy iron face: a thick V brow, bright narrow eyes, a flat mouth. */
const GRUMP = rim([
  '....rrrr....',
  '..rrbbbbrr..',
  '.rddbbbbddr.',
  '.rbddbbddbr.',
  'rbbbddddbbbr',
  'rbeeebbeeebr',
  'rbbbbbbbbbbr',
  'rbbbbbbbbbbr',
  '.rbbddddbbr.',
  '.rbbbbbbbbr.',
  '..rrbbbbrr..',
  '....rrrr....',
]);

/** 8. One-ton weight: a big embossed light "T" stamp on olive-grey iron. */
const TON = rim([
  '....rrrr....',
  '..rrbbbbrr..',
  '.rbbbbbbbbr.',
  '.rbeeeeeebr.',
  'rbbeeeeeedbr',
  'rbbbdeedddbr',
  'rbbbbeedbbbr',
  'rbbbbeedbbbr',
  '.rbbbeedbbr.',
  '.rbbbbddbbr.',
  '..rrbbbbrr..',
  '....rrrr....',
]);

// ============================================================== UNCOMMON

/** 9. Damascus steel: wavy folded bands. */
const DAMASCUS = rim(
  paint((x, y) => {
    const v = y + 2 * Math.sin(x * 0.5 + 0.5);
    const band = ((Math.floor(v / 2) % 4) + 4) % 4;
    return band === 0 ? 'a' : band === 2 ? 'c' : 'b';
  }),
);

/** 10. Chainmail: brick-laid 3 × 3 links with dark holes. */
const CHAINMAIL = rim(
  paint((x, y) => {
    const band = Math.floor(y / 3);
    const sx = (x + (band % 2) * 2) % 4;
    const sy = y % 3;
    if (sx === 3) return 'd';
    if (sy === 1 && sx === 1) return 'd';
    return sy === 0 ? 'h' : 'l';
  }),
);

/** 11. Knight's helm: a crest ridge, a dark visor slit, breathing holes. */
const KNIGHT = rim([
  '....rrrr....',
  '..rrbhhbrr..',
  '.rbbbhhbbbr.',
  '.rbbbhhbbbr.',
  'rbbbbhhbbbbr',
  'rkkkkkkkkkkr',
  'rmmmmmmmmmmr',
  'rmmmmmmmmmmr',
  '.rmkmkkmkmr.',
  '.rmmmmmmmmr.',
  '..rrmmmmrr..',
  '....rrrr....',
]);

/** 12. Vault door: green-grey safe steel, a dial with a pointer, four locking bolts. */
const VAULT = rim(
  paint((x, y, _dx, _dy, r) => {
    if ((x === 5 || x === 6) && (y === 1 || y === 10)) return 'o';
    if ((y === 5 || y === 6) && (x === 1 || x === 10)) return 'o';
    if ((x === 5 || x === 6) && y === 3) return 'w';
    if (r < 0.8) return 'k';
    if (r < 2.9) return 'm';
    if (r < 3.7) return 'd';
    return 'b';
  }),
);

/** 13. Mossy boulder: grey stone, a crack, small moss patches on top. */
const MOSSY = rim(
  [
    '....gGGg....',
    '..rgGgggrr..',
    '.rbggbbbgGr.',
    '.rbbbbbbggr.',
    'rbbbbkbbbbbr',
    'rbbbbkbbbbbr',
    'rbbbbbkbbbbr',
    'rbbbbbkkbbbr',
    '.rbbbbbbkbr.',
    '.rbbbbbbbbr.',
    '..rrbbbbrr..',
    '....rrrr....',
  ],
  'r',
  'q',
  'gG',
);

// ================================================================== RARE

/** Like `paint`, on an n × n grid (16 for the two skins that need finer detail). */
function paintN(n: number, fn: (dx: number, dy: number, r: number, a: number) => string): string[] {
  const out: string[] = [];
  const c = n / 2;
  for (let y = 0; y < n; y++) {
    let row = '';
    for (let x = 0; x < n; x++) {
      const dx = x + 0.5 - c;
      const dy = y + 0.5 - c;
      row += dx * dx + dy * dy <= c * c ? fn(dx, dy, Math.sqrt(dx * dx + dy * dy), Math.atan2(dy, dx)) : '.';
    }
    out.push(row);
  }
  return out;
}
const TAU = Math.PI * 2;
const wrap = (v: number, m: number): number => ((v % m) + m) % m;

/**
 * 14. Cog engine (16 × 16): a lighter iron gear disc with a brass ring hub and
 * a dark axle, 8 chunky teeth (brass and bright iron in turn) reaching out into
 * a dark recessed ring; the light rim is the outline. 4 frames, each turned
 * 22.5°: 90° per loop, so the alternating teeth line up and the spin reads.
 */
function cog(phase: number): string[] {
  return paintN(16, (_dx, _dy, r, a) => {
    if (r < 1) return 'k';
    if (r < 2.3) return 'h';
    if (r < 4.4) return 'g';
    if (r > 6.9) return 'b';
    const t = a - phase + TAU / 32;
    if (wrap(t, TAU / 8) < (TAU / 16) * 1.15) return wrap(Math.floor(t / (TAU / 8)), 2) === 0 ? 'a' : 't';
    return 'b';
  });
}
const COG_STEP = TAU / 16;

/** 15. Golem core: cracked stone, two amber eyes that blink. */
const GOLEM_OPEN = rim([
  '....rrrr....',
  '..rrbbkbrr..',
  '.rbbbbkbbbr.',
  '.rbbbkbbbbr.',
  'rbsssbbsssbr',
  'rbsaabbaasbr',
  'rbbbbbbbbbbr',
  'rbbkbbbbbbbr',
  '.rbbkbbbbbr.',
  '.rbbbkkbkbr.',
  '..rrbbbbkr..',
  '....rrrr....',
]);
const GOLEM_SHUT = recolour(GOLEM_OPEN, { a: 's' });

/** 16. Forge ingot: mid-grey iron with thin amber cracks that pulse to white-hot. */
const FORGE_A = rim([
  '....rrrr....',
  '..rrbbbbrr..',
  '.rbbbbbbbbr.',
  '.rbbbhbbbbr.',
  'rbbbbhbbbbbr',
  'rbbbbbhbbbbr',
  'rbbhhbhbbbbr',
  'rbbbbbbhhbmr',
  '.rbbbbbbbmr.',
  '.rbbbbbbmmr.',
  '..rrbmmmrr..',
  '....rrrr....',
]);
const FORGE_B = recolour(FORGE_A, { h: 'H' });
const FORGE_C = recolour(FORGE_A, { h: 'L' });

/** 17. Stone moon: three big craters with lit rims; a shadow sweeps a quarter, then half the disc. */
const MOON_CRATERS: readonly (readonly [number, number, number])[] = [
  [3.8, 3.8, 1.8],
  [8.0, 7.2, 2.1],
  [3.6, 8.8, 1.1],
];
const MOON_BASE = paint((x, y) => {
  for (const [cx, cy, cr] of MOON_CRATERS) {
    const ddx = x + 0.5 - cx;
    const ddy = y + 0.5 - cy;
    const d = Math.sqrt(ddx * ddx + ddy * ddy);
    if (d < cr) return ddx + ddy > 0.9 ? 'l' : 'c';
  }
  return 'b';
});
function moonPhase(edge: number): string[] {
  // Shadow on the left of a curved terminator at x = edge.
  const g = MOON_BASE.map((row, y) =>
    [...row]
      .map((ch, x) => {
        if (ch === '.') return ch;
        const dy = y + 0.5 - N / 2;
        const bend = (dy * dy) / 14;
        return x + 0.5 < edge - bend ? 's' : ch;
      })
      .join(''),
  );
  return rim(g);
}

// ================================================================== EPIC

/** 18. Storm hammer: a riveted hammer head (plate caps, dark seams), a lightning bolt running through it that flickers. */
const STORM_A = rim([
  '....rrrr....',
  '..rrpppprr..',
  '.rpoppywpor.',
  '.rdddywdddr.',
  'rbbbywbbbbbr',
  'rbbywwwybbbr',
  'rbbbbbwybbbr',
  'rbbbbwybbbbr',
  '.rddwyddddr.',
  '.rpoyppppor.',
  '..rrpppprr..',
  '....rrrr....',
]);
const STORM_B = rim([
  '....rrrr....',
  '..rrpppprr..',
  '.rpoppywpor.',
  '.rdddywdddr.',
  'rbybywbbbbbr',
  'rbbywwwybbbr',
  'rbbbbbwyybbr',
  'rbbbbwybbybr',
  '.rddwyddddr.',
  '.rpoyppppor.',
  '..rryppprr..',
  '....rrrr....',
]);
const STORM_C = recolour(STORM_A, { w: 'y', y: 'Y' });

/**
 * 19. Event horizon (16 × 16): a banded dark iron well with a violet-rimmed core
 * and a thin two-tone tilted accretion disc crossing it (the back half hidden behind the
 * core). A white-hot spot travels round the disc (a quarter turn per frame) and
 * the core flares on one frame.
 */
function horizon(phase: number, flare: boolean): string[] {
  const tilt = -0.42;
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  return paintN(16, (dx, dy, r) => {
    const u = dx * ct + dy * st;
    const v = -dx * st + dy * ct;
    const A = 6.1;
    const B = 2.1;
    const e = Math.sqrt((u / A) * (u / A) + (v / B) * (v / B));
    const core = r < 2.4;
    if (Math.abs(e - 1) < 0.24 && !(core && v < 0)) {
      const d = Math.abs(wrap(Math.atan2(v / B, u / A) - phase + Math.PI, TAU) - Math.PI);
      if (d < 0.45) return 'w';
      if (d < 1.0) return 'p';
      return e < 1 ? 'i' : 'v';
    }
    if (core) return flare && r < 1.5 ? 'f' : r > 1.9 ? 'u' : 'k';
    if (r > 6.4) return 'm';
    // Banded dark iron, the bands parallel to the disc.
    return wrap(Math.floor(v / 1.7), 2) === 0 ? 'd' : 'n';
  });
}

// ============================================================= LEGENDARY

/** 20. Worldbreaker: an iron meteor, crusted and pitted, its leading side molten; white-hot rim. */
const WORLD_A = rim(
  [
    '....rrrr....',
    '..rrccccrr..',
    '.rccbbbcbbr.',
    '.rcbbkbbbbr.',
    'rcbkkbbbobbr',
    'rbbbbbbobbbr',
    'rbbbbbbbbboq',
    'rbkbbbbbboyq',
    '.rbbbbbboywq',
    '.rbkbbboyyq.',
    '..rrbooyyq..',
    '....rqqq....',
  ],
  'r',
  'q',
  'oyw',
);
const WORLD_B = recolour(WORLD_A, { o: 'y', y: 'w' });
const WORLD_C = recolour(WORLD_A, { y: 'o' });
const ROCK = ['.aab.', 'aabbb', 'abobc', '.bbcc', '..cc.'];
const ROCK2 = ['.ab..', 'abbb.', 'bbocc', '.bcc.', '.....'];
const ROCK_PAL = { a: '#9a918a', b: '#5e5650', c: '#3e3835', o: '#ff9a3a' };

// ================================================================= SKINS

export const HEAVY_SKINS: readonly SkinDef[] = [
  // ------------------------------------------------------------ common
  {
    id: 'heavy.cannonball',
    cls: 'heavy',
    rarity: 'common',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: CANNONBALL,
      palette: { ...RIM, b: '#4c4a47', m: '#3d3b39', h: '#a09c94', w: '#f2efe8' },
      lod: { fill: '#4c4a47', rim: RIM_LOD },
    },
    trail: { kind: 'plain', colors: ['rgba(200,196,188,0.22)', 'rgba(226,222,214,0.4)'] },
  },
  {
    id: 'heavy.rivets',
    cls: 'heavy',
    rarity: 'common',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: RIVETS,
      palette: { ...RIM, b: '#5c5047', c: '#4a4039', o: '#f0e2cc', d: '#3a322d' },
      lod: { fill: '#5c5047', rim: RIM_LOD },
    },
    trail: { kind: 'plain', colors: ['rgba(214,196,176,0.24)', 'rgba(240,226,204,0.42)'] },
  },
  {
    id: 'heavy.granite',
    cls: 'heavy',
    rarity: 'common',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: GRANITE,
      palette: { ...RIM, b: '#6f6a63', l: '#b0a99f', k: '#3d3a36' },
      lod: { fill: '#6f6a63', rim: RIM_LOD },
    },
    trail: { kind: 'plain', colors: ['rgba(176,169,159,0.26)', 'rgba(214,208,198,0.42)'] },
  },
  {
    id: 'heavy.bowling',
    cls: 'heavy',
    rarity: 'common',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: BOWLING,
      palette: { ...RIM, b: '#3d3a48', k: '#1e1c24', s: '#5e5870', S: '#9c95b0' },
      lod: { fill: '#3d3a48', rim: RIM_LOD },
    },
    trail: { kind: 'plain', colors: ['rgba(170,162,196,0.24)', 'rgba(214,208,230,0.4)'] },
  },
  {
    id: 'heavy.manhole',
    cls: 'heavy',
    rarity: 'common',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: MANHOLE,
      palette: { ...RIM, b: '#3f3c38', g: '#77726a', d: '#34312e' },
      lod: { fill: '#55514b', rim: RIM_LOD },
    },
    trail: { kind: 'plain', colors: ['rgba(180,176,168,0.22)', 'rgba(214,210,202,0.38)'] },
  },
  {
    id: 'heavy.coal',
    cls: 'heavy',
    rarity: 'common',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: COAL,
      palette: { r: '#d8d6d2', q: '#a3a19d', a: '#4a474d', b: '#3b393e', c: '#333136', g: '#ffffff' },
      lod: { fill: '#343236', rim: '#d8d6d2' },
    },
    trail: { kind: 'plain', colors: ['rgba(90,88,94,0.4)', 'rgba(200,198,206,0.35)'] },
  },
  {
    id: 'heavy.grump',
    cls: 'heavy',
    rarity: 'common',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: GRUMP,
      palette: { ...RIM, b: '#5d5953', d: '#2a2826', e: '#fff4cc' },
      lod: { fill: '#5d5953', rim: RIM_LOD },
    },
    trail: { kind: 'plain', colors: ['rgba(200,196,188,0.22)', 'rgba(255,244,204,0.38)'] },
  },
  {
    id: 'heavy.ton',
    cls: 'heavy',
    rarity: 'common',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: TON,
      palette: { ...RIM, b: '#4b4d45', e: '#b4b0a4', d: '#33352f' },
      lod: { fill: '#4b4d45', rim: RIM_LOD },
    },
    trail: { kind: 'plain', colors: ['rgba(186,188,172,0.24)', 'rgba(226,226,212,0.42)'] },
  },
  // ---------------------------------------------------------- uncommon
  {
    id: 'heavy.damascus',
    cls: 'heavy',
    rarity: 'uncommon',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: DAMASCUS,
      palette: { ...RIM, a: '#383634', b: '#555250', c: '#7a766f' },
      outline: '#f4f1ea',
      lod: { fill: '#555250', rim: '#f4f1ea' },
    },
    trail: { kind: 'tapered', colors: ['rgba(150,146,140,0.3)', 'rgba(236,232,224,0.55)'], width: 1 },
  },
  {
    id: 'heavy.chainmail',
    cls: 'heavy',
    rarity: 'uncommon',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: CHAINMAIL,
      palette: { ...RIM, l: '#6a665f', h: '#8f8a81', d: '#363432' },
      outline: '#f0ede6',
      lod: { fill: '#615d57', rim: '#f0ede6' },
    },
    trail: { kind: 'dashed', colors: ['rgba(200,196,188,0.5)', 'rgba(120,116,110,0.3)'], width: 0.8 },
  },
  {
    id: 'heavy.knight',
    cls: 'heavy',
    rarity: 'uncommon',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: KNIGHT,
      palette: { ...RIM, b: '#67635c', h: '#9a958c', k: '#1c1c1c', m: '#524f4a' },
      outline: '#f4f1ea',
      lod: { fill: '#5c5953', rim: '#f4f1ea' },
    },
    trail: { kind: 'twoTone', colors: ['rgba(220,216,208,0.36)', 'rgba(120,116,110,0.4)'], width: 1 },
  },
  {
    id: 'heavy.vault',
    cls: 'heavy',
    rarity: 'uncommon',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: VAULT,
      palette: { ...RIM, b: '#414b43', d: '#343b35', m: '#7e8a7f', k: '#262b27', w: '#f4f1ea', o: '#d6d2c8' },
      outline: '#eef0ea',
      lod: { fill: '#414b43', rim: '#eef0ea' },
    },
    trail: { kind: 'twoTone', colors: ['rgba(201,206,196,0.34)', 'rgba(80,94,82,0.42)', 'rgba(240,240,232,0.4)'], width: 0.9 },
  },
  {
    id: 'heavy.mossy',
    cls: 'heavy',
    rarity: 'uncommon',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: MOSSY,
      palette: { ...RIM, b: '#58574f', k: '#363530', g: '#55803a', G: '#86b450' },
      outline: '#e2e6d8',
      lod: { fill: '#565a4a', rim: '#e2e6d8' },
    },
    trail: { kind: 'tapered', colors: ['rgba(150,148,140,0.3)', 'rgba(140,190,100,0.5)'], width: 1 },
  },
  // -------------------------------------------------------------- rare
  {
    id: 'heavy.cogwork',
    cls: 'heavy',
    rarity: 'rare',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: cog(0),
      palette: { g: '#56524c', b: '#3a3734', h: '#b8955a', k: '#2a2724', a: '#7c6849', t: '#6e6961' },
      anim: { frames: [cog(COG_STEP), cog(COG_STEP * 2), cog(COG_STEP * 3)], fps: 8 },
      outline: '#efe9dc',
      lod: { fill: '#3e3b37', rim: '#f6f2e8' },
    },
    trail: { kind: 'dots', colors: ['#bdb8ae', '#d4ad62'], count: 5, width: 0.5 },
    effects: {
      bounce: { shape: 'spark', colors: ['#ffffff', '#ffd27a', '#ffb44a'], count: 6, speed: 6, size: 0.22, life: 0.3, gravity: 8 },
    },
  },
  {
    id: 'heavy.golem',
    cls: 'heavy',
    rarity: 'rare',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: GOLEM_OPEN,
      palette: { ...RIM, b: '#5e5a53', k: '#38352f', s: '#45413b', a: '#ffb43a' },
      anim: { frames: [GOLEM_OPEN, GOLEM_OPEN, GOLEM_SHUT], fps: 4 },
      outline: '#ece6d8',
      lod: { fill: '#45413c', rim: '#f4f0e6' },
    },
    trail: { kind: 'dots', colors: ['#8a847c', '#5e5953', '#a8a199'], count: 4, width: 0.55 },
    effects: {
      bounce: { shape: 'square', colors: ['#8a847c', '#5e5953', '#b0a99f'], count: 6, speed: 5, size: 0.2, life: 0.4, gravity: 14 },
    },
  },
  {
    id: 'heavy.forge',
    cls: 'heavy',
    rarity: 'rare',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: FORGE_A,
      palette: { ...RIM, r: '#f0e6d6', b: '#5a5650', m: '#48453f', h: '#ffc44a', H: '#fff2b8', L: '#d89a30' },
      anim: { frames: [FORGE_B, FORGE_A, FORGE_C], fps: 5 },
      outline: '#fff4e0',
      lod: { fill: '#46433e', rim: '#fff8ec' },
    },
    trail: { kind: 'ribbon', colors: ['rgba(255,196,90,0.2)', 'rgba(255,236,180,0.4)'], wave: 3, width: 0.8 },
    effects: {
      bounce: { shape: 'ember', colors: ['#fff2b8', '#ffc44a', '#ffffff'], count: 6, speed: 5, size: 0.22, life: 0.45, gravity: -3 },
    },
  },
  {
    id: 'heavy.moon',
    cls: 'heavy',
    rarity: 'rare',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: moonPhase(-1),
      palette: { ...RIM, b: '#6c6862', c: '#4b4843', l: '#a39e95', s: '#363431' },
      anim: { frames: [moonPhase(3.4), moonPhase(6.2)], fps: 2, pingPong: true },
      outline: '#f6f4ec',
      lod: { fill: '#6c6862', rim: '#f6f4ec' },
    },
    trail: { kind: 'sparkle', colors: ['rgba(200,198,190,0.28)', '#ffffff', '#fff6d0'], count: 4 },
    effects: {
      bounce: { shape: 'dot', colors: ['#c8c4bb', '#8f8a83', '#ffffff'], count: 7, speed: 4, size: 0.2, life: 0.5, gravity: 2 },
    },
  },
  // -------------------------------------------------------------- epic
  {
    id: 'heavy.storm',
    cls: 'heavy',
    rarity: 'epic',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: STORM_A,
      palette: { ...RIM, r: '#f4f0dc', b: '#3c3b38', p: '#57544e', d: '#363431', o: '#d2cec4', y: '#ffe45c', w: '#ffffff', Y: '#9c8a3c' },
      anim: { frames: [STORM_C, STORM_B, STORM_C], fps: 9 },
      outline: '#fffbe6',
      glow: { color: 'rgba(255,236,140,0.5)', radius: 0.4, pulse: 3 },
      lod: { fill: '#383734', rim: '#fffdf2' },
    },
    trail: { kind: 'zigzag', colors: ['rgba(255,246,190,0.7)', 'rgba(255,220,90,0.2)'], wave: 5, width: 0.6, length: 1.3 },
    effects: {
      bounce: { shape: 'bolt', colors: ['#ffffff', '#ffe45c'], count: 7, speed: 6, size: 0.28, life: 0.34 },
      aura: { kind: 'flicker', colors: ['#fff6b0', '#ffffff', '#ffd84a'], count: 5, size: 0.22, speed: 12 },
      ambient: { shape: 'bolt', colors: ['#fff6b0', '#ffe45c', '#ffffff'], rate: 6, size: 0.24, speed: 0.9, life: 0.4, spread: 0.45 },
      breakTint: { colors: ['#fff6c0', '#ffe45c'], count: 3, shape: 'spark' },
    },
  },
  {
    id: 'heavy.horizon',
    cls: 'heavy',
    rarity: 'epic',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: horizon(0, false),
      palette: { m: '#3d3a44', d: '#34313a', n: '#403c48', k: '#2a2730', u: '#6a4fb0', v: '#8a66e8', i: '#b59cff', p: '#e0d2ff', w: '#ffffff', f: '#f0e6ff' },
      anim: { frames: [horizon(TAU / 4, false), horizon(TAU / 2, true), horizon((TAU * 3) / 4, false)], fps: 6 },
      outline: '#e8dcff',
      glow: { color: 'rgba(160,110,255,0.5)', radius: 0.4, pulse: 1.2 },
      lod: { fill: '#36343c', rim: '#d6c8ff' },
    },
    trail: { kind: 'glow', colors: ['rgba(140,100,230,0.14)', 'rgba(200,175,255,0.28)', 'rgba(255,250,255,0.55)'], width: 0.7, length: 1.4 },
    effects: {
      bounce: { shape: 'ring', colors: ['#ffffff', '#e8dcff', '#b89cff'], count: 7, speed: 4.5, size: 0.26, life: 0.4 },
      aura: { kind: 'pulseRing', color: 'rgba(190,160,255,0.5)', size: 1.9, speed: 0.9, width: 0.06 },
      ambient: { shape: 'diamond', colors: ['#d6c4ff', '#b89cff', '#ffffff'], rate: 6, size: 0.22, speed: 0.4, life: 0.9, spread: 0.55 },
      breakTint: { colors: ['#cdb8ff', '#8a8494'], count: 3, shape: 'diamond' },
    },
  },
  // --------------------------------------------------------- legendary
  {
    id: 'heavy.worldbreaker',
    cls: 'heavy',
    rarity: 'legendary',
    source: 'box',
    body: {
      kind: 'pixels',
      rows: WORLD_A,
      palette: { r: '#fff4d6', q: '#ffb468', b: '#433b37', c: '#5a504a', k: '#352e2b', o: '#ff7a1a', y: '#ffd24a', w: '#fff8e0' },
      anim: { frames: [WORLD_B, WORLD_A, WORLD_C], fps: 6 },
      outline: '#fff8e6',
      glow: { color: 'rgba(255,176,96,0.3)', radius: 0.45, pulse: 1.6 },
      lod: { fill: '#433b37', rim: '#fff4d6' },
    },
    trail: { kind: 'comet', colors: ['rgba(255,150,70,0.08)', 'rgba(255,200,110,0.3)', 'rgba(255,250,230,0.7)', '#ffd24a'], width: 0.8, length: 1.4 },
    effects: {
      bounce: { shape: 'square', colors: ['#ffd24a', '#ff7a1a', '#8a807a'], count: 8, speed: 6, size: 0.22, life: 0.38, gravity: 12 },
      aura: { kind: 'rays', color: 'rgba(255,206,120,0.34)', count: 8, size: 1.1, speed: 0.3 },
      ambient: { shape: 'ember', colors: ['#ffd24a', '#ff8a2a', '#fff4d6'], rate: 3, size: 0.2, speed: 0.6, life: 0.5, gravity: -1.2, spread: 0.4 },
      breakTint: { colors: ['#ffb468', '#6a605a'], count: 3, shape: 'square' },
      orbit: {
        sprites: [
          { rows: ROCK, palette: ROCK_PAL },
          { rows: ROCK2, palette: ROCK_PAL },
          { rows: ROCK, palette: ROCK_PAL },
        ],
        radius: 0.85,
        speed: 0.6,
        size: 0.26,
        tilt: 0.5,
        smear: true,
      },
      breakBurst: { shape: 'square', colors: ['#8a807a', '#ff8a2a', '#ffd24a'], count: 12, speed: 8, size: 0.24, life: 0.45, gravity: 10, ring: true, flash: 'rgba(255,210,140,0.8)' },
      spawn: { kind: 'pillar', colors: ['#fff4d6', '#ff8a2a'], duration: 0.6, count: 14 },
    },
  },
];
