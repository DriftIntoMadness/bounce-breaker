/**
 * Achievement skins (piece 4; docs/specs/skins.md §4 and D4). One per
 * achievement in ACHIEVEMENTS (src/config/skins.ts): exactly its
 * `rewardSkinId`, class and rarity, `source: 'achievement'` and
 * `achievement: '<achievement id>'`. They never come from boxes. Their looks
 * follow the ladder for their rarity, but each is a trophy: every feature of
 * its tier is used, with a touch more polish than a box skin of the same
 * rarity. Names and flavour go in src/text/skins/achievements.ts.
 *
 * Grids are 12 × 12 ('.' = see-through), the circle template is in
 * examples.ts. Helpers below run once when the file loads, never in the loop.
 */
import { recolour, rot90 } from './grid';
import type { PixelGrid, SkinDef } from './types';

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

/** Porcelain-white ball with a hairline crack running down it and a small branch. */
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
      '.hwwwcwwwww.',
      'wwwwwcwwwwww',
      'wwwwcwccwwws',
      'wwwwcwwwccss',
      'wwwcwwwwwwss',
      '.wwcwwwwwcs.',
      '.wwwwwwwcss.',
      '..wwwwwcss..',
      '....wsss....',
    ],
    palette: { w: '#f4f4f2', h: '#ffffff', c: '#959ba7', s: '#d8dbe1' },
    outline: '#ffffff',
  },
  // White chips flaking off behind it.
  trail: { kind: 'dashed', colors: ['rgba(255,255,255,0.6)', 'rgba(190,196,208,0.3)'], width: 0.8 },
};

// ---------------------------------------------------------------- 2 · Boing Boing (bouncy, uncommon)

/**
 * A green coiled spring: thin zig-zag coils (highlight, body, body, dark gap),
 * every coil bent into a chevron, with the Bouncy shine top left.
 */
