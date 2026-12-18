/**
 * Midas box skins (content session for "midas"; docs/specs/skins.md §1).
 * Concept list: qa/skins/midas/concepts.md (round 2 revision table).
 *
 * Class identity: DARK, metallic, coin-like gold (family h 22–58°, l 0.12–0.62),
 * shaded like polished metal: dark brown edge bottom-right, lighter top-left.
 * Never flame-shaped or lemon/orange-bright (that is Burning). Class mark: the
 * SHINE, a small cream glint cluster ('w') near the top-left of every body;
 * rare+ skins animate it.
 *
 * Shared grid legend (per skin palettes may add more):
 *   e  dark brown edge / dark ground   d  dark gold   m  mid gold
 *   l  light gold   h  highlight gold   w  cream glint (class mark)
 */
import type { PixelGrid, SkinDef } from './types';

/** Lays `top` over `base` (any non-'.' pixel of `top` wins; `top` may be shorter). Runs once at load. */
function over(base: PixelGrid, top: PixelGrid): string[] {
  return base.map((row, y) =>
    [...row]
      .map((ch, x) => {
        const t = top[y]?.[x] ?? '.';
        return t !== '.' ? t : ch;
      })
      .join(''),
  );
}

/**
 * A diagonal shine band (x + y = k) across the pixels of `base` whose character is in
 * `metal`: the band turns 'w', its two neighbours turn 'h'. Runs once at load.
 */
function sweep(base: PixelGrid, k: number, metal: string): string[] {
  return base.map((row, y) =>
    [...row]
      .map((ch, x) => {
        if (!metal.includes(ch)) return ch;
        const s = x + y - k;
        if (s === 0 || s === 1) return 'w';
        if (s === -1 || s === 2) return 'h';
        return ch;
      })
      .join(''),
  );
}

/** Polished dark gold, used by most skins. */
const GOLD = { e: '#4a2a00', d: '#7a4e08', m: '#b07410', l: '#cf9420', h: '#e0b040', w: '#fff4d6' } as const;
const LOD = { fill: '#b07410', rim: '#4a2a00' } as const;
/** Mid-dark gold ground behind "object" skins (l ≈ 0.28): the ball stays a round gold ball on dark backgrounds. */
const GROUND = '#7a5014';

// =============================================================== commons

/** 1. Coin tower: four gold coins seen from the side, milled edges, shadow under each. */
const COIN_STACK: SkinDef = {
  id: 'midas.coin-stack',
  cls: 'midas',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....hhll....',
      '..mdmdmdmd..',
      '.ddddddddee.',
      '.hwwwllllmm.',
      'mdmdmdmdmdmd',
      'dddddddddeee',
      'hllllllllmmm',
      'mdmdmdmdmdmd',
      '.dddddddeee.',
      '.lllllmmmmd.',
      '..dmdmdmde..',
      '....eeee....',
    ],
    palette: { ...GOLD },
    lod: LOD,
  },
  trail: { kind: 'plain', colors: ['rgba(207,148,32,0.32)'] },
};

/** 2. Gold ingot: a trapezoid bar on a mid-dark gold ground, bright top face with a stamp bar, darker front face. */
const BULLION: SkinDef = {
  id: 'midas.bullion',
  cls: 'midas',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....eeee....',
      '..eeeeeeee..',
      '.eeeeeeeeee.',
      '.eewhhhhhee.',
      'eewhddddhlee',
      'eelhhhhhllee',
      'elmmmmmmmmde',
      'elmmmmmmmmde',
      '.lmmmmmmmde.',
      '.eeeeeeeeee.',
      '..eeeeeeee..',
      '....eeee....',
    ],
    palette: { ...GOLD, e: GROUND, d: '#5a3404' },
    lod: LOD,
  },
  trail: { kind: 'plain', colors: ['rgba(224,176,64,0.3)', 'rgba(255,236,190,0.35)'] },
};

/** 3. Tarnished gold: rich gold with dark-brown patina blotches and a worn glint. */
const TARNISHED: SkinDef = {
  id: 'midas.tarnished',
  cls: 'midas',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....hhll....',
      '..hwwhllpm..',
      '.hwhhlpplmm.',
      '.hhllllpmmp.',
      'lhlpplllmmmp',
      'llpppllmmmpp',
      'lllpllmmmppp',
      'lllllmmmmppe',
      '.llmmppmmpe.',
      '.mmmmppmppe.',
      '..mmmmppee..',
      '....eeee....',
    ],
    palette: { e: '#4a2a00', h: '#d8a838', l: '#c08a22', m: '#a06c14', p: '#664010', w: '#f4ead0' },
    lod: { fill: '#a06c14', rim: '#4a2a00' },
  },
  trail: { kind: 'plain', colors: ['rgba(170,120,40,0.3)'] },
};

