/**
 * Achievement skins (piece 4; docs/specs/skins.md §4 and D4). One per
 * achievement in ACHIEVEMENTS (src/config/skins.ts): exactly its
 * `rewardSkinId`, class and rarity, `source: 'achievement'` and
 * `achievement: '<achievement id>'`. They never come from boxes. Their looks
 * follow the ladder for their rarity, but each is a trophy: every feature of
 * its tier is used, with a touch more polish than a box skin of the same
 * rarity, and all of them share one trophy cue (`trophy()` below). Names and
 * flavour go in src/text/skins/achievements.ts.
 *
 * Grids are 12 × 12 ('.' = see-through), the circle template is in
 * examples.ts. Helpers below run once when the file loads, never in the loop.
 */
import { lodColors } from './body';
import { recolour, rot90 } from './grid';
import type { PixelGrid, SkinDef } from './types';

/**
 * The trophy cue every achievement skin shares, so a player can tell one at a
 * glance: a gold rim (the outline), a 1-px gold glint top right on every
 * frame ('Z'), and gold somewhere in the trail (set per skin). The tiny look
 * (lod) keeps the class colours, so a far-away ball never reads as Midas gold.
 */
const TROPHY_RIM = '#ffd86a';
const TROPHY_GOLD = '#ffcf40';
const TROPHY_GLINT = ['............', '........Z...', ...Array<string>(10).fill('............')];
function trophy(s: SkinDef): SkinDef {
  const b = s.body;
  if (b.kind !== 'pixels') return s;
  const mark = (g: PixelGrid): string[] => overlay(g, TROPHY_GLINT);
  // Tiny balls (under LOD_PX) show only fill + rim: keep the class colours there, not a gold dot.
  const own = lodColors({ ...b, outline: undefined });
  const lod = b.lod ?? { fill: own.fill, ...(own.rim !== null ? { rim: own.rim } : {}) };
  return {
    ...s,
    body: {
      ...b,
      rows: mark(b.rows),
      palette: { ...b.palette, Z: TROPHY_GOLD },
      ...(b.anim ? { anim: { ...b.anim, frames: b.anim.frames.map(mark) } } : {}),
      outline: TROPHY_RIM,
      lod,
    },
  };
}

/** Draws `layer` over `base` (the layer's '.' keeps the base pixel). */
function overlay(base: PixelGrid, layer: PixelGrid): string[] {
  return base.map((row, y) => [...row].map((ch, x) => (layer[y]![x] !== '.' ? layer[y]![x]! : ch)).join(''));
}

/** Puts a small plus-shaped glint ('w' centre, 'b' arms) on a grid; see-through pixels stay see-through. */
function withGlint(base: PixelGrid, gx: number, gy: number): string[] {
  const g = base.map((r) => [...r]);
  const put = (x: number, y: number, ch: string): void => {
    const row = g[y];
    if (row && row[x] !== undefined && row[x] !== '.') row[x] = ch;
  };
  put(gx - 1, gy, 'b');
  put(gx + 1, gy, 'b');
  put(gx, gy - 1, 'b');
  put(gx, gy + 1, 'b');
  put(gx, gy, 'w');
  return g.map((r) => r.join(''));
}

// ---------------------------------------------------------------- 1 · First Cracks (basic, uncommon)

/** Kintsugi: a porcelain-white ball whose hairline cracks are mended with gold. */
const FIRST_CRACKS: SkinDef = {
  id: 'basic.ach-first-cracks',
  cls: 'basic',
  rarity: 'uncommon',
  source: 'achievement',
  achievement: 'pixels_1k',
  body: {
    kind: 'pixels',
    rows: [
      '....hhww....',
      '..hhwwcwww..',
      '.hhwwwcwwww.',
      '.hwwwcCwwww.',
      'wwwwwcwwwwww',
      'wwwwcwccwwws',
      'wwwwcwwwCcss',
      'wwwcwwwwwwss',
      '.wwcwwwwwcs.',
      '.wwCwwwwcss.',
      '..wwwwwcss..',
      '....wsss....',
    ],
    palette: { w: '#f6f5f1', h: '#ffffff', c: '#d39a2a', C: '#ffd86a', s: '#dcdfe4' },
    outline: TROPHY_RIM,
  },
  // White chips and gold flakes.
  trail: { kind: 'dashed', colors: ['rgba(255,255,255,0.6)', 'rgba(255,214,100,0.6)'], width: 0.7, length: 1.2 },
};

// ---------------------------------------------------------------- 2 · Boing Boing (bouncy, uncommon)

/**
 * A green coiled spring seen from above: one coil winding out from the middle
 * (dark gap, a light top edge, the green body), with the Bouncy shine top left.
 */
function coil(): string[] {
  const pitch = 3;
  const rows: string[] = [];
  for (let y = 0; y < 12; y++) {
    let row = '';
    for (let x = 0; x < 12; x++) {
      const dx = x + 0.5 - 6;
      const dy = y + 0.5 - 6;
      let t = Math.atan2(dy, dx);
      if (t < 0) t += 2 * Math.PI;
      const v = (((Math.hypot(dx, dy) - (pitch * t) / (2 * Math.PI)) % pitch) + pitch) % pitch;
      row += v < 0.9 ? 'd' : v < 1.6 ? 'm' : 'g';
    }
    rows.push(row);
  }
  return overlay(rows, ['............', '...hh.......', '..h.........', ...Array<string>(9).fill('............')]);
}
const BOING: SkinDef = {
  id: 'bouncy.ach-boing',
  cls: 'bouncy',
  rarity: 'uncommon',
  source: 'achievement',
  achievement: 'bouncy_500',
  body: {
    kind: 'pixels',
    rows: coil(),
    palette: { g: '#52ff6e', d: '#147a2c', m: '#c4ffcc', h: '#eaffee' },
    outline: TROPHY_RIM,
  },
  trail: { kind: 'dashed', colors: ['rgba(110,255,135,0.6)', 'rgba(255,220,110,0.5)'], width: 0.7, length: 1.3 },
};

// ---------------------------------------------------------------- 3 · Not Today (basic, rare)

