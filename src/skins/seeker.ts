/**
 * Seeker box skins (content session for "seeker"; docs/specs/skins.md §1).
 *
 * Put this class's 20 box skins here: 8 common, 5 uncommon, 4 rare, 2 epic,
 * 1 legendary. Each is a plain SkinDef with `cls: 'seeker'`, `source: 'box'` and
 * an id 'seeker.<slug>'. Keep the seeker hue family and class mark (readability rule)
 * and climb the rarity ladder. Format, kinds and copyable examples:
 * src/skins/README.md and src/skins/examples.ts. Names and flavour text go in
 * src/text/skins/seeker.ts. Check with `npm run skins:check -- seeker` and look at
 * them in the skin lab (/bounce-breaker/skinlab.html?cls=seeker).
 */
import { recolour, rot90 } from './grid';
import type { PixelGrid, SkinDef } from './types';

// Shared seeker colours (Default: fill #36e0ff, rim #0b4d6e, pupil #061e2a).
const CYAN = '#36e0ff';
const RIM = '#0b4d6e';
const PUPIL = '#061e2a';

/** Sets single pixels in a copy of a grid: [row, col, char]. Runs once at load. */
function put(g: PixelGrid, px: readonly (readonly [number, number, string])[]): string[] {
  const rows = g.map((r) => [...r]);
  for (const [y, x, ch] of px) rows[y]![x] = ch;
  return rows.map((r) => r.join(''));
}

// =================================================================== common

/** 1. Big cartoon eye: pale cyan white, cyan iris, black pupil, white catchlight. */
const PEEPER: SkinDef = {
  id: 'seeker.peeper',
  cls: 'seeker',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....rrrr....',
      '..rrssssrr..',
      '.rssssssssr.',
      '.rssccccssr.',
      'rsscckkccssr',
      'rssckwkkcssr',
      'rssckkkkcstr',
      'rsscckkccttr',
      '.rssccccttr.',
      '.rssssstttr.',
      '..rrssttrr..',
      '....rrrr....',
    ],
    palette: { r: RIM, s: '#b0f2ff', t: '#7fdcf0', c: CYAN, k: PUPIL, w: '#ffffff' },
  },
  trail: { kind: 'plain', colors: ['rgba(54,224,255,0.32)'] },
};

/** 2. Cat eye: a big pale almond eye with a gold glow round a tapering slit pupil. */
const CAT_EYE: SkinDef = {
  id: 'seeker.cat-eye',
  cls: 'seeker',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....rrrr....',
      '..rrbbbbrr..',
      '.rbeeeeeebr.',
      '.reccckccer.',
      'reccclklccer',
      'recclkklccer',
      'recclkklccer',
      'reccclklccer',
      '.reccckccer.',
      '.rbeeeeeebr.',
      '..rrbbbbrr..',
      '....rrrr....',
    ],
    palette: { r: RIM, b: '#19bfd9', e: '#0a4360', c: '#8ff0ff', l: '#ffd34d', k: PUPIL },
  },
  trail: { kind: 'plain', colors: ['rgba(25,191,217,0.32)'] },
};

/** 3. Robot camera: metal shell, two rivets, a dark lens with aperture blades and a diagonal flare across the round pupil. */
const LENS: SkinDef = {
  id: 'seeker.lens',
  cls: 'seeker',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....rrrr....',
      '..rrmmmmrr..',
      '.ramaaaamar.',
      '.rmabbbfamr.',
      'rmabbkkfbamr',
      'rmabkkfkbamr',
      'rmabkfkkbamr',
      'rmabfkkbbamr',
      '.rmafbbbamr.',
      '.rmmaaaammr.',
      '..rrmmmmrr..',
      '....rrrr....',
    ],
    palette: { r: RIM, m: '#1a7dae', a: CYAN, b: '#0d4663', k: PUPIL, f: '#e8fdff' },
  },
  trail: { kind: 'plain', colors: ['rgba(26,147,174,0.35)', 'rgba(54,224,255,0.3)'] },
};

