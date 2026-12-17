import type { PictureDef } from './types';

/**
 * Picture: a framed painting of a big sun over green hills, hanging from a nail.
 * Outline k = HP 12. Soft glow l (the sun) around S = HP 1.
 * 30 x 38, 975 pixels, total base HP 6881.
 */
export const picture: PictureDef = {
  id: 'picture',
  name: 'Painting',
  palette: {
    k: { color: '#2a1a16', hp: 12 }, // outline, string, inner frame edge
    f: { color: '#a8641e', hp: 9 }, // carved wooden frame
    h: { color: '#eab446', hp: 6 }, // gilded frame trim
    b: { color: '#7cc4ea', hp: 2 }, // sky
    u: { color: '#ffb83a', hp: 3 }, // sun rim
    l: { color: '#fff0a0', hp: 1 }, // soft glow, the sun around the start cell
    g: { color: '#5cae3e', hp: 6 }, // near hill
    m: { color: '#2f7a46', hp: 9 }, // far hill, dark green
  },
  rows: [
    '..............hh..............',
    '............ffhhff............',
    '.........ffff....ffff.........',
    '......ffff..........ffff......',
    '.kkkkkkkkkkkkkkkkkkkkkkkkkkkk.',
    '.khhhffffffffffffffffffffhhhk.',
    '.khkhhfhhhfhhhfhhhfhhhfhhhkhk.',
    '.khhhffffffffffffffffffffhhhk.',
    '.kfhfkkkkkkkkkkkkkkkkkkkkfhfk.',
    '.kfffkbbbbbbbbbbbbbbbbbbkfhfk.',
    '.kfhfkbbbbbbbbbbbbkbkbbbkfffk.',
    '.kfhfkbbkbkbbbbbbbbkbbbbkfhfk.',
    '.kfhfkbbbkbbbuuuuubbbbbbkfhfk.',
    '.kfffkbbbbbuullllluubbbbkfhfk.',
    '.kfhfkbbbbbulllllllubbbbkfffk.',
    '.kfhfkbbbbulllllllllubbbkfhfk.',
    '.kfhfkbbbbulllllllllubbbkfhfk.',
    '.kfffkbbbbullllSllllubbbkfhfk.',
    '.kfhfkbbbbulllllllllubbbkfffk.',
    '.kfhfkbbbbulllllllllubbbkfhfk.',
    '.kfhfkbbbbbulllllllubbbbkfhfk.',
    '.kfffkbbbbbuullllluubbbbkfhfk.',
    '.kfhfkbbbbbbbuuuuubbbbbbkfffk.',
    '.kfhfkmmmmbbbbbbbbbbbbbbkfhfk.',
    '.kfhfkmmmmmmmbbbbbbbbbbbkfhfk.',
    '.kfffkmmmmmmmmbbbbbbbbbbkfhfk.',
    '.kfhfkmmmmmmmmmbbbggggggkfffk.',
    '.kfhfkmmmmmmmmmmggggggggkfhfk.',
    '.kfhfkmmmmmmmmggggggggggkfhfk.',
    '.kfffkmmmmmmmgggggggggggkfhfk.',
    '.kfhfkmmmmmmggggggggggggkfffk.',
    '.kfhfkmmmmmmggggggggggggkfhfk.',
    '.kfhfkmmmmmgggggggggggggkfhfk.',
    '.kfffkkkkkkkkkkkkkkkkkkkkfhfk.',
    '.khhhffffffffffffffffffffhhhk.',
    '.khkhfhhhfhhhfhhhfhhhfhhhhkhk.',
    '.khhhffffffffffffffffffffhhhk.',
    '.kkkkkkkkkkkkkkkkkkkkkkkkkkkk.',
  ],
};
