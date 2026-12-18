/**
 * Explosive box skins (content session for "explosive"; docs/specs/skins.md §1).
 *
 * 20 box skins: 8 common, 5 uncommon, 4 rare, 2 epic, 1 legendary.
 * Concepts and fixed ids: qa/skins/explosive/concepts.md. Names and flavour
 * text: src/text/skins/explosive.ts.
 *
 * Class identity kept on every skin: a red / bomb-black body, a lighter-red
 * core and a tiny bright fuse spark at the top right (rows 1–2, columns 8–9).
 * Yellow is only ever the spark or a small accent (never reads as Burning).
 * Light comes from the top left; the bottom right is shaded.
 *
 * The few grids built by code (pinwheel, reactor) are made once when this file
 * loads, never in the game loop.
 */
import type { PixelGrid, SkinDef } from './types';

// ------------------------------------------------------------ shared bits

/** The 12 × 12 circle every body fills ('#' = inside). */
const CIRCLE: PixelGrid = [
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

/** Fuse spark colours shared by every skin (the class mark). */
const SPARK_Y = '#ffd84a';
const SPARK_W = '#ffffff';

/** Builds a 12 × 12 grid from a function of (x, y), cut to the circle. */
function paint(fn: (x: number, y: number) => string): string[] {
  const out: string[] = [];
  for (let y = 0; y < 12; y++) {
    let row = '';
    for (let x = 0; x < 12; x++) row += CIRCLE[y]![x] === '#' ? fn(x, y) : '.';
    out.push(row);
  }
  return out;
}

/** Puts the fuse spark (y, w) and the fuse stub (f) at the top right. */
function withSpark(g: PixelGrid, spark: readonly (readonly [number, number, string])[] = SPARK_A): string[] {
  const rows = g.map((r) => [...r]);
  for (const [x, y, ch] of spark) rows[y]![x] = ch;
  return rows.map((r) => r.join(''));
}
const SPARK_A = [
  [8, 1, 'y'],
  [9, 1, 'w'],
  [9, 2, 'y'],
  [8, 2, 'f'],
] as const;

// ================================================================ commons

/** 1. Cherry bomb: glossy cherry-red toy bomb, big soft highlight. */
const CHERRY_BOMB: SkinDef = {
  id: 'explosive.cherry-bomb',
  cls: 'explosive',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....RRRR....',
      '..RRRRRRyw..',
      '.RHHRRRRfyR.',
      '.RHHLRRRRRR.',
      'RRLLRRRRRRRR',
      'RRRRRCCRRRRr',
      'RRRRCCCCRRRr',
      'RRRRRCCRRRrr',
      '.RRRRRRRRrr.',
      '.RRRRRRRrrr.',
      '..RRRRrrrr..',
      '....rrrr....',
    ],
    palette: { R: '#e3202c', L: '#ff6a66', H: '#ffe4e2', C: '#ff5450', r: '#981222', f: '#3a1a1a', y: SPARK_Y, w: SPARK_W },
  },
  trail: { kind: 'plain', colors: ['rgba(255,50,60,0.32)', 'rgba(255,150,150,0.4)'] },
};

/** 2. Sea mine: black iron mine with red horn studs round the edge, red core dot. */
const SEA_MINE: SkinDef = {
  id: 'explosive.sea-mine',
  cls: 'explosive',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....eSSe....',
      '..SSeeeeyw..',
      '.SSgKKKKfye.',
      '.egKKKKKKKe.',
      'eKKKKKKKKKKe',
      'SSKKKCCKKKSS',
      'SSKKKCCKKkSS',
      'eKKKKKKKKkke',
      '.eKKKKKKkke.',
      '.SSKKKKkkSS.',
      '..SSekkeSS..',
      '....eSSe....',
    ],
    palette: { K: '#4a1e26', k: '#5e1820', e: '#a01820', g: '#7a4a52', S: '#ff3a3a', C: '#ff6a5a', f: '#1c0c0e', y: SPARK_Y, w: SPARK_W },
  },
  trail: { kind: 'plain', colors: ['rgba(255,42,42,0.3)'] },
};

