import type { PictureDef } from './types';

/**
 * Snow globe: glass sphere with a little house, a pine tree and snowflakes, on a wooden base.
 * 31 x 38. Outline k = HP 12. Soft glow l around S = HP 1.
 */
export const snowglobe: PictureDef = {
  id: 'snowglobe',
  name: 'Snow Globe',
  palette: {
    k: { color: '#2b3c5e', hp: 12 }, // outline, deep navy
    d: { color: '#5c3a24', hp: 12 }, // dark wood bands, roof
    o: { color: '#a8683a', hp: 9 }, // wooden base, trunk, door
    r: { color: '#d8443c', hp: 6 }, // house walls, chimney
    g: { color: '#2f8f55', hp: 6 }, // pine tree
    w: { color: '#f4f7fb', hp: 3 }, // snow, flakes, plaque
    b: { color: '#8cc4ee', hp: 2 }, // glass and sky
    l: { color: '#d4ecff', hp: 1 }, // soft glass glow around the start cell, glass shine
  },
  rows: [
    '.............kkkkk.............',
    '..........kkkbbbbbkkk..........',
    '........kkbbbbbbbwbbbkk........',
    '......kkbbbwbbbbbbbbbbbkk......',
    '.....kbwlbbbbbbwbbbbbbbbbk.....',
    '....kbblbbbbbbbbbbbbbwbbbbk....',
    '....kblgbbbbbbbbbbbbbbbbbbk....',
    '...kblbgbbbbbbwbbbbbbbbbbbbk...',
    '..kblbbwbbbbbbbbbbbbbbbbbbbbk..',
    '..kblbgggbbbbbbbbbwbbbbbwwbwk..',
    '..kbwbgggbbbbbbbbbbbbbbbrrbbk..',
    '.kblbbgggbbbbbbbbbbbbbwwrrbbbk.',
    '.kblbgwgggbbbblllbbbbwddwrbbbk.',
    '.kbbbgggggbblllllllbwddddwbbbk.',
    '.kbbbgggwgbblllllllwddddddwbbk.',
    '.kbbgggggggllllllllddddddddwbk.',
    '.kbbgggggggllllSlllrrrrrrrrbbk.',
    '.kbbgwgggwgllllllllrrrrrrrrbbk.',
    '..kbgggggggblllllllrwwrrrrrbk..',
    '..kggggwgggglllllllrwwroorrbk..',
    '..kgwgggggwgbblllbbrrrroorrbk..',
    '...kgggogggwbbbwwwwrrrroorrk...',
    '...kbbooobbwwwwwwwwrrrroorrk...',
    '....kwooowwwwwwwwwwrrrroork....',
    '.....kwwwwwwwwwwwwwwwwwwwk.....',
    '......kwwwwwwwwwwwwwwwwwk......',
    '.....kdddddddddddddddddddk.....',
    '.....kdddddddddddddddddddk.....',
    '....koooooooooooooooooooook....',
    '....koooooooooooooooooooook....',
    '....koooooowwwwwwwwwooooook....',
    '...kooooooowwwwwwwwwoooooook...',
    '...koooooooooooooooooooooook...',
    '...koooooooooooooooooooooook...',
    '..kdddddddddddddddddddddddddk..',
    '..kdddddddddddddddddddddddddk..',
    '..koooooooooooooooooooooooook..',
    '.kkkkkkkkkkkkkkkkkkkkkkkkkkkkk.',
  ],
};