function coil(): string[] {
  const rows: string[] = [];
  for (let y = 0; y < 12; y++) {
    let row = '';
    for (let x = 0; x < 12; x++) {
      const o = x < 6 ? Math.floor(x / 3) : Math.floor((11 - x) / 3);
      row += 'mggd'[(y + o) % 4];
    }
    rows.push(row);
  }
  return overlay(rows, ['............', '............', '..hh........', '..h.........', ...Array<string>(8).fill('............')]);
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
    palette: { g: '#52ff6e', d: '#147a2c', m: '#b4ffc0', h: '#e2ffe8' },
    outline: '#c8ffd2',
  },
  trail: { kind: 'dashed', colors: ['rgba(110,255,135,0.55)', 'rgba(200,255,210,0.35)'], width: 0.9, length: 1.1 },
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
    outline: '#fff4e2',
  },
  trail: { kind: 'sparkle', colors: ['rgba(232,234,242,0.35)', '#ffffff', '#ffd2a8'], count: 4 },
  effects: {
    // Little "+" sparks: never give up.
    bounce: { shape: 'plus', colors: ['#ffffff', '#ffd2a8'], count: 5, speed: 5, size: 0.3, life: 0.35 },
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
  'oooerrrreooa',
  'ooaerrrreooo',
  '.oooerreoao.',
  '.aoooeeoooo.',
  '..ooooooao..',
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
    rows: EMBER_DIM,
    palette: { y: '#ffc21a', t: '#fff2a0', w: '#fffbe6', o: '#ff8a1a', e: '#ff5a10', r: '#7a1408', q: '#c8300c', h: '#ffd27a', a: '#4a2a1e' },
    anim: { frames: [recolour(EMBER_DIM, { r: 'q', w: 't' }), recolour(EMBER_DIM, { r: 'e', e: 'h' })], fps: 4, pingPong: true },
    outline: '#ffe08a',
  },
  // Ash dots: ember, warm ash, cold ash.
  trail: { kind: 'dots', colors: ['#ff8a1a', '#8a6a5e', '#4a3e3a'], count: 6 },
  effects: {
    bounce: { shape: 'ember', colors: ['#ffc21a', '#ff5a10'], count: 5, speed: 5, size: 0.28, life: 0.45, gravity: -6 },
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
    outline: '#d0ffd8',
    glow: { color: 'rgba(255,214,90,0.45)', radius: 0.6, pulse: 1 },
  },
  trail: { kind: 'glow', colors: ['rgba(82,255,110,0.18)', 'rgba(255,214,90,0.32)', 'rgba(240,255,220,0.7)'] },
  effects: {
    bounce: { shape: 'star', colors: ['#ffe28a', '#ffffff'], count: 6, speed: 6, size: 0.28, life: 0.4 },
    aura: { kind: 'rays', color: 'rgba(255,220,120,0.35)', count: 8, size: 1.4, speed: 0.2 },
    // Victory confetti.
    ambient: { shape: 'square', colors: ['#ffc83d', '#ff4a6a', '#5ab8ff', '#ffffff'], rate: 5, size: 0.16, speed: 1, life: 1.2, gravity: 3, spread: 0.5 },
    breakTint: { colors: ['#ffc83d', '#52ff6e', '#ff4a6a'], count: 3, shape: 'square' },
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
    outline: '#eef3fa',
  },
  // Rock dust.
  trail: { kind: 'dots', colors: ['#9a8a78', '#c2b4a0', '#6e6256'], count: 6 },
  effects: {
    bounce: { shape: 'square', colors: ['#b0a28e', '#eef3fa'], count: 6, speed: 5, size: 0.22, life: 0.4, gravity: 8 },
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
    outline: '#d2b0ff',
    mini: { fill: '#c99aff', rim: '#6a2ec8', trail: 'rgba(201,154,255,0.22)', trailCore: 'rgba(142,232,154,0.38)' },
  },
  // Little leaves blowing behind it.
  trail: { kind: 'dots', colors: ['#5ad86a', '#b98aff', '#8ee89a'], count: 6 },
  effects: {
    bounce: { shape: 'diamond', colors: ['#8ee89a', '#d2b0ff'], count: 5, speed: 5, size: 0.25, life: 0.45, gravity: 4 },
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
    outline: '#9af4ff',
    lod: { fill: '#36e0ff', rim: '#0b5a6e' },
  },
  trail: { kind: 'dots', colors: ['#36e0ff', '#9af4ff'], count: 5 },
  effects: {
    // A ping on every bounce.
    bounce: { shape: 'ring', colors: ['#9af4ff', '#36e0ff'], count: 4, speed: 3, size: 0.4, life: 0.4 },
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
    HZ[(k + 2) % 4]!,
    '.sssssssssm.',
    '.ssssssssmm.',
    '..sssssmmm..',
    '....smmm....',
  ];
}
/** Steel with a rolling yellow-and-black hazard band, a welding-spark flicker and orange sparks on breaks. */
const WRECKING: SkinDef = {
  id: 'drill.ach-wrecking',
  cls: 'drill',
  rarity: 'epic',
  source: 'achievement',
  achievement: 'pixels_25k',
  body: {
    kind: 'pixels',
    rows: wrecking(0),
    palette: { s: '#9aa6b8', l: '#c8d2e0', m: '#6e7a8c', w: '#ffffff', y: '#ffc21a', K: '#1e2228' },
    anim: { frames: [wrecking(1), wrecking(2), wrecking(3)], fps: 8 },
    outline: '#eef3fa',
    glow: { color: 'rgba(200,220,255,0.4)', radius: 0.5, pulse: 1.5 },
  },
  trail: { kind: 'glow', colors: ['rgba(150,170,200,0.2)', 'rgba(200,215,235,0.35)', 'rgba(255,200,120,0.6)'] },
  effects: {
    bounce: { shape: 'spark', colors: ['#ffc21a', '#ffffff'], count: 7, speed: 7, size: 0.25, life: 0.35, gravity: 12 },
    aura: { kind: 'flicker', colors: ['#ffb040', '#fff2a0', '#ffffff'], count: 5, size: 0.3, speed: 12 },
    ambient: { shape: 'spark', colors: ['#ffc21a', '#ffffff'], rate: 5, size: 0.22, speed: 2, life: 0.4, gravity: 10, spread: 0.5 },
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
    outline: '#e0a830',
    lod: { fill: '#b8780c', rim: '#e0a830' },
  },
  // Coins.
  trail: { kind: 'dots', colors: ['#f0c858', '#e0a830', '#b8780c'], count: 6 },
  effects: {
    bounce: { shape: 'coin', colors: ['#f6d070', '#e0a830'], count: 4, speed: 5, size: 0.3, life: 0.45, gravity: 10 },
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
    outline: '#ff8a7a',
  },
  // Smoke puffs.
  trail: { kind: 'dots', colors: ['#9a9a9a', '#6a6a6a', '#c0c0c0'], count: 5 },
  effects: {
    bounce: { shape: 'spark', colors: ['#ffe060', '#ff8a2a'], count: 5, speed: 6, size: 0.25, life: 0.35 },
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
    palette: { K: '#2a1216', d: '#7a0e12', r: '#ff2a2a', q: '#d81c1c', o: '#ff6a3a', y: '#ffd060', w: '#fff6e0', f: '#c8a070' },
    anim: {
      frames: [recolour(NOVA_DIM, { d: 'r', q: 'r' }), recolour(NOVA_DIM, { d: 'r', q: 'o', r: 'o', o: 'y', y: 'w' })],
      fps: 6,
      pingPong: true,
    },
    outline: '#ff5a4a',
    glow: { color: 'rgba(255,90,40,0.5)', radius: 0.7, pulse: 2 },
  },
  trail: { kind: 'embers', colors: ['rgba(255,60,40,0.35)', '#ff8a2a', '#ffd060'] },
  effects: {
    bounce: { shape: 'star', colors: ['#ffd060', '#ff6a3a'], count: 7, speed: 7, size: 0.28, life: 0.4 },
    // Shock rings flaring off the core.
    aura: { kind: 'pulseRing', color: 'rgba(255,140,60,0.5)', size: 2, speed: 1.2, width: 0.08 },
    ambient: { shape: 'ember', colors: ['#ff6a3a', '#ffd060', '#ff2a2a'], rate: 6, size: 0.22, speed: 1.5, life: 0.7, gravity: -4, spread: 0.5 },
    breakTint: { colors: ['#ff6a3a', '#ffd060', '#ff2a2a'], count: 4, shape: 'ember' },
  },
};