const BAND_AID_OPEN = [
  '....hhww....',
  '..hhwwwwbw..',
  '.hwwxwwwbww.',
  '.wwwwwbbpbb.',
  'wwwwwwwwbwww',
  'wwwwwwwwbwws',
  'wwwkwwkwwwws',
  'wwwkwwkwwxss',
  '.wwwwwwwwss.',
  '.wwwkkwwwss.',
  '..wxwwwwss..',
  '....wsss....',
];
/** Same face, winking. */
const BAND_AID_WINK = [
  '....hhww....',
  '..hhwwwwbw..',
  '.hwwxwwwbww.',
  '.wwwwwbbpbb.',
  'wwwwwwwwbwww',
  'wwwwwwwwbwws',
  'wwwkwwwwwwws',
  'wwwkwwkkwxss',
  '.wwwwwwwwss.',
  '.wwwkkwwwss.',
  '..wxwwwwss..',
  '....wsss....',
];
/** A scuffed white ball with a plaster cross and a determined face that winks. */
const BAND_AID: SkinDef = {
  id: 'basic.ach-band-aid',
  cls: 'basic',
  rarity: 'rare',
  source: 'achievement',
  achievement: 'first_fail',
  body: {
    kind: 'pixels',
    rows: BAND_AID_OPEN,
    palette: { w: '#f4f4f2', h: '#ffffff', s: '#d8dbe1', k: '#2e3240', b: '#f0c294', p: '#fbe4c8', x: '#b4b9c4' },
    anim: { frames: [BAND_AID_OPEN, BAND_AID_OPEN, BAND_AID_WINK], fps: 4 },
    outline: TROPHY_RIM,
  },
  trail: { kind: 'sparkle', colors: ['rgba(232,234,242,0.4)', 'rgba(255,255,255,0.55)', 'rgba(255,216,106,0.55)'], count: 5, width: 0.7, length: 1.3 },
  effects: {
    // Little "+" sparks: never give up.
    bounce: { shape: 'plus', colors: ['#ffffff', '#ffd2a8', '#ffd86a'], count: 7, speed: 6, size: 0.3, life: 0.4 },
  },
};

// ---------------------------------------------------------------- 4 · Slow Burn (burning, rare)

/** Dark heart: an ember just smouldering. A white-hot flame tip on top, a teardrop flame for a heart. */
const EMBER_DIM = [
  '....twwt....',
  '..yyottoyy..',
  '.yyyyooyyyy.',
  '.yoyyyeyyoy.',
  'yooooereoooy',
  'yoooerreoooo',
  'oooerrrreooo',
  'oooerrrreooo',
  '.oooerreoao.',
  '.ooooeeoooo.',
  '..ooooooyo..',
  '....oaoo....',
];
/** An orange ember with a dark-red teardrop flame for a heart that glows hotter and cools again, under a white-hot flame tip. */
const EMBER: SkinDef = {
  id: 'burning.ach-ember',
  cls: 'burning',
  rarity: 'rare',
  source: 'achievement',
  achievement: 'burning_1k',
  body: {
    kind: 'pixels',
    rows: recolour(EMBER_DIM, { r: 'q', w: 't' }),
    palette: { y: '#ffc21a', t: '#fff2a0', w: '#fffbe6', o: '#ff9420', e: '#ff6014', r: '#7a1408', q: '#c8300c', h: '#ffd27a', a: '#5a3424' },
    anim: { frames: [EMBER_DIM, recolour(EMBER_DIM, { r: 'q', w: 't' }), recolour(EMBER_DIM, { r: 'e', e: 'h' })], fps: 4 },
    lod: { fill: '#ff9420', rim: '#d9620a' },
    outline: TROPHY_RIM,
  },
  // Ash dots: ember, warm ash, cold ash.
  trail: { kind: 'dots', colors: ['rgba(255,138,26,0.55)', 'rgba(255,216,106,0.55)', 'rgba(106,86,80,0.55)'], count: 6, width: 0.7, length: 1.3 },
  effects: {
    bounce: { shape: 'ember', colors: ['#ffc21a', '#ff5a10', '#ffd86a'], count: 7, speed: 6, size: 0.28, life: 0.45, gravity: -6 },
  },
};

// ---------------------------------------------------------------- 5 · Boss Breaker (bouncy, epic)

const CROWN_A = [
  '....gccg....',
  '..gcgccgcg..',
  '.hgccjjccgg.',
  '.hgCCCCCCgg.',
  'gggggggggggg',
  'gmmggggggggd',
  'ggmmgggggggd',
  'gggggggggddd',
  '.ggggggggdd.',
  '.gggggggddd.',
  '..ggggdddd..',
  '....dddd....',
];
/** A green champion ball wearing a tiny gold crown with ruby jewels that glint. */
const CHAMPION: SkinDef = {
  id: 'bouncy.ach-champion',
  cls: 'bouncy',
  rarity: 'epic',
  source: 'achievement',
  achievement: 'first_boss',
  body: {
    kind: 'pixels',
    rows: CROWN_A,
    palette: { g: '#52ff6e', d: '#22a944', m: '#8dffa0', h: '#d0ffd8', c: '#ffd84a', C: '#e0961a', j: '#ff3a5a', k: '#ffa0b4', w: '#fffbe0' },
    anim: {
      frames: [recolour(CROWN_A, { j: 'k' }), overlay(CROWN_A, ['.....w......', '...w........', '............', '............', '............', '............', '............', '............', '............', '............', '............', '............'])],
      fps: 5,
    },
    outline: TROPHY_RIM,
    glow: { color: 'rgba(255,214,90,0.5)', radius: 0.5, pulse: 1 },
  },
  trail: { kind: 'glow', colors: ['rgba(82,255,110,0.22)', 'rgba(255,214,90,0.4)', 'rgba(255,250,220,0.6)'], width: 0.8, length: 1.5 },
  effects: {
    bounce: { shape: 'star', colors: ['#ffe28a', '#ffffff', '#52ff6e'], count: 12, speed: 7, size: 0.28, life: 0.45 },
    aura: { kind: 'rays', color: 'rgba(255,220,120,0.4)', count: 10, size: 1.2, speed: 0.2 },
    // Victory confetti.
    ambient: { shape: 'square', colors: ['#ffc83d', '#ff4a6a', '#5ab8ff', '#ffffff'], rate: 12, size: 0.16, speed: 1.2, life: 1.2, gravity: 3, spread: 0.5 },
    breakTint: { colors: ['#ffc83d', '#52ff6e', '#ff4a6a'], count: 4, shape: 'square' },
  },
};

// ---------------------------------------------------------------- 6 · Deep Core (drill, rare)

