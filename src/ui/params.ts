/**
 * Debug URL parameters (on top of seed / autoplay / speed from
 * src/core/debug.ts). Spec: docs/specs/phase2c-runs-economy.md section 6.
 *   tier=N   – start a fresh run on tier N (sets the highest tier to N; 0 = tutorial)
 *   bank=N   – set the skill points (phase 3b)
 *   coins=N  – set this run's coins
 *   balls=N  – summon N basic balls at the run start (free, full HP)
 *   wear=0   – balls never wear (screenshots, FPS tests)
 *   nosave=1 – do not load or write any save
 *   bomb=1   – unlock the Bomb
 *   menu=0   – phase 4f: skip the main menu and play a save slot directly (e2e tests)
 *   slot=N   – phase 4f: the slot (1–3) menu=0 / tier / autoplay play; default 1
 *   auto=N   – phase 4c §9: Auto Summon level 0–10 (10 = always on)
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
  /** false when `menu=0`. */
  menu: boolean;
  /** Save slot 1–3 for direct play (null = slot 1). */
  slot: number | null;
  /** Auto Summon level 0–10 (null = not set). */
  auto: number | null;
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
  const slot = readNumber(p, 'slot', 1);
  const auto = readNumber(p, 'auto', 0);
  return {
    coins: readNumber(p, 'coins', 0),
    bank: readNumber(p, 'bank', 0),
    balls: balls === null ? null : Math.floor(balls),
    tier: tier === null ? null : Math.floor(tier),
    wear: p.get('wear') !== '0',
    nosave: p.get('nosave') === '1',
    bomb: p.get('bomb') === '1',
    menu: p.get('menu') !== '0',
    slot: slot !== null && slot >= 1 && slot <= 3 ? Math.floor(slot) : null,
    auto: auto === null ? null : Math.min(10, Math.floor(auto)),
  };
}
