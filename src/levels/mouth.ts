import type { PictureDef } from './types';

/**
 * Map: big glossy cartoon lips puckered for a kiss, in front of a pink heart.
 * Lip outline k = HP 12, heart outline e = HP 9. Soft glossy shine l on the lower lip around S = HP 1.
 * 40 x 42, 1165 pixels, total base HP 9117.
 */
export const mouth: PictureDef = {
  id: 'mouth',
  name: 'Kiss',
  palette: {
    k: { color: '#4a0f22', hp: 12 }, // lip outline, deep wine
    e: { color: '#d94a7a', hp: 9 }, // heart outline, rose
    d: { color: '#a3162f', hp: 12 }, // lip shade and creases, dark red
    r: { color: '#e8344e', hp: 9 }, // lips, cherry red
    m: { color: '#f590b0', hp: 9 }, // heart rim, pink
    h: { color: '#ffc8d6', hp: 6 }, // heart, pale pink
    w: { color: '#ffffff', hp: 2 }, // lip shine
    l: { color: '#ff8c9c', hp: 1 }, // soft glossy shine on the lower lip around the start cell
  },
  rows: [
    '........................................',
    '.......eeeeeeee...........eeeeeeee......',
    '.....eemmmmmmmmee.......eemmmmmmmmee....',
    '....emmhhhhhhhhmme.....emmhhhhhhhhmme...',
    '...emhhhhhhhhhhhhme...emhhhhhhhhhhhhme..',
    '..emhhhhhhhhhhhhhhme.emhhhhhhhhhhhhhhme.',
    '..emhhhhhhhhhhhhhhme.emhhhhhhhhhhhhhhme.',
    '.emhhhhhhhhhhhhhhhhmemhhhhhhhhhhhhhhhhme',
    '.emhhhhhhhhhhhhhhhhhmhhhhhhhhhhhhhhhhhme',
    '.emhhhhhhhhhhhkkhhhhhhhhkkhhhhhhhhhhhhme',
    'emhhhhhhhhhhkkddkkhhhhkkddkkhhhhhhhhhhhm',
    'emhhhhhhhhkkddddddkhhkddddddkkhhhhhhhhhm',
    'emhhhhhhhkddwwwddddkkdddddwwwdkhhhhhhhhm',
    'emhhhhhhkddddddddddddddddddddddkhhhhhhme',
    'emhhhhhkddddddddddddddddddddddddkhhhhhme',
    'emhhhhkddddddddddddddddddddddddddkhhhhme',
    '.emhhkdddddkkkkkkkkkkkkkkkkkkdddddkhhhme',
    '.emhhkkkkkkrrrrrrrrrrrrrrrrrrkkkkkkhhme.',
    '.emhhkrrrrrrrrrrrrrlllrrrrrrrrrrrrkhhme.',
    '.emhhhkrrrrrrrrrrlllllllrrrrrrrrrkhhhme.',
    '.emhhhkdrrrrrrrrrlllllllrrrrrrrrdkhhhme.',
    '.emhhhhkrrwwwrrrlllllllllrrrrrrrkhhhhme.',
    '.emhhhhhkrrrrrrrllllSllllrrrrrrkhhhhhme.',
    '.emhhhhhkdrrrrrrlllllllllrrrrrdkhhhhhme.',
    '..emhhhhhkdrrrrrrlllllllrrrrrdkhhhhhme..',
    '...emhhhhhkddrrrrlllllllrrrddkhhhhhme...',
    '....emhhhhhkkddrrrrlllrrrddkkhhhhhme....',
    '.....emhhhhhhkdddrrrrrrdddkhhhhhhme.....',
    '......emhhhhhhkkkddddddkkkhhhhhhme......',
    '.......emhhhhhhhhkkkkkkhhhhhhhhme.......',
    '........emhhhhhhhhhhhhhhhhhhhhme........',
    '.........emhhhhhhhhhhhhhhhhhhme.........',
    '..........emhhhhhhhhhhhhhhhhme..........',
    '...........emhhhhhhhhhhhhhhme...........',
    '............emhhhhhhhhhhhhme............',
    '.............emmhhhhhhhhmme.............',
    '..............eemhhhhhhmee..............',
    '................emhhhhme................',
    '.................emhhme.................',
    '..................emme..................',
    '...................ee...................',
    '........................................',
  ],
};