/** 4. Money bag: a gold sack tied with a cord at the neck, a coin stamped on its belly. */
const MONEY_BAG: SkinDef = {
  id: 'midas.money-bag',
  cls: 'midas',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....ehhe....',
      '..eelhhlee..',
      '.eeeddddeee.',
      '.eelhhhlmee.',
      'eelwhhhllmee',
      'elwhhhllllmd',
      'lhhlldddlmmd',
      'lhllldhdlmmd',
      '.lllldddmmd.',
      '.lllmmmmmdd.',
      '..mmmmmdde..',
      '....eeee....',
    ],
    palette: { ...GOLD },
    lod: LOD,
  },
  trail: { kind: 'plain', colors: ['rgba(207,148,32,0.3)'] },
};

/** 5. Lucky die: a gilded die with bevelled edges showing the five face. */
const LUCKY_DIE: SkinDef = {
  id: 'midas.lucky-die',
  cls: 'midas',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....eeee....',
      '..hwwhhhhd..',
      '.heelllleed.',
      '.heelllleed.',
      'ehllllllmmde',
      'ehllleelmmde',
      'ehllleelmmde',
      'ehllllmmmmde',
      '.heellmmeed.',
      '.heemmmmeed.',
      '..dddddddd..',
      '....eeee....',
    ],
    palette: { e: '#3e2000', d: '#7a4e08', m: '#b07410', l: '#cf9420', h: '#e0b040', w: '#fff4d6' },
    lod: LOD,
  },
  trail: { kind: 'plain', colors: ['rgba(207,148,32,0.3)', 'rgba(255,240,200,0.3)'] },
};

/** 6. Pirate doubloon: a dark coin with a small skull stamped high over a big X of crossed bones, bright rim. */
const DOUBLOON: SkinDef = {
  id: 'midas.doubloon',
  cls: 'midas',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....hhll....',
      '..hwhhhhdm..',
      '.hdhhhhhhdm.',
      '.hdhehhehdm.',
      'hdhddhhddhdm',
      'lddhddddhddm',
      'ldddhddhdddm',
      'lddddhhdddde',
      '.ddddhhddde.',
      '.mddhddhdde.',
      '..hhddddhh..',
      '....mmee....',
    ],
    palette: { ...GOLD, d: '#5e3a06', m: '#9a6410', e: '#3a2000' },
    lod: { fill: '#9a6410', rim: '#3a2000' },
  },
  trail: { kind: 'plain', colors: ['rgba(207,148,32,0.3)', 'rgba(240,210,140,0.3)'] },
};

/** 7. Bronze medal: dull gold-bronze (h 32–36°, darker than the golds) on a small dark-red ribbon, rim, embossed star. */
const BRONZE_MEDAL: SkinDef = {
  id: 'midas.bronze-medal',
  cls: 'midas',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....rrre....',
      '..eeerreee..',
      '.eeeddddeee.',
      '.eedllllldee',
      'edlwllllldde',
      'dlwllhlllddd',
      'dllhhhhhdddd',
      'dlllhhhddddd',
      '.dllhdhdddd.',
      '.dldddddddd.',
      '..dddddddd..',
      '....dddd....',
    ],
    palette: { l: '#b8822c', h: '#d6a040', d: '#7a5018', e: '#3e2a0a', r: '#7a2420', w: '#fff4d6' },
    lod: { fill: '#98661e', rim: '#3e2a0a' },
  },
  trail: { kind: 'plain', colors: ['rgba(162,112,46,0.34)'] },
};

