import { describe, expect, it } from 'vitest';
import { findAudioContext, RECIPES, renderRecipe, SoundEngine } from './sound';

/** Minimal fake Web Audio API: records started sources. */
class FakeCtx {
  static started = 0;
  sampleRate = 8000;
  destination = {};
  createGain() {
    return { gain: { value: 1 }, connect: () => {} };
  }
  createDynamicsCompressor() {
    return { threshold: { value: 0 }, ratio: { value: 0 }, connect: () => {} };
  }
  createBuffer(_c: number, n: number) {
    const d = new Float32Array(n);
    return { getChannelData: () => d };
  }
  createBufferSource() {
    return { buffer: null, playbackRate: { value: 1 }, onended: null, connect: () => {}, start: () => FakeCtx.started++ };
  }
  resume() {
    return Promise.resolve();
  }
  suspend() {
    return Promise.resolve();
  }
}

const engine = (): SoundEngine => new SoundEngine(FakeCtx as unknown as new () => AudioContext);

describe('sound recipes', () => {
  it('render to finite, bounded, non-silent buffers', () => {
    for (const [name, layers] of Object.entries(RECIPES)) {
      const d = renderRecipe(layers, 22050);
      let peak = 0;
      for (const v of d) {
        expect(Number.isFinite(v), name).toBe(true);
        peak = Math.max(peak, Math.abs(v));
      }
      expect(peak, name).toBeGreaterThan(0.01);
      expect(peak, name).toBeLessThan(0.7);
    }
    expect(renderRecipe(RECIPES.hit, 22050).length).toBeLessThan(22050 * 0.06);
  });
});

describe('SoundEngine (criteria 30–33)', () => {
  it('locked until unlock, unsupported without AudioContext', () => {
    expect(new SoundEngine(null).state).toBe('unsupported');
    expect(findAudioContext({})).toBeNull();
    const e = engine();
    expect(e.state).toBe('locked');
    expect(e.play('click', 0)).toBe(false);
    e.unlock();
    expect(e.state).toBe('running');
    expect(e.play('click', 0)).toBe(true);
    expect(e.played.click).toBe(1);
  });

  it('per-sound gaps and the 12-voice cap for hit + break', () => {
    const e = engine();
    e.unlock();
    expect(e.play('hit', 1000)).toBe(true);
    expect(e.play('hit', 1049)).toBe(false);
    expect(e.play('hit', 1050)).toBe(true);
    expect(e.dropped).toBe(1);
    let t = 2000;
    for (let i = 0; i < 30; i++) {
      e.play('break', t);
      t += 40;
    }
    expect(e.voices).toBe(12); // nothing ended in the fake
    expect(e.played.break).toBe(10); // 12 voices − 2 hits
    expect(e.dropped).toBeGreaterThan(1);
    expect(e.play('denied', 0)).toBe(true);
    expect(e.play('denied', 249)).toBe(false);
  });

  it('off and suspended states start nothing', () => {
    const e = engine();
    e.unlock();
    e.setEnabled(false);
    expect(e.state).toBe('off');
    expect(e.play('summon', 0)).toBe(false);
    e.setEnabled(true);
    e.setMuted(true);
    expect(e.state).toBe('suspended');
    e.setMuted(false);
    expect(e.state).toBe('running');
    expect(e.play('summon', 100)).toBe(true);
  });
});
