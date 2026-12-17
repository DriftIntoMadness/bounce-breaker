import type { PictureDef } from './types';

/**
 * Car: a chunky red toy car seen from the front, big windshield.
 * Outline k = HP 12. Soft glow l (light on the windshield) around S = HP 1.
 * 28 x 36, 731 pixels, total base HP 5097.
 */
export const car: PictureDef = {
  id: 'car',
  name: 'Car',
  palette: {
    k: { color: '#1f1a2e', hp: 12 }, // outline, grille slats
    r: { color: '#e0433b', hp: 6 }, // red paint
    d: { color: '#9c2433', hp: 9 }, // dark red paint, grille, window frame
    c: { color: '#6fbfe6', hp: 3 }, // windshield glass
    l: { color: '#cdeffd', hp: 1 }, // soft glow on the windshield around the start cell (also headlight shine)
    y: { color: '#ffd84a', hp: 2 }, // headlights
    s: { color: '#bfc4d2', hp: 9 }, // silver bumper and hubcaps
    t: { color: '#3c3a48', hp: 12 }, // tyres
  },
  rows: [
    '............................',
    '............................',
    '............kkkk............',
    '.........kkkddddkkk.........',
    '........krrrrrrrrrrk........',
    '.......krrrrrrrrrrrrk.......',
    '......krrrrrrrrrrrrrrk......',
    '.....krrrddddddddddrrrk.....',
    '.....krrdccccccccccdrrk.....',
    '....krrdccccccccccccdrrk....',
    '....krdccccccccccccccdrk....',
    '...krrdccccccccccccccdrrk...',
    '...krrdccccclllllccccdrrk...',
    'kkkkrrdcccclllllllcccdrrkkkk',
    'ksskrrdccclllllllllccdrrkssk',
    'ksskrrdccclllllllllccdrrkssk',
    'kkkkrrdcccllllSllllccdrrkkkk',
    '...krrdccclllllllllccdrrk...',
    '...krrdccclllllllllccdrrk...',
    '...krrdcccclllllllcccdrrk...',
    '...krrdccccclllllccccdrrk...',
    '.kkddddddddddddddddddddddkk.',
    '.krrrrrrrrrrrrrrrrrrrrrrrrk.',
    '.krryyyrrrrrrrrrrrrrryyyrrk.',
    '.krylyyyrrddddddddrrylyyyrk.',
    '.kryyyyyrrdkkkkkkdrryyyyyrk.',
    '.kryyyyyrrddddddddrryyyyyrk.',
    '.krryyyrrrdkkkkkkdrrryyyrrk.',
    '.krrrrrrrrddddddddrrrrrrrrk.',
    'kssssssssssssssssssssssssssk',
    'kssssssssssssssssssssssssssk',
    'kttttttttkkkkkkkkkkttttttttk',
    '.kttttttk..........kttttttk.',
    '.ktsssstk..........ktsssstk.',
    '.kttttttk..........kttttttk.',
    '.kkkkkkkk..........kkkkkkkk.',
  ],
};