/** 4. Sleepy: a heavy cyan eyelid with a lash line, the pupil peeking below. */
const SLEEPY: SkinDef = {
  id: 'seeker.sleepy',
  cls: 'seeker',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....rrrr....',
      '..rreeeerr..',
      '.reeeeeeeer.',
      '.reeeeeeeer.',
      'reeeeeeeeeer',
      'rkkkkkkkkkkr',
      'rkscckkccskr',
      'rsscckkccssr',
      '.rssccccssr.',
      '.rssssssssr.',
      '..rrssssrr..',
      '....rrrr....',
    ],
    palette: { r: RIM, e: '#1aa0bd', k: PUPIL, s: '#b0f2ff', c: CYAN },
  },
  trail: { kind: 'plain', colors: ['rgba(26,160,189,0.28)'] },
};

/** 5. Diving porthole: a thick frame with four pairs of bright bolts, pale water, a glass glare and an eye peeking in. */
const PORTHOLE: SkinDef = {
  id: 'seeker.porthole',
  cls: 'seeker',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....rrrr....',
      '..rrfwwfrr..',
      '.rffffffffr.',
      '.rffawaaffr.',
      'rffawaaaaffr',
      'rwfwaaiiafwr',
      'rwfaaikkifwr',
      'rffaaikkiffr',
      '.rffaaiiffr.',
      '.rffffffffr.',
      '..rrfwwfrr..',
      '....rrrr....',
    ],
    palette: { r: RIM, f: '#0e5f87', a: '#7fe8fa', w: '#ffffff', i: '#1aa6c4', k: PUPIL },
  },
  trail: { kind: 'plain', colors: ['rgba(127,232,250,0.3)'] },
};

/** 6. Tide: two curling waves with white foam crests, a little eye in the swell. */
const TIDE: SkinDef = {
  id: 'seeker.tide',
  cls: 'seeker',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....rrrr....',
      '..rraaaarr..',
      '.raawwaawwr.',
      '.rwbbwawbbr.',
      'rwbbbbwbbbbr',
      'rbbbwkkwbbbr',
      'rdddwkkwdddr',
      'rdaadddaaadr',
      '.raddadaddr.',
      '.rddddadddr.',
      '..rrddddrr..',
      '....rrrr....',
    ],
    palette: { r: RIM, a: '#a8f4ff', w: '#ffffff', b: CYAN, d: '#0e6692', k: PUPIL },
  },
  trail: { kind: 'plain', colors: ['rgba(63,214,245,0.3)', 'rgba(143,240,255,0.35)'] },
};

/** 7. Dartboard eye: eight alternating cyan / deep blue-cyan wedges, a dark number ring with white ticks, the pupil is the bull. */
const BULLSEYE: SkinDef = {
  id: 'seeker.bullseye',
  cls: 'seeker',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....rrrr....',
      '..rrrwwrrr..',
      '.rwcccdddwr.',
      '.rdcccddccr.',
      'rrddccdcccrr',
      'rwdddkkcccwr',
      'rwccckkdddwr',
      'rrccddccddrr',
      '.rcdddcccdr.',
      '.rwdddcccwr.',
      '..rrrwwrrr..',
      '....rrrr....',
    ],
    palette: { r: RIM, w: '#e8fdff', c: CYAN, d: '#0f6ea0', k: PUPIL },
  },
  trail: { kind: 'plain', colors: ['rgba(54,224,255,0.3)'] },
};

/** 8. Glacier: a cut ice gem in saturated icy cyans with a dark diamond eye. */
const GLACIER: SkinDef = {
  id: 'seeker.glacier',
  cls: 'seeker',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....rrrr....',
      '..rrllllrr..',
      '.rllllllllr.',
      '.rbllllllcr.',
      'rbbblkklcccr',
      'rbbbkkkkcccr',
      'rbbbkkkkcccr',
      'rbbblkklcccr',
      '.rblddddlcr.',
      '.rlddddddlr.',
      '..rrddddrr..',
      '....rrrr....',
    ],
    palette: { r: RIM, b: '#42d4f2', c: '#1ea9d1', d: '#1376a8', l: '#c0f6ff', k: PUPIL },
  },
  trail: { kind: 'plain', colors: ['rgba(66,212,242,0.3)', 'rgba(192,246,255,0.4)'] },
};