/** 3. Powder keg: red staves in two reds, two black hoops, a lighter bung. */
const POWDER_KEG: SkinDef = {
  id: 'explosive.powder-keg',
  cls: 'explosive',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....RRrr....',
      '..rrRRrryw..',
      '.LrrRRrrfyR.',
      'KKKKKKKKKKKK',
      'LLrrRRrrRRrD',
      'LLrrRCCrRRrD',
      'RRrrRCCrRRrD',
      'RRrrRRrrRRDD',
      'KKKKKKKKKKKK',
      '.RrrRRrrRDD.',
      '..rrRRrrDD..',
      '....RDDD....',
    ],
    palette: { R: '#e02a30', r: '#a8161f', L: '#ff6058', D: '#6a0e16', K: '#2a1216', C: '#ff8a78', f: '#3a1a1a', y: SPARK_Y, w: SPARK_W },
  },
  trail: { kind: 'plain', colors: ['rgba(200,30,40,0.32)'] },
};

/** 4. Ladybug: red shell, round black spots, black head cap; the spark is its antenna. */
const LADYBUG: SkinDef = {
  id: 'explosive.ladybug',
  cls: 'explosive',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....KKKK....',
      '..RKKKKKyw..',
      '.RHHRRRRRyo.',
      '.RHRRKKRRRR.',
      'RKKRRKKRRKKR',
      'RKKRRRRRRKKr',
      'RRRRRRRRRRRr',
      'RRRKKRRKKRrr',
      '.RRKKRRKKrr.',
      '.RRRRRRRrrr.',
      '..RRRKKrrr..',
      '....rrrr....',
    ],
    palette: { R: '#f0202a', r: '#a8121e', H: '#ff9a90', K: '#1e0a0c', o: '#ff5a2a', y: SPARK_Y, w: SPARK_W },
  },
  trail: { kind: 'plain', colors: ['rgba(255,40,50,0.3)'] },
};

/** 5. Firecracker: red paper wrap, diagonal dark-red stripes, one thin gold band. */
const FIRECRACKER: SkinDef = {
  id: 'explosive.firecracker',
  cls: 'explosive',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....LddR....',
      '..LLddRRyw..',
      '.LLddRRRfyR.',
      '.RddRRRddRR.',
      'RddRRRddRRRd',
      'ddRRRddRRRdd',
      'RRRRddRRRddr',
      'GGGGGGGGGGgg',
      '.RddRRRddrr.',
      '.ddRRRddrrr.',
      '..RRRddrrr..',
      '....ddrr....',
    ],
    palette: { R: '#e8222e', L: '#ff5a56', r: '#a81420', d: '#7a0c18', G: '#f0b830', g: '#b07a18', f: '#3a1a1a', y: SPARK_Y, w: SPARK_W },
  },
  trail: { kind: 'plain', colors: ['rgba(240,40,50,0.3)', 'rgba(255,120,120,0.35)'] },
};

/** 6. Pineapple: dark maroon grenade, chunky segments, a red-hot middle segment, grey pin cap. */
const PINEAPPLE: SkinDef = {
  id: 'explosive.pineapple',
  cls: 'explosive',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....gggg....',
      '..mKMggMyw..',
      '.mMKmMMMfyM.',
      '.KKKKKKKKKK.',
      'mMMKHCCCKmMM',
      'MMMKCCCCKMMn',
      'MMMKCCCcKMnn',
      'MMMKCCccKnnn',
      '.KKKKKKKKKK.',
      '.mMKmMMnKnn.',
      '..MKMMnnKn..',
      '....Mnnn....',
    ],
    palette: { M: '#922232', m: '#c83c48', n: '#6e1824', K: '#2e1214', C: '#e8262e', c: '#a8161f', H: '#ff6a5a', g: '#8a8488', f: '#3a1a1a', y: SPARK_Y, w: SPARK_W },
    lod: { fill: '#8a1c28', rim: '#ff3a3a' },
  },
  trail: { kind: 'plain', colors: ['rgba(160,30,40,0.35)'] },
};

