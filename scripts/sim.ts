/**
 * npm run sim – balance simulator (docs/specs/phase2b-camera-summon-levels-sound.md
 * "npm run sim"). Plays the real game logic (src/game/, src/config/balance.ts,
 * every level from level 0) headless with the summon bot (which also uses the
 * Bomb) for seeds 1–5, 60 game-minutes each, plus the lazy scenario (one
 * summon, then nothing until level 0 is cleared). Checks the pacing targets
 * P1–P7 from GAME_DESIGN.md. Exit code 1 if any target fails.
 *
 * The bot itself is deterministic (no randomness in its policy); the seed is
 * kept so runs line up with ?seed=N in the browser.
 */
import { AUTOPLAY_TAP_INTERVAL_S, LEVELS, MAX_BALLS, STEP_HZ } from '../src/config/balance';
import { botTurn, makeBotAction } from '../src/game/bot';
import { Game } from '../src/game/game';
import { loadLevelPictures } from '../src/game/levels';
import { NODE_SPEED, nodeDef } from '../src/game/tree';

const SEEDS = [1, 2, 3, 4, 5];
const GAME_SECONDS = 60 * 60;
const TIERS_CHECKED = 8;
const LAST_FRACTION = 0.05;
const LAZY_LIMIT_S = 15 * 60;
/** The gift picture's level, and the last level (the one that repeats at higher tiers). */
const GIFT = Math.max(0, LEVELS.findIndex((l) => l.id === 'p1'));
const LAST = LEVELS.length - 1;

/** One cleared picture: level, tier, start and clear time, time of the last 5 %. */
interface Segment {
  level: number;
  tier: number;
  start: number;
  end: number;
  last: number;
}

interface SeedResult {
  seed: number;
  secondBall: number | null;
  level0Clear: number | null;
  lazyLevel0: number | null;
  bombUnlock: number | null;
  level1Time: number | null;
  ballsAt3: number;
  heavyUnlock: number | null;
  giftT1: number | null;
  firstGiftClear: number | null;
  /** Index t−1: seconds tier t of the last level took. */
  giftTiers: number[];
  segments: Segment[];
  waitL0: number;
  wait0to10: number;
  wait10to30: number;
  bombs: number;
  finalLevel: number;
  finalTier: number;
  finalBalls: number;
  pass: boolean[];
}

function fmt(s: number | null | undefined): string {
  if (s === null || s === undefined) return '-';
  const m = Math.floor(s / 60);
  const sec = s - m * 60;
  return `${m}:${sec.toFixed(1).padStart(4, '0')}`;
}

/** Lazy scenario: the free ball at t = 0, then nothing. Seconds until level 0 is cleared (null if not by the limit). */
function runLazy(): number | null {
  const game = new Game(loadLevelPictures());
  game.summon();
  for (let step = 0; step < LAZY_LIMIT_S * STEP_HZ; step++) {
    game.step();
    if (game.events.clears > 0) return game.gameTime;
  }
  return null;
}