// ---------------------------------------------------------------- 13 · Bullseye (seeker, epic)

/**
 * Target round the Seeker eye: cyan rim (e), a white ring (L), a cyan inner
 * ring (a) round the dark pupil (k, glint g), deep teal (d) between, and dark
 * crosshair ticks (t) at north, east, south and west.
 */
const TARGET = [
  '....eeee....',
  '..eedttdee..',
  '.eddLLLLdde.',
  '.edLddddLde.',
  'edLddaaddLde',
  'etLdagkadLte',
  'etLdakkadLte',
  'edLddaaddLde',
  '.edLddddLde.',
  '.eddLLLLdde.',
  '..eedttdee..',
  '....eeee....',
];
/** Lock-on pulse: the inner ring flashes white, then the rim too. */
const bullseye = (map: Record<string, string>): string[] => recolour(TARGET, map);
/** A high-contrast cyan-and-white target with crosshair ticks round the Seeker eye; it flashes on lock-on. */
const BULLSEYE: SkinDef = {
  id: 'seeker.ach-bullseye',
  cls: 'seeker',
  rarity: 'epic',
  source: 'achievement',
  achievement: 'crits_5k',
  body: {
    kind: 'pixels',
    rows: bullseye({}),
    palette: { k: '#06222a', g: '#ffffff', a: '#36e0ff', e: '#36e0ff', L: '#e4fdff', d: '#0b5468', t: '#06222a' },
    anim: { frames: [bullseye({ a: 'L' }), bullseye({ a: 'L', e: 'L' })], fps: 5, pingPong: true },
    outline: '#c8f8ff',
    glow: { color: 'rgba(54,224,255,0.5)', radius: 0.6, pulse: 1.5 },
    lod: { fill: '#36e0ff', rim: '#0b6a82' },
  },
  trail: { kind: 'glow', colors: ['rgba(54,224,255,0.18)', 'rgba(120,236,255,0.35)', 'rgba(230,252,255,0.7)'] },
  effects: {
    bounce: { shape: 'ring', colors: ['#c8f8ff', '#36e0ff'], count: 5, speed: 6, size: 0.3, life: 0.35 },
    // Four crosshair marks circling like a lock-on reticle.
    aura: { kind: 'halo', shape: 'plus', colors: ['#c8f8ff', '#36e0ff'], count: 4, size: 1.1, speed: 0.5, dot: 0.22 },
    ambient: { shape: 'plus', colors: ['#c8f8ff', '#36e0ff'], rate: 4, size: 0.22, speed: 0.6, life: 0.8, spread: 0.7 },
    breakTint: { colors: ['#36e0ff', '#c8f8ff'], count: 3, shape: 'plus' },
  },
};

