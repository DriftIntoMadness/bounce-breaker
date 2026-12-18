import { describe, expect, it } from 'vitest';
import { SKIN_CLASSES, type SkinClassKey } from '../config/skins';
import { CLS_BASIC, CLS_HEAVY, CLS_MINI, CLS_SPLITTER } from './economy';
import type { Game } from './game';
import { HIT_KIND_BOMB, HIT_KIND_BURN, HIT_KIND_SPLASH } from './physics';
import {
  C_BOMBS,
  C_BOSSES,
  C_CRITS,
  C_MINIS,
  C_PIXELS,
  C_PIXELS_BY_CLASS,
  C_RUNS_FAILED,
  C_SUMMONS_BY_CLASS,
  COUNTER_COUNT,
  D_SHARDS,
  D_TIER_BOXES,
  D_TUTORIAL_WINS,
} from './skinCounters';
import { fakeAccount } from './skinTesting';
import { makeGame } from './testing';
import { nodeIndex } from './tree';

const k = (c: SkinClassKey): number => SKIN_CLASSES.indexOf(c);

/** A tier-`tier` game: a 10-pixel block (HP 1000) plus the filler row; weak opening off. */
function game(tier: number): Game {
  const px: Array<[number, number]> = [];
  for (let r = 2; r < 12; r++) for (let c = 12; c < 18; c++) px.push([c, r]);
  const g = makeGame(20, 20, 3, 10, px, 1000);
  g.setTier(tier);
  g.setWeakOpening(false);
  return g;
}

function live(g: Game): number[] {
  const out: number[] = [];
  g.board.hp.forEach((v, i) => {
    if (v > 0) out.push(i);
  });
  return out;
}

function win(g: Game): void {
  const cells = live(g);
  for (const i of cells.slice(0, -1)) g.board.hp[i] = 0;
  g.board.recount();
  g.board.pixelsLeft = 1;
  g.hitCell(cells[cells.length - 1]!, 1e15, CLS_BASIC);
  expect(g.runPhase).toBe('won-banner');
  while (g.runPhase !== 'summary') g.step();
  expect(g.lastRun!.won).toBe(true);
}

/** Breaks `frac` of the pixels, then "End run". */
function endAt(g: Game, frac: number): void {
  const cells = live(g);
  const n = Math.floor(cells.length * frac);
  for (let j = 0; j < n; j++) g.hitCell(cells[j]!, 1e15, CLS_BASIC);
  g.endRunNow();
  expect(g.runPhase).toBe('summary');
}

describe('game box events (D6 #3, #5, shards)', () => {
  it('tutorial win → tutorial box once; quitting gives nothing', () => {
    const acc = fakeAccount();
    const g = game(0);
    g.endRunNow(); // no-op on the tutorial
    expect(g.skinCounters.d[D_TUTORIAL_WINS]).toBe(0);
    win(g);
    expect(g.skinCounters.d[D_TUTORIAL_WINS]).toBe(1);
    expect(g.skinCounters.d[D_SHARDS]).toBe(0); // no shard in the tutorial
    acc.update(g.skinCounters);
    expect(acc.boxes).toBe(1);
    expect(acc.skins.tutorialBoxGiven && acc.skins.tutorialBoxPending).toBe(true);
    // A forced second tutorial clear adds nothing.
    g.setTier(0);
    win(g);
    acc.update(g.skinCounters);
    expect(acc.boxes).toBe(1);
  });

  it('wins on tiers 3, 6, 9, 12, 33 add 1 box each; 1, 2, 4, 5 and a failed tier 3 add none', () => {
    for (const t of [3, 6, 9, 12, 33]) {
      const g = game(t);
      win(g);
      expect(g.skinCounters.d[D_TIER_BOXES]).toBe(1);
    }
    for (const t of [1, 2, 4, 5]) {
      const g = game(t);
      win(g);
      expect(g.skinCounters.d[D_TIER_BOXES]).toBe(0);
    }
    const g = game(3);
    endAt(g, 0.5);
    expect(g.skinCounters.d[D_TIER_BOXES]).toBe(0);
  });

  it('shards: a win gives 1, a fail / end at ≥ 10% gives 1, at 9% none; the 8th shard makes a box', () => {
    const acc = fakeAccount();
    const w = game(2);
    win(w);
    expect(w.skinCounters.d[D_SHARDS]).toBe(1);
    acc.update(w.skinCounters);
    expect(acc.shards).toBe(1);

    const f = game(2);
    endAt(f, 0.2);
    expect(f.lastRun!.endProgress).toBeGreaterThanOrEqual(10);
    expect(f.skinCounters.d[D_SHARDS]).toBe(1);

    const low = game(2);
    const cells = live(low);
    const nine = Math.floor(cells.length * 0.09);
    for (let j = 0; j < nine; j++) low.hitCell(cells[j]!, 1e15, CLS_BASIC);
    low.endRunNow();
    expect(low.lastRun!.endProgress).toBeLessThan(10);
    expect(low.skinCounters.d[D_SHARDS]).toBe(0);

    const zero = game(2);
    zero.endRunNow(); // "End run" spam
    expect(zero.skinCounters.d[D_SHARDS]).toBe(0);

    acc.skins.shards = 7;
    const boxes = acc.boxes;
    f.skinCounters.drainInto(acc); // drain only: the check would also unlock "Not Today" (+1 box)
    expect(acc.boxes).toBe(boxes + 1);
    expect(acc.shards).toBe(0);
  });
});