// ================================================================= uncommon

/** 9. Monocle: fine pinstripes, a round gold monocle over the eye and a gold chain hanging off it. */
const MONOCLE: SkinDef = {
  id: 'seeker.monocle',
  cls: 'seeker',
  rarity: 'uncommon',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....rrrr....',
      '..rrpccprr..',
      '.rpggggpcpr.',
      '.rgwccsgcpr.',
      'rgsccccsgpcr',
      'rgsckkcsgpcr',
      'rgsckkcsgpcr',
      'rgsccccsgpcr',
      '.rgsccsgghr.',
      '.rpggggphgr.',
      '..rrpccpgh..',
      '....rrrr....',
    ],
    palette: { r: RIM, c: CYAN, p: '#1fa9cc', g: '#ffc83d', h: '#b8801c', s: '#c8f6ff', k: PUPIL, w: '#ffffff' },
    outline: '#c8f6ff',
  },
  trail: { kind: 'tapered', colors: ['rgba(54,224,255,0.35)', 'rgba(255,224,138,0.7)'], width: 0.8 },
};

/** 10. Crosshair: a dark sniper-scope glass, an engraved cross, a red glint in the pupil. */
const CROSSHAIR: SkinDef = {
  id: 'seeker.crosshair',
  cls: 'seeker',
  rarity: 'uncommon',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....rrrr....',
      '..rrhxygrr..',
      '.rhhgxygggr.',
      '.rhtgxygtgr.',
      'rhggiiiigggr',
      'rxxxipkixxxr',
      'ryyyikkiyyyr',
      'rgggiiiigggr',
      '.rgtgxygtgr.',
      '.rgggxygggr.',
      '..rrgxygrr..',
      '....rrrr....',
    ],
    palette: { r: RIM, g: '#0f6088', h: '#167bad', t: '#2bb8d8', x: '#a8f4ff', y: '#36c8e8', i: CYAN, k: PUPIL, p: '#ff4a5a' },
    outline: '#5ee6ff',
    lod: { fill: '#1a9ab8', rim: RIM },
  },
  trail: { kind: 'dashed', colors: ['rgba(54,224,255,0.4)', 'rgba(200,246,255,0.35)'], width: 0.7 },
};

/** 11. Circuit: cyan board, dark traces with solder pads, a chip with a glowing LED eye. */
const CIRCUIT: SkinDef = {
  id: 'seeker.circuit',
  cls: 'seeker',
  rarity: 'uncommon',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....rrrr....',
      '..rrcoccrr..',
      '.roccdccccr.',
      '.rdccdccccr.',
      'rcdckkkkcccr',
      'rcdckwekddcr',
      'rcddkeekcdcr',
      'rccckkkkcdcr',
      '.rccccdcdcr.',
      '.rccccdccor.',
      '..rrccocrr..',
      '....rrrr....',
    ],
    palette: { r: RIM, c: '#2fd2f2', d: '#0e5f87', o: '#d0f8ff', k: PUPIL, e: '#5ff0ff', w: '#ffffff' },
    outline: '#a8f4ff',
  },
  trail: { kind: 'twoTone', colors: ['rgba(47,210,242,0.35)', 'rgba(20,110,170,0.35)'], width: 0.8 },
};

/** 12. Peacock: a feather eye-spot, rings of gold, cyan and deep blue round a round pupil, barbs and a quill. */
const PEACOCK: SkinDef = {
  id: 'seeker.peacock',
  cls: 'seeker',
  rarity: 'uncommon',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....rrrr....',
      '..rrbttbrr..',
      '.rbtggggtbr.',
      '.rtgccccgtr.',
      'rbgccnnccgbr',
      'rtgcnkkncgtr',
      'rtgcnkkncgtr',
      'rbgccnnccgbr',
      '.rtgccccgtr.',
      '.rbtggggtbr.',
      '..rrbssbrr..',
      '....rrrr....',
    ],
    palette: { r: RIM, t: '#14b4c8', b: '#5ee8f2', g: '#ffc83d', c: CYAN, n: '#0c3f86', k: PUPIL, s: '#0e6d9c' },
    outline: '#a8f4ff',
    lod: { fill: '#14b4c8', rim: RIM },
  },
  trail: { kind: 'twoTone', colors: ['rgba(20,180,200,0.35)', 'rgba(94,232,242,0.32)', 'rgba(255,200,61,0.45)'], width: 0.8 },
};

