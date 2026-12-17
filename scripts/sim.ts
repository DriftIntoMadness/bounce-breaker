/**
 * npm run sim – balance simulator (docs/specs/phase2-core.md "npm run sim").
 * Plays the real game logic (src/game/, src/config/balance.ts, picture 1)
 * headless with the autoplay bot for seeds 1–5, 60 game-minutes each, and
 * checks the pacing targets P1–P7 from GAME_DESIGN.md. Exit code 1 if any
 * target fails.
 */
import { AUTOPLAY_TAP_INTERVAL_S, MAX_BALLS, STEP_HZ } from '../src/config/balance';
import { Rng } from '../src/core/rng';
import { botTap, makeBotAction } from '../src/game/bot';
import { Game } from '../src/game/game';
import { loadPicture } from '../src/game/picture';
import { NODE_SPEED, nodeDef } from '../src/game/tree';
import { picture1 } from '../src/levels/picture1';

const SEEDS = [1, 2, 3, 4, 5];
const GAME_SECONDS = 60 * 60;
const TIERS_CHECKED = 8;
const LAST_FRACTION = 0.05;

interface SeedResult {
  seed: number;
  secondBall: number | null;
  ballsAt3: number;
  heavyUnlock: number | null;
  /** Index t-1: seconds tier t took (start → last pixel broke). */
  tierTime: number[];
  /** Index t-1: seconds the last 5% of pixels took in tier t. */
  tierLast: number[];
  wait0to10: number;
  wait10to30: number;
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

function runSeed(seed: number): SeedResult {
  const picture = loadPicture(picture1);
  const game = new Game(picture);
  const rng = new Rng(seed);
  const action = makeBotAction();
  const totalSteps = GAME_SECONDS * STEP_HZ;
  const tapEvery = Math.round(AUTOPLAY_TAP_INTERVAL_S * STEP_HZ);
  const lastCount = Math.ceil(LAST_FRACTION * game.pixelsTotal);

  let firstTap: number | null = null;
  let secondBall: number | null = null;
  let ballsAt3 = 0;
  let heavyUnlock: number | null = null;
  const tierTime: number[] = [];
  const tierLast: number[] = [];
  let tierStart = 0;
  let lastStart: number | null = null;
  let clears = 0;
  let rebuilds = 0;
  let waitStart = -1;
  let wait0to10 = 0;
  let wait10to30 = 0;

  const noteWait = (start: number, end: number): void => {
    const w = end - start;
    if (start < 600) wait0to10 = Math.max(wait0to10, w);
    else if (start < 1800) wait10to30 = Math.max(wait10to30, w);
  };

  for (let step = 0; step < totalSteps; step++) {
    const t = step / STEP_HZ;
    if (step % tapEvery === 0) {
      botTap(game, rng, action);
      if (firstTap === null) firstTap = t;
      if (action.kind === 'none') {
        if (waitStart < 0) waitStart = t;
      } else if (waitStart >= 0) {
        noteWait(waitStart, t);
        waitStart = -1;
      }
      if (secondBall === null && game.balls.count >= 2) secondBall = t - firstTap;
      if (heavyUnlock === null && game.derived.heavyUnlocked) heavyUnlock = t;
    }
    if (step === 180 * STEP_HZ) ballsAt3 = game.balls.count;
    game.step();
    const now = game.gameTime;
    if (lastStart === null && game.pixelsLeft <= lastCount) lastStart = now;
    if (game.events.clears !== clears) {
      clears = game.events.clears;
      tierTime.push(now - tierStart);
      tierLast.push(now - (lastStart ?? now));
    }
    if (game.events.rebuilds !== rebuilds) {
      rebuilds = game.events.rebuilds;
      tierStart = now;
      lastStart = null;
    }
  }
  if (waitStart >= 0) noteWait(waitStart, GAME_SECONDS);

  const pass: boolean[] = [];
  // P1: second ball within 10 s of the first tap.
  pass.push(secondBall !== null && secondBall <= 10);
  // P2: at least 10 balls at 3:00.
  pass.push(ballsAt3 >= 10);
  // P3: Heavy Balls unlocked between 2:00 and 5:00.
  pass.push(heavyUnlock !== null && heavyUnlock >= 120 && heavyUnlock <= 300);
  // P4: tier 1 cleared in 4 to 7 minutes.
  pass.push(tierTime[0] !== undefined && tierTime[0] >= 240 && tierTime[0] <= 420);
  // P5: longest wait ≤ 45 s in minutes 0–10 and ≤ 120 s in minutes 10–30.
  pass.push(wait0to10 <= 45 && wait10to30 <= 120);
  // P6: last 5% of pixels ≤ 15% of the tier's time, tiers 1–5.
  let p6 = tierTime.length >= 5;
  for (let i = 0; i < 5 && p6; i++) p6 = tierLast[i]! <= 0.15 * tierTime[i]!;
  pass.push(p6);
  // P7: tier 2 ≥ 90 s; tiers 3–8 each 0.7×–1.6× the previous; no tier up to 8 over 10 minutes.
  let p7 = tierTime.length >= TIERS_CHECKED && tierTime[1]! >= 90;
  for (let i = 0; i < TIERS_CHECKED && p7; i++) {
    if (tierTime[i]! > 600) p7 = false;
    if (i >= 2) {
      const r = tierTime[i]! / tierTime[i - 1]!;
      if (r < 0.7 || r > 1.6) p7 = false;
    }
  }
  pass.push(p7);

  return {
    seed,
    secondBall,
    ballsAt3,
    heavyUnlock,
    tierTime,
    tierLast,
    wait0to10,
    wait10to30,
    finalTier: game.tier,
    finalBalls: game.balls.count,
    pass,
  };
}

/** Microseconds per fixed step with 300 balls (all basic) at Speed level 15 on picture 1. */
function benchmark(): number {
  const game = new Game(loadPicture(picture1));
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
  const results = SEEDS.map(runSeed);
  const PF = (b: boolean): string => (b ? 'PASS' : 'FAIL');

  console.log(`Bounce Breaker sim – picture ${picture1.id}, ${GAME_SECONDS / 60} game-minutes per seed, bot taps every ${AUTOPLAY_TAP_INTERVAL_S} s\n`);
  console.log(
    [pad('seed', 5), pad('2nd ball', 9), pad('balls@3:00', 11), pad('heavy', 8), pad('wait 0-10', 10), pad('wait 10-30', 11), pad('end tier', 9), 'end balls'].join(
      '',
    ),
  );
  for (const r of results) {
    console.log(
      [
        pad(String(r.seed), 5),
        pad(r.secondBall === null ? '-' : `${r.secondBall.toFixed(1)} s`, 9),
        pad(String(r.ballsAt3), 11),
        pad(fmt(r.heavyUnlock), 8),
        pad(`${r.wait0to10.toFixed(1)} s`, 10),
        pad(`${r.wait10to30.toFixed(1)} s`, 11),
        pad(String(r.finalTier), 9),
        String(r.finalBalls),
      ].join(''),
    );
  }

  console.log('\nTime per tier (last 5% of pixels as % of the tier time)');
  console.log(pad('seed', 5) + Array.from({ length: TIERS_CHECKED }, (_, i) => pad(`T${i + 1}`, 15)).join(''));
  for (const r of results) {
    let line = pad(String(r.seed), 5);
    for (let i = 0; i < TIERS_CHECKED; i++) {
      const t = r.tierTime[i];
      line += pad(t === undefined ? '-' : `${fmt(t)} (${Math.round((100 * r.tierLast[i]!) / t)}%)`, 15);
    }
    console.log(line);
  }

  const targets = [
    'P1 second ball within 10 s',
    'P2 >= 10 balls at 3:00',
    'P3 Heavy unlocked 2:00-5:00',
    'P4 tier 1 cleared in 4-7 min',
    'P5 wait <= 45 s (0-10 min), <= 120 s (10-30 min)',
    'P6 last 5% <= 15% of tier time (T1-T5)',
    'P7 T2 >= 90 s, T3-T8 0.7x-1.6x previous, all <= 10 min',
  ];
  console.log('\n' + pad('target', 56) + SEEDS.map((s) => pad(`s${s}`, 6)).join('') + 'overall');
  let allPass = true;
  targets.forEach((name, k) => {
    const row = results.map((r) => r.pass[k]!);
    const ok = row.every(Boolean);
    if (!ok) allPass = false;
    console.log(pad(name, 56) + row.map((b) => pad(PF(b), 6)).join('') + PF(ok));
  });

  const us = benchmark();
  const secs = (performance.now() - t0) / 1000;
  console.log(`\nStep cost with ${MAX_BALLS} balls (Speed max): ${us.toFixed(1)} µs per fixed step`);
  console.log(`Sim finished in ${secs.toFixed(1)} s. Overall: ${allPass ? 'PASS' : 'FAIL'}`);
  if (!allPass) process.exitCode = 1;
}

main();
