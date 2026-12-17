import type { PictureDef } from './types';

/**
 * Map: a friendly little green dinosaur with orange back plates, big smile, and a spotted egg.
 * Outline k = HP 12. Soft belly shine l around S = HP 1.
 * 32 x 40, 1004 pixels, total base HP 6892.
 */
export const dinosaur: PictureDef = {
  id: 'dinosaur',
  name: 'Dinosaur',
  palette: {
    k: { color: '#1f3d2b', hp: 12 }, // outline, deep forest green
    d: { color: '#2f7a46', hp: 9 }, // spots and leg shading, dark green
    o: { color: '#f5872f', hp: 9 }, // back plates, orange
    g: { color: '#5cbf5a', hp: 6 }, // skin, leaf green
    b: { color: '#f2dc8c', hp: 3 }, // belly and egg, cream
    w: { color: '#ffffff', hp: 2 }, // eye shine, teeth, claws
    p: { color: '#f58aa8', hp: 2 }, // cheek blush
    l: { color: '#fff3c4', hp: 1 }, // soft belly shine around the start cell
  },
  rows: [
    '..............o...o.............',
    '.............ooo.ooo............',
    '..............kkkkkkkkkkkk......',
    '..........o.kkddggddggggggkk....',
    '.........ookgdddgggggwwwwgggk...',
    '..........kggdddgggggwwwkggggk..',
    '........okggggggggggwwwkkwggggk.',
    '.......ookgggggggggggwwkkggggkk.',
    '......oookgdgggggggggwwwwggggggk',
    '.......okgdddgggggpggggggggggggk',
    '.......kgggdgggggpppgggggggggggk',
    '....o.kgggggggggggpgkgggggggggkk',
    '...ookgggggggggggggggkkkkkkkkkgk',
    '..oookgggggggggggggggggwgggwgggk',
    '...okggggggggggggggggggggggkkkkk',
    '....kggggddggggggggggggkkkk.....',
    '...okggggddgggbbbbggggk.........',
    '..ookggggddgbblllbbbgk..........',
    '.oookggggggblllllllbbgk.........',
    '..ookgggggbblllllllbbkkkkkkk....',
    '...okggdggblllllllllbkgggggk....',
    '.o.kggdddgbllllSllllbkggggggk...',
    'ookggggdgbblllllllllbbkgggggk...',
    'ookggggggbbblllllllbbbkgggkk....',
    'okgggggggbbblllllllbbbkkkk......',
    '.kgggggggbbbbblllbbbbbbgggk.....',
    'kggggdggkkkkbbbbbbkkkkbggk......',
    'kgggdddkggggkbbbbkggggkggk......',
    'kggggdkggggggkbbkggggggkgk......',
    'kgggggkggggggkbbkggggggkggkkkkk.',
    'kggggkggggggggkkggggggggkkbbbbk.',
    'kgggggkggggggkbbkggggggk.kbdbbbk',
    'kgddggkggggggkbbkggggggkkbbbbbbk',
    'kgddgggkdgggkgbbbkdgggk.kbbbbbbk',
    'kgddgggkdgggkggggkdgggk.kbbbbdbk',
    'kggggggkdgggkggggkdgggk.kbbbbbbk',
    'kgggkkkggggggkkkkggggggkkbdbbbbk',
    'kgggkgggggggggkkgggggggggkbbdbbk',
    'kkkkkggggggggwkkgggggggwgkbbbbk.',
    '....kkkkkkkkkkkkkkkkkkkkkkkkkkk.',
  ],
};
