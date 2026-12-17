import { describe, expect, it } from 'vitest';
import { FRAME_WINDOW, FrameStats } from './frameStats';

describe('FrameStats', () => {
  it('averages work time over the last 60 frames', () => {
    const s = new FrameStats();
    for (let i = 0; i < FRAME_WINDOW; i++) s.record(i * 16, 2);
    expect(s.frameMs).toBeCloseTo(2, 9);
    for (let i = 0; i < FRAME_WINDOW; i++) s.record(1000 + i * 16, 6);
    expect(s.frameMs).toBeCloseTo(6, 9);
    s.record(3000, 66);
    expect(s.frameMs).toBeCloseTo(6 + 60 / FRAME_WINDOW, 9);
  });

  it('averages only the frames seen so far at the start', () => {
    const s = new FrameStats();
    s.record(0, 4);
    s.record(16, 8);
    expect(s.frameMs).toBe(6);
    expect(s.frames).toBe(2);
  });

  it('measures fps over ~1 s windows', () => {
    const s = new FrameStats();
    for (let i = 0; i <= 60; i++) s.record(i * (1000 / 60), 1);
    expect(s.fps).toBe(60);
  });
});