/** 13. Koi eye: crescent scales, an orange koi patch and a round gold-ringed fish eye. */
const KOI_EYE: SkinDef = {
  id: 'seeker.koi-eye',
  cls: 'seeker',
  rarity: 'uncommon',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '.....rrrrrr.....',
      '...rrddlldoor...',
      '..rddccddoppor..',
      '.rcllcclloppoor.',
      '.rlddllddlooolr.',
      'rddcggggcddccddr',
      'rllggkkggllccllr',
      'rdggkkkkggdllddr',
      'rcgkkkkkkgcddccr',
      'rcgkkkkkkgcllccr',
      'rlggkkkkgglddllr',
      '.rdggkkggddccdr.',
      '.rlcggggcllcclr.',
      '..rllddllddllr..',
      '...rrccddccrr...',
      '.....rrrrrr.....',
    ],
    palette: { r: RIM, c: '#1aa6c8', d: '#0c5b82', l: '#9ff4ff', g: '#ffc83d', k: PUPIL, o: '#ff9f43', p: '#ffc27a' },
    outline: '#a8f4ff',
  },
  trail: { kind: 'tapered', colors: ['rgba(34,196,230,0.35)', 'rgba(168,244,255,0.7)'], width: 0.8 },
};

// ===================================================================== rare

/** 14. Radar: a dark scope with grid cross lines, a bright sweep wedge turning round a round blip eye. */
const RADAR_A = [
  '....rrrr....',
  '..rrtsssrr..',
  '.rgttssswwr.',
  '.rggttswwgr.',
  'rggggbbwgggr',
  'rgggbkkbgggr',
  'rnnnbkkbnnnr',
  'rggggbbggggr',
  '.rgggnggggr.',
  '.rgggnggggr.',
  '..rrgnggrr..',
  '....rrrr....',
];
const RADAR_B = [
  '....rrrr....',
  '..rrgnggrr..',
  '.rgggnggggr.',
  '.rgggngggtr.',
  'rggggbbgtttr',
  'rgggbkkbtssr',
  'rnnnbkkbsssr',
  'rggggbbwwssr',
  '.rgggnggwwr.',
  '.rgggngggwr.',
  '..rrgnggrr..',
  '....rrrr....',
];
const RADAR_C = [
  '....rrrr....',
  '..rrgnggrr..',
  '.rgggnggggr.',
  '.rgggnggggr.',
  'rggggbbggggr',
  'rgggbkkbgggr',
  'rnnnbkkbnnnr',
  'rgggwbbggggr',
  '.rgwwsttggr.',
  '.rwwsssttgr.',
  '..rrssstrr..',
  '....rrrr....',
];
const RADAR_D = [
  '....rrrr....',
  '..rrgnggrr..',
  '.rwggnggggr.',
  '.rwwgnggggr.',
  'rsswwbbggggr',
  'rsssbkkbgggr',
  'rsstbkkbnnnr',
  'rtttgbbggggr',
  '.rtggnggggr.',
  '.rgggnggggr.',
  '..rrgnggrr..',
  '....rrrr....',
];
const RADAR: SkinDef = {
  id: 'seeker.radar',
  cls: 'seeker',
  rarity: 'rare',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: RADAR_A,
    palette: { r: '#157aad', g: '#0c4968', n: '#1b6e98', t: '#146d99', s: '#22b8d6', w: '#c8faff', b: CYAN, k: PUPIL },
    anim: { frames: [RADAR_B, RADAR_C, RADAR_D], fps: 6 },
    outline: '#7ff0ff',
    lod: { fill: '#1fb0cf', rim: RIM },
  },
  trail: { kind: 'dots', colors: ['rgba(54,224,255,0.6)', 'rgba(192,248,255,0.55)'], count: 5, width: 0.6 },
  effects: {
    bounce: { shape: 'ring', colors: [CYAN, '#c0f8ff'], count: 4, speed: 4, size: 0.25, life: 0.35 },
  },
};

