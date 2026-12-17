import { describe, expect, it } from 'vitest';
import { wearStage } from './renderer';

describe('wearStage (spec phase 2c "Readout")', () => {
  it('4 stages by HP left / max', () => {
    expect(wearStage(60, 60)).toBe(0);
    expect(wearStage(46, 60)).toBe(0); // 0.767
    expect(wearStage(45, 60)).toBe(1); // 0.75 → 85%
    expect(wearStage(30, 60)).toBe(1); // 0.5
    expect(wearStage(29, 60)).toBe(2);
    expect(wearStage(16, 60)).toBe(2); // 0.267
    expect(wearStage(15, 60)).toBe(3); // 0.25 and below → 55% + red rim
    expect(wearStage(1, 60)).toBe(3);
    expect(wearStage(0, 60)).toBe(3);
  });
  it('a missing max HP shows the normal sprite', () => {
    expect(wearStage(10, 0)).toBe(0);
    expect(wearStage(10, NaN)).toBe(0);
  });
});
