// Phase 4b (docs/specs/phase4b-feel.md §2 + owner's bomb request): weaker opening, First Break node, Bomb starts on a full recharge.
import { describe, expect, it } from 'vitest';
import { OPENING_HITS_BASE, TREE_NODES } from '../config/balance';
import { Game } from './game';
import { loadLevelPictures } from './levels';
import { HIT_KIND_BOMB, HIT_KIND_BURN, HIT_KIND_SPLASH } from './physics';
import { applySave, parseSave, saveToJson } from './save';
import { makeGame } from './testing';
import { NODE_FIRST_BREAK, nodeIndex, openingHitsAt } from './tree';

const MAX = TREE_NODES[NODE_FIRST_BREAK]!.max;
const all = loadLevelPictures();

/** 12 × 12 game, pixels of HP 10 in column 8, weaker opening on, fresh run. */
function openingGame(firstBreak = 0): Game {
  const px: Array<[number, number]> = [];
  for (let r = 0; r < 10; r++) px.push([8, r]);
  const g = makeGame(12, 12, 2, 5, px, 10);
  g.tree[NODE_FIRST_BREAK] = firstBreak;
  g.refreshDerived();
  g.setWeakOpening(true);
  g.startRun();
  return g;
}

const cell = (g: Game, c: number, r: number): number => r * g.board.width + c;

describe('First Break node', () => {
  it('is in the Ball branch under Power 1, OPENING_HITS_BASE hits at 0, exactly 1 at max, never rising', () => {
    const def = TREE_NODES[nodeIndex('firstBreak')]!;
    expect(def.parent).toBe('power');
    expect(def.parentLevel).toBe(1);
    expect(OPENING_HITS_BASE).toBeGreaterThan(1);
    expect(openingHitsAt(0)).toBe(OPENING_HITS_BASE);
    expect(openingHitsAt(MAX)).toBe(1);
    for (let l = 1; l <= MAX; l++) {
      expect(Number.isInteger(openingHitsAt(l))).toBe(true);
      expect(openingHitsAt(l)).toBeLessThan(openingHitsAt(l - 1));
    }
  });

  it('game.openingHits follows the tree', () => {
    expect(openingGame(0).openingHits).toBe(OPENING_HITS_BASE);
    expect(openingGame(MAX).openingHits).toBe(1);
  });
});

describe('weaker opening (run.opened)', () => {
  it('a run starts unopened; every hit kind is capped at maxHp / openingHits, crits included', () => {
    const g = openingGame(0);
    expect(g.run.opened).toBe(false);
    const cap = 10 / OPENING_HITS_BASE;
    g.critChance = 1; // every ball hit crits
    g.critMult = 4;
    const kinds = [0, 1, HIT_KIND_SPLASH, HIT_KIND_BURN, HIT_KIND_BOMB];
    kinds.forEach((k, r) => {
      const i = cell(g, 8, r);
      g.hitCell(i, 1e12, k);
      expect(g.board.hp[i], `kind ${k}`).toBeCloseTo(10 - cap, 9);
    });
    expect(g.run.opened).toBe(false);
    expect(g.pixelsLeft).toBe(g.pixelsTotal);
  });

  it('the first pixel needs openingHits hits; its break opens the run and later hits are full again', () => {
    const g = openingGame(0);
    const i = cell(g, 8, 0);
    for (let k = 0; k < OPENING_HITS_BASE - 1; k++) g.hitCell(i, 1e12, 0);
    expect(g.board.hp[i]).toBeGreaterThan(0);
    expect(g.run.opened).toBe(false);
    g.hitCell(i, 1e12, 0);
    expect(g.board.hp[i]).toBe(0);
    expect(g.run.opened).toBe(true);
    const j = cell(g, 8, 1);
    g.hitCell(j, 1e12, 0);
    expect(g.board.hp[j]).toBe(0);
    // A new run is unopened again.
    g.startRun();
    expect(g.run.opened).toBe(false);
  });

  it('small hits are not raised; at First Break max the run starts opened (today\'s immediate breaks)', () => {
    const g = openingGame(0);
    const i = cell(g, 8, 0);
    g.hitCell(i, 0.5, 0);
    expect(g.board.hp[i]).toBeCloseTo(9.5, 9);
    const m = openingGame(MAX);
    expect(m.run.opened).toBe(true);
    m.hitCell(cell(m, 8, 0), 1e12, 0);
    expect(m.board.hp[cell(m, 8, 0)]).toBe(0);
  });

  it('applies on the tutorial and real tiers of a fresh game', () => {
    const g = new Game(all);
    expect(g.tier).toBe(0);
    expect(g.run.opened).toBe(false);
    g.setTier(3);
    expect(g.run.opened).toBe(false);
  });

  it('save: run.opened round-trips; a saved run without the field loads opened', () => {
    const g = new Game(all);
    g.setTier(1);
    g.summon();
    g.step();
    const raw = saveToJson(g, 0);
    const a = new Game(all);
    applySave(a, parseSave(raw).data!);
    expect(a.runPhase).toBe('playing');
    expect(a.run.opened).toBe(false);

    const o = JSON.parse(raw);
    delete o.run.opened;
    const b = new Game(all);
    applySave(b, parseSave(JSON.stringify(o)).data!);
    expect(b.runPhase).toBe('playing');
    expect(b.run.opened).toBe(true);

    g.run.opened = true;
    const c = new Game(all);
    applySave(c, parseSave(saveToJson(g, 0)).data!);
    expect(c.run.opened).toBe(true);
  });
});

describe('Bomb starts each run on a full recharge (phase 4b, owner)', () => {
  function bombGame(): Game {
    const g = new Game(all);
    g.setTier(1);
    g.tree[nodeIndex('power')] = 1;
    g.tree[nodeIndex('bombUnlock')] = 1;
    g.tree[nodeIndex('recharge')] = 3;
    g.refreshDerived();
    g.startRun();
    return g;
  }

  it('starts full (after Recharge) and does not tick before the first ball', () => {
    const g = bombGame();
    expect(g.bombState).toBe('cooling');
    expect(g.bomb.cooldown).toBe(g.derived.bombCooldown);
    expect(g.bomb.cooldownTotal).toBe(g.derived.bombCooldown);
    for (let k = 0; k < 600; k++) g.step();
    expect(g.bomb.cooldown).toBe(g.derived.bombCooldown);
  });

  it('counts down from the first ball and auto-fires when it reaches 0 with a ball alive', () => {
    const g = bombGame();
    g.setWear(false);
    g.summon();
    const full = g.derived.bombCooldown;
    const steps = Math.round(full * 120);
    for (let k = 0; k < steps - 2; k++) g.step();
    expect(g.stats.bombsLaunched).toBe(0);
    expect(g.bomb.cooldown).toBeGreaterThan(0);
    for (let k = 0; k < 4 && g.stats.bombsLaunched === 0; k++) g.step();
    expect(g.stats.bombsLaunched).toBe(1);
  });

  it('a reload of a run whose first ball never launched starts full; a launched run keeps its remaining cooldown', () => {
    const g = bombGame();
    g.bomb.cooldown = 2;
    const a = new Game(all);
    applySave(a, parseSave(saveToJson(g, 0)).data!);
    expect(a.run.launched).toBe(false);
    expect(a.bomb.cooldown).toBe(a.derived.bombCooldown);

    g.summon();
    g.bomb.cooldown = 2;
    const b = new Game(all);
    applySave(b, parseSave(saveToJson(g, 0)).data!);
    expect(b.run.launched).toBe(true);
    expect(b.bomb.cooldown).toBe(2);
  });
});
