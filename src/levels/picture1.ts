import type { PictureDef } from './types';

/**
 * Picture 1: a wrapped gift box with a big bow.
 * 28 x 36. Outline k = HP 12. Soft area l (light ribbon) around S = HP 1.
 */
export const picture1: PictureDef = {
  id: 'p1',
  name: 'Gift Box',
  palette: {
    k: { color: '#5a1d3c', hp: 12 }, // outline, dark wine
    d: { color: '#9e2340', hp: 9 }, // paper shadow
    n: { color: '#d97a1e', hp: 9 }, // ribbon edge / bow inside
    r: { color: '#dd3c52', hp: 6 }, // wrapping paper
    y: { color: '#f7bb35', hp: 3 }, // ribbon
    p: { color: '#f78a9a', hp: 3 }, // paper dots and lid highlight
    l: { color: '#fcc648', hp: 1 }, // soft ribbon shine around the start cell
  },
  rows: [
    '..kkkkk..............kkkkk..',
    '.kyyyyykkk........kkkyyyyyk.',
    'kyyyyyyyyykk....kkyyyyyyyyyk',
    'kyynnnnyyyykkkkkkyyyynnnnyyk',
    'kyyynnnnyyykyyyykyyynnnnyyyk',
    '.kyyynnnnyykyyyykyynnnnyyyk.',
    '..kyyyyyyyykyyyykyyyyyyyyk..',
    '...kkkyyyyykyyyykyyyyykkk...',
    '......kkkkkknnnnkkkkkk......',
    '..kkkkkkkkkkkkkkkkkkkkkkkk..',
    '.kppppppppnyyyyyynppppppppk.',
    '.krrrrrrrrnyyyyyynrrrrrrrdk.',
    '.krrpprrrrnyyyyyynrrrrpprdk.',
    '.krrpprrrrnyyyyyynrrrrpprdk.',
    '.kddddddddnyyyyyynddddddddk.',
    '..kkkkkkkkkkkkkkkkkkkkkkkk..',
    '...kddddddnyllllynddddddk...',
    '...krrrrrrnllllllnrrrrrdk...',
    '...krpprrrnllllllnrrrppdk...',
    '...krpprrrnllSlllnrrrppdk...',
    '...krrrrrrnllllllnrrrrrdk...',
    '...krrrpprnllllllnrpprrdk...',
    '...krrrpprnyllllynrpprrdk...',
    '...krrrrrrnyyyyyynrrrrrdk...',
    '...knnnnnnyyyyyyyynnnnnnk...',
    '...kyyyyyyyyyyyyyyyyyyyyk...',
    '...kyyyyyyyyyyyyyyyyyyyyk...',
    '...kyyyyyyyyyyyyyyyyyyyyk...',
    '...knnnnnnyyyyyyyynnnnnnk...',
    '...krrrrrrnyyyyyynrrrrrdk...',
    '...krpprrrnyyyyyynrrrppdk...',
    '...krpprrrnyyyyyynrrrppdk...',
    '...krrrrrrnyyyyyynrrrrrdk...',
    '...krrrpprnyyyyyynrpprrdk...',
    '...kddddddnnnnnnnnddddddk...',
    '....kkkkkkkkkkkkkkkkkkkk....',
  ],
};
