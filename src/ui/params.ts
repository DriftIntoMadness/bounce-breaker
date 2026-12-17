/**
 * Phase 2 debug URL parameters (on top of seed / autoplay / speed from
 * src/core/debug.ts). Spec: docs/specs/phase2-core.md "Debug URL parameters".
 *   coins=N  – start with N coins (applied after loading the save)
 *   balls=N  – set the basic ball count to N (capped by the game), then regroup
 *   tier=N   – start the picture at tier N with full HP
 *   nosave=1 – do not load or write any save
 *   level=N  – start at level N (clamped) with full HP at tier 1 (phase 2b)
 *   bomb=1   – unlock the Bomb (phase 2b)
 * A missing or unusable value is null (= not set).
 */
export interface GameParams {
  coins: number | null;
  balls: number | null;
  tier: number | null;
  level: number | null;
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
  const tier = readNumber(p, 'tier', 1);
  const level = readNumber(p, 'level', -Infinity);
  return {
    coins: readNumber(p, 'coins', 0),
    balls: balls === null ? null : Math.floor(balls),
    tier: tier === null ? null : Math.floor(tier),
    level: level === null ? null : Math.floor(level),
    nosave: p.get('nosave') === '1',
    bomb: p.get('bomb') === '1',
  };
}