// ---------------------------------------------------------------- 14 · Heavyweight (heavy, epic)

const ANVIL_REST = [
  '....llii....',
  '..lllliiii..',
  '.lliiiiiiiD.',
  '.leeeeeeeeD.',
  'iaaaaaaaaaDD',
  'iiiiiaaaiDDD',
  'iiiiiaaaiDDD',
  'iiiaaaaaaDDD',
  '.iaaaaaaaaD.',
  '.iiiiiiiDDD.',
  '..iiiiDDDD..',
  '....DDDD....',
];
/** The hammer lands: the anvil's face flashes hot and a spark jumps off. */
const ANVIL_CLANG = overlay(recolour(ANVIL_REST, { e: 'h' }), ['............', '.....y......', '......y.....', ...Array<string>(9).fill('............')]);
const ANVIL_COOL = overlay(ANVIL_REST, ['............', '.......o....', ...Array<string>(10).fill('............')]);
/** Dark iron stamped with an anvil; now and then the face rings hot under an unseen hammer. */
const ANVIL: SkinDef = {
  id: 'heavy.ach-anvil',
  cls: 'heavy',
  rarity: 'epic',
  source: 'achievement',
  achievement: 'heavy_100',
  body: {
    kind: 'pixels',
    rows: ANVIL_REST,
    palette: { i: '#454a56', l: '#565c6a', D: '#2a2d34', a: '#7c8394', e: '#b4bccb', h: '#ffd8a0', y: '#ffb040', o: '#c86a20' },
    anim: { frames: [ANVIL_REST, ANVIL_CLANG, ANVIL_COOL], fps: 5 },
    outline: '#e0e6f0',
    glow: { color: 'rgba(210,220,240,0.42)', radius: 0.5, pulse: 0.8 },
  },
  trail: { kind: 'glow', colors: ['rgba(201,207,219,0.15)', 'rgba(201,207,219,0.3)', 'rgba(240,244,250,0.55)'] },
  effects: {
    // Anvil sparks.
    bounce: { shape: 'spark', colors: ['#ffd8a0', '#ffb040'], count: 6, speed: 6, size: 0.25, life: 0.35, gravity: 10 },
    aura: { kind: 'pulseRing', color: 'rgba(220,228,240,0.35)', size: 1.6, speed: 0.6, width: 0.1 },
    // Iron dust drifting down.
    ambient: { shape: 'square', colors: ['#9aa2b2', '#c9cfdb', '#6a7080'], rate: 4, size: 0.15, speed: 0.3, life: 1.2, gravity: 2, spread: 0.5 },
    breakTint: { colors: ['#9aa2b2', '#e0e6f0', '#ffb040'], count: 3, shape: 'spark' },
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
    outline: '#e0a830',
    glow: { color: 'rgba(255,200,80,0.45)', radius: 0.6, pulse: 1.2 },
    lod: { fill: '#b8780c', rim: '#e0a830' },
  },
  // Gold dust.
  trail: { kind: 'pixelDust', colors: ['#f0c858', '#e0a830', '#fff2c0'], count: 6 },
  effects: {
    bounce: { shape: 'diamond', colors: ['#6a9aff', '#ffffff'], count: 5, speed: 6, size: 0.25, life: 0.35 },
    // A few coins circling it.
    aura: { kind: 'halo', shape: 'coin', colors: ['#f0c858', '#e0a830'], count: 3, size: 1, speed: 0.4, dot: 0.25 },
    ambient: { shape: 'coin', colors: ['#f0c858', '#e0a830', '#ffe9a0'], rate: 3, size: 0.22, speed: 0.5, life: 1.2, gravity: 2, spread: 0.5 },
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
    outline: '#dcc4ff',
    glow: { color: 'rgba(190,130,255,0.5)', radius: 0.6, pulse: 1 },
    lod: { fill: '#a35cff', rim: '#dcc4ff' },
    mini: { fill: '#c99aff', rim: '#7a3ae0', trail: 'rgba(201,154,255,0.22)', trailCore: 'rgba(220,196,255,0.4)' },
  },
  trail: { kind: 'bubbles', colors: ['rgba(220,196,255,0.7)', 'rgba(163,92,255,0.2)'], count: 5, wave: 2 },
  effects: {
    bounce: { shape: 'ring', colors: ['#dcc4ff', '#a35cff'], count: 5, speed: 5, size: 0.3, life: 0.4 },
    // Tiny organelles circling.
    aura: { kind: 'halo', shape: 'dot', colors: ['#dcc4ff', '#a35cff'], count: 6, size: 0.85, speed: 0.6, dot: 0.15 },
    ambient: { shape: 'ring', colors: ['#dcc4ff', '#c99aff'], rate: 3, size: 0.25, speed: 0.5, life: 1, gravity: -1.5, spread: 0.5 },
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
    outline: '#fff2a0',
    glow: { color: 'rgba(255,150,40,0.55)', radius: 0.8, pulse: 1.6 },
    lod: { fill: '#ffc21a', rim: '#ff7a00' },
  },
  // Fire gradient, hot at the front.
  trail: { kind: 'rainbow', colors: ['#fff2a0', '#ffd23a', '#ff9a1a', '#ff5a10', '#c8200c'], width: 1, length: 1.4 },
  effects: {
    bounce: { shape: 'drop', colors: ['#ffd23a', '#ff8a1a'], count: 7, speed: 7, size: 0.28, life: 0.4, gravity: -3 },
    aura: { kind: 'flicker', colors: ['#ffd23a', '#ff8a1a', '#fff2a0'], count: 7, size: 0.35, speed: 12 },
    ambient: { shape: 'ember', colors: ['#ffd23a', '#ff8a1a', '#ff5a10'], rate: 7, size: 0.22, speed: 1.2, life: 0.8, gravity: -5, spread: 0.5 },
    breakTint: { colors: ['#ff8a1a', '#ffd23a', '#ff5a10'], count: 3, shape: 'ember' },
    orbit: {
      sprites: [
        { rows: WING_L, palette: WING_PAL },
        { rows: WING_R, palette: WING_PAL },
      ],
      radius: 0.95,
      speed: 0.9,
      size: 0.45,
      tilt: 0.4,
      smear: true,
    },
    // A shower of feather-embers.
    breakBurst: { shape: 'ember', colors: ['#ffd23a', '#ff8a1a', '#ff5a10', '#fff2a0'], count: 12, speed: 8, size: 0.3, life: 0.5, gravity: -6, flash: 'rgba(255,200,90,0.8)' },
    // Rises out of a pillar of flame.
    spawn: { kind: 'pillar', colors: ['#ff8a1a', '#ffd23a', '#fff2a0'], duration: 0.8 },
  },
};