/** 15. Blinker: a lashed eye that blinks (open, half, shut). */
const BLINK_OPEN = [
  '....rrrr....',
  '..rrccccrr..',
  '.rckcccckcr.',
  '.rckkkkkkcr.',
  'rckssiisskcr',
  'rkssiwkisskr',
  'rcssikkisscr',
  'rcessiissecr',
  '.rcceeeeccr.',
  '.rccccccdcr.',
  '..rrccddrr..',
  '....rrrr....',
];
const BLINK_HALF = [
  '....rrrr....',
  '..rrccccrr..',
  '.rccccccccr.',
  '.rckcccckcr.',
  'rckkkkkkkkcr',
  'rkssikkisskr',
  'rcssikkisscr',
  'rcessiissecr',
  '.rcceeeeccr.',
  '.rccccccdcr.',
  '..rrccddrr..',
  '....rrrr....',
];
const BLINK_SHUT = [
  '....rrrr....',
  '..rrccccrr..',
  '.rccccccccr.',
  '.rccccccccr.',
  'rccccccccccr',
  'rckccccccckr',
  'rcckkkkkkccr',
  'rcckcccckccr',
  '.rccccccccr.',
  '.rccccccdcr.',
  '..rrccddrr..',
  '....rrrr....',
];
const BLINKER: SkinDef = {
  id: 'seeker.blinker',
  cls: 'seeker',
  rarity: 'rare',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: BLINK_OPEN,
    palette: { r: RIM, c: CYAN, d: '#22b8d8', e: '#1aa0bd', s: '#c8f6ff', i: '#0e7ab0', k: PUPIL, w: '#ffffff' },
    anim: { frames: [BLINK_OPEN, BLINK_HALF, BLINK_SHUT], fps: 5 },
    outline: '#c8f6ff',
  },
  trail: { kind: 'sparkle', colors: ['rgba(54,224,255,0.3)', '#ffffff', '#a8f4ff'], count: 4, width: 0.7 },
  effects: {
    bounce: { shape: 'star', colors: ['#ffffff', '#a8f4ff'], count: 5, speed: 5, size: 0.24, life: 0.35 },
  },
};

/** 16. Hypno: a two-arm spiral iris that keeps turning round a dark pupil. */
const HYPNO_A = [
  '....rrrr....',
  '..rrcaaarr..',
  '.rcaaaaaaar.',
  '.rcaacccccr.',
  'rccaccaaccar',
  'rccackkaaccr',
  'rccaakkcaccr',
  'raccaaccaccr',
  '.rcccccaacr.',
  '.raaaaaaacr.',
  '..rraaacrr..',
  '....rrrr....',
];
const HYPNO: SkinDef = {
  id: 'seeker.hypno',
  cls: 'seeker',
  rarity: 'rare',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: HYPNO_A,
    palette: { r: RIM, a: '#a8f4ff', c: '#1aa6c4', k: PUPIL },
    anim: { frames: [rot90(HYPNO_A), rot90(rot90(HYPNO_A)), rot90(rot90(rot90(HYPNO_A)))], fps: 8 },
    outline: '#d0f8ff',
  },
  trail: { kind: 'ribbon', colors: ['rgba(54,224,255,0.3)', 'rgba(168,244,255,0.5)'], wave: 3, width: 0.7 },
  effects: {
    bounce: { shape: 'spark', colors: ['#a8f4ff', CYAN], count: 5, speed: 5, size: 0.28, life: 0.35 },
  },
};