const BIT = [
  '....ssss....',
  '..ssssssss..',
  '.sswssssggl.',
  '.wsssssglsg.',
  'ssssssglsssm',
  'ssssmwglsssm',
  'sssslgmssssm',
  'sssslgssssmm',
  '.gslgssssmm.',
  '.lggssssmmm.',
  '..sssssmmm..',
  '....smmm....',
];
/** A drill bit seen head-on: two spiral flutes and a glint that spin round the tip. */
const DEEP_CORE: SkinDef = {
  id: 'drill.ach-deep-core',
  cls: 'drill',
  rarity: 'rare',
  source: 'achievement',
  achievement: 'drill_1k',
  body: {
    kind: 'pixels',
    rows: BIT,
    palette: { s: '#9aa6b8', l: '#c8d2e0', m: '#7a8698', g: '#353c4a', w: '#eef3fa' },
    anim: { frames: [rot90(BIT), rot90(rot90(BIT)), rot90(rot90(rot90(BIT)))], fps: 10 },
    outline: TROPHY_RIM,
  },
  // Rock dust.
  trail: { kind: 'dots', colors: ['rgba(154,138,120,0.55)', 'rgba(194,180,160,0.55)', 'rgba(255,216,106,0.55)'], count: 6, width: 0.7, length: 1.3 },
  effects: {
    bounce: { shape: 'square', colors: ['#b0a28e', '#eef3fa', '#ffd86a'], count: 8, speed: 6, size: 0.22, life: 0.4, gravity: 8 },
  },
};

// ---------------------------------------------------------------- 7 · Family Tree (splitter, rare)

const POD_SHUT = [
  '....fttf....',
  '..hhpknppp..',
  '.hhppknpppd.',
  '.hpppknpppd.',
  'hppppknpppdd',
  'hppppknpppdd',
  'pppppknpppdd',
  'pppppknpppdd',
  '.ppppknppdd.',
  '.ppppknpddd.',
  '..pppknddd..',
  '....pddd....',
];
const POD_SWELL = [
  '....fttf....',
  '..hhpknppp..',
  '.hhppknpppd.',
  '.hpppknpppd.',
  'hpppkssnppdd',
  'hpppkssnppdd',
  'ppppkssnppdd',
  'ppppkssnppdd',
  '.ppppknppdd.',
  '.ppppknpddd.',
  '..pppknddd..',
  '....pddd....',
];
const POD_OPEN = [
  '....fttf....',
  '..hhpknppp..',
  '.hhppknpppd.',
  '.hppkssnppd.',
  'hpppkssnppdd',
  'hppkswsnpddd',
  'pppkswsnppdd',
  'ppppkssnppdd',
  '.pppkssnpdd.',
  '.ppppknpddd.',
  '..pppknddd..',
  '....pddd....',
];
/** A purple seed pod with a sprout on top; its seam swells open to show the seeds, then closes. */
const FAMILY_TREE: SkinDef = {
  id: 'splitter.ach-family-tree',
  cls: 'splitter',
  rarity: 'rare',
  source: 'achievement',
  achievement: 'minis_500',
  body: {
    kind: 'pixels',
    rows: POD_SHUT,
    palette: { p: '#a35cff', d: '#6a2ec8', h: '#d2b0ff', k: '#2a0a52', n: '#4a1a8a', s: '#dcc0ff', w: '#f4ecff', f: '#5ad86a', t: '#3a8a40' },
    anim: { frames: [POD_SWELL, POD_OPEN], fps: 4, pingPong: true },
    outline: TROPHY_RIM,
    mini: { fill: '#c99aff', rim: '#6a2ec8', trail: 'rgba(201,154,255,0.22)', trailCore: 'rgba(142,232,154,0.38)' },
  },
  // Little leaves blowing behind it.
  trail: { kind: 'dots', colors: ['rgba(90,216,106,0.55)', 'rgba(185,138,255,0.55)', 'rgba(255,216,106,0.55)'], count: 6, width: 0.7, length: 1.3 },
  effects: {
    bounce: { shape: 'diamond', colors: ['#8ee89a', '#d2b0ff', '#ffd86a'], count: 7, speed: 6, size: 0.25, life: 0.45, gravity: 4 },
  },
};

// ---------------------------------------------------------------- 8 · Homing In (seeker, rare)

const RADAR = [
  '....cccc....',
  '..ccddddcc..',
  '.cddrrrrtsc.',
  '.cdrdddtsdc.',
  'cdrddddsdrdc',
  'cdrddkkddrdc',
  'cdrddkkddrdc',
  'cdrbdddddrdc',
  '.cdrddddrdc.',
  '.cddrrrrddc.',
  '..ccddddcc..',
  '....cccc....',
];
/** A radar screen: its eye is the centre, a bright sweep line turns round it and a blip shows up. */
const HOMING: SkinDef = {
  id: 'seeker.ach-homing',
  cls: 'seeker',
  rarity: 'rare',
  source: 'achievement',
  achievement: 'seeker_1k',
  body: {
    kind: 'pixels',
    rows: RADAR,
    palette: { c: '#36e0ff', d: '#0e6a80', r: '#28b4d4', s: '#d2faff', t: '#5ae8ff', k: '#06222a', b: '#eafffb' },
    anim: { frames: [rot90(RADAR), rot90(rot90(RADAR)), rot90(rot90(rot90(RADAR)))], fps: 8 },
    outline: TROPHY_RIM,
    lod: { fill: '#36e0ff', rim: '#0b5a6e' },
  },
  trail: { kind: 'dots', colors: ['rgba(54,224,255,0.55)', 'rgba(154,244,255,0.55)', 'rgba(255,216,106,0.55)'], count: 6, width: 0.7, length: 1.3 },
  effects: {
    // A ping on every bounce.
    bounce: { shape: 'ring', colors: ['#9af4ff', '#36e0ff', '#ffd86a'], count: 6, speed: 4, size: 0.32, life: 0.45 },
  },
};

// ---------------------------------------------------------------- 9 · Wrecking Crew (drill, epic)