/** 8. Gold piggy bank: ears, eyes, a rosy snout and a coin slot on top. */
const PIGGY: SkinDef = {
  id: 'midas.piggy',
  cls: 'midas',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....leel....',
      '..ldllllml..',
      '.llddllddmm.',
      '.lwwlllllmm.',
      'lwllellelmmm',
      'lllllllllmmd',
      'llllppppmmmd',
      'lllpeppepmmd',
      '.llpppppmmd.',
      '.mmmmmmmmdd.',
      '..mmmmmddd..',
      '....dddd....',
    ],
    palette: { l: '#cf9420', m: '#b07410', d: '#7a4e08', p: '#e8a070', e: '#3a1a08', w: '#fff4d6' },
    lod: LOD,
  },
  trail: { kind: 'plain', colors: ['rgba(212,148,96,0.32)'] },
};

// ============================================================ uncommons

/** 9. Crown band: a gold band set with rubies and sapphires across the middle. */
const CROWN_JEWEL: SkinDef = {
  id: 'midas.crown-jewel',
  cls: 'midas',
  rarity: 'uncommon',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....hhll....',
      '..hwwhllmm..',
      '.hwhllllmmm.',
      '.lllllllmmd.',
      'dddddddddddd',
      'lrrlbblrrlbd',
      'lrrlbblrrlbd',
      'dddddddddddd',
      '.mmmmmmmmde.',
      '.mmmmmmmdde.',
      '..mmmmddee..',
      '....eeee....',
    ],
    palette: { ...GOLD, r: '#c01830', b: '#2a54c0' },
    lod: LOD,
    outline: '#f4d27a',
  },
  trail: { kind: 'twoTone', colors: ['rgba(224,176,64,0.4)', 'rgba(190,30,50,0.38)'], width: 0.9 },
};

/** 10. Lapis band: curved royal stripes of deep lapis blue over gold. */
const LAPIS_BAND: SkinDef = {
  id: 'midas.lapis-band',
  cls: 'midas',
  rarity: 'uncommon',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....hhhl....',
      '..hwwhhllm..',
      '.bwbhhllmmb.',
      '.hbbbllmbbm.',
      'lhhlbbbbbmmd',
      'bbllllmmmmdb',
      'lbbbmmmmdbbd',
      'mmmbbbbbbmdd',
      '.mmmmmmmdde.',
      '.bbmmmddebb.',
      '..dbbbbbbe..',
      '....eeee....',
    ],
    palette: { ...GOLD, b: '#1e3c8e' },
    lod: LOD,
    outline: '#f0cc70',
  },
  trail: { kind: 'twoTone', colors: ['rgba(224,176,64,0.42)', 'rgba(40,70,160,0.42)'], width: 0.9 },
};

/** 11. Sun medallion: a gold disc with rays all round, on a mid-dark gold ground. */
const SUN_MEDALLION: SkinDef = {
  id: 'midas.sun-medallion',
  cls: 'midas',
  rarity: 'uncommon',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....ehhe....',
      '..eeehheee..',
      '.eheehleele.',
      '.eehhhhllee.',
      'eeehwhhlmeee',
      'lhhhhhllmmmd',
      'lhhhhlllmmmd',
      'eeellllmmeee',
      '.eellmmmmee.',
      '.eleemmeeme.',
      '..eeemmeee..',
      '....emme....',
    ],
    palette: { ...GOLD, e: '#6a4410', h: '#d4a034', l: '#b88020', m: '#9a6614' },
    lod: { fill: '#9a6614', rim: '#4a2a00' },
    outline: '#e8c068',
  },
  trail: { kind: 'tapered', colors: ['rgba(207,148,32,0.42)', 'rgba(255,240,200,0.6)'], width: 1 },
};

/** 12. Golden apple: a polished metal apple (dark gold shading bottom-right, cream specular), stem and green-gold leaf. */
const GOLDEN_APPLE: SkinDef = {
  id: 'midas.golden-apple',
  cls: 'midas',
  rarity: 'uncommon',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....eekg....',
      '..eeeekggg..',
      '.ellhdkllme.',
      '.lwwhhllmmd.',
      'lwhhhllllmmd',
      'lhhhlllmmmdk',
      'lhllllmmmmdk',
      'llllmmmmmddk',
      '.lmmmmmmddk.',
      '.mmmmmmdddk.',
      '..mdddddkk..',
      '....kkkk....',
    ],
    palette: { e: GROUND, h: '#d4a038', l: '#b8801c', m: '#946010', d: '#6a4208', k: '#4a2a00', g: '#8aa828', w: '#fff4d6' },
    lod: { fill: '#946010', rim: '#4a2a00' },
    outline: '#f4d47e',
  },
  trail: { kind: 'tapered', colors: ['rgba(207,148,32,0.42)', 'rgba(190,200,90,0.55)'], width: 1 },
};

