/**
 * Debug options read from the page URL, for QA and automated tests.
 * Example: ?seed=42&autoplay=1&speed=4
 *   seed     - fixed random seed (whole number), otherwise random per load
 *   autoplay - 1 = the game taps by itself
 *   speed    - game-time multiplier, 1 to 16
 */
export interface DebugOptions {
  seed: number;
  autoplay: boolean;
  speed: number;
}

export function parseDebugOptions(search: string, fallbackSeed: number): DebugOptions {
  const p = new URLSearchParams(search);
  const seedRaw = Number(p.get('seed'));
  const speedRaw = Number(p.get('speed'));
  return {
    seed: p.has('seed') && Number.isFinite(seedRaw) ? Math.floor(seedRaw) >>> 0 : fallbackSeed >>> 0,
    autoplay: p.get('autoplay') === '1',
    // Infinity clamps to 16; NaN (garbage) falls back to 1.
    speed: p.has('speed') && !Number.isNaN(speedRaw) ? Math.min(16, Math.max(1, speedRaw)) : 1,
  };
}
