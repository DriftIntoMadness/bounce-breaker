import type { PictureDef } from './types';

/**
 * Panda: a round panda face with shoulders, in front of a soft bamboo-green backdrop so the
 * dark fur and outline read on the dark game background.
 * Outline k = HP 12, backdrop rim d and fur b = HP 6. Soft glow l (bright muzzle) around S = HP 1.
 * 28 x 34, 951 pixels, total base HP 4688.
 */
export const panda: PictureDef = {
  id: 'panda',
  name: 'Panda',
  palette: {
    k: { color: '#1b1824', hp: 12 }, // outline and eyes, near black
    b: { color: '#57526b', hp: 6 }, // black fur, lifted to a visible charcoal
    g: { color: '#aeb0c4', hp: 6 }, // fur shadow, cool grey
    w: { color: '#eeece6', hp: 3 }, // white fur
    l: { color: '#fffbf0', hp: 1 }, // soft glow on the muzzle around the start cell (also eye shine)
    p: { color: '#f29bb0', hp: 2 }, // pink cheeks
    m: { color: '#8fd3a0', hp: 2 }, // bamboo-green backdrop disc
    d: { color: '#4f9a68', hp: 6 }, // backdrop rim, deeper green
  },
  rows: [
    'dddddddddddddddddddddddddddd',
    'dmmkkkkmmmmmmmmmmmmmmkkkkmmd',
    'dmkbbbbkmmmmmmmmmmmmkbbbbkmd',
    'dkbbbbbbkmmmmmmmmmmkbbbbbbkd',
    'dkbbbbbbkmmkkkkkkmmkbbbbbbkd',
    'dkbbbbbbwkkwwwwwwkkwbbbbbbkd',
    'dkbbbbwwwwwwwwwwwwwwwwbbbbkd',
    'dkbbbwwwwwwwwwwwwwwwwwwbbbkd',
    'dmkbwwwwwwwwwwwwwwwwwwwwbkmd',
    'dmmkwwwwwwwwwwwwwwwwwwwwkmmd',
    'dmkwwwwwwwwwwwwwwwwwwwwwwkmd',
    'dmkwwwwwwwwwlllllwwwwwwwwkmd',
    'dkwwwwwwbwwlllllllwbwwwwwwkd',
    'dkwwwwbbbbllllllllbbbbwwwwkd',
    'dkwwwbbbbbllllllllbbbbbwwwkd',
    'dkwwwbblkbllllSlllbbklbwwwkd',
    'dkwwwbbkkbllllllllbbkkbwwwkd',
    'dkwwwbbbbbllllllllbbbbbwwwkd',
    'dkwwwbbbbwwlllllllwbbbbwwwkd',
    'dmkwwwbwwwwwlbbblwwwwbwwwkmd',
    'dmkgwwwwwppwwwbwwwppwwwwgkmd',
    'dmmkwwwwwwwwkwkwkwwwwwwwkmmd',
    'dmmmkgwwwwwwwkwkwwwwwwgkmmmd',
    'dmmmmkgwwwwwwwwwwwwwwgkmmmmd',
    'dmmmmmkggwwwwwwwwwwggkmmmmmd',
    'dmmmmmkwggggggggggggwkmmmmmd',
    'dmmmkkbwwwwwggggwwwwwbkkmmmd',
    'dmmkbbbbwwwwwwwwwwwwbbbbkmmd',
    'dmkbbbbbwwwwwwwwwwwwbbbbbkmd',
    'dkbbbbbbwwwwwwwwwwwwbbbbbbkd',
    'dkbbbbbbbwwwwwwwwwwbbbbbbbkd',
    'kbbbbbbbbwwwwwwwwwwbbbbbbbbk',
    'kbbbbbbbbbwwwwwwwwbbbbbbbbbk',
    'kkkkkkkkkkkkkkkkkkkkkkkkkkkk',
  ],
};