/** 13. Golden key: an ornate skeleton key lying diagonally on a mid-dark gold ground: ring bow with a ruby, shaft, two teeth. */
const GOLDEN_KEY: SkinDef = {
  id: 'midas.golden-key',
  cls: 'midas',
  rarity: 'uncommon',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....eeee....',
      '..hhhleeee..',
      '.hwhhlmeeee.',
      'ehwrrlmeeeee',
      'elhrqmdeeeee',
      'ellmmddeeeee',
      'eemmddhleeee',
      'eeeeeemhleee',
      '.eeeeeemhle.',
      '.eeeehhemhl.',
      '..eehlmeem..',
      '....eeee....',
    ],
    palette: { ...GOLD, e: '#6e4612', d: '#9a6410', m: '#c08418', l: '#dcaa38', h: '#eebe50', r: '#e02040', q: '#ff9aa8' },
    lod: LOD,
    outline: '#f4d47e',
  },
  trail: { kind: 'tapered', colors: ['rgba(207,148,32,0.45)', 'rgba(255,236,190,0.6)'], width: 0.9 },
};

/** 14. Spinning coin: a star with a ruby on the face, a laurel wreath round a sapphire on the back; spins edge-on between. */
const FLIP_FACE = [
  '....hhhl....',
  '..hwwhhllm..',
  '.hwddhhdddm.',
  '.hdddhhdddm.',
  'hdhhhhhhhhdm',
  'lddhhrrhhddm',
  'ldddhhhhdddm',
  'lddhhddhhdde',
  '.mdhddddhde.',
  '.mmddddddee.',
  '..mmmmmeee..',
  '....eeee....',
];
const FLIP_TURN = [
  '....mhhm....',
  '..mmwwhlmm..',
  '.dmmdhhdmmd.',
  '.dmmdhhdmmd.',
  'ddmmhhhhmmde',
  'ddmmhrrhmmde',
  'ddmmdhhdmmde',
  'ddmmhddhmmde',
  '.dmmddddmmd.',
  '.dmmmmmmmmd.',
  '..dmmmmmmd..',
  '....dmmd....',
];
const FLIP_EDGE = [
  '....dwld....',
  '..eddwlldd..',
  '.eeddhlmdde.',
  '.eedmhlmdde.',
  'eeeddhlmddee',
  'eeedmhlmddee',
  'eeeddhlmddee',
  'eeedmhlmddee',
  '.eeddhlmdde.',
  '.eedmhlmdde.',
  '..eddmmmdd..',
  '....dmmd....',
];
const FLIP_BACK = [
  '....hhhl....',
  '..hwwhhllm..',
  '.hwdddddddm.',
  '.hdhddddhdm.',
  'hdhddddddhdm',
  'ldhddhhddhdm',
  'ldhdhsshdhdm',
  'lddhdhhdhdde',
  '.mddhhhhdde.',
  '.mmddddddee.',
  '..mmmmmeee..',
  '....eeee....',
];
const FLIP_COIN: SkinDef = {
  id: 'midas.flip-coin',
  cls: 'midas',
  rarity: 'rare',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: FLIP_FACE,
    palette: { ...GOLD, r: '#e02040', s: '#3a70f0' },
    lod: LOD,
    anim: { frames: [FLIP_TURN, FLIP_EDGE, FLIP_BACK], fps: 8, pingPong: true },
    outline: '#f6d680',
  },
  trail: { kind: 'dots', colors: ['#e0b040', '#b07410', '#fff0c0'], count: 5, width: 0.7 },
  effects: {
    bounce: { shape: 'coin', colors: ['#e0b040', '#cf9420', '#fff0c0'], count: 5, speed: 5, size: 0.32, life: 0.45, gravity: 14 },
  },
};