function runSeed(seed: number, lazy: number | null): SeedResult {
  const game = new Game(loadLevelPictures());
  const action = makeBotAction();
  const totalSteps = GAME_SECONDS * STEP_HZ;
  const tapEvery = Math.round(AUTOPLAY_TAP_INTERVAL_S * STEP_HZ);

  let firstBall: number | null = null;
  let secondBall: number | null = null;
  let ballsAt3 = 0;
  let heavyUnlock: number | null = null;
  let bombUnlock: number | null = null;
  const segments: Segment[] = [];
  let segStart = 0;
  let lastStart: number | null = null;
  let lastCount = Math.ceil(LAST_FRACTION * game.pixelsTotal);
  let clears = 0;
  let rebuilds = 0;
  let waitStart = -1;
  let waitLevel = 0;
  let waitL0 = 0;
  let wait0to10 = 0;
  let wait10to30 = 0;

  const noteWait = (start: number, end: number, level: number): void => {
    const w = end - start;
    if (level === 0) waitL0 = Math.max(waitL0, w);
    if (start < 600) wait0to10 = Math.max(wait0to10, w);
    else if (start < 1800) wait10to30 = Math.max(wait10to30, w);
  };

  for (let step = 0; step < totalSteps; step++) {
    const t = step / STEP_HZ;
    if (step % tapEvery === 0) {
      botTurn(game, action);
      if (action.kind === 'none') {
        if (waitStart < 0) {
          waitStart = t;
          waitLevel = game.level;
        }
      } else if (waitStart >= 0) {
        noteWait(waitStart, t, waitLevel);
        waitStart = -1;
      }
      if (firstBall === null && game.balls.count >= 1) firstBall = t;
      if (secondBall === null && game.balls.count >= 2) secondBall = t;
      if (heavyUnlock === null && game.derived.heavyUnlocked) heavyUnlock = t;
      if (bombUnlock === null && game.derived.bombUnlocked) bombUnlock = t;
    }
    if (step === 180 * STEP_HZ) ballsAt3 = game.balls.count;
    const level = game.level;
    const tier = game.tier;
    game.step();
    const now = game.gameTime;
    if (lastStart === null && game.pixelsLeft <= lastCount && game.pixelsLeft > 0) lastStart = now;
    if (game.events.clears !== clears) {
      clears = game.events.clears;
      segments.push({ level, tier, start: segStart, end: now, last: now - (lastStart ?? now) });
    }
    if (game.events.rebuilds !== rebuilds) {
      rebuilds = game.events.rebuilds;
      segStart = now;
      lastStart = null;
      lastCount = Math.ceil(LAST_FRACTION * game.pixelsTotal);
    }
  }
  if (waitStart >= 0) noteWait(waitStart, GAME_SECONDS, waitLevel);

  const seg = (level: number, tier: number): Segment | undefined => segments.find((s) => s.level === level && s.tier === tier);
  const dur = (s: Segment | undefined): number | null => (s ? s.end - s.start : null);
  const l0 = seg(0, 1);
  const l1 = seg(1, 1);
  const g1 = seg(GIFT, 1);
  const giftTiers: number[] = [];
  for (let t = 1; t <= TIERS_CHECKED; t++) {
    const d = dur(seg(LAST, t));
    if (d === null) break;
    giftTiers.push(d);
  }
  const in_ = (x: number | null, lo: number, hi: number): boolean => x !== null && x >= lo && x <= hi;

  const pass: boolean[] = [];
  // P1: second ball by 0:15; level 0 cleared 0:25–0:55; lazy clears level 0 by 1:30.
  pass.push(secondBall !== null && secondBall <= 15 && in_(l0?.end ?? null, 25, 55) && lazy !== null && lazy <= 90);
  // P2: level 1 takes 1:30–3:00; ≥ 10 balls at 3:00.
  pass.push(in_(dur(l1), 90, 180) && ballsAt3 >= 10);
  // P3: Bomb unlocked 1:00–3:00; Heavy 2:30–5:30.
  pass.push(in_(bombUnlock, 60, 180) && in_(heavyUnlock, 150, 330));
  // P4: gift tier 1 takes 2:00–4:00; first gift clear 4:00–7:00.
  pass.push(in_(dur(g1), 120, 240) && in_(g1?.end ?? null, 240, 420));
  // P5: longest wait ≤ 20 s in level 0, ≤ 45 s in minutes 0–10, ≤ 120 s in 10–30.
  pass.push(waitL0 <= 20 && wait0to10 <= 45 && wait10to30 <= 120);
  // P6: last 5% ≤ 15% of the time (levels 0 and 1, gift tiers 1–5).
  const p6segs = [l0, l1, ...[1, 2, 3, 4, 5].map((t) => seg(LAST, t))];
  pass.push(p6segs.every((s) => s !== undefined && s.last <= 0.15 * (s.end - s.start)));
  // P7: gift tier 2 ≥ 90 s; tiers 3–8 each 0.7×–1.6× the previous; none up to 8 over 10 minutes.
  let p7 = giftTiers.length >= TIERS_CHECKED && giftTiers[1]! >= 90;
  for (let i = 0; i < TIERS_CHECKED && p7; i++) {
    if (giftTiers[i]! > 600) p7 = false;
    if (i >= 2) {
      const r = giftTiers[i]! / giftTiers[i - 1]!;
      if (r < 0.7 || r > 1.6) p7 = false;
    }
  }
  pass.push(p7);

  return {
    seed,
    secondBall,
    level0Clear: l0?.end ?? null,
    lazyLevel0: lazy,
    bombUnlock,
    level1Time: dur(l1),
    ballsAt3,
    heavyUnlock,
    giftT1: dur(g1),
    firstGiftClear: g1?.end ?? null,
    giftTiers,
    segments,
    waitL0,
    wait0to10,
    wait10to30,
    bombs: game.bomb.launched,
    finalLevel: game.level,
    finalTier: game.tier,
    finalBalls: game.balls.count,
    pass,
  };
}

/** Microseconds per fixed step with 300 balls (all basic) at Speed level 15 on the last level. */
function benchmark(): number {
  const game = new Game(loadLevelPictures());
  game.setLevel(LAST);
  game.tree[NODE_SPEED] = nodeDef(NODE_SPEED).max;
  game.refreshDerived();
  game.setBallCounts(MAX_BALLS, 0);
  for (let i = 0; i < 1200; i++) game.step(); // warm-up
  const steps = 12000;
  const t0 = performance.now();
  for (let i = 0; i < steps; i++) game.step();
  return ((performance.now() - t0) * 1000) / steps;
}

