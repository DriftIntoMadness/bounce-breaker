/**
 * npm run sim – balance simulator (docs/specs/phase2c-runs-economy.md section 8,
 * docs/specs/phase2d-feedback.md sections 4 and 8, docs/specs/phase4b-feel.md §3, pacing targets P1–P8 in
 * GAME_DESIGN.md). Plays the real game logic headless (src/game/,
 * src/config/balance.ts, all maps) from a fresh save with the run bot (every
 * AUTOPLAY_TAP_INTERVAL_S game seconds) and the tree bot (after every run),
 * for seeds 1–5, until 150 real minutes or the first run of tier 41.
 *
 * Every reported time is REAL time: each fixed step costs STEP_S / autoSpeed
 * real seconds (the auto speed-up runs the clock 3× / 5× late in a run), plus
 * SIM_RUN_OVERHEAD_S per run for the summary and tree. Plus the lazy scenario
 * (tutorial; the player taps Summon once only when no ball is alive, checked
 * once per real second). Exit code 1 if any target fails.
 *
 * The seed seeds the game's own Rng (game.setSeed: crit rolls) and an Rng
 * (src/core/rng.ts) that varies the bot's timing: the first tick of every run is offset by a
 * random 0–0.5 s, and every tick interval is jittered by up to ±0.1 s (like a
 * human tapping), so the five seeds are five different games.
 *
 * Phase 4c: the bot just taps Summon (classes are rolled by the game Rng, seeded too); per seed the sim
 * prints the Basic share of paid (rolled) summons around tiers 10 / 20 / 30 and the spawn count per class.
 *
 * Phase 4c preview 3: special pixels come from the tree; per seed the sim prints the share of run coins
 * earned on gold pixels around tiers 10 / 20 / 30, free balls from ball pixels per run, and when (tier, time)
 * the tree bot bought each special pixel node's first and last level.
 *
 * Phase 4c preview 4: the run bot uses Auto Summon whenever it is ready; per seed the sim prints when (tier, time)
 * the tree bot bought Auto Summon levels 1, 5 and 10.
 */
import { AUTOPLAY_TAP_INTERVAL_S, MAX_BALLS, SIM_RUN_OVERHEAD_S, STEP_HZ, TREE_NODES } from '../src/config/balance';
import { makeBotAction, runBotTurn, treeBot } from '../src/game/bot';
import { CLASS_COUNT, CLASS_NAMES, CLS_BASIC } from '../src/game/economy';
import { Game } from '../src/game/game';
import { STEP_S } from '../src/game/physics';
import { loadLevelPictures } from '../src/game/levels';
import { Rng } from '../src/core/rng';

const SEEDS = [1, 2, 3, 4, 5];
const LIMIT_S = 150 * 60;
const LAST_TIER = 40;
const LAZY_LIMIT_S = 15 * 60;
const TICK_STEPS = Math.round(AUTOPLAY_TAP_INTERVAL_S * STEP_HZ);
/** Max tick jitter, steps (±0.1 s). */
const JITTER_STEPS = Math.round(0.1 * STEP_HZ);

interface RunRecord {
  tier: number;
  won: boolean;
  /** Real seconds of play (incl. banner), without the overhead. */
  duration: number;
  /** Real sim time (incl. overhead) when the run started. */
  start: number;
  /** Highest auto speed reached in the run. */
  maxSpeed: number;
  /** Tree levels bought right after this run. */
  bought: number;
  /** Coins earned in the run (incl. clear bonus). */
  earned: number;
  /** Coins spent on balls in the run. */
  spent: number;
  /** Skill points the run paid. */
  points: number;
  /** Skill points left after the tree bot bought. */
  pointsLeft: number;
  /** Paid (rolled) summons per class id this run. */
  rolled: Int32Array;
  /** Coins earned on gold pixels this run (part of `earned`). */
  gold: number;
  /** Free balls spawned by ball pixels this run. */
  ballPixels: number;
}

/** Special pixel nodes whose first / max level buy is reported. */
/** Phase 4c §9: Auto Summon levels whose first buy (tier, real time) is reported. */
const AUTO_LEVELS = [1, 5, 10];
const AUTO_INDEX = TREE_NODES.findIndex((n) => n.id === 'autoSummon');
const SPECIAL_NODES = ['goldPixelUnlock', 'goldPixelChance', 'ballPixelUnlock', 'ballPixelChance', 'bombPixelUnlock', 'bombPixelChance'];
interface NodeBuy {
  /** Tier played in the run before the buy, and real time of that summary. */
  firstTier: number;
  first: number;
  maxTier: number;
  max: number;
}

