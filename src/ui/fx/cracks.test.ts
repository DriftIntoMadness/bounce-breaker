import { describe, expect, it } from 'vitest';
import { CRACK_RES, CRACK_VARIANTS, crackPixels, crackStage, crackVariant } from './cracks';

describe('crack stages', () => {
  it('stage by damage fraction', () => {
    expect(crackStage(100, 100)).toBe(0);
    expect(crackStage(81, 100)).toBe(0);
    expect(crackStage(79, 100)).toBe(1);
    expect(crackStage(54, 100)).toBe(2);
    expect(crackStage(29, 100)).toBe(3);
    expect(crackStage(0.01, 100)).toBe(3);
    expect(crackStage(0, 100)).toBe(0); // broken: no overlay
    expect(crackStage(5, 0)).toBe(0);
  });
  it('stamps grow with the stage and keep earlier lines, inside the cell', () => {
    for (let v = 0; v < CRACK_VARIANTS; v++) {
      const a = crackPixels(v, 1);
      const b = crackPixels(v, 2);
      const c = crackPixels(v, 3);
      expect(a.length).toBeGreaterThan(0);
      expect(b.length).toBeGreaterThan(a.length);
      expect(c.length).toBeGreaterThan(b.length);
      expect(c.slice(0, b.length)).toEqual(b);
      for (const k of c) expect(k >= 0 && k < CRACK_RES).toBe(true);
    }
  });
  it('variants are deterministic and in range', () => {
    for (let i = 0; i < 100; i++) {
      const v = crackVariant(i);
      expect(v).toBe(crackVariant(i));
      expect(v >= 0 && v < CRACK_VARIANTS).toBe(true);
    }
  });
});
