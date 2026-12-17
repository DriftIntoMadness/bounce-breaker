import type { PictureDef } from './types';

/**
 * Penguin: a cute standing penguin with a striped scarf, on an ice floe.
 * Outline k = HP 12, back n = HP 9. Soft belly shine l around S = HP 1.
 * 36 x 46, 1277 pixels, total base HP 8025.
 */
export const penguin: PictureDef = {
  id: 'penguin',
  name: 'Penguin',
  palette: {
    k: { color: '#161c2e', hp: 12 }, // outline, eyes
    n: { color: '#34466e', hp: 9 }, // back feathers
    o: { color: '#f29a2e', hp: 6 }, // beak and feet
    r: { color: '#d93b4c', hp: 6 }, // scarf
    i: { color: '#7cc3e6', hp: 2 }, // ice floe
    w: { color: '#dbe6f2', hp: 3 }, // belly and face
    p: { color: '#ffb3c2', hp: 2 }, // scarf stripes, cheeks
    l: { color: '#ffffff', hp: 1 }, // soft belly shine around the start cell
  },
  rows: [
    '...............kkkkkk...............',
    '............kkknnnnnnkkk............',
    '..........kknnnnnnnnnnnnkk..........',
    '.........knnnnnnnnnnnnnnnnk.........',
    '........knnnnnnnnnnnnnnnnnnk........',
    '........knnnnnnnnnnnnnnnnnnk........',
    '.......knnnnwwwwnnnnwwwwnnnnk.......',
    '......knnnwwwwwwwwwwwwwwwwnnnk......',
    '......knnnwwwwwwwwwwwwwwwwnnnk......',
    '......knnwwwwwkwwwwwwwkwwwwnnk......',
    '......knnwwwwkkwwwwwwkkwwwwnnk......',
    '......knnwwwwkkwwwwwwkkwwwwnnk......',
    '......knnwwwwkkwwwwwwkkwwwwnnk......',
    '......knnwwwwwwoooooowwwwwwnnk......',
    '......knnwppwwwwoooowwwwppwnnk......',
    '.......knnwwwwwwwoowwwwwwwnnk.......',
    '........knwwwwwwwwwwwwwwwwnk........',
    '...kk...kkkkkkkkkkkkkkkkkkkk...kk...',
    '..krpk.kprrrprrrprrrprrrprrrk.krpk..',
    '..krprkrprrrprrrprrrprrrprrrpkrrpk..',
    '.kkrprrrprrrprrrprrrprrrprrrprrrpkk.',
    '.kkrprrrprrrprrrprrrprrrprrrprrrpkk.',
    '.knkkkkkkkkkkkklllllllkkrrrrkkkkknk.',
    '.knnnnnnwwwwwwwlllllllwkrrrrknnnnnk.',
    'knnnnnnwwwwwwwlllllllllkppppknnnnnnk',
    'knnnnnnwwwwwwwllllSllllkrrrrknnnnnnk',
    'knnnnnnwwwwwwwlllllllllkrrrrknnnnnnk',
    'knnnnnnwwwwwwwwlllllllwkrrrrknnnnnnk',
    'knnnnnnwwwwwwwwlllllllwkppppknnnnnnk',
    '.knnnnnwwwwwwwwwwlllwwwkrrrkwnnnnnk.',
    '.knnnnnwwwwwwwwwwwwwwwwkrrkwwnnnnnk.',
    '.knnnnnwwwwwwwwwwwwwwwwkrkwwwnnnnnk.',
    '.knnnnnwwwwwwwwwwwwwwwwwkwwwwnnnnnk.',
    '..knnnnwwwwwwwwwwwwwwwwwwwwwwnnnnk..',
    '..knnnnnwwwwwwwwwwwwwwwwwwwwnnnnnk..',
    '...kkknnwwwwwwwwwwwwwwwwwwwwnnkkk...',
    '......knnwwwwwwwwwwwwwwwwwwnnk......',
    '.......knnwwwwwwwwwwwwwwwwnnk.......',
    '........knnwwwwwwwwwwwwwwnnk........',
    '.....kkkiooooowwwwwwwwoooooikkk.....',
    '..kkkiiiooooooowwwwwwoooooooiiikkk..',
    'kkiiiiiiokokooonnnnnnoookokoiiiiiikk',
    'kiiiiiiikkokookkkkkkkkookokkiiiiiiik',
    'kiiiiiiiiikikkiiiiiiiikkikiiiiiiiiik',
    'kkkiiiiiiiiiiiiiiiiiiiiiiiiiiiiiikkk',
    '...kkkkkkkkkkkkkkkkkkkkkkkkkkkkkk...',
  ],
};
