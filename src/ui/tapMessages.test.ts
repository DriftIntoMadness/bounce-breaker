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

  it('shows at most one message: a new one replaces the old one and restarts its time', () => {
    expect(MAX_TAP_MESSAGES).toBe(1);
    const m = new TapMessages();
    m.add('Need 50', 10, 20);
    m.update(TAP_MESSAGE_S - 0.1);
    m.add('Need 62', 30, 40);
    expect(m.latestText).toBe('Need 62');
    expect(m.x[0]).toBe(30);
    expect(m.y[0]).toBe(40);
    // The old message is gone, and the new one gets the full time from its own tap.
    expect(m.text.filter((t, i) => t !== '' && m.left[i]! > 0)).toEqual(['Need 62']);
    m.update(TAP_MESSAGE_S - 0.01);
    expect(m.latestText).toBe('Need 62');
    m.update(0.02);
    expect(m.latestText).toBe('');
  });

  it('clear() removes everything', () => {
    const m = new TapMessages();
    m.add('x', 0, 0);
    m.clear();
    expect(m.latestText).toBe('');
    expect(Array.from(m.left).every((t) => t <= 0)).toBe(true);
  });
});