/** 17. Jelly: a pale-capped jellyfish bell with glow dots, a glowing eye, a frilled hem and tentacles; it pulses. */
const JELLY_A = [
  '....rrrr....',
  '..rrhhhhrr..',
  '.rhhohhhhhr.',
  '.rhbggggbor.',
  'rbbgwkkwgbbr',
  'robgwkkwgbbr',
  'rbbbggggbbbr',
  'rfbbfbbfbbfr',
  '.rxlxllxlxr.',
  '.rxlxllxlxr.',
  '..rrxllxrr..',
  '....rrrr....',
];
const JELLY_B = [
  '....rrrr....',
  '..rrhhhhrr..',
  '.rhbbhhhhor.',
  '.rbbyyyybbr.',
  'rbbywkkwybbr',
  'rbbywkkwybbr',
  'robbyyyybbbr',
  'rbfbbfbbfbbr',
  '.rxlxllxlxr.',
  '.rlxxllxxlr.',
  '..rrxllxrr..',
  '....rrrr....',
];
const JELLY: SkinDef = {
  id: 'seeker.jelly',
  cls: 'seeker',
  rarity: 'rare',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: JELLY_A,
    palette: { r: RIM, b: CYAN, h: '#b8f6ff', g: '#7ff0ff', y: '#d0faff', w: '#e8fdff', k: PUPIL, f: '#0e5f87', l: '#8ff0ff', x: '#0b4461', o: '#ffffff' },
    anim: { frames: [JELLY_B], fps: 3 },
    outline: '#c8f6ff',
  },
  trail: { kind: 'ribbon', colors: ['rgba(54,224,255,0.3)', 'rgba(200,246,255,0.45)'], wave: 1.2, width: 0.8 },
  effects: {
    bounce: { shape: 'dot', colors: ['#a8f4ff', '#e8fdff'], count: 5, speed: 3.5, size: 0.25, life: 0.45, gravity: -4 },
  },
};

// ===================================================================== epic

/** 18. Abyss: a deep-sea anglerfish, nearly black teal, a big glowing eye, a lure on a stalk and a toothy grin. */
const ABYSS_A = [
  '....rrrr....',
  '..rrvssoor..',
  '.rvvsvvoovr.',
  '.rvsvgggvbr.',
  'rvvvghhhgvvr',
  'rbvvghkhgvvr',
  'rvvvghkhgvbr',
  'rvvvvgggvvvr',
  '.rvxxxxxxvr.',
  '.rvvtvvtvvr.',
  '..rrvvvvrr..',
  '....rrrr....',
];
const ABYSS: SkinDef = {
  id: 'seeker.abyss',
  cls: 'seeker',
  rarity: 'epic',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: ABYSS_A,
    palette: {
      r: '#0b4461',
      v: '#0c415c',
      s: '#1a75a3',
      o: '#f0feff',
      p: '#5ff0ff',
      g: CYAN,
      h: '#a8f4ff',
      y: '#e8fdff',
      k: PUPIL,
      b: '#1fb0cf',
      x: '#051e2a',
      t: '#e8fdff',
    },
    anim: { frames: [recolour(ABYSS_A, { o: 'p', h: 'y', b: 's' })], fps: 2.5 },
    outline: '#36e0ff',
    glow: { color: 'rgba(80,235,255,0.6)', radius: 0.45, pulse: 1.25 },
    lod: { fill: '#1fb0cf', rim: RIM },
  },
  trail: { kind: 'bubbles', colors: ['rgba(127,240,255,0.6)', 'rgba(54,224,255,0.16)'], count: 6, wave: 1.5, width: 0.75, length: 1.2 },
  effects: {
    bounce: { shape: 'ring', colors: ['#7ff0ff', '#e8fdff'], count: 7, speed: 4, size: 0.24, life: 0.5, gravity: -3 },
    aura: { kind: 'pulseRing', color: 'rgba(95,240,255,0.4)', size: 2, speed: 0.8, width: 0.05 },
    ambient: { shape: 'ring', colors: ['#7ff0ff', '#e8fdff'], rate: 5, size: 0.22, speed: 0.4, life: 1.1, gravity: -1.2, spread: 0.5 },
    breakTint: { colors: [CYAN, '#e8fdff'], count: 4, shape: 'ring' },
  },
};