/** Hazard band rows: diagonal yellow/black stripes, one pattern per step. */
const HZ = ['yKKyyKKyyKKy', 'KKyyKKyyKKyy', 'KyyKKyyKKyyK', 'yyKKyyKKyyKK'];
function wrecking(k: number): string[] {
  return [
    '....llll....',
    '..lwwlllll..',
    '.lwlllsssss.',
    '.llsssssssm.',
    'lssssssssmmm',
    HZ[k % 4]!,
    HZ[(k + 1) % 4]!,
    'sssssssssmmm',
    '.sssssssssm.',
    '.ssssssssmm.',
    '..sssssmmm..',
    '....smmm....',
  ];
}
/** Bright steel with a rolling yellow-and-black hazard band, welding sparks flickering on its rim and orange sparks on breaks. */
const WRECKING: SkinDef = {
  id: 'drill.ach-wrecking',
  cls: 'drill',
  rarity: 'epic',
  source: 'achievement',
  achievement: 'pixels_25k',
  body: {
    kind: 'pixels',
    rows: wrecking(0),
    palette: { s: '#aab8cc', l: '#d6e0ee', m: '#7e8ca2', w: '#ffffff', y: '#ffc21a', K: '#262c38' },
    anim: { frames: [wrecking(1), wrecking(2), wrecking(3)], fps: 8 },
    outline: TROPHY_RIM,
    glow: { color: 'rgba(210,228,255,0.5)', radius: 0.5, pulse: 1.5 },
  },
  trail: { kind: 'glow', colors: ['rgba(150,170,200,0.22)', 'rgba(210,222,240,0.4)', 'rgba(255,210,120,0.6)'], width: 0.8, length: 1.5 },
  effects: {
    bounce: { shape: 'spark', colors: ['#ffc21a', '#ffffff', '#ff9a2a'], count: 11, speed: 8, size: 0.25, life: 0.4, gravity: 12 },
    aura: { kind: 'flicker', colors: ['#ffb040', '#fff2a0', '#ffffff'], count: 7, size: 0.3, speed: 12 },
    ambient: { shape: 'spark', colors: ['#ffc21a', '#ffffff'], rate: 9, size: 0.22, speed: 2, life: 0.45, gravity: 10, spread: 0.5 },
    breakTint: { colors: ['#ff9a2a', '#ffc21a', '#fff2a0'], count: 4, shape: 'spark' },
  },
};

// ---------------------------------------------------------------- 10 · Gold Digger (midas, rare)

/** Lumpy nugget: bumps lit from the top left, a few notches in the outline. */
const NUGGET = [
  '....hhg.....',
  '..hhggdhhg..',
  '.hggggdhggd.',
  '.ggdggdgggd.',
  '.hhgddhhggdd',
  'hgggdhgggddd',
  'ggddhggggdd.',
  'gdhhggdhggdd',
  '.ghgggdhgdd.',
  '.gggddggddd.',
  '..gddggddd..',
  '.....ddd....',
];
/** A lumpy dark-gold nugget with a glint that slides across it. */
const NUGGET_SKIN: SkinDef = {
  id: 'midas.ach-nugget',
  cls: 'midas',
  rarity: 'rare',
  source: 'achievement',
  achievement: 'midas_500',
  body: {
    kind: 'pixels',
    rows: withGlint(NUGGET, 3, 3),
    palette: { g: '#b8780c', d: '#7a4a06', h: '#e0a830', b: '#f6d070', w: '#ffffff' },
    anim: { frames: [withGlint(NUGGET, 5, 5), withGlint(NUGGET, 7, 7), NUGGET], fps: 6 },
    outline: TROPHY_RIM,
    lod: { fill: '#b8780c', rim: '#e0a830' },
  },
  // Coins.
  trail: { kind: 'dots', colors: ['rgba(240,200,88,0.55)', 'rgba(255,216,106,0.55)', 'rgba(184,120,12,0.55)'], count: 6, width: 0.7, length: 1.3 },
  effects: {
    bounce: { shape: 'coin', colors: ['#f6d070', '#e0a830', '#fff2c0'], count: 7, speed: 6, size: 0.3, life: 0.45, gravity: 10 },
  },
};

// ---------------------------------------------------------------- 11 · Demolition Pro (explosive, rare)

const DYNAMITE = [
  '....rRyr....',
  '..RlrRfrRl..',
  '.rRlrRfrRlr.',
  '.rRlrRfrRlr.',
  'nNnNnNnNnNnN',
  'lrRlrRlrRlrR',
  'lrRlrRlrRlrR',
  'NnNnNnNnNnNn',
  '.rRlrRlrRlr.',
  '.rRlrRlrRlr.',
  '..RlrRlrRl..',
  '....rRlr....',
];
/** A bundle of red dynamite sticks tied with twine, a dark fuse running into it and a spark fizzing on its end. */
const DYNAMITE_SKIN: SkinDef = {
  id: 'explosive.ach-dynamite',
  cls: 'explosive',
  rarity: 'rare',
  source: 'achievement',
  achievement: 'bombs_500',
  body: {
    kind: 'pixels',
    rows: DYNAMITE,
    palette: { l: '#ff5a5a', r: '#d8282a', R: '#901216', n: '#d2aa78', N: '#9a7448', f: '#3a2a20', y: '#ffe060', w: '#ffffff' },
    anim: { frames: [overlay(DYNAMITE, ['.....yw.....', ...Array<string>(11).fill('............')]), recolour(DYNAMITE, { y: 'f' })], fps: 6 },
    lod: { fill: '#e03030', rim: '#8a1010' },
    outline: TROPHY_RIM,
  },
  // Smoke puffs.
  trail: { kind: 'dots', colors: ['rgba(160,160,160,0.55)', 'rgba(255,216,106,0.55)', 'rgba(106,106,106,0.55)'], count: 6, width: 0.7, length: 1.3 },
  effects: {
    bounce: { shape: 'spark', colors: ['#ffe060', '#ff8a2a', '#ffffff'], count: 8, speed: 7, size: 0.25, life: 0.4 },
  },
};

// ---------------------------------------------------------------- 12 · Supernova (explosive, epic)

const NOVA_DIM = [
  '....KKyK....',
  '..KKKKfKKK..',
  '.KKKKKdKKKK.',
  '.KKdKrdKdKK.',
  'KKKKrooqKKKK',
  'KKddoyyodKKK',
  'KKKdoyyoddKK',
  'KKKKqoorKKKK',
  '.KKdKdrKdKK.',
  '.KKKKdKKKKK.',
  '..KKKKKKKK..',
  '....KKKK....',
];
/** A black bomb shell split by glowing cracks round a red-hot core that flares white. */
const SUPERNOVA: SkinDef = {
  id: 'explosive.ach-supernova',
  cls: 'explosive',
  rarity: 'epic',
  source: 'achievement',
  achievement: 'explosive_1k',
  body: {
    kind: 'pixels',
    rows: NOVA_DIM,
    palette: { K: '#7a1018', d: '#c01a22', r: '#ff2a2a', q: '#e81c1c', o: '#ff6a3a', y: '#ffd060', w: '#fff6e0', f: '#ffd86a' },
    anim: {
      frames: [recolour(NOVA_DIM, { d: 'r', q: 'r' }), recolour(NOVA_DIM, { d: 'r', q: 'o', r: 'o', o: 'y', y: 'w' })],
      fps: 6,
      pingPong: true,
    },
    outline: TROPHY_RIM,
    glow: { color: 'rgba(255,90,40,0.55)', radius: 0.5, pulse: 2 },
    lod: { fill: '#ff3b22', rim: '#b01010' },
  },
  trail: { kind: 'embers', colors: ['rgba(255,60,40,0.4)', 'rgba(255,138,42,0.55)', 'rgba(255,216,106,0.55)'], width: 0.8, length: 1.5 },
  effects: {
    bounce: { shape: 'star', colors: ['#ffd060', '#ff6a3a', '#ffffff'], count: 11, speed: 8, size: 0.28, life: 0.45 },
    // Shock rings flaring off the core.
    aura: { kind: 'pulseRing', color: 'rgba(255,140,60,0.55)', size: 1.9, speed: 1.2, width: 0.1 },
    ambient: { shape: 'ember', colors: ['#ff6a3a', '#ffd060', '#ff2a2a'], rate: 10, size: 0.22, speed: 1.6, life: 0.7, gravity: -4, spread: 0.5 },
    breakTint: { colors: ['#ff6a3a', '#ffd060', '#ff2a2a'], count: 4, shape: 'ember' },
  },
};

