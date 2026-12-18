import { describe, expect, it } from 'vitest';
import { COMBO_WINDOW_S, comboMilestone, ComboTracker } from './combo';
import { comboBreakRate, comboMilestoneRate } from './sound';

const CAP = 8;
function ring() {
  return { head: 0, time: new Float64Array(CAP) };
}
function write(fx: { head: number; time: Float64Array }, t: number): void {
  fx.time[fx.head % CAP] = t;
  fx.head++;
}

describe('combo milestones', () => {
  it('go 5, 10, 25, 50, 100, 250, 500, 1000', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map(comboMilestone)).toEqual([5, 10, 25, 50, 100, 250, 500, 1000]);
  });
});

describe('ComboTracker', () => {
  it('counts breaks within the window and pops each milestone once', () => {
    const c = new ComboTracker();
    for (let i = 0; i < 4; i++) c.add(i * 0.1);
    expect(c.count).toBe(4);
    expect(c.takeMilestone()).toBe(0);
    c.add(0.4);
    expect(c.takeMilestone()).toBe(5);
    expect(c.takeMilestone()).toBe(0);
    for (let i = 0; i < 5; i++) c.add(0.5 + i * 0.1);
    expect(c.count).toBe(10);
    expect(c.takeMilestone()).toBe(10);
    expect(c.milestoneIndex).toBe(1);
  });

  it('resets after more than 0.5 s without a break (tick and add)', () => {
    const c = new ComboTracker();
    c.add(0);
    c.add(0.3);
    expect(c.tick(0.3 + COMBO_WINDOW_S)).toBe(false);
    expect(c.tick(0.3 + COMBO_WINDOW_S + 0.01)).toBe(true);
    expect(c.count).toBe(0);
    c.add(1);
    c.add(1.6); // gap 0.6 s: a new chain
    expect(c.count).toBe(1);
    expect(c.best).toBe(2);
  });

  it('a new chain can pop x5 again', () => {
    const c = new ComboTracker();
    for (let i = 0; i < 5; i++) c.add(i * 0.1);
    expect(c.takeMilestone()).toBe(5);
    c.tick(10);
    for (let i = 0; i < 5; i++) c.add(10 + i * 0.1);
    expect(c.takeMilestone()).toBe(5);
  });

  it('several milestones in one frame report the highest', () => {
    const c = new ComboTracker();
    for (let i = 0; i < 30; i++) c.add(0);
    expect(c.takeMilestone()).toBe(25);
    expect(c.milestones).toBe(3);
  });

  it('reads a ring buffer: first read only syncs, then counts new writes, also past capacity', () => {
    const fx = ring();
    write(fx, 0);
    const c = new ComboTracker();
    c.read(fx, CAP);
    expect(c.count).toBe(0);
    for (let i = 0; i < 3; i++) write(fx, 0.1 * i);
    c.read(fx, CAP);
    expect(c.count).toBe(3);
    for (let i = 0; i < 20; i++) write(fx, 0.3);
    c.read(fx, CAP);
    expect(c.count).toBe(23);
    expect(c.takeMilestone()).toBe(10);
  });

  it('resyncs when the buffer head goes back (reset)', () => {
    const fx = ring();
    const c = new ComboTracker();
    c.read(fx, CAP);
    for (let i = 0; i < 6; i++) write(fx, 0);
    c.read(fx, CAP);
    const fresh = ring();
    c.read(fresh, CAP); // head 0 < 6: resync, nothing counted
    write(fresh, 1);
    c.read(fresh, CAP);
    expect(c.count).toBe(1);
  });

  it('clear() forgets the chain', () => {
    const c = new ComboTracker();
    for (let i = 0; i < 7; i++) c.add(0);
    c.clear();
    expect(c.count).toBe(0);
    expect(c.takeMilestone()).toBe(0);
  });
});

describe('combo pitch', () => {
  it('break pitch rises with the chain and is capped', () => {
    expect(comboBreakRate(0)).toBe(1);
    expect(comboBreakRate(1)).toBe(1);
    expect(comboBreakRate(9)).toBeGreaterThan(comboBreakRate(5));
    expect(comboBreakRate(1000)).toBeCloseTo(2 ** (7 / 12));
  });
  it('milestone pitch rises per milestone up to an octave', () => {
    expect(comboMilestoneRate(0)).toBe(1);
    expect(comboMilestoneRate(1)).toBeGreaterThan(1);
    expect(comboMilestoneRate(50)).toBe(2);
  });
});