/** 7. Lava rock: black basalt with jagged glowing-red cracks. */
const LAVA_ROCK: SkinDef = {
  id: 'explosive.lava-rock',
  cls: 'explosive',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....KKKK....',
      '..KgKKKKyw..',
      '.KggKRKKfyK.',
      '.KgKKRRKKKK.',
      'KKKKKKRKKKKK',
      'KRRKKRCRKKKk',
      'KKRRCCRKKRRk',
      'KKKKRKKKRRkk',
      '.KKKRKKRKkk.',
      '.KKRRKKRkkk.',
      '..KRKKkRkk..',
      '....kkkk....',
    ],
    palette: { K: '#401c22', k: '#6a1420', g: '#6a4048', R: '#ff2a2a', C: '#ff8a80', f: '#140808', y: SPARK_Y, w: SPARK_W },
    lod: { fill: '#7a1820', rim: '#ff3a3a' },
  },
  trail: { kind: 'plain', colors: ['rgba(255,40,40,0.3)', 'rgba(255,120,110,0.35)'] },
};

/** 8. Cannonball: black iron ball, a riveted red band, a red glint. */
const CANNONBALL: SkinDef = {
  id: 'explosive.cannonball',
  cls: 'explosive',
  rarity: 'common',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....KKKK....',
      '..KCKKKKyw..',
      '.KCCKKKKfyK.',
      '.KCKKKKKKKK.',
      'KKKKKKKKKKKk',
      'RRRRRRRRRRRr',
      'RoRRoRRoRRor',
      'RRRRRRRRRRrr',
      '.KKKKKKKKkk.',
      '.KKKKKKKkkk.',
      '..KKKKkkkk..',
      '....kkkk....',
    ],
    palette: { K: '#3c1c22', k: '#5e1420', C: '#ff4a44', R: '#d8202a', r: '#8a1018', o: '#ffb0a8', f: '#140808', y: SPARK_Y, w: SPARK_W },
    lod: { fill: '#7a1820', rim: '#ff3a3a' },
  },
  trail: { kind: 'plain', colors: ['rgba(220,40,50,0.3)'] },
};

// ============================================================== uncommons

/** 9. Hazard: black / red diagonal warning stripes round a red core. */
const HAZARD: SkinDef = {
  id: 'explosive.hazard',
  cls: 'explosive',
  rarity: 'uncommon',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....KKRR....',
      '..KRRKKRyw..',
      '.RKKRRKKfyK.',
      '.RRKKRRKKRR.',
      'KKRRKKRRKKrr',
      'RKKRRCCRRKKr',
      'RRKKRCCKrrKK',
      'KRRKKRRKKrrK',
      '.KRRKKrrKKr.',
      '.KKRRKKrrKK.',
      '..KKrrKKrr..',
      '....KrrK....',
    ],
    palette: { R: '#ff2a2a', r: '#b0141e', K: '#1e0c0e', C: '#ff6a5a', f: '#3a1a1a', y: SPARK_Y, w: SPARK_W },
    outline: '#ff6a6a',
  },
  trail: { kind: 'dashed', colors: ['rgba(255,42,42,0.6)', 'rgba(110,8,22,0.75)'] },
};

/** 10. Detonator (Big Red Button): a big round red push-button in a dark-red collar on a black casing, a thin wire and LED below. */
const DETONATOR: SkinDef = {
  id: 'explosive.detonator',
  cls: 'explosive',
  rarity: 'uncommon',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....KKKK....',
      '..KKKKKKyw..',
      '.KKKooooKyK.',
      '.KKohRRRoKK.',
      'KKoRHhRRRoKK',
      'KKohRRRRRoKK',
      'KKoRRRRRroKe',
      'KKoRRRRrroKe',
      '.KKorrrroKe.',
      '.KKKooooKKe.',
      '..KxxLLxxe..',
      '....eeee....',
    ],
    palette: { K: '#341a20', e: '#6a1018', o: '#7a1420', R: '#ff2a2a', r: '#b01020', h: '#ff6a60', H: '#ffc0b8', x: '#c81824', L: '#ff8a80', y: SPARK_Y, w: SPARK_W },
    outline: '#ff4a44',
  },
  trail: { kind: 'tapered', colors: ['rgba(255,40,40,0.4)', '#ff8a80'] },
};

