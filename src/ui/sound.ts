import { SOUND_GAP_MS, SOUND_MASTER_GAIN, SOUND_MAX_VOICES, SUMMON_STREAK_MAX, SUMMON_STREAK_S } from '../config/balance';

/**
 * Synthesized sound (docs/specs/phase2b-camera-summon-levels-sound.md
 * section 5). Every recipe is rendered once into an AudioBuffer when audio
 * unlocks; playing a sound is one AudioBufferSourceNode (the only allocation
 * per sound), capped by per-sound gaps and a 12-voice limit for hit/break.
 * No randomness from Math.random or the game Rng (noise uses a fixed LCG).
 */

export type SoundName = 'hit' | 'break' | 'summon' | 'bomb' | 'explosion' | 'purchase' | 'clear' | 'click' | 'denied' | 'ballBreak' | 'combo' | 'reveal';
export type AudioState = 'locked' | 'running' | 'suspended' | 'off' | 'unsupported';

export const SOUND_NAMES: readonly SoundName[] = [
  'hit',
  'break',
  'summon',
  'bomb',
  'explosion',
  'purchase',
  'clear',
  'click',
  'denied',
  'ballBreak',
  'combo',
  'reveal',
];

/** Min gap of the ball-break sound (spec phase 2c "Readout": 60 ms). */
export const BALL_BREAK_GAP_MS = 60;
/** Min gap of the combo milestone sound. */
export const COMBO_GAP_MS = 120;
/** Min gap of the spawn reveal chime (phase 4c): hold-to-repeat never makes it a buzz. */
export const REVEAL_GAP_MS = 110;

/** Break sound rate during a combo of `count` breaks: rises a semitone every 4 breaks, up to +7 semitones. */
export function comboBreakRate(count: number): number {
  const semis = Math.min(7, Math.max(0, count - 1) / 4);
  return 2 ** (semis / 12);
}

/** Combo milestone sound rate: two semitones higher per milestone (index 0 = x5), capped at an octave. */
export function comboMilestoneRate(index: number): number {
  return 2 ** (Math.min(12, Math.max(0, index) * 2) / 12);
}

type Wave = 'sine' | 'triangle' | 'square';

/** One layer of a recipe. Times in seconds, gains absolute (peak). */
interface ToneLayer {
  kind: 'tone';
  wave: Wave;
  start: number;
  /** Frequency at the start and after `sweep` seconds (exponential sweep). */
  f0: number;
  f1: number;
  sweep: number;
  attack: number;
  /** Time from the end of the attack until the envelope reaches silence (−60 dB). */
  decay: number;
  gain: number;
  /** Optional low-pass cut-off (Hz). */
  lowpass?: number;
}

interface NoiseLayer {
  kind: 'noise';
  start: number;
  attack: number;
  decay: number;
  gain: number;
  /** Band-pass centre (Q 1) or a low-pass sweeping lp0 → lp1 over the layer. */
  bandpass?: number;
  lp0?: number;
  lp1?: number;
}

type Layer = ToneLayer | NoiseLayer;

