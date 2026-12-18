/**
 * Reference skins for the artists: one Basic skin per rarity, showing the
 * ladder (docs/specs/skins.md §1). Copy one and change it. They are shown
 * in the skin lab only: `source: 'example'`, never in a box or the collection.
 *
 * Grid legend: 12 × 12, '.' = see-through. The circle template every body
 * starts from (fill it edge to edge, the corners are cut off anyway):
 *   ....####....
 *   ..########..
 *   .##########.
 *   .##########.
 *   ############
 *   ############
 *   ############
 *   ############
 *   .##########.
 *   .##########.
 *   ..########..
 *   ....####....
 */
import type { SkinDef } from './types';

/** Common: a new pattern in the class colours, a plain trail, no effects. */
const COMMON: SkinDef = {
  id: 'basic.ex-common',
  cls: 'basic',
  rarity: 'common',
  source: 'example',
  body: {
    kind: 'pixels',
    rows: [
      '....wwww....',
      '..wwwwwwww..',
      '.wwgwwwwgww.',
      '.wwwwwwwwww.',
      'wwwwwgwwwwww',
      'wgwwwwwwwgww',
      'wwwwwwwwwwws',
      'wwwgwwwwwwws',
      '.wwwwwwgwws.',
      '.wgwwwwwwss.',
      '..wwwwgwss..',
      '....wsss....',
    ],
    palette: { w: '#f4f4f4', g: '#b8bcc6', s: '#d9dbe1' },
  },
  trail: { kind: 'plain', colors: ['rgba(200,204,212,0.3)'] },
};

/** Uncommon: finer detail, a 1-px highlight outline, a styled (two-colour) trail. */
const UNCOMMON: SkinDef = {
  id: 'basic.ex-uncommon',
  cls: 'basic',
  rarity: 'uncommon',
  source: 'example',
  body: {
    kind: 'pixels',
    rows: [
      '....hhpp....',
      '..hhhppppp..',
      '.hhpppppppp.',
      '.hppppppppp.',
      'bbbbbbbbbbbb',
      'pphppppppppp',
      'bbbbbbbbbbbb',
      'ppppppppppps',
      '.ppppppppss.',
      '.pppppppsss.',
      '..ppppssss..',
      '....ssss....',
    ],
    palette: { p: '#f2f0ec', h: '#ffffff', b: '#b9c3d6', s: '#d6d3cf' },
    outline: '#ffffff',
  },
  trail: { kind: 'twoTone', colors: ['rgba(255,255,255,0.32)', 'rgba(170,185,214,0.4)'], width: 1 },
};

/** Rare: animated body (a blink), a shaped trail (sparkle), a small bounce burst. */
const RARE_OPEN = [
  '....mmmm....',
  '..mmmmmmmm..',
  '.mmcmmmmmmm.',
  '.mccmmmmcmm.',
  'mmmmmmmmmmmm',
  'mmmemmmmemmm',
  'mmmemmmmemmm',
  'mmmmmmmmmmms',
  '.mmemmmmems.',
  '.mmmeeeemss.',
  '..mmmmmsss..',
  '....ssss....',
];
const RARE_SHUT = [
  '....mmmm....',
  '..mmmmmmmm..',
  '.mmcmmmmmmm.',
  '.mccmmmmcmm.',
  'mmmmmmmmmmmm',
  'mmmmmmmmmmmm',
  'mmeemmmeemmm',
  'mmmmmmmmmmms',
  '.mmemmmmems.',
  '.mmmeeeemss.',
  '..mmmmmsss..',
  '....ssss....',
];
const RARE: SkinDef = {
  id: 'basic.ex-rare',
  cls: 'basic',
  rarity: 'rare',
  source: 'example',
  body: {
    kind: 'pixels',
    rows: RARE_OPEN,
    palette: { m: '#eef0f6', c: '#c3c8d4', e: '#3a3f52', s: '#d4d8e2' },
    anim: { frames: [RARE_OPEN, RARE_OPEN, RARE_SHUT], fps: 5 },
    outline: '#fff8d8',
  },
  trail: { kind: 'sparkle', colors: ['rgba(220,226,240,0.35)', '#ffffff', '#fff2a8'], count: 4 },
  effects: {
    bounce: { shape: 'star', colors: ['#ffffff', '#fff2a8'], count: 5, speed: 5, size: 0.3, life: 0.35 },
  },
};

