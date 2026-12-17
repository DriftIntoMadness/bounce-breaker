import { describe, expect, it } from 'vitest';
import { AutosaveScheduler } from './autosave';

describe('AutosaveScheduler (criterion 28 logic)', () => {
  it('saves within 1 s after a purchase, every 10 s, at most once per second', () => {
    const s = new AutosaveScheduler(0);
    expect(s.due(500)).toBe(false);
    s.request();
    expect(s.due(900)).toBe(false); // < 1 s since the last write
    expect(s.due(1000)).toBe(true);
    s.noteSaved(1000);
    expect(s.due(1500)).toBe(false);
    expect(s.due(10999)).toBe(false);
    expect(s.due(11000)).toBe(true);
    s.noteSaved(11000);
    s.request();
    expect(s.due(11999)).toBe(false);
    expect(s.due(12000)).toBe(true);
    expect(s.lastWriteMs).toBe(11000);
  });
});
