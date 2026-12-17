import { describe, expect, it } from 'vitest';
import { launchDirection, makeDirection, nudgeAngle, regroupDirection, screenAngleDeg, DEG } from './direction';

/** Screen angle (0 = right, 90 = up) of a launch from (10, 10) toward (tx, ty). */
function launchAngle(tx: number, ty: number): number {
  const d = launchDirection(10, 10, tx, ty, makeDirection());
  return screenAngleDeg(d.sx * Math.cos(d.angleDeg * DEG), d.sy * Math.sin(d.angleDeg * DEG));
}

/** Tap point at screen angle a (degrees), distance r from (10, 10). */
function at(a: number, r = 5): [number, number] {
  return [10 + r * Math.cos(a * DEG), 10 - r * Math.sin(a * DEG)];
}

describe('launch direction (criterion 5)', () => {
  it('follows the start → tap vector in all four quadrants', () => {
    for (const a of [37, 63, 120, 170 - 25, 200, 250, 290, 333]) {
      expect(launchAngle(...at(a))).toBeCloseTo(a, 6);
    }
  });

  it('snaps to exactly 10° from an axis when closer than 10°', () => {
    const cases: Array<[number, number]> = [
      [0, 10], // exactly right → right, slightly up
      [5, 10],
      [-5 + 360, 350],
      [85, 80],
      [95, 100],
      [175, 170],
      [185, 190],
      [265, 260],
      [275, 280],
      [359.9, 350],
    ];
    for (const [a, want] of cases) {
      expect(Math.abs(launchAngle(...at(a)) - want)).toBeLessThan(0.01);
    }
  });

  it('treats exact axis taps as specified (zero x positive, zero y negative)', () => {
    expect(launchAngle(20, 10)).toBeCloseTo(10, 9); // horizontal right → right and slightly up
    expect(launchAngle(0, 10)).toBeCloseTo(170, 9); // horizontal left → left and slightly up
    expect(launchAngle(10, 0)).toBeCloseTo(80, 9); // straight up → up, slightly right
    expect(launchAngle(10, 20)).toBeCloseTo(280, 9); // straight down → down, slightly right
  });

  it('uses 60° up-right inside the 0.5-cell dead zone', () => {
    expect(launchAngle(10, 10)).toBeCloseTo(60, 9);
    expect(launchAngle(10.3, 10.3)).toBeCloseTo(60, 9);
    expect(launchAngle(9.6, 10.2)).toBeCloseTo(60, 9);
    expect(launchAngle(10, 10.51)).toBeCloseTo(280, 9); // just outside: normal rule
  });

  it('accepts taps outside the grid', () => {
    expect(launchAngle(-100, -100)).toBeCloseTo(135, 6);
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
