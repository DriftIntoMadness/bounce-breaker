import { describe, expect, it } from 'vitest';
import { SUMMON_SECTORS } from '../config/balance';
import {
  clampDirection,
  DEG,
  directionScreenAngle,
  eligibleSectors,
  makeDirection,
  nudgeAngle,
  regroupDirection,
  screenAngleDeg,
  sectorOf,
  summonDirection,
  summonOffsetDeg,
} from './direction';

/** Screen angle of the vector at screen angle a after the 10° clamp. */
function clamped(a: number): number {
  return directionScreenAngle(clampDirection(Math.cos(a * DEG), -Math.sin(a * DEG), makeDirection()));
}

/** Sector counts with the given non-zero entries. */
function counts(entries: Record<number, number>): Int32Array {
  const c = new Int32Array(SUMMON_SECTORS);
  for (const [k, v] of Object.entries(entries)) c[Number(k)] = v;
  return c;
}

/** Shortest distance (degrees) of a screen angle to an axis. */
function axisDistance(a: number): number {
  const m = ((a % 90) + 90) % 90;
  return Math.min(m, 90 - m);
}

describe('10° axis clamp', () => {
  it('snaps to exactly 10° from an axis when closer than 10°, same quadrant', () => {
    const cases: Array<[number, number]> = [
      [0, 10],
      [5, 10],
      [355, 350],
      [85, 80],
      [95, 100],
      [175, 170],
      [185, 190],
      [265, 260],
      [275, 280],
      [359.9, 350],
      [37, 37],
      [200, 200],
    ];
    for (const [a, want] of cases) expect(Math.abs(clamped(a) - want)).toBeLessThan(0.01);
  });
});

describe('summon direction rule (criterion 13)', () => {
  it('sectors are 22.5° slices counter-clockwise from right, y flipped', () => {
    expect(sectorOf(11, 9.99, 10, 10)).toBe(0); // just above right
    expect(sectorOf(10.1, 9, 10, 10)).toBe(3); // nearly straight up (84°)
    expect(sectorOf(9, 9, 10, 10)).toBe(6); // up-left 135°
    expect(sectorOf(11, 10.01, 10, 10)).toBe(15); // just below right
  });

  it('only live sector j → angle within ±9° of j × 22.5° + 11.25°, then clamped', () => {
    const d = makeDirection();
    for (let j = 0; j < SUMMON_SECTORS; j++) {
      for (let n = 0; n < 20; n++) {
        const raw = summonDirection(n, counts({ [j]: 5 }), d);
        expect(Math.abs(raw - (j * 22.5 + 11.25))).toBeLessThanOrEqual(9 + 1e-9);
        expect(directionScreenAngle(d)).toBeCloseTo(clamped(raw), 9);
        expect(axisDistance(directionScreenAngle(d))).toBeGreaterThanOrEqual(10 - 1e-9);
      }
    }
  });

  it('three equal sectors a < b < c are cycled a, b, c, a', () => {
    const c = counts({ 2: 40, 7: 40, 12: 40, 5: 10 });
    const d = makeDirection();
    const sector = (n: number): number => Math.floor(summonDirection(n, c, d) / 22.5 + 1e-9);
    // Offsets stay inside the sector (|offset| < 11.25°).
    expect([0, 1, 2, 3].map(sector)).toEqual([2, 7, 12, 2]);
  });

  it('a sector with less than half the fullest count is never chosen; ties go to the lower index; max 3', () => {
    const out = new Int32Array(3);
    expect(eligibleSectors(counts({ 1: 100, 4: 49, 9: 50 }), out)).toBe(2);
    expect(Array.from(out.slice(0, 2))).toEqual([1, 9]);
    expect(eligibleSectors(counts({ 3: 10, 1: 10, 8: 10, 0: 10, 15: 12 }), out)).toBe(3);
    expect(Array.from(out)).toEqual([15, 0, 1]);
    expect(eligibleSectors(counts({}), out)).toBe(0);
  });

  it('offset for n = (frac(n × 0.618034) − 0.5) × 18°', () => {
    for (let n = 0; n < 50; n++) {
      const f = (n * 0.618034) % 1;
      expect(Math.abs(summonOffsetDeg(n) - (f - 0.5) * 18)).toBeLessThan(0.01);
    }
  });

  it('with no live pixels the angle is n × 137.508°, clamped', () => {
    const d = makeDirection();
    const r = makeDirection();
    for (let n = 0; n < 10; n++) {
      summonDirection(n, counts({}), d);
      regroupDirection(n, r);
      expect(directionScreenAngle(d)).toBeCloseTo(directionScreenAngle(r), 9);
      expect(directionScreenAngle(d)).toBeCloseTo(clamped((n * 137.508) % 360), 9);
    }
  });

  it('never closer than 10° to an axis', () => {
    const d = makeDirection();
    for (let n = 0; n < 200; n++) {
      summonDirection(n, counts({ [n % 16]: 3, [(n * 7) % 16]: 3 }), d);
      expect(axisDistance(directionScreenAngle(d))).toBeGreaterThanOrEqual(10 - 1e-9);
    }
  });
});

describe('regroup and nudge', () => {
  it('gives ball i the golden-angle direction, clamped', () => {
    const d = makeDirection();
    const angles = [0, 1, 2, 3, 4].map((i) => {
      regroupDirection(i, d);
      return screenAngleDeg(d.sx * Math.cos(d.angleDeg * DEG), d.sy * Math.sin(d.angleDeg * DEG));
    });
    expect(angles[0]).toBeCloseTo(10, 9); // 0° → clamped to 10°
    expect(angles[1]).toBeCloseTo(137.508, 6);
    expect(angles[2]).toBeCloseTo(280, 9); // 275.016° is within 10° of straight down → 280°
    expect(angles[3]).toBeCloseTo(52.524, 6);
    expect(angles[4]).toBeCloseTo(190.032, 6);
  });

  it('nudges +7° and wraps above 80° by subtracting 70°', () => {
    expect(nudgeAngle(45)).toBe(52);
    expect(nudgeAngle(52)).toBe(59);
    expect(nudgeAngle(78)).toBe(15);
    expect(nudgeAngle(73)).toBe(80);
    expect(nudgeAngle(10)).toBe(17);
  });
});
