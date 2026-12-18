import { describe, expect, it } from 'vitest';
import { CLS_BASIC, CLS_MINI } from '../game/economy';
import { EXAMPLE_SKINS } from '../skins/examples';
import { BALL_LOOKS } from './fx/ballLooks';
import { shardColors, wearStage } from './renderer';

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

describe('ball-break shards', () => {
  it('use the equipped skin\'s main body colours; Default classes keep the class look', () => {
    const lk = BALL_LOOKS[CLS_BASIC]!;
    expect(shardColors(CLS_BASIC, null)).toEqual([lk.fill, lk.rim ?? lk.fill]);
    const leg = EXAMPLE_SKINS.find((s) => s.rarity === 'legendary')!;
    const c = shardColors(CLS_BASIC, leg);
    expect(c).not.toEqual([lk.fill, lk.rim ?? lk.fill]);
    if (leg.body.kind === 'pixels') expect(Object.values(leg.body.palette)).toContain(c[0]);
    const m = shardColors(CLS_MINI, { ...leg, body: { ...leg.body, mini: { fill: '#123456', rim: '#abcdef' } } as typeof leg.body });
    expect(m).toEqual(['#123456', '#abcdef']);
  });
});