/** Epic: + glow, a glowing trail, ambient particles, tinted break particles. */
const EPIC_A = [
  '....iiii....',
  '..hiibbiii..',
  '.iiibiibiii.',
  '.iibiiiibii.',
  'iibiihiiibii',
  'ibiihhiiiibi',
  'ibiiiiiiiibf',
  'iibiiiiiibff',
  '.iibiiiibff.',
  '.iiibiibfff.',
  '..iiibbfff..',
  '....ffff....',
];
const EPIC_B = [
  '....iiii....',
  '..iiibbiii..',
  '.iiibiibhii.',
  '.iibhiiibii.',
  'iibhhiiiibii',
  'ibiiiiiiiibi',
  'ibiiiiiiiibf',
  'iibiiiiiibff',
  '.iibiiiibff.',
  '.iiibiibfff.',
  '..iiibbfff..',
  '....ffff....',
];
const EPIC_C = [
  '....iiii....',
  '..iiibbiii..',
  '.iiibiibiii.',
  '.iibiiiibii.',
  'iibiiiiiibii',
  'ibiiiiiiiibi',
  'ibiiiiihiibf',
  'iibiiihhibff',
  '.iibiiiibff.',
  '.iiibiibfhf.',
  '..iiibbfff..',
  '....ffff....',
];
const EPIC: SkinDef = {
  id: 'basic.ex-epic',
  cls: 'basic',
  rarity: 'epic',
  source: 'example',
  body: {
    kind: 'pixels',
    rows: EPIC_A,
    palette: { i: '#f4f9ff', f: '#dde8f2', h: '#ffffff', b: '#a9c8ea' },
    anim: { frames: [EPIC_B, EPIC_C], fps: 6, pingPong: true },
    outline: '#ffffff',
    glow: { color: 'rgba(150,200,255,0.55)', radius: 0.6, pulse: 1.2 },
  },
  trail: { kind: 'glow', colors: ['rgba(120,180,255,0.18)', 'rgba(200,230,255,0.35)', 'rgba(255,255,255,0.7)'] },
  effects: {
    bounce: { shape: 'diamond', colors: ['#ffffff', '#bfe0ff'], count: 6, speed: 6, size: 0.25, life: 0.35 },
    ambient: { shape: 'snow', colors: ['#ffffff', '#cfe6ff'], rate: 4, size: 0.3, speed: 0.6, life: 1.2, gravity: 1.5, spread: 0.6 },
    breakTint: { colors: ['#e8f4ff', '#a8d4ff'], count: 3, shape: 'diamond' },
  },
};

/** Legendary: + orbiting elements, a multi-layer trail, a custom break burst, a spawn entrance. */
const LEG_PLUS = [
  '....wwww....',
  '..wwwwwwww..',
  '.wwwwggwwww.',
  '.wwwwggwwww.',
  'wwwwwyywwwww',
  'wwggyyyyggww',
  'wwggyyyyggws',
  'wwwwwyywwwws',
  '.wwwwggwwws.',
  '.wwwwggwwss.',
  '..wwwwwwss..',
  '....ssss....',
];
const LEG_X = [
  '....wwww....',
  '..wwwwwwww..',
  '.wwgwwwwgww.',
  '.wwwgwwgwww.',
  'wwwwwyywwwww',
  'wwwwyyyywwww',
  'wwwwyyyywwws',
  'wwwwwyywwwws',
  '.wwwgwwgwws.',
  '.wwgwwwwgss.',
  '..wwwwwwss..',
  '....ssss....',
];
const LEG_CORE = [
  '....wwww....',
  '..wwwwwwww..',
  '.wwwwwwwwww.',
  '.wwwwwwwwww.',
  'wwwwwyywwwww',
  'wwwwyggywwww',
  'wwwwyggywwws',
  'wwwwwyywwwws',
  '.wwwwwwwwws.',
  '.wwwwwwwwss.',
  '..wwwwwwss..',
  '....ssss....',
];
const STAR = ['..a..', '.aba.', 'abbba', '.aba.', '..a..'];
const LEGENDARY: SkinDef = {
  id: 'basic.ex-legendary',
  cls: 'basic',
  rarity: 'legendary',
  source: 'example',
  body: {
    kind: 'pixels',
    rows: LEG_PLUS,
    palette: { w: '#fbfaf5', y: '#fff6d6', g: '#ffd96a', s: '#e6e4dc' },
    anim: { frames: [LEG_X, LEG_CORE], fps: 6 },
    outline: '#fff2b0',
    glow: { color: 'rgba(255,236,170,0.6)', radius: 0.6, pulse: 1.5 },
  },
  trail: { kind: 'rainbow', colors: ['#ff9ad5', '#ffd36e', '#9dffb0', '#8fd8ff', '#c9a6ff'], width: 0.8, length: 1.3 },
  effects: {
    bounce: { shape: 'star', colors: ['#fff6c8', '#ffffff'], count: 7, speed: 7, size: 0.3, life: 0.4 },
    aura: { kind: 'rays', color: 'rgba(255,240,190,0.5)', count: 8, size: 1.15, speed: 0.25 },
    ambient: { shape: 'spark', colors: ['#fff6c8', '#ffd36e', '#ffffff'], rate: 6, size: 0.3, speed: 0.8, life: 0.8, gravity: -1, spread: 0.5 },
    breakTint: { colors: ['#fff2b0', '#ffffff'], count: 3, shape: 'star' },
    orbit: {
      sprites: [
        { rows: STAR, palette: { a: '#ffd36e', b: '#fffbe6' } },
        { rows: STAR, palette: { a: '#ff9ad5', b: '#fff0fa' } },
        { rows: STAR, palette: { a: '#8fd8ff', b: '#effaff' } },
      ],
      radius: 1,
      speed: 0.8,
      size: 0.35,
      tilt: 0.45,
      smear: true,
    },
    breakBurst: { shape: 'star', colors: ['#ffd36e', '#ff9ad5', '#8fd8ff'], count: 10, speed: 9, size: 0.3, life: 0.45, ring: true, flash: 'rgba(255,240,200,0.8)' },
    spawn: { kind: 'implode', colors: ['#fff2b0', '#ffffff'], duration: 0.6, count: 14 },
  },
};

/** The ladder, common → legendary. */
export const EXAMPLE_SKINS: readonly SkinDef[] = [COMMON, UNCOMMON, RARE, EPIC, LEGENDARY];
