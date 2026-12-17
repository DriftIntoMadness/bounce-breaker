import type { PictureDef } from './types';

/**
 * Panda: a round panda face with shoulders.
 * Outline k = HP 12. Soft glow l (bright muzzle) around S = HP 1.
 * 28 x 34, 753 pixels, total base HP 4528.
 */
export const panda: PictureDef = {
  id: 'panda',
  name: 'Panda',
  palette: {
    k: { color: '#1b1824', hp: 12 }, // outline and eyes, near black
    b: { color: '#45414f', hp: 9 }, // black fur
    g: { color: '#aeb0c4', hp: 6 }, // fur shadow, cool grey
    w: { color: '#e9e7e1', hp: 3 }, // white fur
    l: { color: '#fffbf0', hp: 1 }, // soft glow on the muzzle around the start cell (also eye shine)
    p: { color: '#f29bb0', hp: 2 }, // pink cheeks
  },
  rows: [
    '............................',
    '...kkkk..............kkkk...',
    '..kbbbbk............kbbbbk..',
    '.kbbbbbbk..........kbbbbbbk.',
    '.kbbbbbbk..kkkkkk..kbbbbbbk.',
    '.kbbbbbbwkkwwwwwwkkwbbbbbbk.',
    '.kbbbbwwwwwwwwwwwwwwwwbbbbk.',
    '.kbbbwwwwwwwwwwwwwwwwwwbbbk.',
    '..kbwwwwwwwwwwwwwwwwwwwwbk..',
    '...kwwwwwwwwwwwwwwwwwwwwk...',
    '..kwwwwwwwwwwwwwwwwwwwwwwk..',
    '..kwwwwwwwwwlllllwwwwwwwwk..',
    '.kwwwwwwbwwlllllllwbwwwwwwk.',
    '.kwwwwbbbbllllllllbbbbwwwwk.',
    '.kwwwbbbbbllllllllbbbbbwwwk.',
    '.kwwwbblkbllllSlllbbklbwwwk.',
    '.kwwwbbkkbllllllllbbkkbwwwk.',
    '.kwwwbbbbbllllllllbbbbbwwwk.',
    '.kwwwbbbbwwlllllllwbbbbwwwk.',
    '..kwwwbwwwwwlbbblwwwwbwwwk..',
    '..kgwwwwwppwwwbwwwppwwwwgk..',
    '...kwwwwwwwwkwkwkwwwwwwwk...',
    '....kgwwwwwwwkwkwwwwwwgk....',
    '.....kgwwwwwwwwwwwwwwgk.....',
    '......kggwwwwwwwwwwggk......',
    '......kwggggggggggggwk......',
    '....kkbwwwwwggggwwwwwbkk....',
    '...kbbbbwwwwwwwwwwwwbbbbk...',
    '..kbbbbbwwwwwwwwwwwwbbbbbk..',
    '.kbbbbbbwwwwwwwwwwwwbbbbbbk.',
    '.kbbbbbbbwwwwwwwwwwbbbbbbbk.',
    'kbbbbbbbbwwwwwwwwwwbbbbbbbbk',
    'kbbbbbbbbbwwwwwwwwbbbbbbbbbk',
    'kkkkkkkkkkkkkkkkkkkkkkkkkkkk',
  ],
};