/** The recipes (spec "Sounds" table). The bomb launch reuses the summon buffer at rate 0.7. */
export const RECIPES: Record<Exclude<SoundName, 'bomb'>, Layer[]> = {
  hit: [{ kind: 'tone', wave: 'triangle', start: 0, f0: 1100, f1: 1100, sweep: 0, attack: 0.002, decay: 0.043, gain: 0.07 }],
  break: [
    { kind: 'tone', wave: 'sine', start: 0, f0: 900, f1: 260, sweep: 0.07, attack: 0.001, decay: 0.09, gain: 0.16 },
    { kind: 'noise', start: 0, attack: 0.001, decay: 0.024, gain: 0.05, bandpass: 2500 },
  ],
  summon: [
    { kind: 'tone', wave: 'square', start: 0, f0: 320, f1: 960, sweep: 0.09, attack: 0.002, decay: 0.12, gain: 0.1, lowpass: 2000 },
  ],
  explosion: [
    { kind: 'noise', start: 0, attack: 0.002, decay: 0.348, gain: 0.3, lp0: 1800, lp1: 200 },
    { kind: 'tone', wave: 'sine', start: 0, f0: 90, f1: 40, sweep: 0.25, attack: 0.002, decay: 0.248, gain: 0.3 },
  ],
  purchase: [
    { kind: 'tone', wave: 'sine', start: 0, f0: 660, f1: 660, sweep: 0, attack: 0.003, decay: 0.067, gain: 0.14 },
    { kind: 'tone', wave: 'sine', start: 0.07, f0: 990, f1: 990, sweep: 0, attack: 0.003, decay: 0.137, gain: 0.14 },
  ],
  clear: [523, 659, 784, 1047].map(
    (f, k): Layer => ({
      kind: 'tone',
      wave: 'triangle',
      start: k * 0.09,
      f0: f,
      f1: f,
      sweep: 0,
      attack: 0.004,
      decay: k === 3 ? 0.446 : 0.146,
      gain: 0.18,
    }),
  ),
  click: [{ kind: 'tone', wave: 'sine', start: 0, f0: 1400, f1: 1400, sweep: 0, attack: 0.001, decay: 0.03, gain: 0.06 }],
  denied: [
    { kind: 'tone', wave: 'square', start: 0, f0: 200, f1: 150, sweep: 0.12, attack: 0.002, decay: 0.14, gain: 0.08, lowpass: 1000 },
  ],
  // Phase 2c: a ball wore out (sine 520 → 180 Hz over 90 ms, decay 110 ms, peak 0.10).
  ballBreak: [{ kind: 'tone', wave: 'sine', start: 0, f0: 520, f1: 180, sweep: 0.09, attack: 0.002, decay: 0.11, gain: 0.1 }],
  // Phase 3: combo milestone, a bright two-note "ding-ding" (played at a rising rate per milestone).
  combo: [
    { kind: 'tone', wave: 'square', start: 0, f0: 880, f1: 880, sweep: 0, attack: 0.002, decay: 0.08, gain: 0.07, lowpass: 3500 },
    { kind: 'tone', wave: 'triangle', start: 0.06, f0: 1320, f1: 1320, sweep: 0, attack: 0.002, decay: 0.22, gain: 0.16 },
    { kind: 'noise', start: 0, attack: 0.001, decay: 0.03, gain: 0.04, bandpass: 6000 },
  ],
  // Phase 4c: spawn reveal chime, three quick bell notes going up (played higher for rarer balls: revealRate).
  reveal: [
    { kind: 'tone', wave: 'triangle', start: 0, f0: 784, f1: 784, sweep: 0, attack: 0.002, decay: 0.16, gain: 0.12 },
    { kind: 'tone', wave: 'triangle', start: 0.05, f0: 1175, f1: 1175, sweep: 0, attack: 0.002, decay: 0.18, gain: 0.12 },
    { kind: 'tone', wave: 'sine', start: 0.1, f0: 1568, f1: 1568, sweep: 0, attack: 0.002, decay: 0.32, gain: 0.14 },
  ],
};

const LN1000 = Math.log(1000);

/** Envelope at time t (layer-relative): linear attack, exponential decay to −60 dB at attack + decay. */
function envelope(t: number, attack: number, decay: number): number {
  if (t < 0) return 0;
  if (t < attack) return t / attack;
  const d = t - attack;
  if (d >= decay) return 0;
  return Math.exp((-LN1000 * d) / decay);
}