interface SeedResult {
  seed: number;
  tutorial: number | null;
  runs: RunRecord[];
  end: number;
  finalTier: number;
  tree: Int32Array;
  secs: number;
  nodeBuys: Map<string, NodeBuy>;
  /** Auto Summon level → [tier played before the buy, real time of that summary]. */
  autoBuys: Map<number, [number, number]>;
  /** Balls Auto Summon bought over the whole game. */
  autoSummons: number;
}

const pictures = loadLevelPictures();

function fmt(s: number | null | undefined): string {
  if (s === null || s === undefined || !Number.isFinite(s)) return '-';
  const m = Math.floor(s / 60);
  const sec = s - m * 60;
  return `${m}:${sec.toFixed(1).padStart(4, '0')}`;
}

function median(xs: number[]): number {
  if (xs.length === 0) return NaN;
  const a = [...xs].sort((x, y) => x - y);
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m]! : (a[m - 1]! + a[m]!) / 2;
}

/**
 * Lazy scenario on the tutorial: the player taps Summon once only when no ball
 * is alive (free or paid), checking once per real second. Real seconds until
 * it is cleared.
 */
function runLazy(): number | null {
  const g = new Game(pictures);
  let real = 0;
  let nextLook = 0;
  while (real < LAZY_LIMIT_S) {
    if (real >= nextLook) {
      if (g.totalBalls === 0) g.summon();
      nextLook += 1;
    }
    real += STEP_S / g.autoSpeed;
    g.step();
    if (g.events.clears > 0) return real;
  }
  return null;
}

function runSeed(seed: number): SeedResult {
  const t0 = performance.now();
  const g = new Game(pictures);
  g.setSeed(seed); // the game Rng (crit rolls) follows the sim seed
  const action = makeBotAction();
  const runs: RunRecord[] = [];
  /** Real seconds of play (Σ STEP_S / autoSpeed) so far, without overhead. */
  let played = 0;
  let overhead = 0;
  let tutorial: number | null = null;
  let runStartPlayed = 0;
  let runStartTime = 0;
  let maxSpeed = 1;
  let spent = 0;
  const rng = new Rng(seed);
  const jitter = (): number => Math.round((rng.next() * 2 - 1) * JITTER_STEPS);
  let nextTick = Math.floor(rng.next() * TICK_STEPS);
  let clears = 0;
  const now = (): number => played + overhead;
  const nodeBuys = new Map<string, NodeBuy>();
  const autoBuys = new Map<number, [number, number]>();
  while (now() < LIMIT_S) {
    if (g.runPhase === 'summary') {
      const tierPlayed = g.bannerTier;
      const bought = treeBot(g);
      runs.push({
        tier: tierPlayed,
        won: g.run.won,
        duration: played - runStartPlayed,
        start: runStartTime,
        maxSpeed,
        bought,
        earned: g.run.earned,
        spent,
        points: g.run.pointsEarned,
        pointsLeft: g.skillPoints,
        rolled: Int32Array.from(g.run.bought),
        gold: g.goldCoinsThisRun,
        ballPixels: g.specialBallsSpawned,
      });
      for (const id of SPECIAL_NODES) {
        const i = TREE_NODES.findIndex((n) => n.id === id);
        const lv = g.tree[i]!;
        let b = nodeBuys.get(id);
        if (lv >= 1 && !b) nodeBuys.set(id, (b = { firstTier: tierPlayed, first: now(), maxTier: -1, max: NaN }));
        if (b && lv >= TREE_NODES[i]!.max && b.maxTier < 0) {
          b.maxTier = tierPlayed;
          b.max = now();
        }
      }
      for (const lv of AUTO_LEVELS) if (g.tree[AUTO_INDEX]! >= lv && !autoBuys.has(lv)) autoBuys.set(lv, [tierPlayed, now()]);
      spent = 0;
      overhead += SIM_RUN_OVERHEAD_S;
      if (g.tier > LAST_TIER) break;
      g.startRun();
      runStartPlayed = played;
      runStartTime = now();
      maxSpeed = 1;
      nextTick = g.steps + Math.floor(rng.next() * TICK_STEPS);
      continue;
    }
    if (g.steps >= nextTick) {
      const c0 = g.coins;
      runBotTurn(g, action);
      spent += c0 - g.coins;
      nextTick += TICK_STEPS + jitter();
    }
    const sp = g.autoSpeed;
    if (sp > maxSpeed) maxSpeed = sp;
    played += STEP_S / sp;
    g.step();
    if (tutorial === null && g.events.clears > clears && g.tier === 0) tutorial = now();
    clears = g.events.clears;
  }
  return {
    seed,
    tutorial,
    runs,
    end: now(),
    finalTier: g.tier,
    tree: Int32Array.from(g.tree),
    secs: (performance.now() - t0) / 1000,
    nodeBuys,
    autoBuys,
    autoSummons: g.events.autoSummons,
  };
}