/** 15. Hourglass: a gold frame (caps, posts) with dark glass bulbs; gold sand runs from top to bottom through a 1-px stream. */
const HG_FRAME = [
  '....gggg....',
  '..hwwhhhhm..',
  '.gmmmmmmmdg.',
  'gglqqqqqqmgg',
  'gglgqqqqgmgg',
  'gglggqqggmgg',
  'gglggqqggmgg',
  'gglgqqqqgmgg',
  'gglqqqqqqmgg',
  '.ghhhhhhmmg.',
  '..mmmmmdde..',
  '....ggge....',
];
/** Sand per frame: top bulb emptying, falling stream, bottom pile growing. */
const HG_SAND: readonly PixelGrid[] = [
  ['', '', '', '', '....ssss....', '.....ss.....', '.....s......', '............', '.....ss.....'],
  ['', '', '', '', '.....ss.....', '.....ss.....', '.....s......', '.....s......', '....ssss....'],
  ['', '', '', '', '............', '.....ss.....', '......s.....', '.....ss.....', '...ssssss...'],
  ['', '', '', '', '............', '.....s......', '.....s......', '....ssss....', '...ssssss...'],
];
const HG_FRAMES = HG_SAND.map((sand) => over(HG_FRAME, sand));
const HOURGLASS: SkinDef = {
  id: 'midas.hourglass',
  cls: 'midas',
  rarity: 'rare',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: HG_FRAMES[0]!,
    palette: { ...GOLD, g: GROUND, q: '#3a2808', s: '#f6c850' },
    lod: LOD,
    anim: { frames: HG_FRAMES.slice(1), fps: 3 },
    outline: '#f8dc8c',
  },
  trail: { kind: 'sparkle', colors: ['rgba(224,176,64,0.38)', '#f6c850', '#fff4d6'], count: 6 },
  effects: {
    bounce: { shape: 'square', colors: ['#f6c850', '#e0b040', '#fff4d6'], count: 6, speed: 5, size: 0.2, life: 0.45, gravity: 16 },
  },
};

/**
 * 16. Armillary sphere: a bright gold outer ring, a dark-gold sphere inside crossed by a tilted equator and a
 * meridian ring that turns (it narrows to an edge and widens again), a sun gem at the centre that pulses.
 * Frame k is drawn once at load.
 */
function armillary(k: number): string[] {
  // Meridian ring per frame: [x offsets from the centre column pair at rows 3–8, top/bottom cap columns].
  const side = [3, 2, 1, 0][k]!;
  const g = [
    '....hhll....',
    '..hddddddl..',
    '.hddddddddm.',
    '.hddddddddm.',
    'hdddddddddde',
    'lddddddddddm',
    'lddddddddddm',
    'mddddddddddm',
    '.mddddddddm.',
    '.mddddddddm.',
    '..mddddddm..',
    '....mmme....',
  ].map((r) => [...r]);
  const put = (x: number, y: number, ch: string): void => {
    if (g[y]?.[x] !== undefined && g[y]![x] !== '.') g[y]![x] = ch;
  };
  // meridian (turning): left/right sides at 5 - side and 6 + side for rows 3–8, closing at rows 1–2 and 9–10
  const lx = 5 - side;
  const rx = 6 + side;
  for (let y = 3; y <= 8; y++) {
    put(lx, y, 'l');
    put(rx, y, 'l');
  }
  for (let x = lx; x <= rx; x++) {
    const capTop = side >= 2 ? 2 : 1;
    if (side === 0 || x === lx || x === rx || side < 2) {
      put(x, capTop, 'l');
      put(x, 11 - capTop, 'm');
    }
  }
  if (side >= 2) {
    for (let x = lx + 1; x <= rx - 1; x++) {
      put(x, 1, 'l');
      put(x, 10, 'm');
    }
  }
  if (side === 0) {
    for (let y = 1; y <= 10; y++) {
      put(5, y, 'l');
      put(6, y, 'l');
    }
  }
  // equator (fixed): a flat ring round the middle, front arc brighter
  for (let x = 3; x <= 8; x++) {
    put(x, 4, 'l');
    put(x, 7, 'h');
  }
  for (const y of [5, 6]) {
    put(1, y, 'h');
    put(2, y, 'h');
    put(9, y, 'h');
    put(10, y, 'h');
  }
  // sun gem, pulsing
  for (const [x, y] of [[5, 5], [6, 5], [5, 6], [6, 6]] as const) put(x, y, k % 2 === 0 ? 'y' : 'Y');
  put(2, 1, 'w');
  put(3, 1, 'w');
  put(1, 2, 'w');
  return g.map((r) => r.join(''));
}
const ARM_FRAMES = [0, 1, 2, 3].map(armillary);
const ARMILLARY: SkinDef = {
  id: 'midas.armillary',
  cls: 'midas',
  rarity: 'rare',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: ARM_FRAMES[0]!,
    palette: { ...GOLD, d: '#6a4208', y: '#ff9a30', Y: '#fff0b0' },
    lod: LOD,
    anim: { frames: ARM_FRAMES.slice(1), fps: 5, pingPong: true },
    outline: '#f8dc8c',
  },
  trail: { kind: 'ribbon', colors: ['rgba(224,176,64,0.42)', 'rgba(255,240,190,0.7)'], width: 0.9, wave: 2 },
  effects: {
    bounce: { shape: 'star', colors: ['#fff0b0', '#e0b040', '#ff9a30'], count: 5, speed: 5.5, size: 0.3, life: 0.4 },
  },
};

