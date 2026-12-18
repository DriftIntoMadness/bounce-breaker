// Test helpers (imported only by *.test.ts files).
import type { PictureDef } from '../levels/types';
import { Game } from './game';
import { loadPicture, type Picture } from './picture';

/** A W × H picture: start cell at (sc, sr), pixels (HP `hp`) at the listed cells, everything else empty. */
export function makePictureDef(
  w: number,
  h: number,
  sc: number,
  sr: number,
  pixels: Array<[number, number]> = [],
  hp = 1,
): PictureDef {
  const grid: string[][] = [];
  for (let r = 0; r < h; r++) grid.push(new Array<string>(w).fill('.'));
  grid[sr]![sc] = 'S';
  for (const [c, r] of pixels) grid[r]![c] = 'a';
  return { id: 'test', name: 'Test', palette: { a: { color: '#808080', hp } }, rows: grid.map((row) => row.join('')) };
}

/**
 * A game on a W × H frame with pixels (HP `hp`) at `pixels` plus a filler row
 * along the bottom (row h − 1), so the picture is far from collapse. The phase 4b weaker opening is off. With no
 * pixels, the frame is completely empty (pixelsLeft = 0, no clear event).
 */
export function makeGame(w: number, h: number, sc: number, sr: number, pixels: Array<[number, number]> = [], hp = 1): Game {
  const empty = pixels.length === 0;
  const all: Array<[number, number]> = [...pixels];
  for (let c = 0; c < w; c++) all.push([c, h - 1]);
  const pic: Picture = loadPicture(makePictureDef(w, h, sc, sr, all, hp));
  const game = new Game(pic);
  game.setWeakOpening(false); // phase 4b: tests of other rules break pixels at once (opening tests turn it back on)
  if (empty) {
    game.board.hp.fill(0);
    game.board.recount();
    game.board.pixelsLeft = 0;
  }
  return game;
}