// ---------------------------------------------------------------- 13 · Bullseye (seeker, epic)

/**
 * Lock-on reticle: a cyan ball (c, shade d), four white corner brackets (b)
 * `inset` pixels in from the rim, and a gold iris ring (g) round the Seeker's
 * dark pupil (k, glint w). Locked: the brackets close in and turn gold (G),
 * the iris flashes (I).
 */
const RETICLE_BASE = [
  '....cccc....',
  '..cccccccc..',
  '.cccccccccd.',
  '.cccccccccd.',
  'cccccggcccdd',
  'ccccgwkgccdd',
  'ccccgkkgccdd',
  'cccccggccddd',
  '.ccccccccdd.',
  '.cccccccddd.',
  '..ccccdddd..',
  '....dddd....',
];
function reticle(inset: number, b: string, iris: string): string[] {
  const g = RETICLE_BASE.map((r) => [...r]);
  const lo = 2 + inset;
  const hi = 9 - inset;
  const corners: readonly (readonly [number, number])[] = [
    [lo, lo], [lo + 1, lo], [lo, lo + 1],
    [hi, lo], [hi - 1, lo], [hi, lo + 1],
    [lo, hi], [lo + 1, hi], [lo, hi - 1],
    [hi, hi], [hi - 1, hi], [hi, hi - 1],
  ];
  for (const [x, y] of corners) g[y]![x] = b;
  return recolour(g.map((r) => r.join('')), { g: iris });
}
/** A cyan ball in a white lock-on reticle round a gold-ringed eye; the brackets snap shut and flash gold. */
const BULLSEYE: SkinDef = {
  id: 'seeker.ach-bullseye',
  cls: 'seeker',
  rarity: 'epic',
  source: 'achievement',
  achievement: 'crits_5k',
  body: {
    kind: 'pixels',
    rows: reticle(0, 'b', 'g'),
    palette: { c: '#36e0ff', d: '#1596b8', b: '#ffffff', G: '#ffd86a', g: '#ffc83d', I: '#fff2a8', k: '#06222a', w: '#ffffff' },
    anim: { frames: [reticle(1, 'b', 'g'), reticle(1, 'G', 'I')], fps: 4, pingPong: true },
    outline: TROPHY_RIM,
    glow: { color: 'rgba(54,224,255,0.55)', radius: 0.5, pulse: 1.5 },
    lod: { fill: '#36e0ff', rim: '#1596b8' },
  },
  trail: { kind: 'glow', colors: ['rgba(54,224,255,0.22)', 'rgba(120,236,255,0.4)', 'rgba(255,236,170,0.6)'], width: 0.8, length: 1.5 },
  effects: {
    bounce: { shape: 'ring', colors: ['#c8f8ff', '#36e0ff', '#ffd86a'], count: 9, speed: 7, size: 0.3, life: 0.4 },
    // Four crosshair marks circling like a lock-on reticle.
    aura: { kind: 'halo', shape: 'plus', colors: ['#ffffff', '#ffd86a'], count: 4, size: 0.9, speed: 0.5, dot: 0.24 },
    ambient: { shape: 'plus', colors: ['#c8f8ff', '#36e0ff', '#ffd86a'], rate: 7, size: 0.22, speed: 0.7, life: 0.8, spread: 0.7 },
    breakTint: { colors: ['#36e0ff', '#c8f8ff', '#ffd86a'], count: 4, shape: 'plus' },
  },
};

// ---------------------------------------------------------------- 14 · Heavyweight (heavy, epic)

const ANVIL_REST = [
  '....llii....',
  '..llliiiii..',
  '.lliiiiiiiD.',
  '.leeeeeeeeD.',
  'iaaaaaaaaaDD',
  'iiiiiaaAiDDD',
  'iiiiiaaAiDDD',
  'iiiaaaaaADDD',
  '.iaaaaaaAAD.',
  '.iiiiiiiDDD.',
  '..iiiiDDDD..',
  '....DDDD....',
];
/** The hammer lands: the anvil glows white-hot to orange, a spark jumps off. */
const ANVIL_CLANG = overlay(recolour(ANVIL_REST, { e: 'h', a: 'o', A: 'O' }), ['............', '.....y......', '......y.....', ...Array<string>(9).fill('............')]);
/** Cooling: dull red heat fading back to steel. */
const ANVIL_COOL = overlay(recolour(ANVIL_REST, { e: 'p', a: 'q' }), ['............', '.......y....', ...Array<string>(10).fill('............')]);
/** Dark iron stamped with a bright steel anvil that glows hot every time the hammer lands. */
const ANVIL: SkinDef = {
  id: 'heavy.ach-anvil',
  cls: 'heavy',
  rarity: 'epic',
  source: 'achievement',
  achievement: 'heavy_100',
  body: {
    kind: 'pixels',
    rows: ANVIL_REST,
    palette: { i: '#3e424c', l: '#50555f', D: '#24262c', a: '#c2c9d6', A: '#8a92a2', e: '#f4f7fb', h: '#fff4dc', o: '#ffa040', O: '#d0602a', p: '#ffd0a0', q: '#d89070', y: '#ffd86a' },
    anim: { frames: [ANVIL_REST, ANVIL_CLANG, ANVIL_COOL], fps: 5 },
    outline: TROPHY_RIM,
    glow: { color: 'rgba(255,200,140,0.5)', radius: 0.5, pulse: 1.25 },
    lod: { fill: '#3e424c', rim: '#c9cfdb' },
  },
  trail: { kind: 'glow', colors: ['rgba(201,207,219,0.2)', 'rgba(230,236,248,0.4)', 'rgba(255,220,150,0.6)'], width: 0.8, length: 1.5 },
  effects: {
    // Anvil sparks.
    bounce: { shape: 'spark', colors: ['#ffd8a0', '#ffb040', '#ffffff'], count: 12, speed: 8, size: 0.26, life: 0.4, gravity: 12 },
    aura: { kind: 'rays', color: 'rgba(255,230,190,0.35)', count: 8, size: 1.2, speed: 0.15 },
    // Forge sparks and iron dust.
    ambient: { shape: 'spark', colors: ['#ffd8a0', '#ffb040', '#c9cfdb'], rate: 7, size: 0.2, speed: 1, life: 0.6, gravity: 6, spread: 0.5 },
    breakTint: { colors: ['#c9cfdb', '#ffb040', '#ffd86a'], count: 4, shape: 'spark' },
  },
};

