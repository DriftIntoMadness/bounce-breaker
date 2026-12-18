// Phase 4 rules (LOGIC B): End run flag, between-runs screen hint, bomb rule (see bomb.test.ts too).
import { describe, expect, it } from 'vitest';
import { Game } from './game';
import { applySave, parseSave, saveToJson } from './save';
import { makeGame } from './testing';

function blockGame(tier = 1, hp = 1000): Game {
  const px: Array<[number, number]> = [];
  for (let r = 0; r < 19; r++) for (let c = 12; c < 20; c++) px.push([c, r]);
  const g = makeGame(20, 20, 3, 10, px, hp);
  g.setTier(tier);
  return g;
}

function reload(g: Game): Game {
  const json = saveToJson(g, 0);
  const h = blockGame(0);
  const p = parseSave(json);
  expect(p.status).toBe('ok');
  applySave(h, p.data!);
  return h;
}

describe('lastRun.endedByPlayer (phase 4 §1)', () => {
  it('End run sets it; an out-of-balls fail does not; it survives a save', () => {
    const g = blockGame(1);
    g.summon();
    g.endRunNow();
    expect(g.runPhase).toBe('summary');
    expect(g.lastRun!.endedByPlayer).toBe(true);
    expect(reload(g).lastRun!.endedByPlayer).toBe(true);

    const f = blockGame(1);
    f.run.freeLeft = 0;
    f.coins = 0;
    while (f.runPhase !== 'summary') f.step();
    expect(f.lastRun!.endedByPlayer).toBe(false);
    expect(reload(f).lastRun!.endedByPlayer).toBe(false);
  });

  it('a save made during a banner is never "ended by player"; missing in an old save = false', () => {
    const g = blockGame(1);
    g.run.freeLeft = 0;
    g.coins = 0;
    g.step();
    expect(g.runPhase).toBe('fail-banner');
    const o = JSON.parse(saveToJson(g, 0)) as { lastRun: { endedByPlayer?: boolean } };
    expect(o.lastRun.endedByPlayer).toBe(false);
    delete o.lastRun.endedByPlayer;
    const h = blockGame(0);
    applySave(h, parseSave(JSON.stringify(o)).data!);
    expect(h.lastRun!.endedByPlayer).toBe(false);
  });
});

describe('between-runs screen hint (phase 4 §1)', () => {
  it("defaults to 'summary'; 'tree' set by the UI survives a reload; a run end resets it", () => {
    const g = blockGame(1);
    expect(g.screen).toBe('summary');
    g.endRunNow();
    g.screen = 'tree';
    const h = reload(g);
    expect(h.runPhase).toBe('summary');
    expect(h.screen).toBe('tree');
    g.startRun();
    g.endRunNow();
    expect(g.screen).toBe('summary');
  });

  it("missing or unknown = 'summary'; saved as 'summary' while playing", () => {
    const g = blockGame(1);
    g.endRunNow();
    g.screen = 'tree';
    const o = JSON.parse(saveToJson(g, 0)) as { screen?: unknown };
    expect(o.screen).toBe('tree');
    o.screen = 'bogus';
    const h = blockGame(0);
    applySave(h, parseSave(JSON.stringify(o)).data!);
    expect(h.screen).toBe('summary');
    delete o.screen;
    applySave(h, parseSave(JSON.stringify(o)).data!);
    expect(h.screen).toBe('summary');
    g.screen = 'tree';
    g.startRun();
    expect((JSON.parse(saveToJson(g, 0)) as { screen: string }).screen).toBe('summary');
  });

  it('reset() sets it back to summary', () => {
    const g = blockGame(1);
    g.screen = 'tree';
    g.reset();
    expect(g.screen).toBe('summary');
  });
});