/** 17. Trophy: a gold cup with two handles, a ruby on the bowl, stem and base; a shine sweeps across, a star flashes on the rim. */
const TROPHY_BASE = [
  '....gggg....',
  '..hwwhhhhm..',
  'glhwhhhllmmg',
  'lghhhrrllmgm',
  'gllhhrrlmmmg',
  'gggllllmmggg',
  'ggggglmggggg',
  'gggglhmmgggg',
  '.ggllllmmgg.',
  '.ghhhhhhmmg.',
  '..mmmmmdde..',
  '....ggge....',
];
const TROPHY_STAR = over(TROPHY_BASE, ['', '.......www..', '........w...']);
const TROPHY: SkinDef = {
  id: 'midas.trophy',
  cls: 'midas',
  rarity: 'rare',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: TROPHY_BASE,
    palette: { ...GOLD, h: '#cc9a38', l: '#b07e1c', m: '#946214', d: '#6a4208', g: '#5e3c0c', r: '#e02040' },
    lod: { fill: '#946214', rim: '#4a2a00' },
    anim: { frames: [sweep(TROPHY_BASE, 5, 'lm'), sweep(TROPHY_BASE, 10, 'lm'), TROPHY_STAR], fps: 6 },
    outline: '#f8dc8c',
  },
  trail: { kind: 'sparkle', colors: ['rgba(224,176,64,0.38)', '#fff4d6', '#e02040'], count: 6 },
  effects: {
    bounce: { shape: 'star', colors: ['#fff4d6', '#e0b040'], count: 4, speed: 5.5, size: 0.3, life: 0.4 },
  },
};

// ================================================================ epics

/** 18. Dragon's hoard: dragon scales with a slit eye that blinks above a heap of bright coins. */
const HOARD_OPEN = [
  '....mmdm....',
  '..wwmdmmdm..',
  '.wdddddddmd.',
  '.mdaaaaaadm.',
  'mdabbbkbbadm',
  'mdaabbkbaadd',
  'dmddaaaadddd',
  'dhhddhhddhhd',
  '.llhhlwhhlm.',
  '.hwllhhllmd.',
  '..lmhhlmde..',
  '....mlde....',
];
const HOARD_GLINT = over(HOARD_OPEN, ['', '', '', '', '...w', '', '', '.w.......w', '', '......w']);
const HOARD_HALF = over(HOARD_OPEN, ['', '', '', '.mddddddddm.', '..ddddkddd..', '', '', '', '', '', '', '']);
const HOARD_SHUT = over(HOARD_OPEN, ['', '', '', '.mddddddddm.', '..dddddddd..', '..kkkkkkkk..', '', '', '', '', '', '']);
const DRAGON_HOARD: SkinDef = {
  id: 'midas.dragon-hoard',
  cls: 'midas',
  rarity: 'epic',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: HOARD_OPEN,
    palette: { ...GOLD, a: '#c26a0a', b: '#f0b030', k: '#1a0c00' },
    lod: LOD,
    anim: { frames: [HOARD_GLINT, HOARD_HALF, HOARD_SHUT], fps: 4, pingPong: true },
    outline: '#f6d27a',
    glow: { color: 'rgba(215,150,40,0.85)', radius: 1.1, pulse: 0.8 },
  },
  trail: { kind: 'glow', colors: ['rgba(200,130,20,0.3)', 'rgba(230,180,70,0.55)', 'rgba(255,240,200,0.85)'], width: 1.6, length: 1.5 },
  effects: {
    bounce: { shape: 'coin', colors: ['#e0b040', '#fff0c0', '#cf9420'], count: 9, speed: 7, size: 0.42, life: 0.5, gravity: 14 },
    aura: { kind: 'halo', shape: 'coin', colors: ['#e0b040', '#cf9420', '#fff0c0'], count: 6, size: 1.05, speed: 0.45, dot: 0.32 },
    ambient: { shape: 'coin', colors: ['#e0b040', '#cf9420', '#fff0c0'], rate: 12, size: 0.38, speed: 0.5, life: 1.2, gravity: 2.5, spread: 0.6 },
    breakTint: { colors: ['#e0b040', '#fff0c0'], count: 3, shape: 'coin' },
  },
};