describe('counters (D6 #18)', () => {
  it('pixel breaks are attributed by hit kind; bomb and collapse count for no class', () => {
    const g = game(1);
    const c = g.skinCounters.d;
    const cells = live(g);
    g.hitCell(cells[0]!, 1e15, HIT_KIND_BURN);
    g.hitCell(cells[1]!, 1e15, HIT_KIND_SPLASH);
    g.hitCell(cells[2]!, 1e15, CLS_MINI);
    g.hitCell(cells[3]!, 1e15, CLS_HEAVY);
    g.hitCell(cells[4]!, 1e15, HIT_KIND_BOMB);
    g.hitCell(cells[5]!, 1, CLS_BASIC); // damaged, not broken
    expect(c[C_PIXELS_BY_CLASS + k('burning')]).toBe(1);
    expect(c[C_PIXELS_BY_CLASS + k('explosive')]).toBe(1);
    expect(c[C_PIXELS_BY_CLASS + k('splitter')]).toBe(1);
    expect(c[C_PIXELS_BY_CLASS + k('heavy')]).toBe(1);
    expect(c[C_PIXELS_BY_CLASS + k('basic')]).toBe(0);
    let byClass = 0;
    for (let j = 0; j < SKIN_CLASSES.length; j++) byClass += c[C_PIXELS_BY_CLASS + j]!;
    expect(byClass).toBe(4);
    expect(c[C_PIXELS]).toBe(5);
    expect(c[C_PIXELS]).toBe(g.stats.pixelsBroken);
    // Collapse: every pixel breaks with no class.
    for (const i of live(g)) {
      if (g.collapsing) break;
      g.hitCell(i, 1e15, HIT_KIND_BOMB);
    }
    expect(g.collapsing).toBe(true);
    for (let s = 0; s < 2000 && g.runPhase === 'playing'; s++) g.step();
    expect(c[C_PIXELS]).toBe(g.stats.pixelsBroken);
    let byClass2 = 0;
    for (let j = 0; j < SKIN_CLASSES.length; j++) byClass2 += c[C_PIXELS_BY_CLASS + j]!;
    expect(byClass2).toBe(4);
  });

  it('crits, minis, summons, bombs, failed runs', () => {
    const g = game(1);
    const c = g.skinCounters.d;
    g.critChance = 1;
    const cells = live(g);
    g.hitCell(cells[0]!, 1, CLS_BASIC);
    g.hitCell(cells[0]!, 1, HIT_KIND_BURN); // no crit roll for non-ball kinds
    expect(c[C_CRITS]).toBe(1);
    g.critChance = 0;

    g.tree[nodeIndex('heavyUnlock')] = 1;
    g.refreshDerived();
    g.run.freeLeft = 0;
    g.coins = 1e12;
    expect(g.buyBall('heavy')).toBe('bought');
    expect(g.buyBall('heavy')).toBe('bought');
    expect(c[C_SUMMONS_BY_CLASS + k('heavy')]).toBe(2);
    expect(g.summon()).toBe('bought');
    let summons = 0;
    for (let j = 0; j < SKIN_CLASSES.length; j++) summons += c[C_SUMMONS_BY_CLASS + j]!;
    expect(summons).toBe(3);

    g.onSplit(0, 5, 5);
    g.onSplit(0, 5, 6);
    g.step();
    expect(c[C_MINIS]).toBe(2);
    expect(g.ballsAlive.mini).toBe(2);
    expect(c[C_SUMMONS_BY_CLASS + k('splitter')]).toBe(0); // minis never count as summons
    void CLS_SPLITTER;

    g.tree[nodeIndex('bombUnlock')] = 1;
    g.refreshDerived();
    g.bomb.cooldown = 0;
    expect(g.launchBomb()).toBe('launched');
    expect(c[C_BOMBS]).toBe(1);
    expect(c[C_BOMBS]).toBe(g.stats.bombsLaunched);

    g.endRunNow();
    expect(c[C_RUNS_FAILED]).toBe(1);
  });

  it('winning tier 12 beats a boss, tier 9 does not', () => {
    const a = game(12);
    win(a);
    expect(a.skinCounters.d[C_BOSSES]).toBe(1);
    const b = game(9);
    win(b);
    expect(b.skinCounters.d[C_BOSSES]).toBe(0);
  });

  it('drain adds into the account and zeroes the block; counters add up over several games (slots)', () => {
    const acc = fakeAccount();
    const g1 = game(1);
    const g2 = game(1);
    const cells = live(g1);
    for (let j = 0; j < 3; j++) g1.hitCell(cells[j]!, 1e15, CLS_BASIC);
    for (let j = 0; j < 4; j++) g2.hitCell(cells[j]!, 1e15, CLS_BASIC);
    acc.update(g1.skinCounters);
    acc.update(g2.skinCounters);
    expect(acc.counters[C_PIXELS]).toBe(7);
    expect(acc.counters[C_PIXELS_BY_CLASS + k('basic')]).toBe(7);
    expect(g1.skinCounters.empty && g2.skinCounters.empty).toBe(true);
    acc.update(g1.skinCounters);
    expect(acc.counters[C_PIXELS]).toBe(7);
    expect(acc.counters.length).toBe(COUNTER_COUNT);
  });

  it('10,000 steps with 300 balls: deltas stay in step with the slot stats (preallocated block only)', () => {
    const acc = fakeAccount();
    const g = game(1);
    const block = g.skinCounters.d;
    g.setBallCounts(300, 0);
    let pixels = 0;
    for (let s = 0; s < 10_000; s++) {
      g.step();
      if (s % 60 === 0) {
        pixels += g.skinCounters.d[C_PIXELS]!;
        acc.update(g.skinCounters);
      }
    }
    pixels += g.skinCounters.d[C_PIXELS]!;
    acc.update(g.skinCounters);
    expect(g.skinCounters.d).toBe(block); // same array, never replaced
    expect(pixels).toBe(g.stats.pixelsBroken);
    expect(acc.counters[C_PIXELS]).toBe(g.stats.pixelsBroken);
  });
});
