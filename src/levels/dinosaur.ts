import type { PictureDef } from './types';

/**
 * Map: a friendly green dinosaur (side view, facing right) with orange back plates and a
 * big smile, on a pale sky backdrop so the silhouette reads instantly.
 * Outline k = HP 12, frame, grass and spots d = HP 6. Soft belly shine l around S = HP 1.
 * 32 x 40, 1279 pixels, total base HP 7345.
 */
export const dinosaur: PictureDef = {
  id: 'dinosaur',
  name: 'Dinosaur',
  palette: {
    k: { color: '#1f3d2b', hp: 12 }, // outline, eye, smile, deep forest green
    d: { color: '#2f7a46', hp: 6 }, // spots and backdrop frame, dark green
    o: { color: '#f5872f', hp: 9 }, // back plates, orange
    g: { color: '#5cbf5a', hp: 6 }, // skin, leaf green
    b: { color: '#f2dc8c', hp: 3 }, // belly, cream
    w: { color: '#ffffff', hp: 2 }, // eye, teeth
    l: { color: '#fff3c4', hp: 1 }, // soft belly shine around the start cell
    s: { color: '#a9dcf2', hp: 2 }, // pale sky backdrop
  },
  rows: [
    'ddddddddddddddddddkkokkkokkddddd',
    'dssssssssssskkksskkoookoookksssd',
    'dsssssssssskkokkkkgggggggggkkksd',
    'dssssssssskkoookgggggggggggggkkd',
    'dssssssssskoooogggggggwwggggggkd',
    'dssssssssskkoooggggggwwwkgggggkd',
    'dsssssssssskkokggggggwwkkgggkgkd',
    'dsssssssssskkokgggggggwkkgggggkd',
    'dssssssssskkooogggggggggggggggkd',
    'dssssssssskoooogggkggggggggggkkd',
    'dssssssssskkoooggggkkkkkkkkkkgkd',
    'dssssssskkkkkokggggggwggggwggkkd',
    'dsssssskkokkkkggggggggggggggkksd',
    'dssssskkoookkgggggggggggggkkkssd',
    'dssssskoooogggggggggggggkkkssssd',
    'dssssskkooggggggggggggggkksssssd',
    'dssskkkkkgggggbbbggggggggksssssd',
    'dsskkokkggggblllllbggggggkkksssd',
    'dskkoooggggblllllllbgggggggkkssd',
    'dskoooogggblllllllllbgggkgggkksd',
    'dskkooggggblllllllllbgggkkgggksd',
    'dsskkoggggbllllSllllbggggkkkkksd',
    'dsskkkgggbblllllllllbbgggksssssd',
    'dskkoggggbblllllllllbbgggksssssd',
    'dskooggggbbblllllllbbbgggksssssd',
    'dskkoggggbbbblllllbbbbgggksssssd',
    'dsskkgggggbbbbbbbbbbbggggksssssd',
    'dsskkgggggbbbbbbbbbbbggggksssssd',
    'dskkggggggbbbbbbbbbbbggggksssssd',
    'dskggggggggbbbbbbbbbggggkksssssd',
    'dkkgggddggggbbbbbbbgggggkssssssd',
    'dkgggggkggggggkkkggggggkkssssssd',
    'dkggggkkdgggggkskggggggksssssssd',
    'dkggkkkkdgggggkskggggggksssssssd',
    'dkkkksskdgggggkskggggggksssssssd',
    'dsssssskdgggggkkkggggggkkssssssd',
    'dsssssskggggggwkkggggggwkssssssd',
    'dsssssskkkkkkkkkkkkkkkkkkssssssd',
    'dddddddddddddddddddddddddddddddd',
    'dddddddddddddddddddddddddddddddd',
  ],
};