/** 19. Jackpot: a gold slot-reel ball; a dark window band shows one big symbol that cycles (star, ruby, coin, sparkle) while rim lights chase. */
const JP_BASE = [
  '....hhhl....',
  '..hwwhhllm..',
  '.hwohohololm',
  'dddddddddddd',
  'deeeeeeeeeed',
  'deeeeeeeeeed',
  'deeeeeeeeeed',
  'deeeeeeeeeed',
  'dddddddddddd',
  '.momomomomd.',
  '..mmmmmdde..',
  '....eeee....',
];
const JP_SYMBOLS: readonly PixelGrid[] = [
  ['', '', '', '', '.....yy.....', '...yyyyyy...', '....yyyy....', '....y..y....'],
  ['', '', '', '', '....rqqr....', '...rrrrrr...', '....rrrr....', '.....rr.....'],
  ['', '', '', '', '....yyyy....', '...yyddyy...', '...yyddyy...', '....yyyy....'],
  ['', '', '', '', '.....ww.....', '...wwyyww...', '...wwyyww...', '.....ww.....'],
];
/** Frame k: symbol k in the window; rim lights 'o' at alternate spots light up ('L') in turn. */
const JP_FRAMES = JP_SYMBOLS.map((sym, k) => {
  let i = 0;
  const lit = over(JP_BASE, sym).map((row) => [...row].map((ch) => (ch === 'o' ? ((i++ + k) % 2 === 0 ? 'L' : 'o') : ch)).join(''));
  return lit;
});
const JACKPOT: SkinDef = {
  id: 'midas.jackpot',
  cls: 'midas',
  rarity: 'epic',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: JP_FRAMES[0]!,
    palette: { ...GOLD, o: '#8a5a10', L: '#fff2b0', y: '#f8d060', r: '#e02040', q: '#ff9aa8' },
    lod: LOD,
    anim: { frames: JP_FRAMES.slice(1), fps: 4 },
    outline: '#f8d880',
    glow: { color: 'rgba(235,180,60,0.85)', radius: 1.1, pulse: 2 },
  },
  trail: { kind: 'pixelDust', colors: ['#e0b040', '#fff4d6', '#e02040', '#f8d060'], count: 8, width: 1.6, length: 1.5 },
  effects: {
    bounce: { shape: 'star', colors: ['#f8d060', '#fff4d6', '#e02040'], count: 9, speed: 7, size: 0.42, life: 0.45 },
    aura: { kind: 'rays', color: 'rgba(250,210,110,0.6)', count: 10, size: 1.6, speed: 0.35 },
    ambient: { shape: 'coin', colors: ['#e0b040', '#f8d060', '#fff4d6'], rate: 12, size: 0.38, speed: 0.9, life: 1.1, gravity: 3, spread: 0.6 },
    breakTint: { colors: ['#f8d060', '#e0b040'], count: 3, shape: 'coin' },
  },
};

// ============================================================= legendary