function pad(s: string, n: number): string {
  return s.padEnd(n);
}

function main(): void {
  const t0 = performance.now();
  const lazy = runLazy();
  const results = SEEDS.map((s) => runSeed(s, lazy));
  const PF = (b: boolean): string => (b ? 'PASS' : 'FAIL');

  console.log(
    `Bounce Breaker sim – levels ${LEVELS.map((l) => l.id).join(' → ')}, ${GAME_SECONDS / 60} game-minutes per seed, bot every ${AUTOPLAY_TAP_INTERVAL_S} s (summon + Bomb)\n`,
  );
  const cols: Array<[string, number]> = [
    ['seed', 5],
    ['2nd ball', 9],
    ['L0 clear', 9],
    ['lazy L0', 9],
    ['bomb', 8],
    ['L1 time', 9],
    ['balls@3', 8],
    ['heavy', 8],
    ['gift T1', 9],
    ['1st gift', 9],
    ['bombs', 6],
    ['end', 10],
  ];
  console.log(cols.map(([n, w]) => pad(n, w)).join(''));
  for (const r of results) {
    const vals = [
      String(r.seed),
      fmt(r.secondBall),
      fmt(r.level0Clear),
      fmt(r.lazyLevel0),
      fmt(r.bombUnlock),
      fmt(r.level1Time),
      String(r.ballsAt3),
      fmt(r.heavyUnlock),
      fmt(r.giftT1),
      fmt(r.firstGiftClear),
      String(r.bombs),
      `L${r.finalLevel} T${r.finalTier} ${r.finalBalls}b`,
    ];
    console.log(vals.map((v, i) => pad(v, cols[i]![1])).join(''));
  }

  console.log('\nLongest wait with nothing affordable');
  console.log(pad('seed', 5) + pad('level 0', 10) + pad('0-10 min', 10) + '10-30 min');
  for (const r of results) {
    console.log(pad(String(r.seed), 5) + pad(`${r.waitL0.toFixed(1)} s`, 10) + pad(`${r.wait0to10.toFixed(1)} s`, 10) + `${r.wait10to30.toFixed(1)} s`);
  }

  console.log('\nTime per level / gift tier (last 5% of pixels as % of that time)');
  const heads = ['L0', 'L1', ...Array.from({ length: TIERS_CHECKED }, (_, i) => `L${LAST} T${i + 1}`)];
  console.log(pad('seed', 5) + heads.map((h) => pad(h, 14)).join(''));
  for (const r of results) {
    let line = pad(String(r.seed), 5);
    const segs = [
      r.segments.find((s) => s.level === 0),
      r.segments.find((s) => s.level === 1),
      ...Array.from({ length: TIERS_CHECKED }, (_, i) => r.segments.find((s) => s.level === LAST && s.tier === i + 1)),
    ];
    for (const s of segs) {
      const d = s ? s.end - s.start : undefined;
      line += pad(s === undefined || d === undefined ? '-' : `${fmt(d)} (${Math.round((100 * s.last) / d)}%)`, 14);
    }
    console.log(line);
  }

  const targets = [
    'P1 2nd ball <= 0:15, L0 clear 0:25-0:55, lazy L0 <= 1:30',
    'P2 L1 takes 1:30-3:00, >= 10 balls at 3:00',
    'P3 Bomb 1:00-3:00, Heavy 2:30-5:30',
    'P4 gift T1 takes 2:00-4:00, 1st gift clear 4:00-7:00',
    'P5 wait <= 20 s (L0), <= 45 s (0-10), <= 120 s (10-30)',
    'P6 last 5% <= 15% (L0, L1, gift T1-T5)',
    'P7 gift T2 >= 90 s, T3-T8 0.7x-1.6x, all <= 10 min',
  ];
  console.log('\n' + pad('target', 60) + SEEDS.map((s) => pad(`s${s}`, 6)).join('') + 'overall');
  let allPass = true;
  targets.forEach((name, k) => {
    const row = results.map((r) => r.pass[k]!);
    const ok = row.every(Boolean);
    if (!ok) allPass = false;
    console.log(pad(name, 60) + row.map((b) => pad(PF(b), 6)).join('') + PF(ok));
  });

  const us = benchmark();
  const secs = (performance.now() - t0) / 1000;
  console.log(`\nStep cost with ${MAX_BALLS} balls (Speed max): ${us.toFixed(1)} µs per fixed step`);
  console.log(`Sim finished in ${secs.toFixed(1)} s. Overall: ${allPass ? 'PASS' : 'FAIL'}`);
  if (!allPass) process.exitCode = 1;
}

main();
