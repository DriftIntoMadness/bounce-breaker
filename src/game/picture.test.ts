import { describe, expect, it } from 'vitest';
import type { PictureDef } from '../levels/types';
import { picture1 } from '../levels/picture1';
import { EMPTY_COLOR, loadPicture } from './picture';

function def(rows: string[], extra: Partial<PictureDef> = {}): PictureDef {
  return {
    id: 'x',
    name: 'X',
    palette: { a: { color: '#ff0000', hp: 3 }, '1': { color: '#00ff00', hp: 1 } },
    rows,
    ...extra,
  };
}

describe('loadPicture', () => {
  it('flattens a valid picture', () => {
    const p = loadPicture(def(['a.a', '1S1', 'aaa']));
    expect(p.width).toBe(3);
    expect(p.height).toBe(3);
    expect(p.startCol).toBe(1);
    expect(p.startRow).toBe(1);
    expect(p.pixelCount).toBe(7);
    expect(p.totalBaseHp).toBe(3 * 5 + 2);
    expect(Array.from(p.baseHp)).toEqual([3, 0, 3, 1, 0, 1, 3, 3, 3]);
    expect(p.colorIndex[1]).toBe(EMPTY_COLOR);
    expect(p.colorIndex[4]).toBe(EMPTY_COLOR);
    expect(p.colors[p.colorIndex[0]!]).toBe('#ff0000');
    expect(p.colorsRgb[p.colorIndex[3]!]).toBe(0x00ff00);
  });

  it('rejects ragged rows', () => {
    expect(() => loadPicture(def(['aaa', 'aS', 'aaa']))).toThrow(/ragged rows: row 1/);
  });

  it('rejects zero or several start cells', () => {
    expect(() => loadPicture(def(['aaa', 'aaa']))).toThrow(/no start cell/);
    expect(() => loadPicture(def(['aSa', 'aSa']))).toThrow(/2 start cells/);
  });

  it('rejects unknown characters', () => {
    expect(() => loadPicture(def(['aSz']))).toThrow(/unknown character "z" at row 0, column 2/);
  });

  it('rejects bad hp, colour and palette keys', () => {
    expect(() => loadPicture(def(['aS'], { palette: { a: { color: '#ff0000', hp: 0 } } }))).toThrow(/bad hp/);
    expect(() => loadPicture(def(['aS'], { palette: { a: { color: '#ff0000', hp: 1.5 } } }))).toThrow(/bad hp/);
    expect(() => loadPicture(def(['aS'], { palette: { a: { color: 'red', hp: 1 } } }))).toThrow(/bad colour/);
    expect(() => loadPicture(def(['aS'], { palette: { a: { color: '#ff00', hp: 1 } } }))).toThrow(/bad colour/);
    expect(() => loadPicture(def(['S.'], { palette: { '.': { color: '#ff0000', hp: 1 } } }))).toThrow(/bad palette key/);
    expect(() => loadPicture(def(['S.'], { palette: { S: { color: '#ff0000', hp: 1 } } }))).toThrow(/bad palette key/);
    expect(() => loadPicture(def(['S.'], { palette: { ab: { color: '#ff0000', hp: 1 } } }))).toThrow(/bad palette key/);
  });

  it('validates specials if present but ignores them', () => {
    expect(loadPicture(def(['aS', 'aa'], { specials: ['B.', '.G'] })).pixelCount).toBe(3);
    expect(() => loadPicture(def(['aS', 'aa'], { specials: ['B.'] }))).toThrow(/specials has 1 rows/);
    expect(() => loadPicture(def(['aS', 'aa'], { specials: ['B.', '.'] }))).toThrow(/specials row 1/);
    expect(() => loadPicture(def(['aS', 'aa'], { specials: ['.B', '..'] }))).toThrow(/not on a pixel cell/);
    expect(() => loadPicture(def(['aS', 'aa'], { specials: ['Q.', '..'] }))).toThrow(/unknown special/);
  });

  it('loads picture 1', () => {
    const p = loadPicture(picture1);
    expect(p.width).toBe(28);
    expect(p.height).toBe(36);
    expect(p.pixelCount).toBeGreaterThan(0);
  });
});
