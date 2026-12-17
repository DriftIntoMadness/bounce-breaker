import type { PictureDef } from './types';

/**
 * Flower: a white daisy in a clay pot.
 * Outline k = HP 9. Soft glow l (bright daisy centre) around S = HP 1.
 * 26 x 34, 574 pixels, total base HP 3154.
 */
export const flower: PictureDef = {
  id: 'flower',
  name: 'Daisy',
  palette: {
    k: { color: '#3b2840', hp: 9 }, // outline, dark plum
    w: { color: '#f8f5ee', hp: 2 }, // white petals
    v: { color: '#cfc6e6', hp: 3 }, // lavender petals
    o: { color: '#e8901c', hp: 6 }, // centre rim, orange
    y: { color: '#f5c22e', hp: 3 }, // centre, gold
    l: { color: '#ffe680', hp: 1 }, // soft glow in the centre around the start cell
    g: { color: '#4f9e3c', hp: 6 }, // stem and leaves
    t: { color: '#c0603a', hp: 12 }, // clay pot
  },
  rows: [
    '..........................',
    '..........................',
    '..........................',
    '............kkk...........',
    '.......kkk..kwk..kkk......',
    '.......kvvkkwwwkkvvk......',
    '.......kvvvvwwwvvvvk......',
    '...kkkkvvvvvvwvvvvvwkkkk..',
    '...kwwwwvvvooooovvwwwwwk..',
    '....kwwwvooyyyyyoowwwwk...',
    '...kwwwwoyylllllyyowwvvk..',
    '.kkvvwwwoylllllllyovvvvvkk',
    '.kvvvvwoylllllllllyovvvvvk',
    '..kvvvvoylllllllllyowvvvk.',
    '...kvvvoyllllSllllyowwwk..',
    '..kwwwvoylllllllllyowwwwk.',
    '.kwwwwwoylllllllllyovwwwwk',
    '.kkwwwwwoylllllllyovvvwwkk',
    '...kwwvvoyylllllyyovvvvk..',
    '....kvvvvooyyyyyoowvvvk...',
    '...kvvvvvwwooooowwwvvvvk..',
    '...kkkkvwwwwwvvvwwwwkkkk..',
    '.......kwwwwvvvvwwwk......',
    '......kwwwwvvvvvwwwwk.....',
    '....kkgwwwgkvvvkgwwwgkk...',
    '...kggggggk.kvk.kggggggk..',
    '..kggggggk..kgk..kggggggk.',
    '..ktttttttkktttkktttttttk.',
    '...kktttttttttttttttttkk..',
    '.....kkkkkkkkkkkkkkkkk....',
    '.....ktttttttttttttttk....',
    '......ktttttttttttttk.....',
    '......ktttttttttttttk.....',
    '.......kkkkkkkkkkkkk......',
  ],
};