// ---------------------------------------------------------------- 15 · Collector (midas, epic)

const TREASURE = [
  '....hhgg....',
  '..hggggggd..',
  '.hggffffggd.',
  '.ggfggggfgd.',
  'ggfgDbBDgfgd',
  'ggfDbwbBDfdd',
  'ggfDBbBBDfdd',
  'ggfgDBBDgfdd',
  '.ggfggggfdd.',
  '.gggffffddd.',
  '..ggggdddd..',
  '....dddd....',
];
/** Dark gold engraved with a ring of filigree round a sapphire that catches the light. */
const TREASURE_SKIN: SkinDef = {
  id: 'midas.ach-treasure',
  cls: 'midas',
  rarity: 'epic',
  source: 'achievement',
  achievement: 'boxes_12',
  body: {
    kind: 'pixels',
    rows: TREASURE,
    palette: { g: '#b8780c', d: '#7a4a06', D: '#4a2a00', h: '#e0a830', f: '#d6981e', B: '#2a4ad8', b: '#6a9aff', w: '#ffffff' },
    anim: {
      frames: [
        overlay(recolour(TREASURE, { w: 'b' }), ['............', '............', '............', '............', '............', '............', '......w.....', '............', '............', '............', '.........w..', '............']),
        overlay(recolour(TREASURE, { w: 'b' }), ['....w.......', '............', '............', '............', '............', '............', '............', '............', '............', '............', '............', '............']),
      ],
      fps: 5,
    },
    outline: TROPHY_RIM,
    glow: { color: 'rgba(255,200,80,0.55)', radius: 0.5, pulse: 1.2 },
    lod: { fill: '#b8780c', rim: '#e0a830' },
  },
  // Gold dust.
  trail: { kind: 'pixelDust', colors: ['rgba(240,200,88,0.55)', 'rgba(224,168,48,0.55)', 'rgba(255,242,192,0.55)', 'rgba(106,154,255,0.55)'], count: 8, width: 0.8, length: 1.5 },
  effects: {
    bounce: { shape: 'diamond', colors: ['#6a9aff', '#ffffff', '#ffd86a'], count: 10, speed: 7, size: 0.25, life: 0.4 },
    // A few coins circling it.
    aura: { kind: 'halo', shape: 'coin', colors: ['#f0c858', '#e0a830'], count: 4, size: 0.9, speed: 0.4, dot: 0.26 },
    ambient: { shape: 'coin', colors: ['#f0c858', '#e0a830', '#ffe9a0'], rate: 6, size: 0.22, speed: 0.5, life: 1.2, gravity: 2, spread: 0.5 },
    breakTint: { colors: ['#f0c858', '#e0a830', '#ffe9a0'], count: 3, shape: 'coin' },
  },
};

// ---------------------------------------------------------------- 16 · Big Family (splitter, epic)

const CELL_A = [
  '....mmmm....',
  '..mmlmmlmm..',
  '.mllllllllm.',
  '.mlnllllllm.',
  'mlnNnqqllllm',
  'mllnlqqllllm',
  'mllllqqlnllm',
  'mllllqqnNnlm',
  '.mllllllnlm.',
  '.mllllllllm.',
  '..mmlmmlmm..',
  '....mmmm....',
];
const CELL_B = [
  '....m..m....',
  '..mmlmmlmm..',
  '.mlllmmlllm.',
  '.mnllkklllm.',
  'mnNnlkkllllm',
  'mlnllkkllllm',
  'mllllkkllnlm',
  'mllllkklnNnm',
  '.mlllmmllnm.',
  '.mlllmmlllm.',
  '..mmlmmlmm..',
  '....m..m....',
];
const CELL_C = [
  '....m..m....',
  '..mmm..mmm..',
  '.mLLm..mLLm.',
  '.mLLLmmLLLm.',
  'mnnLLkkLLLLm',
  'mnNLLkkLLLLm',
  'mLLLLkkLLNnm',
  'mLLLLkkLLnnm',
  '.mLLLmmLLLm.',
  '.mLLm..mLLm.',
  '..mmm..mmm..',
  '....m..m....',
];
/** A purple cell dividing: its two nuclei drift apart, the waist pinches in, a split line forms in the neck and the halves glow. */
const MITOSIS: SkinDef = {
  id: 'splitter.ach-mitosis',
  cls: 'splitter',
  rarity: 'epic',
  source: 'achievement',
  achievement: 'minis_2500',
  body: {
    kind: 'pixels',
    rows: CELL_A,
    palette: { m: '#7a3ae0', l: '#c99aff', L: '#dcc4ff', n: '#5a24a8', N: '#2a0a52', q: '#7a3ae0', k: '#2a0a52' },
    anim: { frames: [CELL_B, CELL_C], fps: 4, pingPong: true },
    outline: TROPHY_RIM,
    glow: { color: 'rgba(190,130,255,0.55)', radius: 0.5, pulse: 1 },
    lod: { fill: '#a35cff', rim: '#dcc4ff' },
    mini: { fill: '#c99aff', rim: '#7a3ae0', trail: 'rgba(201,154,255,0.22)', trailCore: 'rgba(220,196,255,0.4)' },
  },
  trail: { kind: 'bubbles', colors: ['rgba(220,196,255,0.6)', 'rgba(255,216,106,0.25)'], count: 6, wave: 2, width: 0.8, length: 1.5 },
  effects: {
    bounce: { shape: 'ring', colors: ['#dcc4ff', '#a35cff', '#ffd86a'], count: 9, speed: 6, size: 0.3, life: 0.45 },
    // Tiny organelles circling.
    aura: { kind: 'halo', shape: 'dot', colors: ['#dcc4ff', '#a35cff'], count: 6, size: 0.85, speed: 0.6, dot: 0.15 },
    ambient: { shape: 'ring', colors: ['#dcc4ff', '#c99aff'], rate: 6, size: 0.25, speed: 0.5, life: 1, gravity: -1.5, spread: 0.5 },
    breakTint: { colors: ['#c99aff', '#dcc4ff'], count: 3, shape: 'ring' },
  },
};