/** Average runs per tier over tiers lo..hi that had at least one run (the unfinished last tier counts too). */
function runsPerTier(runs: RunRecord[], lo: number, hi: number): number {
  const counts = new Map<number, number>();
  for (const r of runs) if (r.tier >= lo && r.tier <= hi) counts.set(r.tier, (counts.get(r.tier) ?? 0) + 1);
  if (counts.size === 0) return NaN;
  let sum = 0;
  for (const c of counts.values()) sum += c;
  return sum / counts.size;
}

function firstStart(runs: RunRecord[], tier: number): number | null {
  const r = runs.find((x) => x.tier === tier);
  return r ? r.start : null;
}

function failStats(runs: RunRecord[]): { fails: number; followed: number; streak: number } {
  let fails = 0;
  let followed = 0;
  let streak = 0;
  let cur = 0;
  for (const r of runs) {
    if (r.won) {
      cur = 0;
      continue;
    }
    fails++;
    if (r.bought > 0) {
      followed++;
      cur = 0;
    } else {
      cur++;
      streak = Math.max(streak, cur);
    }
  }
  return { fails, followed, streak };
}

/** Basic share of the paid (rolled) summons of runs on tiers t−1..t+1, or NaN without any. */
function basicShare(runs: RunRecord[], t: number): number {
  let basic = 0;
  let all = 0;
  for (const r of runs) {
    if (r.tier < t - 1 || r.tier > t + 1) continue;
    for (let c = 0; c < CLASS_COUNT; c++) all += r.rolled[c]!;
    basic += r.rolled[CLS_BASIC]!;
  }
  return all > 0 ? basic / all : NaN;
}

/** "basic 1234, bouncy 56, ...": paid summons per class over all runs (classes never rolled left out). */
function spawnCounts(runs: RunRecord[]): string {
  const n = new Array<number>(CLASS_COUNT).fill(0);
  for (const r of runs) for (let c = 0; c < CLASS_COUNT; c++) n[c] += r.rolled[c]!;
  return n.map((v, c) => (v > 0 ? `${CLASS_NAMES[c]} ${v}` : '')).filter(Boolean).join(', ');
}

/** Share of run coins earned on gold pixels over the runs of tiers t−1..t+1, or NaN. */
function goldShare(runs: RunRecord[], t: number): number {
  let gold = 0;
  let all = 0;
  for (const r of runs) {
    if (r.tier < t - 1 || r.tier > t + 1) continue;
    gold += r.gold;
    all += r.earned;
  }
  return all > 0 ? gold / all : NaN;
}

/** Average free balls from ball pixels per run over tiers t−1..t+1. */
function ballPixelsPerRun(runs: RunRecord[], t: number): string {
  const rs = runs.filter((r) => r.tier >= t - 1 && r.tier <= t + 1);
  return rs.length ? (rs.reduce((a, r) => a + r.ballPixels, 0) / rs.length).toFixed(1) : '-';
}

const pct = (x: number): string => (Number.isFinite(x) ? `${(100 * x).toFixed(1)}%` : '-');

