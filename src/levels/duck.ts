import type { PictureDef } from './types';

/**
 * Duck: a cute yellow duck sitting on water, facing left, with a wing, cheek and ripples.
 * 32 x 40. Outline k = HP 12. Soft chest glow l around S = HP 1.
 */
export const duck: PictureDef = {
  id: 'duck',
  name: 'Duck',
  palette: {
    k: { color: '#4a3014', hp: 12 }, // outline, eye
    o: { color: '#ef7f22', hp: 12 }, // beak
    d: { color: '#df9f1c', hp: 9 }, // wing, tail feathers, beak line
    y: { color: '#fbd545', hp: 6 }, // yellow feathers
    p: { color: '#f59684', hp: 3 }, // cheek
    b: { color: '#3a86cf', hp: 3 }, // water
    c: { color: '#9fd2f5', hp: 2 }, // ripples
    l: { color: '#fff2a8', hp: 1 }, // soft fluffy chest around the start cell, eye shine
  },
  rows: [
    '................................',
    '........kkkkkkkk................',
    '......kkyyyyyyyyk...............',
    '.....kyyyyyyyyyyykk.............',
    '....kyyyyyyyyyyyyyk.............',
    '....kyyyyyyyyyyyyyyk............',
    '...kyyyylkyyyyyyyyyyk...........',
    '...kyyyykkyyyyyyyyyyk...........',
    '...kooyykkyyyyyyyyyyk...........',
    'kkkoooyyyyyyyyyyyyyyk...........',
    'koooooyyyyyyyyyyyyyyk..........k',
    'koooooyyyypppyyyyyyyk.........kk',
    'koooooyyyyyyyyyyyyyyk.........kk',
    'kddddoyyyyyyyyyyyyyyk........kyk',
    '.kooooyyyyyyyyyyyyyyk.......kyyk',
    '.kkkkoyyyyyyyyyyyyyyyk.....kydyk',
    '.....kyyyyyyyylllyyyyk....kydyyk',
    '......kkyyyylllllllyyyk..kydyyyk',
    '........kyyylllllllyyyykkyyyyydk',
    '.......kyyylllllllllyyyyyyyyydyk',
    '......kyyyyllllSllllyyyyyyyyyyyk',
    '.....kyyyyylllllllllyyyyyyyyyyyk',
    '....kyyyyyyylllllllyyyyyyyyyyyyk',
    '...kyyyyyyyylllllllyyddddddyyyyk',
    '...kyyyyyyyyyylllyydddyddddddyyk',
    '..kyyyyyyyyyyyyyyydddyddddddddyk',
    '..kyyyyyyyyyyyyyyyddyddddddddddk',
    '..kyyyyyyyyyyyyyyydddddddddddddk',
    '..kyyyyyyyyyyyyyyydddddddddddddk',
    '...kyyyyyyyyyyyyyyddyyyyyyyyddyk',
    '...kyyyyyyyyyyyyyyyydddddddddyk.',
    '....kyyyccbbccyyyyyyyyccbbcccyk.',
    'kkkkccbbbbbbbbbccccccbbbbbbbbbck',
    'kbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbk',
    'kbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbk',
    'kbcccccbbbbbbbbbbbbbbbbcccccbbbk',
    'kbbbbbbbbbbbccccccbbbbbbbbbbbbbk',
    'kbbbbbbbbbbbbbbbbbbbbbbbbbbcccbk',
    'kbbbbbccccbbbbbbbbcccccbbbbbbbbk',
    'kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk',
  ],
};
