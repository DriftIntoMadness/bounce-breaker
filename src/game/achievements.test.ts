import { describe, expect, it } from 'vitest';
import { ACHIEVEMENT_BOX, ACHIEVEMENTS } from '../config/skins';
import { ACH_COUNTER, ACHIEVEMENT_COUNT, ACHIEVEMENT_RING, achievementIndex } from './achievements';
import { C_BOXES_OPENED, C_PIXELS } from './skinCounters';
import { fakeAccount } from './skinTesting';

describe('achievements (D6 #17)', () => {
  it('each unlocks exactly once at its threshold (not at threshold − 1), adding its skin, a box and a ring event', () => {
    for (let k = 0; k < ACHIEVEMENT_COUNT; k++) {
      const a = ACHIEVEMENTS[k]!;
      const acc = fakeAccount();
      const idx = ACH_COUNTER[k]!;
      const set = (v: number): void => {
        if (idx === C_BOXES_OPENED) acc.skins.boxesOpened = v;
        else acc.counters[idx] = v;
      };
      set(a.threshold - 1);
      acc.check();
      expect(acc.ach.unlocked[k]).toBe(0);
      expect(acc.skins.owned.has(a.rewardSkinId)).toBe(false);
      const boxes = acc.boxes;
      const ev0 = acc.ach.events;
      set(a.threshold);
      // Other achievements on the same counter with a lower threshold may unlock too: count only this one.
      acc.check();
      expect(acc.ach.unlocked[k]).toBe(1);
      expect(acc.skins.owned.has(a.rewardSkinId)).toBe(true);
      expect(acc.ach.events - ev0).toBeGreaterThanOrEqual(1);
      expect(acc.boxes - boxes).toBe((acc.ach.events - ev0) * ACHIEVEMENT_BOX);
      const ring = [...acc.ach.ring.slice(0, Math.min(acc.ach.events, ACHIEVEMENT_RING))];
      expect(ring).toContain(k);
      const events = acc.ach.events;
      set(a.threshold * 10);
      acc.check();
      expect(acc.ach.events).toBeGreaterThanOrEqual(events); // others may unlock, this one never again
      expect(acc.ach.unlocked[k]).toBe(1);
    }
  });

  it('two thresholds crossed on the same check both unlock; the ring wraps at 8', () => {
    const acc = fakeAccount();
    acc.counters[C_PIXELS] = 25_000;
    expect(acc.check()).toBe(2);
    expect(acc.ach.isUnlocked('pixels_1k') && acc.ach.isUnlocked('pixels_25k')).toBe(true);
    expect(acc.ach.events).toBe(2);
    expect([acc.ach.ring[0], acc.ach.ring[1]]).toEqual([achievementIndex('pixels_1k'), achievementIndex('pixels_25k')]);
    expect(acc.boxes).toBe(2 * ACHIEVEMENT_BOX);
    expect(acc.check()).toBe(0);
    // Unlock everything at once: 17 more events; the ring holds the last 8.
    acc.counters.fill(1e9);
    acc.skins.boxesOpened = 1e9;
    expect(acc.check()).toBe(ACHIEVEMENT_COUNT - 2);
    expect(acc.ach.events).toBe(ACHIEVEMENT_COUNT);
    expect(acc.ach.ring[(ACHIEVEMENT_COUNT - 1) % ACHIEVEMENT_RING]).toBe(ACHIEVEMENT_COUNT - 1);
    for (const a of ACHIEVEMENTS) expect(acc.skins.owned.has(a.rewardSkinId)).toBe(true);
  });

  it('boxes opened counts (Collector) after openings; an achievement skin of a locked class is still owned', () => {
    const acc = fakeAccount();
    acc.skins.boxes = 12;
    for (let n = 0; n < 12; n++) acc.openBox(4);
    expect(acc.ach.isUnlocked('boxes_12')).toBe(true);
    expect(acc.skins.owned.has('midas_ach_treasure')).toBe(true);
    expect(acc.isUnlocked('midas')).toBe(false);
    expect(acc.equip('midas', 'midas_ach_treasure')).toBe(true);
  });

  it('the check allocates nothing when nothing unlocks (fixed arrays, same objects)', () => {
    const acc = fakeAccount();
    const c = acc.counters;
    const u = acc.ach.unlocked;
    for (let i = 0; i < 100_000; i++) acc.check();
    expect(acc.counters).toBe(c);
    expect(acc.ach.unlocked).toBe(u);
    expect(acc.ach.events).toBe(0);
  });
});
