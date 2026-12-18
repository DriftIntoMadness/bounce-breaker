import { describe, expect, it } from 'vitest';
import { rgbToHsl } from '../../skins/color';
import { circleMasks, downscaleGrid, finishBody, NEW_RASTER, OLD_RASTER, rasterBody } from './raster';
import { EFFECT_REF_DIAM, fxDiameter, OLD_STYLE } from './sprites';

const blank = (ch = 'a'): string[] => Array.from({ length: 12 }, () => ch.repeat(12));
const withRow = (y: number, row: string): string[] => blank().map((r, i) => (i === y ? row : r));
const pal = { a: '#000000', w: '#ffffff', r: '#ff0000' };
/** Character per device pixel ('w', 'r', 'a' or '.') of an RGBA buffer. */
function chars(o: Uint8ClampedArray, D: number): string[] {
  const out: string[] = [];
  for (let y = 0; y < D; y++) {
    let s = '';
    for (let x = 0; x < D; x++) {
      const i = (y * D + x) * 4;
      s += o[i + 3]! < 128 ? '.' : o[i]! > 200 && o[i + 1]! > 200 ? 'w' : o[i]! > 200 ? 'r' : 'a';
    }
    out.push(s);
  }
  return out;
}
const count = (rows: string[], ch: string): number => rows.join('').split(ch).length - 1;

describe('downscale', () => {
  it('nearest drops grid row 2 at 12 → 10 px; detail keeps it', () => {
    const g = withRow(2, 'wwwwwwwwwwww');
    expect(count(chars(downscaleGrid(g, pal, 10, 'nearest'), 10), 'w')).toBe(0);
    expect(count(chars(downscaleGrid(g, pal, 10, 'detail'), 10), 'w')).toBe(10);
  });

  it('detail keeps a lone 1-px dot on any row and column', () => {
    for (let y = 0; y < 12; y++) {
      for (let x = 0; x < 12; x++) {
        const g = withRow(y, 'a'.repeat(x) + 'w' + 'a'.repeat(11 - x));
        expect(count(chars(downscaleGrid(g, pal, 10, 'detail'), 10), 'w'), `${x},${y}`).toBe(1);
      }
    }
  });

  it('detail equals nearest where nothing is lost (art tuned for nearest stays the same)', () => {
    const g = withRow(5, 'aawwwwwwwwaa');
    expect(chars(downscaleGrid(g, pal, 10, 'detail'), 10)).toEqual(chars(downscaleGrid(g, pal, 10, 'nearest'), 10));
  });

  it('detail keeps a colour near its area share on strong downscales (no clutter at 6 px)', () => {
    const g = blank().map((r, y) => (y % 2 === 0 ? 'wawawawawawa' : r));
    // 36 white grid pixels of 144: area share 9 of 36 device pixels at 6 px; budget ceil(36 / 2^1.5) = 13.
    expect(count(chars(downscaleGrid(g, pal, 6, 'detail'), 6), 'w')).toBeLessThanOrEqual(13);
  });

  it('a rarer colour is never painted over by a commoner one', () => {
    const g = withRow(2, 'awwwwwwwwwwr');
    const out = chars(downscaleGrid(g, pal, 10, 'detail'), 10);
    expect(count(out, 'r')).toBe(1);
  });
});

describe('rasterBody', () => {
  it('outline is a smooth anti-aliased circle on the rim (no stair steps); inner art is kept', () => {
    const g = blank().map((r, y) => (y >= 5 && y <= 6 ? 'aaaaa..aaaaa' : r));
    const D = 24;
    const o = rasterBody(g, pal, D, 0, '#ffffff', NEW_RASTER);
    // The see-through gap in the middle stays (art), but gets no outline.
    const mid = ((11 * D) + 11) * 4;
    expect(o[mid + 3]!).toBeLessThan(128);
    // Along the rim, alpha and outline brightness change smoothly: many partial values, not just 0 / 255.
    const partial = new Set<number>();
    for (let i = 0; i < D * D; i++) {
      const a = o[i * 4 + 3]!;
      if (a > 0 && a < 255) partial.add(a);
    }
    expect(partial.size).toBeGreaterThan(4);
    // The old look kept the 1-px ring.
    expect(chars(rasterBody(g, pal, 12, 0, '#ffffff', OLD_RASTER), 12)[5]![4]).toBe('a');
  });

  it('see-through art pixels at the rim are filled, so the silhouette is the true circle', () => {
    // A grid whose corners and rim are see-through (a blocky circle).
    const g = blank().map((r, y) => r.split('').map((ch, x) => ((x - 5.5) ** 2 + (y - 5.5) ** 2 > 30 ? '.' : ch)).join(''));
    const D = 30;
    const o = rasterBody(g, pal, D, 0, undefined, NEW_RASTER);
    const { cover } = circleMasks(D);
    // Every device pixel mostly inside the circle is opaque.
    for (let i = 0; i < D * D; i++) if (cover[i]! >= 0.99) expect(o[i * 4 + 3]!, String(i)).toBeGreaterThan(240);
  });

  it('HSL wear keeps hue and saturation; the old overlay loses saturation; both get darker', () => {
    const g = blank('y');
    const p = { y: '#ffc21a' };
    const base = rgbToHsl(255, 194, 26);
    const px = (opts: typeof NEW_RASTER): ReturnType<typeof rgbToHsl> => {
      const o = rasterBody(g, p, 12, 2, undefined, opts);
      const i = (6 * 12 + 6) * 4;
      return rgbToHsl(o[i]!, o[i + 1]!, o[i + 2]!);
    };
    const nw = px(NEW_RASTER);
    const ol = px(OLD_RASTER);
    expect(Math.abs(nw.h - base.h)).toBeLessThan(2);
    expect(nw.s).toBeGreaterThan(0.95);
    expect(ol.s).toBeLessThan(0.9);
    expect(nw.l).toBeLessThan(base.l);
  });

  it('the last wear stage keeps a red rim', () => {
    const o = rasterBody(blank('w'), pal, 12, 3, undefined, NEW_RASTER);
    const i = (6 * 12 + 0) * 4;
    expect(o[i]!).toBeGreaterThan(200);
    expect(o[i + 1]!).toBeLessThan(120);
  });
});

describe('effect size floor', () => {
  it('small classes size effects from EFFECT_REF_DIAM; the old style from the diameter', () => {
    expect(fxDiameter(0.5)).toBe(EFFECT_REF_DIAM);
    expect(fxDiameter(0.7)).toBe(0.7);
    expect(fxDiameter(0.5, OLD_STYLE)).toBe(0.5);
  });
});

describe('finishBody', () => {
  it('matches rasterBody from one shared downscale per frame, and caches the circle masks per diameter', () => {
    const rows = ['..aa..', '.abba.', 'abccba', 'abccba', '.abba.', '..aa..'];
    const pal = { a: '#204060', b: '#e0c040', c: '#ff2020' };
    for (const opts of [NEW_RASTER, OLD_RASTER]) {
      const base = downscaleGrid(rows, pal, 9, opts.downscale);
      for (let stage = 0; stage < 4; stage++) {
        expect([...finishBody(base.slice(), 9, stage, '#000000', opts)]).toEqual([...rasterBody(rows, pal, 9, stage, '#000000', opts)]);
      }
    }
    expect(circleMasks(9)).toBe(circleMasks(9));
  });
});
