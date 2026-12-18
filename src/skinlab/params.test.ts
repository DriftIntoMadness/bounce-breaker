import { describe, expect, it } from 'vitest';
import { labQuery, parseLabParams } from './params';

describe('skin lab params', () => {
  it('defaults', () => {
    expect(parseLabParams('')).toEqual({ cls: 'basic', size: 'normal', seed: 1, skin: null, stress: 0, freeze: null });
  });
  it('reads every parameter and clamps junk', () => {
    expect(parseLabParams('?cls=heavy&size=tiny&seed=7&stress=300&freeze=2.5')).toEqual({ cls: 'heavy', size: 'tiny', seed: 7, skin: null, stress: 300, freeze: 2.5 });
    expect(parseLabParams('?cls=nope&size=giant&stress=99999&freeze=-1')).toMatchObject({ cls: 'basic', size: 'normal', stress: 1000, freeze: null });
    expect(parseLabParams('?skin=midas.default').cls).toBe('midas');
  });
  it('builds queries', () => {
    expect(labQuery('?cls=basic&size=tiny', { size: 'closeup', skin: null })).toBe('?cls=basic&size=closeup');
  });
});