// ---------------------------------------------------------------- 17 · Wildfire (burning, legendary)

const PHOENIX_A = [
  '....rtrr....',
  '..rtrtyrtr..',
  '.rytyyyrtyr.',
  '.oyyyyyykyB.',
  'ooyyyyyyyyBb',
  'rrrrooyyyyyo',
  'rttrrrooyyyo',
  'rRrttrrooyoo',
  '.RRrrttrooo.',
  '.RRRrrrrroo.',
  '..RRRrrroo..',
  '....RRrr....',
];
/** The crest plumes flicker and the wing feathers ruffle. */
const PHOENIX_B = overlay(
  ['....trrt....', '..rrtytrrt..', '.rytyyytyyr.', ...PHOENIX_A.slice(3)],
  ['............', '............', '............', '............', '............', 'rrrooooyyyyo', 'rrttrrrooyyo', 'rRrrttrroyoo', '............', '............', '............', '............'],
);
const PHOENIX_C = ['....rrtr....', '..trryttrt..', '.rtyyytryyr.', ...PHOENIX_A.slice(3)];
const WING_L = ['..a..', '.aa..', '.aba.', 'abcba', '.bcb.'];
const WING_R = ['..a..', '..aa.', '.aba.', 'abcba', '.bcb.'];
const WING_PAL = { a: '#ff5a10', b: '#ffc21a', c: '#fff2a0' };
/** A firebird facing right: flickering flame plumes for a crest, an eye and a beak, a feathered wing, two wing-flames circling it. */
const PHOENIX: SkinDef = {
  id: 'burning.ach-phoenix',
  cls: 'burning',
  rarity: 'legendary',
  source: 'achievement',
  achievement: 'burning_10k',
  body: {
    kind: 'pixels',
    rows: PHOENIX_A,
    palette: { y: '#ffc21a', o: '#ff8a1a', t: '#fff2a0', r: '#ff5a10', R: '#d8300c', k: '#3a1008', b: '#ffe070', B: '#e0500c' },
    anim: { frames: [PHOENIX_B, PHOENIX_C], fps: 7 },
    outline: TROPHY_RIM,
    glow: { color: 'rgba(255,150,40,0.6)', radius: 0.6, pulse: 1.6 },
    lod: { fill: '#ffc21a', rim: '#ff7a00' },
  },
  // Fire gradient, hot at the front.
  trail: { kind: 'rainbow', colors: ['rgba(255,242,160,0.45)', 'rgba(255,210,58,0.45)', 'rgba(255,154,26,0.45)', 'rgba(255,90,16,0.45)', 'rgba(200,32,12,0.45)'], width: 0.9, length: 1.5 },
  effects: {
    bounce: { shape: 'drop', colors: ['#ffd23a', '#ff8a1a', '#fff2a0'], count: 10, speed: 7, size: 0.28, life: 0.4, gravity: -3 },
    aura: { kind: 'flicker', colors: ['#ffd23a', '#ff8a1a', '#fff2a0'], count: 7, size: 0.3, speed: 12 },
    ambient: { shape: 'ember', colors: ['#ffd23a', '#ff8a1a', '#ff5a10'], rate: 9, size: 0.22, speed: 1.2, life: 0.8, gravity: -5, spread: 0.5 },
    breakTint: { colors: ['#ff8a1a', '#ffd23a', '#ff5a10'], count: 3, shape: 'ember' },
    orbit: {
      sprites: [
        { rows: WING_L, palette: WING_PAL },
        { rows: WING_R, palette: WING_PAL },
      ],
      radius: 0.85,
      speed: 0.9,
      size: 0.32,
      tilt: 0.4,
      smear: true,
    },
    // A shower of feather-embers.
    breakBurst: { shape: 'ember', colors: ['#ffd23a', '#ff8a1a', '#ff5a10', '#fff2a0'], count: 14, speed: 8, size: 0.3, life: 0.5, gravity: -6, flash: 'rgba(255,200,90,0.8)' },
    // Rises out of a pillar of flame.
    spawn: { kind: 'pillar', colors: ['#ff8a1a', '#ffd23a', '#fff2a0'], duration: 0.8 },
  },
};

// ---------------------------------------------------------------- 18 · Boss Hunter (heavy, legendary)

/** Stone-iron plates split by seams, an Othala rune in the middle and four rune studs on the rim. */
const TITAN_A = [
  '....llii....',
  '..lliuuiii..',
  '.lviiiiiivD.',
  '.liiiuuiiiD.',
  'liiiuiiuiiDD',
  'uiiiiuuiiiDu',
  'uiiiuiiuiiDu',
  'liiuiiiiuiDD',
  '.iviiiiiivD.',
  '.viiiiiiiDv.',
  '..iiiuuiDD..',
  '....iDDD....',
];
const STONE_A = ['.aab.', 'aabbc', 'abbcc', 'bbccc', '.ccc.'];
const STONE_B = ['.aa..', 'aabb.', 'abubc', 'bbccc', '.cc..'];
const STONE_C = ['..ab.', '.abbc', 'abbcc', 'bbcc.', '.cc..'];
const STONE_PAL = { a: '#a8a296', b: '#7a756c', c: '#4e4a44' };
const RUNESTONE_PAL = { ...STONE_PAL, u: '#ffb040' };
/** Plated stone-iron split by lava seams, a molten rune that flares white-hot and cools, boulders circling it. */
const TITAN: SkinDef = {
  id: 'heavy.ach-titan',
  cls: 'heavy',
  rarity: 'legendary',
  source: 'achievement',
  achievement: 'bosses_10',
  body: {
    kind: 'pixels',
    rows: recolour(TITAN_A, { u: 'U' }),
    palette: { i: '#545760', l: '#6a6d76', D: '#30323a', v: '#ff6a1a', u: '#ffb040', U: '#d0761c', h: '#fff0c8' },
    anim: { frames: [TITAN_A, recolour(TITAN_A, { u: 'h', v: 'u' })], fps: 3, pingPong: true },
    outline: TROPHY_RIM,
    glow: { color: 'rgba(255,150,60,0.55)', radius: 0.6, pulse: 1 },
    lod: { fill: '#545760', rim: '#c9cfdb' },
  },
  // A blazing comet of rock and embers.
  trail: { kind: 'comet', colors: ['rgba(255,130,40,0.25)', 'rgba(255,170,90,0.5)', 'rgba(255,224,170,0.6)', 'rgba(255,176,64,0.55)'], width: 0.9, length: 1.5 },
  effects: {
    // Rubble.
    bounce: { shape: 'square', colors: ['#a8a296', '#ffb040', '#ffd8a0'], count: 12, speed: 7, size: 0.26, life: 0.45, gravity: 15 },
    aura: { kind: 'rays', color: 'rgba(255,190,110,0.38)', count: 8, size: 1.2, speed: 0.15 },
    ambient: { shape: 'ember', colors: ['#ffb040', '#ff6a1a', '#a8a296'], rate: 4, size: 0.2, speed: 0.8, life: 1, gravity: -3, spread: 0.5 },
    breakTint: { colors: ['#a8a296', '#ffb040', '#ff6a1a'], count: 4, shape: 'square' },
    orbit: {
      sprites: [
        { rows: STONE_A, palette: STONE_PAL },
        { rows: STONE_B, palette: RUNESTONE_PAL },
        { rows: STONE_C, palette: STONE_PAL },
      ],
      radius: 0.85,
      speed: 0.5,
      size: 0.32,
      tilt: 0.35,
    },
    // Boulders flying.
    breakBurst: { shape: 'square', colors: ['#a8a296', '#7a756c', '#ffb040', '#ff6a1a'], count: 12, speed: 8, size: 0.35, life: 0.55, gravity: 18, flash: 'rgba(255,210,150,0.8)' },
    // Ground slam: a shock ring.
    spawn: { kind: 'ring', colors: ['#ffd86a', '#ffb040'], duration: 0.6 },
  },
};