// ---------------------------------------------------------------- 18 · Boss Hunter (heavy, legendary)

/** Stone-iron plates split by seams, an Othala rune in the middle and four rune studs on the rim. */
const TITAN_A = [
  '....llii....',
  '..lliuuiii..',
  '.lsiiiiiisD.',
  '.liiiuuiiiD.',
  'liiiuiiuiiDD',
  'uiiiiuuiiiDu',
  'uiiiuiiuiiDu',
  'liiuiiiiuiDD',
  '.isiiiiiisD.',
  '.siiiiiiiDs.',
  '..iiiuuiDD..',
  '....iDDD....',
];
const STONE_A = ['.aab.', 'aabbc', 'abbcc', 'bbccc', '.ccc.'];
const STONE_B = ['.aa..', 'aabb.', 'abubc', 'bbccc', '.cc..'];
const STONE_C = ['..ab.', '.abbc', 'abbcc', 'bbcc.', '.cc..'];
const STONE_PAL = { a: '#a8a296', b: '#7a756c', c: '#4e4a44' };
const RUNESTONE_PAL = { ...STONE_PAL, u: '#ffb040' };
/** Plated stone-iron with a molten rune that smoulders, flares white-hot and cools; stones circle it. */
const TITAN: SkinDef = {
  id: 'heavy.ach-titan',
  cls: 'heavy',
  rarity: 'legendary',
  source: 'achievement',
  achievement: 'bosses_10',
  body: {
    kind: 'pixels',
    rows: recolour(TITAN_A, { u: 'U' }),
    palette: { i: '#4a4d54', l: '#5e6168', D: '#2c2e33', s: '#24262b', u: '#ffb040', U: '#b8661c', h: '#ffe6b0' },
    anim: { frames: [TITAN_A, recolour(TITAN_A, { u: 'h' })], fps: 3, pingPong: true },
    outline: '#e4e2dc',
    glow: { color: 'rgba(255,170,80,0.42)', radius: 0.7, pulse: 1 },
    lod: { fill: '#4a4d54', rim: '#e4e2dc' },
  },
  // Heavy ghost copies: the momentum of a titan.
  trail: { kind: 'afterimage', colors: ['rgba(230,220,200,0.3)'], count: 4, length: 1.2 },
  effects: {
    // Rubble.
    bounce: { shape: 'square', colors: ['#a8a296', '#ffd8a0'], count: 8, speed: 6, size: 0.25, life: 0.4, gravity: 15 },
    aura: { kind: 'pulseRing', color: 'rgba(255,200,140,0.35)', size: 2.2, speed: 0.8, width: 0.12 },
    ambient: { shape: 'square', colors: ['#a8a296', '#7a756c', '#ffb040'], rate: 3, size: 0.15, speed: 0.4, life: 1.2, gravity: 3, spread: 0.5 },
    breakTint: { colors: ['#a8a296', '#ffb040'], count: 3, shape: 'square' },
    orbit: {
      sprites: [
        { rows: STONE_A, palette: STONE_PAL },
        { rows: STONE_B, palette: RUNESTONE_PAL },
        { rows: STONE_C, palette: STONE_PAL },
      ],
      radius: 1,
      speed: 0.5,
      size: 0.4,
      tilt: 0.35,
    },
    // Boulders flying.
    breakBurst: { shape: 'square', colors: ['#a8a296', '#7a756c', '#ffb040'], count: 10, speed: 7, size: 0.35, life: 0.5, gravity: 18, flash: 'rgba(255,210,150,0.7)' },
    // Ground slam: a shock ring.
    spawn: { kind: 'ring', colors: ['#e4e2dc', '#ffb040'], duration: 0.5 },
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
    outline: '#ffd96a',
    glow: { color: 'rgba(255,240,200,0.5)', radius: 0.7, pulse: 1.2 },
  },
  trail: { kind: 'rainbow', colors: ['#ff4a5a', '#ff9a3a', '#ffd84a', '#4ad46a', '#4a9aff', '#a86aff'], width: 1, length: 1.4 },
  effects: {
    bounce: { shape: 'drop', colors: ['#ff4a5a', '#ffd84a', '#4a9aff', '#4ad46a'], count: 7, speed: 6, size: 0.28, life: 0.4, gravity: 8 },
    // Paint drips.
    ambient: { shape: 'drop', colors: ['#ff4a5a', '#ffd84a', '#4a9aff', '#a86aff'], rate: 3, size: 0.2, speed: 0.4, life: 0.9, gravity: 6, spread: 0.5 },
    breakTint: { colors: ['#ff4a5a', '#ffd84a', '#4a9aff', '#4ad46a'], count: 3, shape: 'drop' },
    orbit: {
      sprites: [
        { rows: BRUSH, palette: { c: '#ff4a5a', s: '#d8dce4', w: '#b07a40' } },
        { rows: DAB, palette: { a: '#4a9aff', b: '#c8e0ff' } },
        { rows: DAB, palette: { a: '#ffd84a', b: '#fff4c8' } },
      ],
      radius: 1,
      speed: 0.6,
      size: 0.4,
      tilt: 0.5,
      smear: true,
    },
    // A ring of paint splats.
    breakBurst: { shape: 'drop', colors: ['#ff4a5a', '#ffd84a', '#4ad46a', '#4a9aff'], count: 12, speed: 8, size: 0.3, life: 0.5, gravity: 10, ring: true, flash: 'rgba(255,255,255,0.8)' },
    // Enters with a spiral brush stroke.
    spawn: { kind: 'spiral', colors: ['#ff4a5a', '#ffd84a', '#4a9aff', '#a86aff'], duration: 0.7, count: 16 },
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
];