/** 11. Chili bomb: a curled red chili pod with a green stem lying across a black bomb. */
const CHILI_BOMB: SkinDef = {
  id: 'explosive.chili-bomb',
  cls: 'explosive',
  rarity: 'uncommon',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....KKKK....',
      '..KKKKKKyw..',
      '.KGGKKKKfyK.',
      '.KGgRRKKKKK.',
      'KKKRhhRRKKKK',
      'KKKRRhhRRKKe',
      'KKKKRRRhRRKe',
      'KKKKKRRRRRre',
      '.KKKKKRRRre.',
      '.KKKKRRRrKe.',
      '..KKRrrKee..',
      '....eeee....',
    ],
    palette: { K: '#3a1820', e: '#6a1018', R: '#f01420', r: '#a00a16', h: '#ff8a80', G: '#46b43c', g: '#1e6a24', f: '#140808', y: SPARK_Y, w: SPARK_W },
    outline: '#ff5a50',
  },
  trail: { kind: 'tapered', colors: ['rgba(230,20,30,0.45)', '#ff6a5a'] },
};

/** 12. Nitro flask: dark glass, bubbling red liquid in the lower half, a glass shine. */
const NITRO_FLASK: SkinDef = {
  id: 'explosive.nitro-flask',
  cls: 'explosive',
  rarity: 'uncommon',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....KKKK....',
      '..KKKKKKyw..',
      '.KWKKKKKfyK.',
      '.KWKKKKKKKK.',
      'KKWKKKKKKKKK',
      'KKKKKKKKKKKK',
      'SSSSSSSSSSSr',
      'RRhRRRRRRRRr',
      '.RhRRRhRRrr.',
      '.RRRRRhRrrr.',
      '..RRRRrrrr..',
      '....rrrr....',
    ],
    palette: { K: '#2a1216', W: '#ffa0a0', S: '#ff6a5a', R: '#f0202c', r: '#a0101c', h: '#ff8a80', f: '#5a4044', y: SPARK_Y, w: SPARK_W },
    outline: '#ff6a6a',
  },
  trail: { kind: 'twoTone', colors: ['rgba(255,40,50,0.42)', 'rgba(255,90,100,0.4)'] },
};

/** 13. Firework shell: crimson shell with gold star stamps and a seam. */
const FIREWORK_SHELL: SkinDef = {
  id: 'explosive.firework-shell',
  cls: 'explosive',
  rarity: 'uncommon',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: [
      '....LRRR....',
      '..LLRRRRyw..',
      '.LLRGRRRfyR.',
      '.LRGGGRRRRR.',
      'RRRRGRRRRRRR',
      'DDDDDDDDDDDD',
      'RRRRRRRRGRRr',
      'RRRRRRRGGGrr',
      '.RRRRRRRGrr.',
      '.RRGRRRrrrr.',
      '..GGGRrrrr..',
      '....Grrr....',
    ],
    palette: { R: '#c8102e', L: '#f04a5a', r: '#82091c', D: '#3a060e', G: '#ffc93a', f: '#3a1a1a', y: SPARK_Y, w: SPARK_W },
    outline: '#ff8a96',
  },
  trail: { kind: 'twoTone', colors: ['rgba(220,20,50,0.45)', 'rgba(255,200,80,0.3)'] },
};

// ================================================================== rares