/** A two-arm spiral of molten gold, lit top-left; `phase` turns it (runs once at load). */
function swirl(phase: number): string[] {
  const tones = 'edmlh';
  const out: string[] = [];
  for (let y = 0; y < 12; y++) {
    let row = '';
    for (let x = 0; x < 12; x++) {
      const dx = x + 0.5 - 6;
      const dy = y + 0.5 - 6;
      const r = Math.hypot(dx, dy) / 6;
      if (r > 1) {
        row += '.';
        continue;
      }
      const lit = -(dx * 0.62 + dy * 0.78) / 6;
      const band = Math.sin(2 * Math.atan2(dy, dx) + 10 * r - phase);
      const lv = 2 + (lit > 0.3 ? 1 : lit < -0.35 ? -1 : 0) + (band > 0.3 ? 1 : band < -0.3 ? -1 : 0);
      row += tones[Math.max(0, Math.min(4, lv))];
    }
    out.push(row);
  }
  return out;
}
/** The crown across the top (rows 0–5), on its own dark ground so the three points read. */
const KR_CROWN = [
  '....ecce....',
  '..ceecceec..',
  '.wcceccecce.',
  '.wcccccccce.',
  'ecrcscscrcce',
  'dmmmmmmmmmmd',
];
/** Frame k: the swirl turned by k quarter-phases, the crown on top, a glint travelling along the crown band. */
const KR_FRAMES = [0, 1, 2, 3].map((k) => {
  const g = over(swirl((k * Math.PI) / 2), KR_CROWN);
  const x = 2 + k * 2;
  const swap = k % 2 === 1;
  return g.map((row, y) => {
    let r = y === 3 ? row.slice(0, x) + 'WW' + row.slice(x + 2) : row;
    if (y === 4 && swap) r = r.replace(/[rs]/g, (c) => (c === 'r' ? 's' : 'r'));
    if (y === 0 && k === 2) r = r.replace('cc', 'WW');
    return r;
  });
});
const COIN7 = ['..ddd..', '.dhhhd.', 'dhhwhhd', 'dhwhhld', 'dhhhlld', '.dllld.', '..ddd..'];
const COIN7_PAL = { d: '#7a4e08', h: '#e0b040', l: '#b07410', w: '#fff4d6' };
const CROWN7 = ['c..c..c', 'c..c..c', 'cc.c.cc', 'ccccccc', 'crcscrc', 'ccccccc', 'ddddddd'];
const KINGS_RANSOM: SkinDef = {
  id: 'midas.kings-ransom',
  cls: 'midas',
  rarity: 'legendary',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: KR_FRAMES[0]!,
    palette: { ...GOLD, c: '#f8d060', r: '#e02040', s: '#3a70f0', W: '#ffffff' },
    lod: LOD,
    anim: { frames: KR_FRAMES.slice(1), fps: 8 },
    outline: '#ffe08a',
    glow: { color: 'rgba(240,185,60,0.9)', radius: 1.2, pulse: 1.4 },
  },
  trail: { kind: 'comet', colors: ['rgba(210,150,40,0.22)', 'rgba(232,184,72,0.5)', 'rgba(255,244,214,0.85)', '#ffe08a'], width: 1.7, length: 1.6 },
  effects: {
    bounce: { shape: 'coin', colors: ['#e0b040', '#fff0c0', '#ffffff'], count: 11, speed: 8, size: 0.45, life: 0.5, gravity: 14 },
    aura: { kind: 'pulseRing', color: 'rgba(250,215,120,0.75)', size: 2, speed: 0.9, width: 0.1 },
    ambient: { shape: 'coin', colors: ['#e0b040', '#fff4d6', '#ffe08a'], rate: 12, size: 0.4, speed: 0.6, life: 1.2, gravity: 2, spread: 0.65 },
    breakTint: { colors: ['#e0b040', '#fff0c0'], count: 3, shape: 'coin' },
    orbit: {
      sprites: [
        { rows: CROWN7, palette: { c: '#ffd25a', r: '#e02040', s: '#3a70f0', d: '#a86e10' } },
        { rows: COIN7, palette: COIN7_PAL },
        { rows: COIN7, palette: COIN7_PAL },
      ],
      radius: 1.15,
      speed: 0.7,
      size: 0.55,
      tilt: 0.5,
      smear: true,
    },
    breakBurst: { shape: 'coin', colors: ['#e0b040', '#fff0c0', '#cf9420'], count: 14, speed: 9, size: 0.4, life: 0.5, ring: true, flash: 'rgba(255,230,160,0.8)' },
    spawn: { kind: 'pillar', colors: ['#ffe08a', '#fff4d6'], duration: 0.7, count: 14 },
  },
};

export const MIDAS_SKINS: readonly SkinDef[] = [
  COIN_STACK,
  BULLION,
  TARNISHED,
  MONEY_BAG,
  LUCKY_DIE,
  DOUBLOON,
  BRONZE_MEDAL,
  PIGGY,
  CROWN_JEWEL,
  LAPIS_BAND,
  SUN_MEDALLION,
  GOLDEN_APPLE,
  GOLDEN_KEY,
  FLIP_COIN,
  HOURGLASS,
  ARMILLARY,
  TROPHY,
  DRAGON_HOARD,
  JACKPOT,
  KINGS_RANSOM,
];