/** 19. Storm eye: a ragged ring of dark storm clouds round a bright calm eye; the clouds drift and lightning forks. */
const STORM_A = [
  '....rmmr....',
  '..rmmdddmr..',
  '.mmdddddmmr.',
  '.rddleeldmm.',
  'mddleeeelddr',
  'rdleekkeeldm',
  'mdleekkeeldr',
  'rddleeeelddm',
  '.mddleeldmr.',
  '.rmddddddmm.',
  '..rmmddmrr..',
  '....rrmm....',
];
/** The lightning frame: clouds lit up, a big forked bolt across the top-left. */
const STORM_C = put(recolour(rot90(rot90(STORM_A)), { d: 'm' }), [
  [1, 5, 'z'],
  [1, 6, 'y'],
  [2, 4, 'z'],
  [2, 5, 'y'],
  [3, 3, 'z'],
  [3, 4, 'y'],
  [3, 2, 'y'],
  [4, 2, 'z'],
  [4, 1, 'y'],
  [5, 1, 'z'],
  [6, 1, 'y'],
  [2, 6, 'y'],
  [2, 7, 'z'],
  [3, 8, 'y'],
  [1, 8, 'y'],
]);
const STORM_EYE: SkinDef = {
  id: 'seeker.storm-eye',
  cls: 'seeker',
  rarity: 'epic',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: STORM_A,
    palette: { r: '#0b4461', d: '#0f425c', m: '#2b7296', l: '#7fe0f2', e: '#d0f8ff', k: PUPIL, y: '#fff07a', z: '#ffffff' },
    anim: { frames: [rot90(STORM_A), STORM_C, rot90(rot90(rot90(STORM_A)))], fps: 5 },
    outline: '#3d93ab',
    glow: { color: 'rgba(140,236,255,0.55)', radius: 0.45, pulse: 2 },
    lod: { fill: '#2b9fbc', rim: RIM },
  },
  trail: { kind: 'zigzag', colors: ['rgba(200,248,255,0.75)', 'rgba(54,224,255,0.22)'], wave: 4, width: 0.7, length: 1.2 },
  effects: {
    bounce: { shape: 'bolt', colors: ['#fff07a', '#e8fdff'], count: 7, speed: 5.5, size: 0.26, life: 0.3 },
    aura: { kind: 'flicker', colors: ['#c8f6ff', '#fff07a', '#ffffff'], count: 6, size: 0.25, speed: 12 },
    ambient: { shape: 'bolt', colors: ['#a8f4ff', '#fff07a'], rate: 5, size: 0.24, speed: 1, life: 0.4 },
    breakTint: { colors: ['#a8f4ff', '#fff07a'], count: 3, shape: 'bolt' },
  },
};

// ================================================================ legendary

