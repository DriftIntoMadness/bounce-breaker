import type { PictureDef } from './types';

/**
 * Picture 2 (level 1): a round potion bottle with a cork.
 * 20 x 26. Outline k = HP 9. Soft glow l around S inside the liquid = HP 1.
 */
export const picture2: PictureDef = {
  id: 'p2',
  name: 'Potion',
  palette: {
    k: { color: '#3d1f55', hp: 9 }, // outline, dark indigo
    d: { color: '#8f2683', hp: 6 }, // liquid shadow
    m: { color: '#c23aa5', hp: 3 }, // potion liquid
    c: { color: '#b5763c', hp: 3 }, // cork
    g: { color: '#9fcbdc', hp: 2 }, // empty glass
    w: { color: '#f4fbff', hp: 2 }, // glass shine
    l: { color: '#f08cd8', hp: 1 }, // soft glow around the start cell
  },
  rows: [
    '......kkkkkkkk......',
    '......kcccccck......',
    '......kcccccck......',
    '....kkkkkkkkkkkk....',
    '....kggwgggggggk....',
    '....kkkgwggggkkk....',
    '......kgwggggk......',
    '......kgwggggk......',
    '.....kggwgggggk.....',
    '...kkggggggggggkk...',
    '..kgwwgggggggggggk..',
    '.kmwmmmmmmmmlmmmmdk.',
    '.kmwmmlmlllmmmmmmdk.',
    'kmwmmmmlllllmmmmmddk',
    'kmwmmmmllSllmmmmmddk',
    'kmwmmmmlllllmmmmmddk',
    'kmwmmmmmlllmmmmmmddk',
    'kmmmmmmmmmmmmmmmmddk',
    'kmwmmmmmmmmmmmmmmddk',
    'kmmmmmmmmmmmmmmmdddk',
    '.kmmmmmmmmmmmmmdddk.',
    '.kmmmmmmmmmmmmddddk.',
    '..kmmmmmmmmmdddddk..',
    '...kmmmmmdddddddk...',
    '....kkddddddddkk....',
    '......kkkkkkkk......',
  ],
};
