import { describe, expect, it } from 'vitest';
import { CLS_BASIC, CLS_BOUNCY, CLS_EXPLOSIVE, CLS_HEAVY, CLS_SPLITTER } from '../../game/economy';
import { FL_REVEAL, FL_REVEAL_LEGENDARY, Flashes } from './flashes';
import { Shake } from './shake';
import {
  classRank,
  R_COMMON,
  R_EPIC,
  R_LEGENDARY,
  R_RARE,
  R_UNCOMMON,
  RANK_COLORS,
  REVEAL_LABEL_S,
  REVEAL_RINGS_PER_FRAME,
  revealAlpha,
  revealRate,
  revealScale,
  SpawnReveal,
} from './spawnReveal';

const CAP = 32;

function makeFx(): { head: number; cls: Uint8Array } {
  return { head: 0, cls: new Uint8Array(CAP) };
}
function push(fx: { head: number; cls: Uint8Array }, ...cls: number[]): void {
  for (const c of cls) fx.cls[fx.head++ % CAP] = c;
}

function setup(): { r: SpawnReveal; fx: ReturnType<typeof makeFx>; f: Flashes; sh: Shake } {
  const r = new SpawnReveal();
  const fx = makeFx();
  const f = new Flashes();
  const sh = new Shake();
  r.read(fx, CAP, 0, 5, 5, f, sh); // first read only syncs
  return { r, fx, f, sh };
}

describe('rarity table', () => {
  it('ranks the classes by their rarity and colours them as the spec says', () => {
    expect(classRank(CLS_BASIC)).toBe(R_COMMON);
    expect(classRank(CLS_BOUNCY)).toBe(R_UNCOMMON);
    expect(classRank(CLS_SPLITTER)).toBe(R_RARE);
    expect(classRank(CLS_EXPLOSIVE)).toBe(R_EPIC);
    expect(classRank(CLS_HEAVY)).toBe(R_LEGENDARY);
    expect(classRank(250)).toBe(R_COMMON);
    expect(RANK_COLORS.slice(1)).toEqual(['#4ade80', '#3b9cff', '#b05cff', '#ffc83d']);
  });
  it('the chime rises with rarity', () => {
    for (let r = R_UNCOMMON; r < R_LEGENDARY; r++) expect(revealRate(r + 1)).toBeGreaterThan(revealRate(r));
  });
});

describe('SpawnReveal', () => {
  it('does nothing for Basic balls (only the plain summon flash)', () => {
    const { r, fx, f, sh } = setup();
    push(fx, CLS_BASIC, CLS_BASIC);
    r.read(fx, CAP, 1, 5, 5, f, sh);
    expect(r.frameBest).toBe(R_COMMON);
    expect(f.count).toBe(0);
    expect(r.labelRank).toBe(-1);
    expect(r.counts[R_COMMON]).toBe(2);
  });

  it('uncommon: a ring in its colour, no label', () => {
    const { r, fx, f, sh } = setup();
    push(fx, CLS_BOUNCY);
    r.read(fx, CAP, 1, 5, 5, f, sh);
    expect(f.count).toBe(1);
    expect(f.kind[0]).toBe(FL_REVEAL);
    expect(r.labelRank).toBe(-1);
  });

  it('rare: ring + label; the label expires after its life', () => {
    const { r, fx, f, sh } = setup();
    push(fx, CLS_SPLITTER);
    r.read(fx, CAP, 1, 5, 5, f, sh);
    expect(r.labelRank).toBe(R_RARE);
    expect(f.kind[0]).toBe(FL_REVEAL + R_RARE - 1);
    r.read(fx, CAP, 1 + REVEAL_LABEL_S[R_RARE]! + 0.01, 5, 5, f, sh);
    expect(r.labelRank).toBe(-1);
    expect(r.frameBest).toBe(-1);
  });

  it('legendary: biggest ring, label and a shake kick', () => {
    const { r, fx, f, sh } = setup();
    push(fx, CLS_HEAVY);
    r.read(fx, CAP, 1, 5, 5, f, sh);
    expect(r.labelRank).toBe(R_LEGENDARY);
    expect(f.kind[0]).toBe(FL_REVEAL_LEGENDARY);
    expect(sh.amp).toBeGreaterThan(0);
    expect(r.kicks).toBe(1);
  });

  it('many at once: one label, the highest rarity wins; rings capped per frame', () => {
    const { r, fx, f, sh } = setup();
    push(fx, CLS_SPLITTER, CLS_HEAVY, CLS_BOUNCY, CLS_EXPLOSIVE, CLS_SPLITTER, CLS_BASIC);
    r.read(fx, CAP, 1, 5, 5, f, sh);
    expect(r.frameBest).toBe(R_LEGENDARY);
    expect(r.labelRank).toBe(R_LEGENDARY);
    expect(r.labels).toBe(1);
    expect(f.count).toBe(REVEAL_RINGS_PER_FRAME);
    expect(r.ringsSkipped).toBe(4 - REVEAL_RINGS_PER_FRAME);
    // A rare next frame does not cover the legendary label still showing.
    push(fx, CLS_SPLITTER);
    r.read(fx, CAP, 1.1, 5, 5, f, sh);
    expect(r.labelRank).toBe(R_LEGENDARY);
    expect(r.labels).toBe(1);
    // A new legendary restarts it.
    push(fx, CLS_HEAVY);
    r.read(fx, CAP, 1.2, 5, 5, f, sh);
    expect(r.labelBorn).toBe(1.2);
    expect(r.labels).toBe(2);
  });

  it('more spawns than the buffer holds: reads only the last capacity entries; a game reset only resyncs', () => {
    const { r, fx, f, sh } = setup();
    for (let i = 0; i < 100; i++) push(fx, CLS_BASIC);
    r.read(fx, CAP, 1, 5, 5, f, sh);
    expect(r.counts[R_COMMON]).toBe(CAP);
    fx.head = 0;
    push(fx, CLS_HEAVY);
    r.read(fx, CAP, 2, 5, 5, f, sh);
    expect(r.frameBest).toBe(-1);
  });

  it('label punch and fade', () => {
    expect(revealScale(0)).toBeGreaterThan(1.5);
    expect(revealScale(1)).toBe(1);
    expect(revealAlpha(0.1, 1)).toBe(1);
    expect(revealAlpha(0.85, 1)).toBeCloseTo(0.5);
    expect(revealAlpha(1, 1)).toBe(0);
  });
});