/** 20. Oracle: the all-seeing eye. Its iris turns, its pupil dilates, three small eyes orbit it. */
const ORACLE_A = [
  '.....rrrrrr.....',
  '...rrhhhhccrr...',
  '..rhhhhggccccr..',
  '.rhhhggllggcccr.',
  '.rhhgallllagccr.',
  'rhhgaaaaaaaagccr',
  'rhhgaawbbaaagccr',
  'rhgaaabkkbaaagsr',
  'rhgllabkkballgsr',
  'rccgllabballgssr',
  'rccgllaaaallgssr',
  '.rccgaaaaaagssr.',
  '.rcccggaaggsssr.',
  '..rccccggssssr..',
  '...rrccssssrr...',
  '.....rrrrrr.....',
];
const ORACLE_B = [
  '.....rrrrrr.....',
  '...rrhhhhccrr...',
  '..rhhhhggccccr..',
  '.rhhhgglaggcccr.',
  '.rhhglllaaagccr.',
  'rhhgallbbaaagccr',
  'rhhgaawkkballccr',
  'rhgaabkkkkbllgsr',
  'rhgaabkkkkbllgsr',
  'rccgaabkkballgsr',
  'rccgallbbaaagssr',
  '.rccglllaaagssr.',
  '.rcccgglaggsssr.',
  '..rccccggssssr..',
  '...rrccssssrr...',
  '.....rrrrrr.....',
];
const ORACLE_C = [
  '.....rrrrrr.....',
  '...rrhhhhccrr...',
  '..rhhhhggccccr..',
  '.rhhhggaaggcccr.',
  '.rhhgaaaaaagccr.',
  'rhhgllbbbbllgccr',
  'rhhglbwkkkbllccr',
  'rhgllbkkkkbllgsr',
  'rhgaabkkkkbaagsr',
  'rccgabkkkkbaagsr',
  'rccgaabbbbaagssr',
  '.rccgallllagssr.',
  '.rcccgglllgsssr.',
  '..rccccggssssr..',
  '...rrccssssrr...',
  '.....rrrrrr.....',
];
const ORACLE_D = [
  '.....rrrrrr.....',
  '...rrhhhhccrr...',
  '..rhhhhggccccr..',
  '.rhhhggallgcccr.',
  '.rhhgaaalllgccr.',
  'rhhgaaabbllagccr',
  'rhhllawkkbaaaccr',
  'rhgllbkkkkbaagsr',
  'rhgllbkkkkbaagsr',
  'rccgllbkkbaaagsr',
  'rccgaaabbllagssr',
  '.rccgaaalllgssr.',
  '.rcccggallgsssr.',
  '..rccccggssssr..',
  '...rrccssssrr...',
  '.....rrrrrr.....',
];
/** A small watching eye for the orbit (5 × 5). */
const MINI_EYE = ['.aaa.', 'abcba', 'ackca', 'abcba', '.aaa.'];
const ORACLE: SkinDef = {
  id: 'seeker.oracle',
  cls: 'seeker',
  rarity: 'legendary',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: ORACLE_A,
    palette: {
      r: RIM,
      c: CYAN,
      h: '#a8f4ff',
      s: '#1aa6c4',
      g: '#ffd76a',
      a: '#0e7ab0',
      l: '#4fd2ee',
      b: '#36c8e8',
      k: PUPIL,
      w: '#ffffff',
    },
    anim: { frames: [ORACLE_B, ORACLE_C, ORACLE_D], fps: 5 },
    outline: '#e0fcff',
    glow: { color: 'rgba(120,242,255,0.6)', radius: 0.5, pulse: 1 },
    lod: { fill: CYAN, rim: RIM },
  },
  trail: { kind: 'comet', colors: ['rgba(54,224,255,0.16)', 'rgba(127,240,255,0.4)', 'rgba(255,255,255,0.85)', '#c8f6ff'], width: 0.75, length: 1.25 },
  effects: {
    bounce: { shape: 'diamond', colors: ['#ffffff', '#7ff0ff'], count: 7, speed: 5.5, size: 0.22, life: 0.35 },
    aura: { kind: 'rays', color: 'rgba(170,248,255,0.5)', count: 8, size: 1.15, speed: 0.2 },
    ambient: { shape: 'diamond', colors: ['#c8f6ff', '#ffd76a'], rate: 3, size: 0.2, speed: 0.5, life: 0.8, gravity: -0.8, spread: 0.5 },
    breakTint: { colors: ['#7ff0ff', '#ffffff'], count: 3, shape: 'diamond' },
    orbit: {
      sprites: [
        { rows: MINI_EYE, palette: { a: RIM, b: '#c8f6ff', c: CYAN, k: PUPIL } },
        { rows: MINI_EYE, palette: { a: RIM, b: '#c8f6ff', c: CYAN, k: PUPIL } },
        { rows: MINI_EYE, palette: { a: '#8a5a12', b: '#fff3c8', c: '#ffd76a', k: PUPIL } },
      ],
      radius: 0.9,
      speed: 0.6,
      size: 0.28,
      tilt: 0.5,
      smear: true,
    },
    breakBurst: { shape: 'diamond', colors: ['#7ff0ff', '#ffffff', '#ffd76a'], count: 10, speed: 6, size: 0.22, life: 0.4, ring: true, flash: 'rgba(200,250,255,0.8)' },
    spawn: { kind: 'ring', colors: ['#7ff0ff', '#ffffff'], duration: 0.7 },
  },
};

export const SEEKER_SKINS: readonly SkinDef[] = [
  PEEPER,
  CAT_EYE,
  LENS,
  SLEEPY,
  PORTHOLE,
  TIDE,
  BULLSEYE,
  GLACIER,
  MONOCLE,
  CROSSHAIR,
  CIRCUIT,
  PEACOCK,
  KOI_EYE,
  RADAR,
  BLINKER,
  HYPNO,
  JELLY,
  ABYSS,
  STORM_EYE,
  ORACLE,
];