/** 14. Countdown: black face, big red digits 3 → 2 → 1 (one per second). */
const DIGIT_3 = ['RRRRRR', 'RRRRRR', 'KKKKRR', 'KRRRRR', 'KRRRRR', 'KKKKRR', 'RRRRRR', 'RRRRRR'];
const DIGIT_2 = ['RRRRRR', 'RRRRRR', 'KKKKRR', 'RRRRRR', 'RRRRRR', 'RRKKKK', 'RRRRRR', 'RRRRRR'];
const DIGIT_1 = ['KKRRKK', 'KRRRKK', 'RRRRKK', 'KKRRKK', 'KKRRKK', 'KKRRKK', 'RRRRRR', 'RRRRRR'];
function countdownFace(d: readonly string[]): string[] {
  return [
    '....KKKK....',
    '..KKKKKKyw..',
    `.KK${d[0]}yK.`,
    `.KK${d[1]}KK.`,
    `KKK${d[2]}KKk`,
    `KKK${d[3]}KKk`,
    `KKK${d[4]}Kkk`,
    `KKK${d[5]}Kkk`,
    `.KK${d[6]}kk.`,
    `.KK${d[7]}kk.`,
    '..KKKKkkkk..',
    '....kkkk....',
  ];
}
const COUNTDOWN: SkinDef = {
  id: 'explosive.countdown',
  cls: 'explosive',
  rarity: 'rare',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: countdownFace(DIGIT_3),
    palette: { K: '#24100f', k: '#4a0c14', R: '#ff2a2a', y: SPARK_Y, w: SPARK_W },
    anim: { frames: [countdownFace(DIGIT_2), countdownFace(DIGIT_1)], fps: 2 },
    outline: '#ff4a44',
  },
  trail: { kind: 'dots', colors: ['#ff2a2a', '#ff8a80'], count: 5 },
  effects: {
    bounce: { shape: 'spark', colors: ['#ff2a2a', '#ffffff'], count: 6, speed: 6, size: 0.25, life: 0.35 },
  },
};

/** 15. Sparkler: a red bomb with a black fuse cord wrapped across it; the spark at its end fizzes and jumps. */
const SPARKLER_BASE = [
  '....RRRR....',
  '..RRRRRRyw..',
  '.RHHRRRRccR.',
  '.RHRRRRccRR.',
  'RRRRCCccRRRr',
  'RRRCCccRRRRr',
  'RRRRccRRRRrr',
  'RRRccRRRRRrr',
  '.RccRRRRRrr.',
  '.ccRRRRRrrr.',
  '..RRRRrrrr..',
  '....rrrr....',
];
const SPARKLER: SkinDef = {
  id: 'explosive.sparkler',
  cls: 'explosive',
  rarity: 'rare',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: SPARKLER_BASE,
    palette: { R: '#e8202a', r: '#98101c', H: '#ff9a90', C: '#ff6a5a', c: '#1e0a0c', y: SPARK_Y, w: SPARK_W },
    anim: {
      frames: [
        withSpark(SPARKLER_BASE, [[8, 1, 'w'], [9, 1, 'y'], [9, 2, 'y'], [7, 1, 'y']]),
        withSpark(SPARKLER_BASE, [[8, 1, 'y'], [9, 1, 'w'], [7, 0, 'w'], [9, 2, 'w']]),
      ],
      fps: 10,
    },
    outline: '#ff5a50',
  },
  trail: { kind: 'sparkle', colors: ['rgba(255,50,50,0.38)', '#ffffff', '#ff9a8a'], count: 5 },
  effects: {
    bounce: { shape: 'star', colors: ['#ffffff', '#ff6a5a', '#ffd84a'], count: 6, speed: 6, size: 0.28, life: 0.35 },
  },
};

