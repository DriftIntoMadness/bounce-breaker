import type { PictureDef } from './types';

/**
 * Map: a tall burger (sesame bun, lettuce, cheese, thick patty, tomato) with a carton of fries in front.
 * Outline k = HP 12. Soft juicy shine l on the patty around S = HP 1.
 * 34 x 42, 1227 pixels, total base HP 8388.
 */
export const burger: PictureDef = {
  id: 'burger',
  name: 'Burger and Fries',
  palette: {
    k: { color: '#3a1f12', hp: 12 }, // outline, dark brown
    p: { color: '#7a4325', hp: 9 }, // patty, brown
    r: { color: '#d9372b', hp: 9 }, // tomato and fries carton, red
    b: { color: '#e3a048', hp: 6 }, // bun, toasted gold
    g: { color: '#6cc644', hp: 3 }, // lettuce, green
    y: { color: '#ffd23f', hp: 3 }, // cheese and fries, yellow
    w: { color: '#fff2d6', hp: 2 }, // sesame seeds and carton stripe
    l: { color: '#b0703f', hp: 1 }, // soft juicy shine on the patty around the start cell
  },
  rows: [
    '..................................',
    '...........kkkkkkkkkkkk...........',
    '........kkkbbbbbwwbbbbbkk.........',
    '......kkbwwbbbbbbbbbbbwwbkk.......',
    '.....kbbbbbbbbbbbbbbbbbbbbbkk.....',
    '....kbbbbbbbwwbbbbbbbbbbbbbbbk....',
    '...kbwwbbbbbbbbbbbbwwbbbbbwwbbk...',
    '..kbbbbbbbbbbbbbbbbbbbbbbbbbbbk...',
    '..kbbbbbbbbbbbbbbbbbbbbbbbbbbbbk..',
    '.kbbbbbbbwwbbbbwwbbbbbwwbbbbbbbk..',
    '.kbbbbbbbbbbbbbbbbbbbbbbbbbbwwbbk.',
    '.kbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbk.',
    '.kbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbk.',
    'kggggggggggggggggggggggggggggggggk',
    'kggggggggggggggggggggggggggggggggk',
    'kggygggygggygggygggygggygggygkkkkk',
    '.kyyyyyyyyyyyyyyyyyyyyykkkkyykyyk.',
    '.kyyyyyyyyyyyyyyyyyyyyykyykyykyyk.',
    '.kppyyyppppyyyppppyyyppkyykkkkyyk.',
    'kpppyyyppppyyplllpyykkkkyykyykyykk',
    'kpppyypppppplllllllykyykyykyykyykk',
    'kppppppppppplllllllykyykyykyykyykk',
    'kpppppppppplllllllllkyykyykyykyykk',
    'kppppppppppllllSllllkyykyykyykyykk',
    'kpppppppppplllllllllkyykyykyykyykk',
    'kppppppppppplllllllpkyykyykyykyykk',
    'kppppppppppplllllllpkyykyykyykyykk',
    'kppppppppppppplllpppkkkkyykyykykkk',
    'kpppppppppppppppppppkrrkyykyykkrrk',
    '.kppppppppppppppppppkrrrkkkkkkrrrk',
    'krrrrrrrrrrrrrrrrrrrkrrrrrrrrrrrrk',
    'krrrrrrrrrrrrrrrrrrrkrrrrrrrrrrrrk',
    '.kbbbbbbbbbbbbbbbbbbkrrrrrrrrrrrk.',
    '.kbbbbbbbbbbbbbbbbbbkrrrrrrrrrrrk.',
    '.kbbbbbbbbbbbbbbbbbbkwrrrwrrrwrrk.',
    '.kbbbbbbbbbbbbbbbbbbkrwwwrwwwrwwk.',
    '.kbbbbbbbbbbbbbbbbbbkrrwrrrwrrrwk.',
    '..kbbbbbbbbbbbbbbbbbbkrrrrrrrrrrk.',
    '..kkbbbbbbbbbbbbbbbbbkrrrrrrrrrrk.',
    '....kkkkkkkkkkkkkkkkkkrrrrrrrrrrk.',
    '.....................krrrrrrrrrrk.',
    '.....................kkkkkkkkkkkk.',
  ],
};
