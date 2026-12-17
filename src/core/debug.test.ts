import { describe, expect, it } from 'vitest';
import { parseDebugOptions } from './debug';

describe('parseDebugOptions', () => {
  it('reads seed, autoplay and speed', () => {
    expect(parseDebugOptions('?seed=42&autoplay=1&speed=4', 9)).toEqual({ seed: 42, autoplay: true, speed: 4 });
  });

  it('uses defaults when nothing is given', () => {
    expect(parseDebugOptions('', 9)).toEqual({ seed: 9, autoplay: false, speed: 1 });
  });

  it('clamps speed and ignores garbage', () => {
    expect(parseDebugOptions('?speed=999', 1).speed).toBe(16);
    expect(parseDebugOptions('?speed=0', 1).speed).toBe(1);
    expect(parseDebugOptions('?seed=abc&speed=xyz', 5)).toEqual({ seed: 5, autoplay: false, speed: 1 });
  });

  it('clamps infinite speed to the 1..16 range', () => {
    expect(parseDebugOptions('?speed=Infinity', 1).speed).toBe(16);
    expect(parseDebugOptions('?speed=-Infinity', 1).speed).toBe(1);
  });
});