/** 16. Siren: red emergency dome on a dark red base, a light-red beam sweeping round. */
function sirenFrame(beam: number): string[] {
  const base = [
    '....RRRR....',
    '..RRRRRRyw..',
    '.RRRRRRRfyR.',
    '.RRRRRRRRRR.',
    'RRRRRRRRRRRr',
    'RRRRRRRRRRRr',
    'RRRRRRRRRRrr',
    'RRRRRRRRRrrr',
    '.KKKKKKKKKk.',
    '.oooooooooo.',
    '..KKKKKKkk..',
    '....kkkk....',
  ];
  return base.map((row, y) => {
    if (y > 7) return row;
    return [...row]
      .map((ch, x) => {
        if (ch === '.' || ch === 'y' || ch === 'w' || ch === 'f') return ch;
        if (x === beam || x === beam + 1) return 'W';
        if (x === beam - 1 || x === beam + 2) return 'L';
        return ch;
      })
      .join('');
  });
}
const SIREN: SkinDef = {
  id: 'explosive.siren',
  cls: 'explosive',
  rarity: 'rare',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: sirenFrame(1),
    palette: { R: '#e8141e', r: '#980a16', L: '#ff5a50', W: '#ff9a90', K: '#2a1216', k: '#140808', o: '#7a1420', f: '#5a1a1a', y: SPARK_Y, w: SPARK_W },
    anim: { frames: [sirenFrame(4), sirenFrame(7), sirenFrame(10)], fps: 8 },
    outline: '#ff6a60',
  },
  trail: { kind: 'ribbon', colors: ['rgba(255,30,40,0.45)', 'rgba(255,130,130,0.7)'], wave: 3 },
  effects: {
    bounce: { shape: 'ring', colors: ['#ff3a3a', '#ffffff'], count: 4, speed: 5, size: 0.35, life: 0.35 },
  },
};

/** 17. Pinwheel: a spinning red / black firework wheel with a light-red hub. */
function pinwheelFrame(phase: number): string[] {
  const g = paint((x, y) => {
    const dx = x - 5.5;
    const dy = y - 5.5;
    const r = Math.hypot(dx, dy);
    if (r < 1.2) return 'C';
    const deg = (Math.atan2(dy, dx) * 180) / Math.PI + 360 + r * 16 + phase;
    const sector = Math.floor(deg / 45) % 2;
    if (sector === 0) return dx + dy < -3 ? 'L' : dx + dy > 4 ? 'r' : 'R';
    return r > 4.9 ? 'e' : 'K';
  });
  return withSpark(g, [[8, 1, 'y'], [9, 1, 'w'], [9, 2, 'y']]);
}
const PINWHEEL: SkinDef = {
  id: 'explosive.pinwheel',
  cls: 'explosive',
  rarity: 'rare',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: pinwheelFrame(0),
    palette: { R: '#f0202a', L: '#ff6a60', r: '#a0101c', K: '#24100f', e: '#5a0e16', C: '#ffb0a8', y: SPARK_Y, w: SPARK_W },
    anim: { frames: [pinwheelFrame(22.5), pinwheelFrame(45), pinwheelFrame(67.5)], fps: 12 },
    outline: '#ff5a50',
  },
  trail: { kind: 'sparkle', colors: ['rgba(220,30,50,0.38)', '#ff6a6a', '#ffffff'], count: 6 },
  effects: {
    bounce: { shape: 'star', colors: ['#ff3a3a', '#ffffff'], count: 6, speed: 6, size: 0.3, life: 0.35 },
  },
};

// ================================================================== epics

