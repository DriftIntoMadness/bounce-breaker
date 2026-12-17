import type { PictureDef } from './types';

/**
 * Skull: a friendly cartoon skull with a crack and a pink flower tucked on top.
 * Outline k = HP 12, eye sockets e = HP 9. Soft shine l on the forehead around S = HP 1.
 * 36 x 44, 1230 pixels, total base HP 6732.
 */
export const skull: PictureDef = {
  id: 'skull',
  name: 'Skull',
  palette: {
    k: { color: '#2a2135', hp: 12 }, // outline, crack, teeth gaps
    e: { color: '#6a4f8c', hp: 9 }, // eye sockets and nose
    d: { color: '#b8a582', hp: 6 }, // bone shadow
    b: { color: '#eee3c6', hp: 3 }, // bone
    l: { color: '#fffaea', hp: 1 }, // soft forehead shine around the start cell
    p: { color: '#f2709c', hp: 2 }, // flower petals
    y: { color: '#ffd23f', hp: 2 }, // flower centre
    g: { color: '#4fae5a', hp: 6 }, // leaves
  },
  rows: [
    '....................................',
    '......kkk.....kkkkkkkk..............',
    '.....kpppk.kkkbbbbbbbbkkk..k........',
    '...kkpppppkkggkbbbbbbbbbbkk.........',
    '..kppppppppggggkbbbbbbbbbbkkk.......',
    '.kppppppppppggkbbbbbbbbbbkkbbk......',
    '.kppppyyyppppkbbbbbbbbbbbbkkkkk.....',
    '.kppppyyyppppkbbbbbbbbbbbbbkbbdk....',
    '..kkppyyyppkkbbbbbbbbbbbbbkbbbbdk...',
    '...kpppkpppkkkkkbbbbbbbbbkbbbbbdk...',
    '..kppppppppgggggkbbbbbbbkbbbbbbbdk..',
    '..kkpppkpppgggggkbbbbbbbbkbbbbbbdk..',
    '.kbbkkkbkkkkkkkkbbbbbbbbbkbbbbbbddk.',
    '.kbbbbbbbbbbbbbbbbbbbbbbkbbbbbbbddk.',
    '.kbbbbbbbbbbbbbbbbbbbbbkbbbbbbbbbdk.',
    '.kbbbbbbbbbbbbbbblllbbbbbbbbbbbbbdk.',
    'kbbbbbbbbbbbbbblllllllbbbbbbbbbbbddk',
    'kbbbbbbbbbbbbbblllllllbbbbbbbbbbbddk',
    'kbbbbbbbbbbbbblllllllllbbbbbbbbbdddk',
    'kbbbbbbbbbbbbbllllSllllbbbbbbbbbdddk',
    '.kbbbbbeeeeebblllllllllbeeeeebbbddk.',
    '.kbbbbeeeeeeebblllllllbeeeeeeebbddk.',
    '.kbbbeebbeeeeebllllllleebbeeeeedddk.',
    '.kbbbeebbeeeeebbblllbbeebbeeeeebddk.',
    '..kbbeeeeeeeeebbbbbbbbeeeeeeeeebdk..',
    '.kbbbeeeeeeeeebbbbbbbbeeeeeeeeebddk.',
    '.kbbbeeeeeeeeebbbbbbbbeeeeeeeeedddk.',
    '.kbbbbeeeeeeebbbbbbbbbbeeeeeeebdddk.',
    '..kbbbbeeeeebbeeeddeeebbeeeeebdddk..',
    '..kbbbbbbbbbbbeeeeeeeebbbbbbbddddk..',
    '...kbbbbbbbbbbbeeeeeebbbbbbbddddk...',
    '....kbbbbbbbbbbbeeeebbbbbbbddddk....',
    '.....kbbbbbbbbbbbeebbbbbbbbbddk.....',
    '......kdddddbbbbbbbbbbbbdddddk......',
    '.....kddddddbbbbbbbbbbbbddddddk.....',
    '.....kbbbbbkbbkbbbkbbkbbkbbdddk.....',
    '.....kbbbbbkbbkbbbkbbkbbkbbdddk.....',
    '......kbbbbkbbkbbbkbbkbbkbdddk......',
    '......kbkkkkkkkkkkkkkkkkkkkkdk......',
    '.......kbbbkbbkbbbkbbkbbkdddk.......',
    '........kbbkbbkbbbkbbkbdkddk........',
    '.........kbkbbkbbbkbdkddkdk.........',
    '..........kkkddddddddddkkk..........',
    '.............kkkkkkkkkk.............',
  ],
};
