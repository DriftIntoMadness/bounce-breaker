import type { PictureDef } from './types';

/**
 * Strawberry: a big berry with seeds, a shine and a leafy top with a stem.
 * 30 x 40. Outline k = HP 12. Soft glow l around S = HP 1.
 */
export const strawberry: PictureDef = {
  id: 'strawberry',
  name: 'Strawberry',
  palette: {
    k: { color: '#5e1222', hp: 12 }, // outline, dark berry red
    e: { color: '#22662c', hp: 12 }, // stem, leaf edges
    g: { color: '#4cb041', hp: 9 }, // leafy top
    d: { color: '#b0222f', hp: 9 }, // berry shadow
    r: { color: '#e5393f', hp: 6 }, // berry red
    y: { color: '#f8de72', hp: 3 }, // seeds
    p: { color: '#f7a0a0', hp: 3 }, // shine
    l: { color: '#ff8a8c', hp: 1 }, // soft juicy glow around the start cell
  },
  rows: [
    '..............kkk.............',
    '..............kgk.............',
    '...........kkkegekk...........',
    '........kkkgggeeeggkkk........',
    '..kkkkkkggggggggggggggkkkkkk..',
    'kkggggggggggggggggggggggggggkk',
    '.kggggggggggggggggggggggggggk.',
    '..kggggggggggggggggggggggggk..',
    '..keeeeeggggggggggggggeeeeek..',
    '..krrrrregggeggggegggerddddk..',
    '.krrrreegggereggeregggeeddddk.',
    '.krrreggggerrreerrreggggedddk.',
    '.krreggeeerrrreerrrreeeggeddk.',
    'krreeeerrrrrrreerrrrrrreeeeddk',
    'krrrrrryrrryrrrrrrryrrrrdddydk',
    'krrrrrprrrrrlllllrrrrrrrdddddk',
    'krrrrprrrrrlllllllrrrrrrdddddk',
    'krrrprrrrrlllllllllrryrrdydddk',
    'krrrprrrrrlllllllllrrrrrdddddk',
    'krrrprrrrrllllSllllrrrrrdddddk',
    'krrrprryrrlllllllllrrrrydddydk',
    'krrrrprrrrlllllllllrrrrrdddddk',
    '.krrrrrrrrrlllllllrrrrrrddddk.',
    '.krrryrrryrrlllllrrrryrrdyddk.',
    '.krrrrrrrrrrrrrrrrrrrrrdddddk.',
    '.krrrrrrrrrrrrrrrrrrrrrdddddk.',
    '.kryrrryrrryrrryrrryrrdydddyk.',
    '..krrrrrrrrrrrrrrrrrrddddddk..',
    '..krrrrrrrrrrrrrrrrrrddddddk..',
    '..krryrrryrrryrrryrrdydddydk..',
    '...krrrrrrrrrrrrrrrrddddddk...',
    '....krrrrrrrrrrrrrrddddddk....',
    '....krryrrryrrryrrdydddydk....',
    '.....krrrrrrrrrrrrddddddk.....',
    '......krrrrrrrrrrddddddk......',
    '.......kkyrrryrrrydddkk.......',
    '.........krrrrrrddddk.........',
    '..........krrrrrdddk..........',
    '...........kkrrddkk...........',
    '.............kkkk.............',
  ],
};
