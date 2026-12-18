import { describe, expect, it } from 'vitest';
import { COIN_POP_S, CoinPops, MAX_COIN_POPS, MERGE_AGE_S, popAlpha, popFly, popRise, popScale, POP_RISE_S, shownValue, type GridView } from './coinPops';

const CAP = 128;

function makeFx() {
  return {
    head: 0,
    x: new Float32Array(CAP),
    y: new Float32Array(CAP),
    amount: new Float64Array(CAP),
    time: new Float64Array(CAP),
  };
}
type Fx = ReturnType<typeof makeFx>;

function write(fx: Fx, x: number, y: number, amount: number): void {
  const k = fx.head % CAP;
  fx.x[k] = x;
  fx.y[k] = y;
  fx.amount[k] = amount;
  fx.time[k] = 0;
  fx.head++;
}

const VIEW: GridView = { minX: 0, minY: 0, maxX: 50, maxY: 50 };

describe('CoinPops', () => {
  it('spawns one pop-up per new break with a cached "+X" label', () => {
    const fx = makeFx();
    const p = new CoinPops(fx);
    write(fx, 3.5, 4.5, 12);
    write(fx, 5.5, 4.5, 12345);
    p.sync(fx, CAP, VIEW, 10);
    expect(p.count).toBe(2);
    const texts = p.text.filter((_, i) => p.born[i]! >= 0).sort();
    expect(texts).toEqual(['+12', '+12.3K']);
    expect(p.label(12)).toBe(p.label(12.7)); // same cached string
  });

  it('ignores entries written before it was created, and resets with the game', () => {
    const fx = makeFx();
    write(fx, 1, 1, 5);
    const p = new CoinPops(fx);
    p.sync(fx, CAP, VIEW, 0);
    expect(p.count).toBe(0);
    fx.head = 0; // game reset
    p.sync(fx, CAP, VIEW, 0);
    write(fx, 1, 1, 5);
    p.sync(fx, CAP, VIEW, 0);
    expect(p.count).toBe(1);
  });

  it('skips breaks outside the camera view', () => {
    const fx = makeFx();
    const p = new CoinPops(fx);
    write(fx, 60, 4, 5);
    write(fx, 4, -2, 5);
    write(fx, 4, 4, 5);
    p.sync(fx, CAP, VIEW, 0);
    expect(p.count).toBe(1);
  });

  it(`keeps at most ${MAX_COIN_POPS}; while full, new amounts merge into the youngest (none lost)`, () => {
    const fx = makeFx();
    const p = new CoinPops(fx);
    let total = 0;
    for (let i = 0; i < MAX_COIN_POPS + 25; i++) {
      write(fx, 2, 2, 1 + i);
      total += 1 + i;
    }
    p.sync(fx, CAP, VIEW, 0);
    expect(p.count).toBe(MAX_COIN_POPS);
    expect(p.skipped).toBe(0);
    expect(p.merged).toBe(25);
    let sum = 0;
    for (let i = 0; i < MAX_COIN_POPS; i++) if (p.born[i]! >= 0) sum += p.amount[i]!;
    expect(sum).toBe(total);
  });

  it('merges nearby young pop-ups (no stacked texts when zoomed in), not old or far ones', () => {
    const fx = makeFx();
    const p = new CoinPops(fx);
    write(fx, 2, 2, 0.2);
    write(fx, 3, 2, 0.2);
    p.sync(fx, CAP, VIEW, 0, 1.5);
    expect(p.count).toBe(1);
    expect(p.text.find((_, i) => p.born[i]! >= 0)).toBe('+0.4');
    write(fx, 10, 10, 5); // far
    p.sync(fx, CAP, VIEW, 0.01, 1.5);
    expect(p.count).toBe(2);
    write(fx, 2, 2, 1); // near the first, but it is too old now
    p.sync(fx, CAP, VIEW, MERGE_AGE_S + 0.01, 1.5);
    expect(p.count).toBe(3);
  });

  it('a burst bigger than the ring buffer only reads the last capacity entries', () => {
    const fx = makeFx();
    const p = new CoinPops(fx);
    for (let i = 0; i < CAP * 3; i++) write(fx, 2, 2, 1);
    p.sync(fx, CAP, VIEW, 0);
    expect(p.spawned + p.merged).toBe(CAP);
  });

  it(`pop-ups expire after ${COIN_POP_S} s and free their slot`, () => {
    const fx = makeFx();
    const p = new CoinPops(fx);
    write(fx, 2, 2, 7);
    p.sync(fx, CAP, VIEW, 1);
    p.sync(fx, CAP, VIEW, 1 + COIN_POP_S * 0.9);
    expect(p.count).toBe(1);
    p.sync(fx, CAP, VIEW, 1 + COIN_POP_S);
    expect(p.count).toBe(0);
    write(fx, 2, 2, 7);
    p.sync(fx, CAP, VIEW, 3);
    expect(p.count).toBe(1);
  });

  it('clear() drops live pop-ups and old entries', () => {
    const fx = makeFx();
    const p = new CoinPops(fx);
    write(fx, 2, 2, 7);
    p.sync(fx, CAP, VIEW, 0);
    write(fx, 2, 2, 7);
    p.clear(fx);
    p.sync(fx, CAP, VIEW, 0);
    expect(p.count).toBe(0);
  });

  it('fractional amounts below 1 show one decimal, never "+0"', () => {
    const p = new CoinPops(null);
    expect(p.label(0.37)).toBe('+0.3');
    expect(p.label(0.01)).toBe('+0.1');
    expect(p.label(1.9)).toBe('+1');
  });

  it('labels are cached by the shown value', () => {
    const p = new CoinPops(null);
    expect(shownValue(12345)).toBe(shownValue(12399));
    expect(p.label(12345)).toBe('+12.3K');
    const n = p.cacheSize;
    for (let a = 12300; a < 12400; a += 7) p.label(a);
    expect(p.cacheSize).toBe(n);
    expect(p.label(1.23e9)).toBe(p.label(1.2399e9));
    expect(shownValue(9999.9)).toBe(9999);
  });

  it('zero or negative amounts make no pop-up', () => {
    const fx = makeFx();
    const p = new CoinPops(fx);
    write(fx, 2, 2, 0);
    p.sync(fx, CAP, VIEW, 0);
    expect(p.count).toBe(0);
  });
});

describe('pop-up animation', () => {
  it('rises over the pixel, then flies to the counter shrinking and fading', () => {
    expect(popRise(0)).toBe(0);
    expect(popRise(POP_RISE_S)).toBe(1);
    expect(popRise(POP_RISE_S / 2)).toBeGreaterThan(0.5);
    expect(popFly(POP_RISE_S)).toBe(0);
    expect(popFly(COIN_POP_S)).toBe(1);
    expect(popScale(0)).toBe(1);
    expect(popScale(COIN_POP_S)).toBeLessThan(1);
    expect(popAlpha(0)).toBe(1);
    expect(popAlpha(COIN_POP_S)).toBe(0);
    const late = COIN_POP_S - 0.03;
    expect(popAlpha(late)).toBeGreaterThan(0);
    expect(popAlpha(late)).toBeLessThan(1);
  });
});