function main(): void {
  const t0 = performance.now();
  const lazy = runLazy();
  const results = SEEDS.map((s) => runSeed(s));

  for (const r of results) {
    console.log(`\n=== seed ${r.seed}  (sim ${fmt(r.end)}, final tier ${r.finalTier}, ${r.secs.toFixed(1)} s real) ===`);
    console.log(`tutorial ${fmt(r.tutorial)}   lazy tutorial ${fmt(lazy)}`);
    const byTier = new Map<number, RunRecord[]>();
    for (const run of r.runs) {
      if (!byTier.has(run.tier)) byTier.set(run.tier, []);
      byTier.get(run.tier)!.push(run);
    }
    const lines: string[] = [];
    for (const [tier, list] of [...byTier.entries()].sort((a, b) => a[0] - b[0])) {
      const durs = list.map((x) => `${x.won ? 'W' : 'F'}${Math.round(x.duration)}${x.maxSpeed > 1 ? `x${x.maxSpeed}` : ''}${x.bought ? '' : '*'}`).join(' ');
      lines.push(`T${String(tier).padStart(2)} start ${fmt(list[0]!.start).padStart(7)}  runs ${list.length}  ${durs}`);
    }
    console.log(lines.join('\n'));
    const firstFail = r.runs.find((x) => !x.won && x.tier > 0);
    const out = r.runs.filter((x) => x.tier > 0);
    const d30 = out.filter((x) => x.tier <= 30).map((x) => x.duration);
    const dAll = out.map((x) => x.duration);
    const f = failStats(r.runs);
    console.log(
      `first failed tier ${firstFail ? firstFail.tier : '-'} | runs/tier 1–10 ${runsPerTier(r.runs, 1, 10).toFixed(2)}, 13–20 ${runsPerTier(r.runs, 13, 20).toFixed(2)}, 21–30 ${runsPerTier(r.runs, 21, 30).toFixed(2)}, 31–40 ${runsPerTier(r.runs, 31, 40).toFixed(2)} | sped-up runs ${out.filter((x) => x.maxSpeed > 1).length}/${out.length}`,
    );
    console.log(
      `run s (tiers 1–30) min ${Math.min(...d30).toFixed(0)} med ${median(d30).toFixed(0)} max ${Math.max(...d30).toFixed(0)} | (all) min ${Math.min(...dAll).toFixed(0)} med ${median(dAll).toFixed(0)} max ${Math.max(...dAll).toFixed(0)}`,
    );
    const sumE = out.reduce((a, x) => a + x.earned, 0);
    const sumS = out.reduce((a, x) => a + x.spent, 0);
    const sx3 = out.filter((x) => x.maxSpeed >= 3).length / Math.max(1, out.length);
    const sx5 = out.filter((x) => x.maxSpeed >= 5).length / Math.max(1, out.length);
    const pts = r.runs.reduce((a, x) => a + x.points, 0);
    const ptsAt = (t: number): string => {
      const x = r.runs.filter((y) => y.tier === t);
      return x.length ? x.map((y) => `${y.won ? 'W' : 'F'}${y.points}`).join('/') : '-';
    };
    console.log(`balls ate ${((100 * sumS) / Math.max(1, sumE)).toFixed(0)}% of run coins | runs reaching x3 ${(sx3 * 100).toFixed(0)}%, x5 ${(sx5 * 100).toFixed(0)}%`);
    console.log(
      `skill points: total earned ${pts}, unspent at end ${r.runs.length ? r.runs[r.runs.length - 1]!.pointsLeft : 0} | per run T0 ${ptsAt(0)}, T1 ${ptsAt(1)}, T10 ${ptsAt(10)}, T12 ${ptsAt(12)}, T20 ${ptsAt(20)}, T30 ${ptsAt(30)}`,
    );
    console.log(`failed runs ${f.fails}, followed by a purchase ${f.followed}, longest no-purchase fail streak ${f.streak}`);
    console.log(`spawns: Basic share of rolled summons at tier 10 ${pct(basicShare(r.runs, 10))}, 20 ${pct(basicShare(r.runs, 20))}, 30 ${pct(basicShare(r.runs, 30))}`);
    console.log(`spawns per class (paid): ${spawnCounts(r.runs)}`);
    console.log(
      `specials: gold share of run coins at tier 10 ${pct(goldShare(r.runs, 10))}, 20 ${pct(goldShare(r.runs, 20))}, 30 ${pct(goldShare(r.runs, 30))} | free balls from ball pixels per run at tier 5 ${ballPixelsPerRun(r.runs, 5)}, 10 ${ballPixelsPerRun(r.runs, 10)}, 20 ${ballPixelsPerRun(r.runs, 20)}, 30 ${ballPixelsPerRun(r.runs, 30)}`,
    );
    console.log(
      'special nodes bought (after tier, time; first level / max): ' +
        SPECIAL_NODES.map((id) => {
          const b = r.nodeBuys.get(id);
          if (!b) return `${id} -`;
          return `${id} T${b.firstTier} ${fmt(b.first)}${b.maxTier >= 0 ? ` / T${b.maxTier} ${fmt(b.max)}` : ''}`;
        }).join(', '),
    );
    console.log(
      `auto summon (after tier, time): ${AUTO_LEVELS.map((lv) => {
        const b = r.autoBuys.get(lv);
        return `level ${lv} ${b ? `T${b[0]} ${fmt(b[1])}` : '-'}`;
      }).join(', ')} | balls it summoned ${r.autoSummons}`,
    );
    console.log(
      'tree: ' +
        TREE_NODES.map((n, i) => (i === 0 ? '' : `${n.id} ${r.tree[i]}`))
          .filter(Boolean)
          .join(', '),
    );
  }

  // ------------------------------------------------------------ targets
  const checks: Array<[string, boolean, string]> = [];
  const all = (fn: (r: SeedResult) => boolean): boolean => results.every(fn);
  const tut = results.map((r) => r.tutorial ?? Infinity);
  // P1 (phase 4b): tutorial ≤ 45 real s for the bot, ≤ 75 real s for a lazy player (incl. the opening bounces).
  checks.push(['P1', all((r) => (r.tutorial ?? Infinity) <= 45) && lazy !== null && lazy <= 75, `bot ${tut.map(fmt).join(' ')}; lazy ${fmt(lazy)}`]);
  // P2 (phase 4b, owner: "Level 1 - Gift - Tier 1 within 45–60 s" for a player): the bot wins it first try in 35–50 s.
  const t1 = results.map((r) => r.runs.find((x) => x.tier === 1));
  checks.push([
    'P2',
    t1.every((x) => x !== undefined && x.won && x.duration >= 35 && x.duration <= 50),
    t1.map((x) => (x ? `${x.won ? 'W' : 'F'} ${x.duration.toFixed(0)}s` : '-')).join(', '),
  ]);
  // P3 (phase 4b): tiers 1–9 snappy and getting faster: ≤ 1.2 runs per tier, every run 20–60 s, and the
  // median run of tiers 7–9 shorter than the tier 1 run (upgrades outpace the HP).
  const p3 = results.map((r) => {
    const rs = r.runs.filter((x) => x.tier >= 1 && x.tier <= 9);
    const t1d = r.runs.find((x) => x.tier === 1)?.duration ?? 0;
    const late = median(r.runs.filter((x) => x.tier >= 7 && x.tier <= 9).map((x) => x.duration));
    return {
      avg: runsPerTier(r.runs, 1, 9),
      ok: rs.every((x) => x.duration >= 20 && x.duration <= 60) && late < t1d,
      min: Math.min(...rs.map((x) => x.duration)),
      max: Math.max(...rs.map((x) => x.duration)),
      late,
      t1d,
    };
  });
  checks.push([
    'P3',
    p3.every((x) => x.avg <= 1.2 && x.ok),
    p3.map((x) => `${x.avg.toFixed(2)} (${x.min.toFixed(0)}–${x.max.toFixed(0)} s, T7–9 med ${x.late.toFixed(0)} < T1 ${x.t1d.toFixed(0)})`).join(', '),
  ]);
  // P4 (phase 2d): first failed run at tier 11–14.
  const ff = results.map((r) => r.runs.find((x) => !x.won && x.tier > 0)?.tier ?? null);
  checks.push(['P4', ff.every((t) => t !== null && t >= 11 && t <= 14), ff.map((t) => t ?? '-').join(', ')]);
  // P5 (phase 4b): tiers 13–30 steady (1.2–2.0 runs per tier), tier 30 reached in 45–65 real min.
  const p5 = results.map((r) => ({ t30: firstStart(r.runs, 30), avg: runsPerTier(r.runs, 13, 30) }));
  checks.push([
    'P5',
    p5.every((x) => x.t30 !== null && x.t30 >= 45 * 60 && x.t30 <= 65 * 60 && x.avg >= 1.2 && x.avg <= 2.0),
    p5.map((x) => `T30 ${fmt(x.t30)} / ${x.avg.toFixed(2)}`).join(', '),
  ]);
  const p6 = results.map((r) => ({ avg: runsPerTier(r.runs, 31, 40), t33: firstStart(r.runs, 33) }));
  // P6: after tier 30, exponential walls (several runs per tier).
  checks.push(['P6', p6.every((x) => x.avg >= 2.5 && x.t33 !== null), p6.map((x) => `${x.avg.toFixed(2)} / T33 ${fmt(x.t33)}`).join(', ')]);
  // P7 (phase 2d): runs short enough for a bus ride: none under 20 s, ≥ 80% in 30–180 s, ≥ 95% ≤ 300 s (real time).
  const p7 = results.map((r) => {
    const rs = r.runs.filter((x) => x.tier > 0);
    const n = Math.max(1, rs.length);
    const short = rs.filter((x) => x.duration < 20).length;
    const mid = rs.filter((x) => x.duration >= 30 && x.duration <= 180).length / n;
    const le300 = rs.filter((x) => x.duration <= 300).length / n;
    return { short, mid, le300 };
  });
  checks.push([
    'P7',
    p7.every((x) => x.short === 0 && x.mid >= 0.8 && x.le300 >= 0.95),
    p7.map((x) => `<20s ${x.short}, 30–180s ${(x.mid * 100).toFixed(0)}%, ≤300s ${(x.le300 * 100).toFixed(0)}%`).join(', '),
  ]);
  const p8 = results.map((r) => failStats(r.runs));
  checks.push([
    'P8',
    p8.every((x) => (x.fails === 0 || x.followed / x.fails >= 0.5) && x.streak < 5),
    p8.map((x) => `${x.followed}/${x.fails}, streak ${x.streak}`).join('; '),
  ]);

  // ------------------------------------------------------------ summary over all seeds
  const allOut = results.flatMap((r) => r.runs.filter((x) => x.tier > 0));
  const durAll = allOut.map((x) => x.duration);
  const share = (fn: (x: RunRecord) => boolean): string => `${((100 * allOut.filter(fn).length) / Math.max(1, allOut.length)).toFixed(0)}%`;
  const band = (lo: number, hi: number): string => results.map((r) => runsPerTier(r.runs, lo, hi).toFixed(2)).join(' ');
  console.log('\n=== summary (all seeds) ===');
  console.log(`first failed tier ${results.map((r) => r.runs.find((x) => !x.won && x.tier > 0)?.tier ?? '-').join(' ')} | tier 30 reached at ${results.map((r) => fmt(firstStart(r.runs, 30))).join(' ')}`);
  console.log(`runs/tier 1–12 ${band(1, 12)} | 13–30 ${band(13, 30)} | 31–40 ${band(31, 40)}`);
  console.log(
    `Basic share of rolled summons, tier 10 / 20 / 30: ${results.map((r) => `${pct(basicShare(r.runs, 10))} / ${pct(basicShare(r.runs, 20))} / ${pct(basicShare(r.runs, 30))}`).join(' | ')}`,
  );
  console.log(
    `gold share of run coins, tier 10 / 20 / 30: ${results.map((r) => `${pct(goldShare(r.runs, 10))} / ${pct(goldShare(r.runs, 20))} / ${pct(goldShare(r.runs, 30))}`).join(' | ')}`,
  );
  console.log(
    `run length real s: min ${Math.min(...durAll).toFixed(0)} med ${median(durAll).toFixed(0)} max ${Math.max(...durAll).toFixed(0)} | 30–180 s ${share((x) => x.duration >= 30 && x.duration <= 180)} | reaching x3 ${share((x) => x.maxSpeed >= 3)}, x5 ${share((x) => x.maxSpeed >= 5)}`,
  );

  console.log(
    `auto summon level 1 / 5 / 10 at: ${results
      .map((r) => AUTO_LEVELS.map((lv) => fmt(r.autoBuys.get(lv)?.[1])).join(' / '))
      .join(' | ')}`,
  );

  console.log('\n=== pacing targets ===');
  for (const [id, ok, detail] of checks) console.log(`${id} ${ok ? 'PASS' : 'FAIL'}  ${detail}`);
  const secs = (performance.now() - t0) / 1000;
  console.log(`\nTotal ${secs.toFixed(1)} s real (limit 180 s). Ball cap ${MAX_BALLS}.`);
  const failed = checks.some((c) => !c[1]) || secs > 180;
  process.exit(failed ? 1 : 0);
}

main();
