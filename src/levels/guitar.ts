import type { PictureDef } from './types';

/**
 * Guitar: an acoustic guitar standing upright in a teal spotlight with music notes.
 * Outline k = HP 12, neck n and rim r = HP 9. Soft shine l on the upper body around S = HP 1.
 * 38 x 48, 1427 pixels, total base HP 8326.
 */
export const guitar: PictureDef = {
  id: 'guitar',
  name: 'Guitar',
  palette: {
    k: { color: '#24171a', hp: 12 }, // outline, sound hole
    n: { color: '#5a3424', hp: 9 }, // neck, headstock, bridge
    r: { color: '#b2461f', hp: 9 }, // body rim (sunburst edge)
    w: { color: '#e8963a', hp: 6 }, // wooden top
    f: { color: '#f3e7c4', hp: 3 }, // frets, strings, pegs, music notes
    b: { color: '#2e7f86', hp: 2 }, // spotlight backdrop
    l: { color: '#ffc77c', hp: 1 }, // soft shine on the wood around the start cell
  },
  rows: [
    '...............kkkkkkkk...............',
    '.............kknnnnnnnnkk.............',
    '.............knnnfnnfnnnk.............',
    '...........kkfnnnfnnfnnnfkk...........',
    '..........kbbknnnfnnfnnnkbbk..........',
    '........kkbbkfnnnfnnfnnnfkbbkk........',
    '.......kbbbbbknnnfnnfnnnkbbbbbk.......',
    '......kbbbbbbbknnfnnfnnkbbbbbbbk......',
    '.....kbbbbbbbbknnfnnfnnkbbbbbbbbk.....',
    '.....kfbbbbbbbkffffffffkbbbbbbbbk.....',
    '....kbffbbbbbbknnfnnfnnkbbbbbbbbbk....',
    '...kbbfbfbbbbbknnfnnfnnkbbbbbbbbbbk...',
    '...kbffbbbbbbbkffffffffkbbbbbbbbbbk...',
    '..kbbffbbbbbbbknnfnnfnnkbbbbbfbbbbbk..',
    '..kbbbbbbbbbbbknnfnnfnnkbbbbbffbbbbk..',
    '..kbbbbbbbbbbbkffffffffkbbbbbfbfbbbk..',
    '.kbbbbbbbbbbbbknrfrrfrnkbbbbffbbbbbbk.',
    '.kbbbbbbbbbbkkrrrfrrfrrrkkbbffbbbbbbk.',
    '.kbbbbbbbbbkrrrrwfwwfwrrrrkbbbbbbbbbk.',
    '.kbbbbbbbbkrrrwwwflllwwwrrrkbbbbbbbbk.',
    'kbbbbbbbbkrrwwwwlllllllwwwrrkbbbbbbbbk',
    'kbbbbbbbbkrrwwwwlllllllwwwrrkbbbbbbbbk',
    'kbbbbbbbbkrrwwwlllllllllwwrrkbbbbbbbbk',
    'kbbbbbbbkrrwwwwllllSllllwwwrrkbbbbbbbk',
    'kbbbbbbbkrrwwwwlllllllllwwwrrkbbbbbbbk',
    'kbbbfbbbbkrrwwwwlllllllwwwrrkbbbbbbbbk',
    'kbbbffbbbkrrwwwwlllllllwwwrrkbbbbbbbbk',
    'kbbbfbfbbkrrwwwwwflllwwwwwrrkbbbbbbbbk',
    'kbbffbbbbkkrrwwwwfwwfwwwwrrkkbbbfbbbbk',
    'kbbffbbbkrrwwwwwffffffwwwwwrrkbbffbbbk',
    '.kbbbbbkrrrwwwwfffkkfffwwwwrrrkbfbfbk.',
    '.kbbbbkrrwwwwwwfkfkkfkfwwwwwwrrkfbbbk.',
    '.kbbbbkrrwwwwwwfkfkkfkfwwwwwwrrkfbbbk.',
    '.kbbbkrrwwwwwwwfkfkkfkfwwwwwwwrrkbbbk.',
    '..kbbkrrwwwwwwwfkfkkfkfwwwwwwwrrkbbk..',
    '..kbbkrrwwwwwwwfffkkfffwwwwwwwrrkbbk..',
    '..kbbkrrwwwwwwwwffffffwwwwwwwwrrkbbk..',
    '...kbkrrwwwwwwwwwfwwfwwwwwwwwwrrkbk...',
    '...kbkrrwwwwwwwwwfwwfwwwwwwwwwrrkbk...',
    '....kkrrwwwwwwwwwfwwfwwwwwwwwwrrkk....',
    '.....kkrrwwwwnnnnfnnfnnnnwwwwrrkk.....',
    '.....kkrrwwwwnnnnnnnnnnnnwwwwrrkk.....',
    '......kkrrrwwwwwwwwwwwwwwwwrrrkk......',
    '.......kkrrrrwwwwwwwwwwwwrrrrkk.......',
    '........kkkrrrrrwwwwwwrrrrrkkk........',
    '..........kkkrrrrrrrrrrrrkkk..........',
    '...........kkkkkrrrrrrkkkkk...........',
    '.............kkkkkkkkkkkk.............',
  ],
};