// ---------------------------------------------------------------- 19 · Masterpiece (basic, legendary)

const CANVAS = [
  '....hhww....',
  '..hhwwwwww..',
  '.hhwwwwwwww.',
  '.hwwwwwwwww.',
  'wwwwwwwwwwww',
  'wwwwwwwwwwws',
  'wwwwwwwwwwws',
  'wwwwwwwwwwss',
  '.wwwwwwwwss.',
  '.wwwwwwwsss.',
  '..wwwwwsss..',
  '....wsss....',
];
/** A round paint swirl, red at the centre curling out through the rainbow to pink. */
const SWIRL = [
  '............',
  '............',
  '............',
  '.....ygg....',
  '....y...g...',
  '....y.r..g..',
  '..m.o..r.b..',
  '..m..oo..b..',
  '...m....b...',
  '....mppp....',
  '............',
  '............',
];
const BRUSH = ['...cc', '..scc', '.ws..', 'ww...', 'w....'];
const DAB = ['.a.a.', 'aaaaa', '.aba.', 'aaaaa', '.a.a.'];
/** A white canvas ball with a rainbow paint swirl turning on it, a brush and paint dabs circling. */
const MASTERPIECE: SkinDef = {
  id: 'basic.ach-masterpiece',
  cls: 'basic',
  rarity: 'legendary',
  source: 'achievement',
  achievement: 'pixels_100k',
  body: {
    kind: 'pixels',
    rows: overlay(CANVAS, SWIRL),
    palette: { w: '#fbfaf6', h: '#ffffff', s: '#e2e4ea', r: '#ff4a5a', o: '#ff9a3a', y: '#ffd84a', g: '#4ad46a', b: '#4a9aff', p: '#a86aff', m: '#ff6ab0' },
    anim: { frames: [overlay(CANVAS, rot90(SWIRL)), overlay(CANVAS, rot90(rot90(SWIRL))), overlay(CANVAS, rot90(rot90(rot90(SWIRL))))], fps: 6 },
    // A gilded frame.
    outline: TROPHY_RIM,
    glow: { color: 'rgba(255,240,200,0.55)', radius: 0.6, pulse: 1.2 },
  },
  trail: { kind: 'rainbow', colors: ['rgba(255,74,90,0.45)', 'rgba(255,216,74,0.45)', 'rgba(74,212,106,0.45)', 'rgba(74,154,255,0.45)', 'rgba(168,106,255,0.45)'], width: 0.9, length: 1.5 },
  effects: {
    bounce: { shape: 'drop', colors: ['#ff4a5a', '#ffd84a', '#4a9aff', '#4ad46a'], count: 10, speed: 6, size: 0.28, life: 0.4, gravity: 8 },
    // A gilded ripple, like a frame catching the light.
    aura: { kind: 'pulseRing', color: 'rgba(255,226,150,0.45)', size: 1.9, speed: 0.8, width: 0.08 },
    // Paint drips.
    ambient: { shape: 'drop', colors: ['#ff4a5a', '#ffd84a', '#4a9aff', '#a86aff'], rate: 2, size: 0.2, speed: 0.4, life: 0.9, gravity: 6, spread: 0.5 },
    breakTint: { colors: ['#ff4a5a', '#ffd84a', '#4a9aff', '#4ad46a'], count: 3, shape: 'drop' },
    orbit: {
      sprites: [
        { rows: BRUSH, palette: { c: '#ff4a5a', s: '#d8dce4', w: '#b07a40' } },
        { rows: DAB, palette: { a: '#4a9aff', b: '#c8e0ff' } },
        { rows: DAB, palette: { a: '#ffd84a', b: '#fff4c8' } },
      ],
      radius: 0.85,
      speed: 0.6,
      size: 0.32,
      tilt: 0.5,
      smear: false,
    },
    // A ring of paint splats.
    breakBurst: { shape: 'drop', colors: ['#ff4a5a', '#ffd84a', '#4ad46a', '#4a9aff'], count: 12, speed: 8, size: 0.3, life: 0.5, gravity: 10, ring: true, flash: 'rgba(255,255,255,0.8)' },
    // Enters with a spiral brush stroke.
    spawn: { kind: 'spiral', colors: ['#ff4a5a', '#ffd84a', '#4a9aff', '#a86aff'], duration: 0.7, count: 12 },
  },
};

/** In ACHIEVEMENTS order (src/config/skins.ts). */
export const ACHIEVEMENT_SKINS: readonly SkinDef[] = [
  FIRST_CRACKS,
  BOING,
  BAND_AID,
  EMBER,
  CHAMPION,
  DEEP_CORE,
  FAMILY_TREE,
  HOMING,
  WRECKING,
  NUGGET_SKIN,
  DYNAMITE_SKIN,
  SUPERNOVA,
  BULLSEYE,
  ANVIL,
  TREASURE_SKIN,
  MITOSIS,
  PHOENIX,
  TITAN,
  MASTERPIECE,
].map(trophy);