/** 18. Doom skull: a grinning red skull on a black bomb; the eye sockets glow and pulse. */
const SKULL = [
  '....KKKK....',
  '..KgKKKKyw..',
  '.KggKKKKfyK.',
  '.KKhhRRRRKK.',
  'KKhhRRRRRRKK',
  'KKREERREERKk',
  'KKREERREERKk',
  'KKRRRkkRRRKk',
  '.KKRRRRRRKk.',
  '.KKRkRRkRKk.',
  '..KKRRRRkk..',
  '....kkkk....',
];
const DOOM_SKULL: SkinDef = {
  id: 'explosive.doom-skull',
  cls: 'explosive',
  rarity: 'epic',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: SKULL,
    palette: {
      K: '#24100f',
      k: '#5a0e16',
      g: '#5a3a40',
      h: '#ff5a50',
      R: '#e0202a',
      E: '#160406',
      P: '#ff3a2a',
      Q: '#ffd8d0',
      f: '#6a4a4c',
      y: SPARK_Y,
      w: SPARK_W,
    },
    anim: { frames: [SKULL.map((r) => r.replace(/E/g, 'P')), SKULL.map((r) => r.replace(/E/g, 'Q'))], fps: 5, pingPong: true },
    outline: '#ff4a44',
    glow: { color: 'rgba(255,30,40,0.5)', radius: 0.6, pulse: 1.2 },
  },
  trail: { kind: 'embers', colors: ['rgba(170,10,24,0.5)', '#ff2a2a', '#ff8a7a'], width: 0.8 },
  effects: {
    bounce: { shape: 'skull', colors: ['#ff3a3a', '#ffd0c8'], count: 5, speed: 5, size: 0.3, life: 0.4 },
    aura: { kind: 'flicker', colors: ['#ff2a2a', '#ff7a6a', '#b01020'], count: 6, size: 0.3, speed: 10 },
    ambient: { shape: 'skull', colors: ['#ff3a3a', '#b01020'], rate: 3, size: 0.32, speed: 0.5, life: 1.0, gravity: -1.2, spread: 0.6 },
    breakTint: { colors: ['#ff3a3a', '#7a0a14'], count: 3, shape: 'ember' },
  },
};

/** 19. Reactor: black sphere, concentric red rings pulsing out from a white-hot core. */
function reactorFrame(step: number): string[] {
  const g = paint((x, y) => {
    const r = Math.hypot(x - 5.5, y - 5.5);
    const shade = x + y > 14;
    if (r < 1) return step === 0 ? 'W' : 'C';
    if (r < 2.2) return step === 0 ? 'C' : 'K';
    if (r < 3.3) return step === 1 ? 'R' : 'd';
    if (r < 4.2) return shade ? 'k' : 'K';
    if (r < 5.2) return step === 2 ? 'R' : 'd';
    return shade ? 'e' : 'K';
  });
  return withSpark(g, [[8, 1, 'y'], [9, 1, 'w'], [9, 2, 'y']]);
}
const REACTOR: SkinDef = {
  id: 'explosive.reactor',
  cls: 'explosive',
  rarity: 'epic',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: reactorFrame(0),
    palette: { K: '#22100f', k: '#2e0a0e', e: '#5a0e16', d: '#6a1018', R: '#ff3030', C: '#ff7a6a', W: '#ffe8e4', y: SPARK_Y, w: SPARK_W },
    anim: { frames: [reactorFrame(1), reactorFrame(2)], fps: 6 },
    outline: '#ff4a44',
    glow: { color: 'rgba(255,40,50,0.55)', radius: 0.7, pulse: 2 },
  },
  trail: { kind: 'zigzag', colors: ['#ff5a5a', 'rgba(255,20,40,0.35)'], wave: 4 },
  effects: {
    bounce: { shape: 'ring', colors: ['#ff3a3a', '#ffe0e0'], count: 5, speed: 6, size: 0.3, life: 0.35 },
    aura: { kind: 'pulseRing', color: 'rgba(255,50,50,0.6)', size: 1.8, speed: 1.2, width: 0.08 },
    ambient: { shape: 'bolt', colors: ['#ff4a4a', '#ffe0e0'], rate: 3, size: 0.3, speed: 1, life: 0.6, spread: 0.6 },
    breakTint: { colors: ['#ff4040', '#ffd0d0'], count: 3, shape: 'diamond' },
  },
};

// ============================================================== legendary

