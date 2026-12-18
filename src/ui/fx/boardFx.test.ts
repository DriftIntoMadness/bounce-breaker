import { describe, expect, it } from 'vitest';
import { BoardFx, BREAK_MAX, BREAK_MIN, SPAWN_BUDGET, type FxView } from './boardFx';
import { Particles } from './particles';
import { FxRand } from './rand';

function board(w: number, h: number) {
  const n = w * h;
  return { width: w, hp: new Float64Array(n).fill(10), lastHit: new Float64Array(n).fill(-1e9), dirtyList: new Int32Array(n), dirtyCount: 0 };
}
type B = ReturnType<typeof board>;
function dirty(b: B, i: number): void {
  b.dirtyList[b.dirtyCount++] = i;
}
const VIEW: FxView = { minX: -100, minY: -100, maxX: 100, maxY: 100 };
const colorOf = (i: number): number => i % 3;

describe('BoardFx', () => {
  it('a dirty cell that became empty is a break: 8–16 particles', () => {
    const p = new Particles();
    const fx = new BoardFx(p, new FxRand(1));
    const b = board(4, 4);
    fx.resync(b, 0);
    b.hp[5] = 0;
    b.lastHit[5] = 1;
    dirty(b, 5);
    fx.scan(b, 1, VIEW, colorOf);
    expect(fx.last.breaks).toBe(1);
    expect(fx.last.hits).toBe(0);
    expect(p.count).toBeGreaterThanOrEqual(BREAK_MIN);
    expect(p.count).toBeLessThanOrEqual(BREAK_MAX);
    expect(p.color[0]).toBe(2);
    // The same empty cell dirty again is not a second break.
    b.dirtyCount = 0;
    dirty(b, 5);
    fx.scan(b, 2, VIEW, colorOf);
    expect(fx.last.breaks).toBe(0);
  });
  it('a hit since the last scan is a puff; collapse damage (no new lastHit) is not', () => {
    const p = new Particles();
    const fx = new BoardFx(p, new FxRand(1));
    const b = board(4, 4);
    fx.resync(b, 0);
    b.hp[2] = 5;
    b.lastHit[2] = 0.5;
    dirty(b, 2);
    b.hp[3] = 5; // collapse: dirty, no hit time
    dirty(b, 3);
    fx.scan(b, 1, VIEW, colorOf);
    expect(fx.last.hits).toBe(1);
    expect(p.count).toBe(3);
  });
  it('breaks outside the view count but spawn nothing', () => {
    const p = new Particles();
    const fx = new BoardFx(p, new FxRand(1));
    const b = board(4, 4);
    fx.resync(b, 0);
    b.hp[0] = 0;
    dirty(b, 0);
    fx.scan(b, 1, { minX: 3, minY: 3, maxX: 4, maxY: 4 }, colorOf);
    expect(fx.last.breaks).toBe(1);
    expect(p.count).toBe(0);
  });
  it('many breaks in one frame: per-frame budget and the 600 cap hold (degrades by skipping)', () => {
    const p = new Particles();
    const fx = new BoardFx(p, new FxRand(1));
    const b = board(40, 40);
    fx.resync(b, 0);
    for (let frame = 0; frame < 20; frame++) {
      b.dirtyCount = 0;
      for (let k = 0; k < 80; k++) {
        const i = frame * 80 + k;
        b.hp[i] = 0;
        dirty(b, i);
      }
      const before = p.count;
      fx.scan(b, frame + 1, VIEW, colorOf);
      expect(fx.last.breaks).toBe(80);
      expect(p.count - before).toBeLessThanOrEqual(SPAWN_BUDGET);
      expect(p.count).toBeLessThanOrEqual(p.capacity);
    }
    expect(p.skipped).toBeGreaterThan(0);
  });
  it('resync after a rebuild: refilled cells are not breaks', () => {
    const p = new Particles();
    const fx = new BoardFx(p, new FxRand(1));
    const b = board(2, 2);
    b.hp.fill(0);
    fx.resync(b, 5);
    b.hp.fill(10);
    fx.resync(b, 0); // game time went back (new run)
    b.hp[1] = 0;
    dirty(b, 1);
    fx.scan(b, 0.1, VIEW, colorOf);
    expect(fx.last.breaks).toBe(1);
  });
});
