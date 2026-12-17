import { describe, expect, it } from 'vitest';
import { TAP_MESSAGE_S } from '../config/balance';
import { MAX_TAP_MESSAGES, TapMessages } from './tapMessages';

describe('TapMessages', () => {
  it('shows a message for TAP_MESSAGE_S real seconds', () => {
    const m = new TapMessages();
    expect(m.latestText).toBe('');
    m.add('Need 50', 10, 20);
    expect(m.latestText).toBe('Need 50');
    m.update(TAP_MESSAGE_S - 0.01);
    expect(m.latestText).toBe('Need 50');
    m.update(0.02);
    expect(m.latestText).toBe('');
  });

  it('latest text is the newest message', () => {
    const m = new TapMessages();
    m.add('Need 50', 0, 0);
    m.update(0.5);
    m.add('Max balls', 0, 0);
    expect(m.latestText).toBe('Max balls');
  });

  it('replaces the oldest message when full', () => {
    const m = new TapMessages();
    for (let i = 0; i < MAX_TAP_MESSAGES; i++) {
      m.add(`m${i}`, i, 0);
      m.update(0.01);
    }
    m.add('new', 99, 0);
    expect(m.text.includes('m0')).toBe(false);
    expect(m.text.includes('new')).toBe(true);
    expect(m.latestText).toBe('new');
  });

  it('clear() removes everything', () => {
    const m = new TapMessages();
    m.add('x', 0, 0);
    m.clear();
    expect(m.latestText).toBe('');
    expect(Array.from(m.left).every((t) => t <= 0)).toBe(true);
  });
});
