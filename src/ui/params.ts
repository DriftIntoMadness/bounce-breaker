/**
 * Debug URL parameters (on top of seed / autoplay / speed from
 * src/core/debug.ts). Spec: docs/specs/phase2c-runs-economy.md section 6.
 *   tier=N   – start a fresh run on tier N (sets the highest tier to N; 0 = tutorial)
 *   bank=N   – set the coin balance (same as coins)
 *   coins=N  – set the coin balance
 *   balls=N  – summon N basic balls at the run start (free, full HP)
 *   wear=0   – balls never wear (screenshots, FPS tests)
 *   nosave=1 – do not load or write any save
 *   bomb=1   – unlock the Bomb
 * A missing or unusable value is null (= not set). `level=N` is gone (phase 2c).
 */
export interface GameParams {
  coins: number | null;
  bank: number | null;
  balls: number | null;
  tier: number | null;
  /** false when `wear=0`. */
  wear: boolean;
  nosave: boolean;
  bomb: boolean;
}

function readNumber(p: URLSearchParams, key: string, min: number): number | null {
  if (!p.has(key)) return null;
  const raw = p.get(key);
  if (raw === null || raw.trim() === '') return null;
  const v = Number(raw);
  if (!Number.isFinite(v) || v < min) return null;
  return v;
}

export function parseGameParams(search: string): GameParams {
  const p = new URLSearchParams(search);
  const balls = readNumber(p, 'balls', 0);
  const tier = readNumber(p, 'tier', 0);
  return {
    coins: readNumber(p, 'coins', 0),
    bank: readNumber(p, 'bank', 0),
    balls: balls === null ? null : Math.floor(balls),
    tier: tier === null ? null : Math.floor(tier),
    wear: p.get('wear') !== '0',
    nosave: p.get('nosave') === '1',
    bomb: p.get('bomb') === '1',
  };
}
