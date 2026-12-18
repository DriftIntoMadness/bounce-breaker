import { describe, expect, it } from 'vitest';
import { COIN_POP_S, CoinPops, MAX_COIN_POPS, popAlpha, popRise, type GridView } from './coinPops';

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

  it(`keeps at most ${MAX_COIN_POPS}; new ones are skipped while full`, () => {
    const fx = makeFx();
    const p = new CoinPops(fx);
    for (let i = 0; i < MAX_COIN_POPS + 25; i++) write(fx, 2, 2, 1 + i);
    p.sync(fx, CAP, VIEW, 0);
    expect(p.count).toBe(MAX_COIN_POPS);
    expect(p.skipped).toBe(25);
  });

  it('a burst bigger than the ring buffer only reads the last capacity entries', () => {
    const fx = makeFx();
    const p = new CoinPops(fx);
    for (let i = 0; i < CAP * 3; i++) write(fx, 2, 2, 1);
    p.sync(fx, CAP, VIEW, 0);
    expect(p.spawned + p.skipped).toBe(CAP);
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

  it('zero or negative amounts make no pop-up', () => {
    const fx = makeFx();
    const p = new CoinPops(fx);
    write(fx, 2, 2, 0);
    p.sync(fx, CAP, VIEW, 0);
    expect(p.count).toBe(0);
  });
});

describe('pop-up animation', () => {
  it('rises from 0 to 1 and fades from 1 to 0 over its life', () => {
    expect(popRise(0)).toBe(0);
    expect(popRise(COIN_POP_S)).toBe(1);
    expect(popRise(COIN_POP_S / 2)).toBeGreaterThan(0.5);
    expect(popAlpha(0)).toBe(1);
    expect(popAlpha(COIN_POP_S)).toBe(0);
    expect(popAlpha(COIN_POP_S * 0.8)).toBeGreaterThan(0);
    expect(popAlpha(COIN_POP_S * 0.8)).toBeLessThan(1);
  });
});