/** 20. Cataclysm: a shattered black shell, a large molten core glowing through wide cracks; tiny bombs orbit. */
const CRACK_ANGLES = [-125, -20, 45, 115, 185];
function cataFrame(f: number): string[] {
  const coreR = 2.6 + 0.45 * f;
  const crackW = 13 + 4 * f;
  const g = paint((x, y) => {
    const dx = x - 5.5;
    const dy = y - 5.5;
    const r = Math.hypot(dx, dy);
    if (r < 0.9 + 0.4 * f) return 'W';
    if (r < 1.7 + 0.4 * f) return 'H';
    if (r < coreR) return 'C';
    const a = (Math.atan2(dy, dx) * 180) / Math.PI;
    for (const c of CRACK_ANGLES) {
      let d = Math.abs(a - c);
      if (d > 180) d = 360 - d;
      if (d < crackW * (1 - (r - coreR) / 6)) return r < coreR + 1.3 ? 'C' : 'R';
    }
    if (r > 4.9) return dx + dy > 0 ? 'e' : 'K';
    return dx + dy < -4 ? 'g' : 'K';
  });
  return withSpark(g, [[8, 1, 'y'], [9, 1, 'w'], [9, 2, 'y']]);
}
const CATA_A = cataFrame(0);
const CATA_B = cataFrame(1);
const CATA_C = cataFrame(2);
const MINI_BOMB = ['...wy', '.RRR.', 'RhRRR', 'RRRRr', '.rrr.'];
const MINI_PAL = { R: '#ff2a2a', r: '#a0101c', h: '#ffc0b8', y: SPARK_Y, w: SPARK_W };
const CATACLYSM: SkinDef = {
  id: 'explosive.cataclysm',
  cls: 'explosive',
  rarity: 'legendary',
  source: 'box',
  body: {
    kind: 'pixels',
    rows: CATA_A,
    palette: { K: '#2a1216', e: '#7a1420', g: '#5e3a42', R: '#ff2a2a', C: '#ff5040', H: '#ffa090', W: '#fff4ee', y: SPARK_Y, w: SPARK_W },
    lod: { fill: '#d82028', rim: '#ff6a5a' },
    anim: { frames: [CATA_B, CATA_C], fps: 6, pingPong: true },
    outline: '#ff3a3a',
    glow: { color: 'rgba(255,40,30,0.6)', radius: 0.8, pulse: 1.6 },
  },
  trail: { kind: 'comet', colors: ['rgba(200,10,30,0.2)', 'rgba(255,50,50,0.5)', 'rgba(255,236,232,0.9)', '#ff8a7a'], width: 1.1, length: 1.3 },
  effects: {
    bounce: { shape: 'star', colors: ['#ffffff', '#ff4a44'], count: 7, speed: 7, size: 0.3, life: 0.4 },
    aura: { kind: 'rays', color: 'rgba(255,60,50,0.42)', count: 8, size: 1.4, speed: 0.3 },
    ambient: { shape: 'ember', colors: ['#ff3a2a', '#ff8a7a', '#ffffff'], rate: 5, size: 0.3, speed: 0.8, life: 0.8, gravity: -1, spread: 0.5 },
    breakTint: { colors: ['#ff3a3a', '#ffe0e0'], count: 3, shape: 'spark' },
    orbit: {
      sprites: [
        { rows: MINI_BOMB, palette: MINI_PAL },
        { rows: MINI_BOMB, palette: MINI_PAL },
        { rows: MINI_BOMB, palette: MINI_PAL },
      ],
      radius: 1.05,
      speed: 0.9,
      size: 0.35,
      tilt: 0.5,
      smear: true,
    },
    breakBurst: { shape: 'spark', colors: ['#ff3a3a', '#ffffff', '#ff8a7a'], count: 10, speed: 9, size: 0.3, life: 0.45, ring: true, flash: 'rgba(255,200,190,0.85)' },
    spawn: { kind: 'implode', colors: ['#ff3a3a', '#ffffff'], duration: 0.6, count: 14 },
  },
};

export const EXPLOSIVE_SKINS: readonly SkinDef[] = [
  CHERRY_BOMB,
  SEA_MINE,
  POWDER_KEG,
  LADYBUG,
  FIRECRACKER,
  PINEAPPLE,
  LAVA_ROCK,
  CANNONBALL,
  HAZARD,
  DETONATOR,
  CHILI_BOMB,
  NITRO_FLASK,
  FIREWORK_SHELL,
  COUNTDOWN,
  SPARKLER,
  SIREN,
  PINWHEEL,
  DOOM_SKULL,
  REACTOR,
  CATACLYSM,
];
