import type { PictureDef } from './types';

/**
 * Old chunky CRT monitor in 3/4 view (thick back on the right) on a small stand,
 * showing an invented retro platform game: a little hero, platforms, coins and a blob.
 * 32 x 38. Outline k = HP 12. Soft screen glow l around S = HP 1.
 */
export const monitor: PictureDef = {
  id: 'monitor',
  name: 'Old Monitor',
  palette: {
    k: { color: '#45404f', hp: 12 }, // outline, vents, hero eye and legs
    m: { color: '#857b66', hp: 12 }, // thick back, knobs, stand, game dirt and blob
    c: { color: '#d6cbab', hp: 9 }, // beige casing
    g: { color: '#48b54f', hp: 6 }, // game ground and platforms, power light
    r: { color: '#e2483f', hp: 3 }, // game hero cap and shirt
    y: { color: '#f6c643', hp: 3 }, // game coins, hero face
    s: { color: '#1b2f52', hp: 2 }, // dark screen
    l: { color: '#3b5f99', hp: 1 }, // soft screen glow around the start cell
  },
  rows: [
    '................................',
    '.kkkkkkkkkkkkkkkkkkkkkk.........',
    'kcccccccccccccccccccccck........',
    'kccccccccccccccccccccccck.......',
    'kcccssssssssssssssssccccmkkk....',
    'kccssssssssssssssyysscccmmmmkk..',
    'kccsssyyssssssssyyyyscccmmmmmk..',
    'kccssyyyysssssssyyyyscccmmmmmmk.',
    'kccssyyyyssssssssyysscccmmmmmmmk',
    'kccsssyyssssssssssssscccmmmmmmmk',
    'kccssssssssssssgggggscccmmmmmmmk',
    'kccsgggggsssssssssssscccmmkkkkkk',
    'kccsssssssssssssssssscccmmmmmmmk',
    'kccssssssssslllsssssscccmmmmmmmk',
    'kccssssssslllllllsssscccmmkkkkkk',
    'kccssrrrsslllllllsssscccmmmmmmmk',
    'kccssyyyslllllllllssscccmmmmmmmk',
    'kccssykyyllllSllllssscccmmkkkkkk',
    'kccssrrrrlllllllllssscccmmmmmmmk',
    'kccssrrrrslllllllsmmscccmmmmmmmk',
    'kccssksskslllllllmymycccmmkkkkkk',
    'kccssksskssslllssmmmmcccmmmmmmmk',
    'kccsggggggggggggggggscccmmmmmmmk',
    'kccsggggggggggggggggscccmmmmmmmk',
    'kccsmmmmmmmmmmmmmmmmscccmmmmmmmk',
    'kcccmmmmmmmmmmmmmmmmccccmmmmmmk.',
    'kcccccccccccccccccccccccmmmmmk..',
    'kccggccccccccccmmccmmcccmmmkk...',
    'kccccccccccccccmmccmmcccmkk.....',
    'kcccccccccccccccccccccckk.......',
    '.kkkkkkkmmmmmmmckkkkkkk.........',
    '........kmmmmmmk................',
    '........kmmmmmmk................',
    '...kkkkkcccccccckkkkkk..........',
    '...kccccccccccccccccck..........',
    '...kccccccccccccccccck..........',
    '....kkkkkkkkkkkkkkkkk...........',
    '................................',
  ],
};
