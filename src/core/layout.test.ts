import { describe, expect, it } from 'vitest';
import { fitCellSize } from './layout';

describe('fitCellSize', () => {
  it('fits a 32-wide grid on a 1080px screen with margins', () => {
    expect(fitCellSize(1080, 32, 24)).toBe(32);
  });

  it('always returns a whole number', () => {
    expect(Number.isInteger(fitCellSize(1000, 37, 10))).toBe(true);
  });

  it('never goes below 1', () => {
    expect(fitCellSize(10, 64, 20)).toBe(1);
    expect(fitCellSize(500, 0, 0)).toBe(1);
  });
});