/** Simple RBJ biquad (low-pass or band-pass) with mutable cut-off. */
class Biquad {
  private x1 = 0;
  private x2 = 0;
  private y1 = 0;
  private y2 = 0;
  private b0 = 1;
  private b1 = 0;
  private b2 = 0;
  private a1 = 0;
  private a2 = 0;
  constructor(
    private readonly type: 'lowpass' | 'bandpass',
    private readonly rate: number,
    private readonly q: number,
  ) {}
  set(freq: number): void {
    const w = (2 * Math.PI * Math.min(freq, this.rate * 0.45)) / this.rate;
    const alpha = Math.sin(w) / (2 * this.q);
    const cos = Math.cos(w);
    const a0 = 1 + alpha;
    if (this.type === 'lowpass') {
      this.b0 = (1 - cos) / 2 / a0;
      this.b1 = (1 - cos) / a0;
      this.b2 = (1 - cos) / 2 / a0;
    } else {
      this.b0 = alpha / a0;
      this.b1 = 0;
      this.b2 = -alpha / a0;
    }
    this.a1 = (-2 * cos) / a0;
    this.a2 = (1 - alpha) / a0;
  }
  run(x: number): number {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1;
    this.x1 = x;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

function wave(w: Wave, phase: number): number {
  const p = phase - Math.floor(phase);
  if (w === 'sine') return Math.sin(2 * Math.PI * p);
  if (w === 'square') return p < 0.5 ? 1 : -1;
  return p < 0.5 ? 4 * p - 1 : 3 - 4 * p; // triangle
}

/** Renders a recipe into a Float32Array at `rate` samples per second. Pure (tests can call it). */
export function renderRecipe(layers: readonly Layer[], rate: number): Float32Array {
  let end = 0;
  for (const l of layers) end = Math.max(end, l.start + l.attack + l.decay);
  const n = Math.max(1, Math.ceil(end * rate) + 1);
  const out = new Float32Array(n);
  let seed = 0x2545f491;
  for (const l of layers) {
    const s0 = Math.floor(l.start * rate);
    if (l.kind === 'tone') {
      const lp = l.lowpass ? new Biquad('lowpass', rate, Math.SQRT1_2) : null;
      lp?.set(l.lowpass!);
      let phase = 0;
      for (let i = s0; i < n; i++) {
        const t = (i - s0) / rate;
        const k = l.sweep > 0 ? Math.min(1, t / l.sweep) : 1;
        const f = l.f0 * (l.f1 / l.f0) ** k;
        phase += f / rate;
        let v = wave(l.wave, phase) * envelope(t, l.attack, l.decay);
        if (lp) v = lp.run(v);
        out[i] = out[i]! + v * l.gain;
      }
    } else {
      const bp = l.bandpass ? new Biquad('bandpass', rate, 1) : null;
      bp?.set(l.bandpass ?? 1000);
      const lp = l.lp0 ? new Biquad('lowpass', rate, Math.SQRT1_2) : null;
      const dur = l.attack + l.decay;
      for (let i = s0; i < n; i++) {
        const t = (i - s0) / rate;
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        let v = (seed / 4294967296) * 2 - 1;
        if (bp) v = bp.run(v);
        if (lp) {
          const k = Math.min(1, t / dur);
          lp.set(l.lp0! * (l.lp1! / l.lp0!) ** k);
          v = lp.run(v);
        }
        out[i] = out[i]! + v * envelope(t, l.attack, l.decay) * l.gain;
      }
    }
  }
  return out;
}

type AudioCtor = new () => AudioContext;

/** Finds the AudioContext constructor, or null (→ 'unsupported'). */
export function findAudioContext(w: unknown): AudioCtor | null {
  const g = w as { AudioContext?: AudioCtor; webkitAudioContext?: AudioCtor };
  return g.AudioContext ?? g.webkitAudioContext ?? null;
}

const zeroCounts = (): Record<SoundName, number> => ({
  hit: 0,
  break: 0,
  summon: 0,
  bomb: 0,
  explosion: 0,
  purchase: 0,
  clear: 0,
  click: 0,
  denied: 0,
  ballBreak: 0,
  combo: 0,
  reveal: 0,
});

/** Gap (ms) per sound; explosion and clear have none. */
const GAP: Record<SoundName, number> = { ...SOUND_GAP_MS, explosion: 0, clear: 0, ballBreak: BALL_BREAK_GAP_MS, combo: COMBO_GAP_MS, reveal: REVEAL_GAP_MS };

/**
 * The audio engine. `unlock()` on the first pointerdown/keydown; `play()` to
 * start a sound (subject to state, gaps and the voice cap); `setEnabled` for
 * the Settings toggle; `setMuted` while paused or hidden.
 */
export class SoundEngine {
  state: AudioState;
  /** Hit + break sounds currently playing. */
  voices = 0;
  /** Hit/break sounds dropped by the voice cap or their gap. */
  dropped = 0;
  /** Sounds actually started, per name. */
  readonly played = zeroCounts();

  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private readonly buffers: Partial<Record<SoundName, AudioBuffer>> = {};
  private readonly lastStart = zeroCounts();
  private readonly count = zeroCounts();
  private enabled = true;
  private muted = false;
  private streak = 0;
  private lastSummonMs = -1e9;
  private readonly onVoiceEnd = (): void => {
    if (this.voices > 0) this.voices--;
  };

  constructor(private readonly ctor: AudioCtor | null) {
    this.state = ctor ? 'locked' : 'unsupported';
    for (const n of SOUND_NAMES) this.lastStart[n] = -1e9;
  }

  /** First user gesture: create and resume the context, render every recipe. Safe to call often. */
  unlock(): void {
    if (this.state !== 'locked' || !this.ctor) return;
    try {
      const ctx = new this.ctor();
      const master = ctx.createGain();
      master.gain.value = SOUND_MASTER_GAIN;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.ratio.value = 4;
      master.connect(comp);
      comp.connect(ctx.destination);
      const rate = ctx.sampleRate;
      for (const name of Object.keys(RECIPES) as Array<keyof typeof RECIPES>) {
        const data = renderRecipe(RECIPES[name], rate);
        const buf = ctx.createBuffer(1, data.length, rate);
        buf.getChannelData(0).set(data);
        this.buffers[name] = buf;
      }
      this.buffers.bomb = this.buffers.summon;
      this.ctx = ctx;
      this.master = master;
      this.state = 'running';
      this.apply();
    } catch {
      this.ctx = null;
      this.state = 'unsupported';
    }
  }

  /** Settings toggle. */
  setEnabled(on: boolean): void {
    this.enabled = on;
    this.apply();
  }

  /** Paused overlay open or page hidden. */
  setMuted(muted: boolean): void {
    if (muted === this.muted) return;
    this.muted = muted;
    this.apply();
  }

  private apply(): void {
    if (!this.ctx) {
      if (this.state !== 'unsupported' && this.state !== 'locked') this.state = 'locked';
      return;
    }
    const run = this.enabled && !this.muted;
    this.state = !this.enabled ? 'off' : this.muted ? 'suspended' : 'running';
    try {
      const p = run ? this.ctx.resume() : this.ctx.suspend();
      p.catch(() => {});
    } catch {
      // A closed context: stay silent.
    }
  }

  /**
   * Starts sound `name` now (real ms) at playback rate `rate`, if running and
   * outside its gap (and, for hit/break, below the voice cap). Returns true if started.
   */
  play(name: SoundName, nowMs: number, rate = 1): boolean {
    const limited = name === 'hit' || name === 'break';
    if (this.state !== 'running' || !this.ctx || !this.master) return false;
    if (nowMs - this.lastStart[name] < GAP[name]) {
      if (limited) this.dropped++;
      return false;
    }
    if (limited && this.voices >= SOUND_MAX_VOICES) {
      this.dropped++;
      return false;
    }
    const buf = this.buffers[name];
    if (!buf) return false;
    let r = rate;
    if (limited) {
      const k = this.count[name];
      const f = k * 0.618034;
      r *= 1 + 0.06 * (f - Math.floor(f) - 0.5);
    } else if (name === 'summon') {
      this.streak = nowMs - this.lastSummonMs <= SUMMON_STREAK_S * 1000 ? Math.min(SUMMON_STREAK_MAX, this.streak + 1) : 0;
      this.lastSummonMs = nowMs;
      r *= 2 ** (this.streak / 12);
    }
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = r;
      src.connect(this.master);
      if (limited) {
        this.voices++;
        src.onended = this.onVoiceEnd;
      }
      src.start();
    } catch {
      return false;
    }
    this.lastStart[name] = nowMs;
    this.count[name]++;
    this.played[name]++;
    return true;
  }
}
