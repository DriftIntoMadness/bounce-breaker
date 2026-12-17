import type { PictureDef } from './types';

/**
 * Picture 0 (tutorial): a plain heart.
 * 11 x 10, 69 pixels. Only HP 1 and 2: red body and shine are HP 1,
 * outline and the lower-right shadow are HP 2. S sits in the middle of the body.
 */
export const picture0: PictureDef = {
  id: 'p0',
  name: 'Heart',
  palette: {
    k: { color: '#6b1230', hp: 2 }, // outline, dark wine
    d: { color: '#b8213f', hp: 2 }, // shadow on the lower right
    r: { color: '#ee4256', hp: 1 }, // heart red
    w: { color: '#ffe0e4', hp: 1 }, // shine
  },
  rows: [
    '..kk...kk..',
    '.kwrk.krrk.',
    'kwrrrkrrrdk',
    'krrrrrrrrdk',
    'krrrrSrrrdk',
    '.krrrrrrdk.',
    '..krrrrdk..',
    '...krrdk...',
    '....krk....',
    '.....k.....',
  ],
};
