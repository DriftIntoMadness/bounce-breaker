/**
 * Phase 2 debug URL parameters (on top of seed / autoplay / speed from
 * src/core/debug.ts). Spec: docs/specs/phase2-core.md "Debug URL parameters".
 *   coins=N  – start with N coins (applied after loading the save)
 *   balls=N  – set the basic ball count to N (capped by the game), then regroup
 *   tier=N   – start the picture at tier N with full HP
 *   nosave=1 – do not load or write any save
 * A missing or unusable value is null (= not set).
 */
export interface GameParams {
  coins: number | null;
  balls: number | null;
  tier: number | null;
  nosave: boolean;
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
  const tier = readNumber(p, 'tier', 1);
  return {
    coins: readNumber(p, 'coins', 0),
    balls: balls === null ? null : Math.floor(balls),
    tier: tier === null ? null : Math.floor(tier),
    nosave: p.get('nosave') === '1',
  };
}
