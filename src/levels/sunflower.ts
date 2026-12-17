import type { PictureDef } from './types';

/**
 * Map: a big sunflower head (yellow and orange petals around a seed disc) on a short stem with two leaves.
 * Outline k = HP 12. Soft warm shine l on the seeds around S = HP 1.
 * 34 x 42, 1094 pixels, total base HP 7464.
 */
export const sunflower: PictureDef = {
  id: 'sunflower',
  name: 'Sunflower',
  palette: {
    k: { color: '#3d2412', hp: 12 }, // outline, dark brown
    n: { color: '#6e3f1c', hp: 9 }, // seed disc, brown
    m: { color: '#94602f', hp: 6 }, // seed dots, light brown
    G: { color: '#2e6b2c', hp: 9 }, // stem and leaf veins, dark green
    g: { color: '#5fb847', hp: 6 }, // leaves, green
    o: { color: '#f2921c', hp: 6 }, // back petals, orange
    y: { color: '#ffd83d', hp: 3 }, // front petals, sunny yellow
    l: { color: '#c09060', hp: 1 }, // soft warm shine on the seeds around the start cell
  },
  rows: [
    '..................................',
    '..................................',
    '..................................',
    '............kkkkkkkkkkk...........',
    '...........kookyyyyykook..........',
    '.........kkkkkkyyyyykkkkkk........',
    '.......kkyyyyykyyyyykyyyyykk......',
    '.....kkokyyyyykyyyyykyyyyykokk....',
    '.....kookyyyyyykyyykyyyyyykook....',
    '.....kkkkyyyyyykyyykyyyyyykkkk....',
    '....kyyykyyyyyykyyykyyyykkyyyyk...',
    '...kyyyyykyyyykkkkkkkyykyyyyyyyk..',
    '...kyyyyykkykknnmnnnmkkkyyyyyyyk..',
    '..kkyyyyyyyknnmnnnmnnnmkyyyyyyykk.',
    '.kookyyyyyknmnnnmnnnmnnnkyyyyykook',
    '.kookyyyyyknnnmnlllnnnmnkykkkkkook',
    '..kkykkyyknnmnlllllllnnnmkyyyyykk.',
    '..kyyyykkkmnnnlllllllnmnnkyyyyyyk.',
    '.kyyyyyyyknnmlllllllllnnmkyyyyyyyk',
    '.kyyyyyyykmnnllllSllllmnnkyyyyyyyk',
    '..kyyyyyyknnmlllllllllnnmkkkyyyyk.',
    '..kkyyyyykmnnnlllllllnmnnkyykkykk.',
    '.kookkkkkyknmnlllllllnnnkyyyyykook',
    '.kookyyyyyknnnmnlllnnnmnkyyyyykook',
    '..kkyyyyyyykmnnnmnnnmnnkyyyyyyykk.',
    '...kyyyyyyykknmnnnmnnnkykkyyyyyk..',
    '...kyyyyyyykykknmnnnkkyyykyyyyyk..',
    '....kyyyykkyyyykkkkkkyyyyykyyyk...',
    '.....kkkkyyyyyykyyyykyyyyykkkk....',
    '.....kookyyyyyykyyyykyyyyykookkkkk',
    '.....kkokyyyyykyyyyykyyyyykokkgggk',
    'kkkkkkkkkyyyyykyyyyykyyyyykkgggGgk',
    'kggggggkkkkkkkkyyyyykkkkkkggGGgggk',
    'kggGggggggkkookyyyyykookggGGgggggk',
    'kggggGGgggggkkkkkkkkkkkgGggggggggk',
    'kggggggGggggk..kgGk.kgGGgggggggggk',
    'kggggggggGGggk.kgGkkGgggggggggggk.',
    '.kgggggggggGGk.kgGkggggggggggggk..',
    '..kgggggggggggkkgGkgggggggggggk...',
    '...kgggggggggggkgGkgggggggkkkk....',
    '....kggggggggggkgGkkkkkkkk........',
    '.....kkkkkkkkkkkkkk...............',
  ],
};
