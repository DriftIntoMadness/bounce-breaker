import { BREAK_FX_PER_FRAME } from './engine';
import { describe, expect, it } from 'vitest';
import { CLASS_COUNT, CLS_BASIC, CLS_HEAVY, CLS_MINI, CLS_SPLITTER } from '../../game/economy';
import { EXAMPLE_SKINS } from '../../skins/examples';
import type { SkinDef } from '../../skins/types';
import { BounceTracker } from '../fx/ballFx';
import { fakeFactory } from './fakeCanvas.test-util';
import { GameSkins, isRich, liteSkin, RICH_CAP, type SkinGameView } from './gameSkins';

const leg = EXAMPLE_SKINS.find((s) => s.rarity === 'legendary')!;
const common = EXAMPLE_SKINS.find((s) => s.rarity === 'common')!;
const splitterSkin: SkinDef = { ...leg, id: 'splitter.test', cls: 'splitter' };
const ctx = fakeFactory().make().getContext('2d')!;

const N = 8;
function view(classes: number[]): SkinGameView & { spawnFx: { head: number; cls: Uint8Array }; coinFx: { head: number; x: Float32Array; y: Float32Array } } {
  const f = (v: number): Float64Array => new Float64Array(N).fill(v);
  const cls = new Uint8Array(N);
  classes.forEach((c, i) => (cls[i] = c));
  const x = new Float64Array(N);
  classes.forEach((_, i) => (x[i] = 2 + i * 4));
  return {
    balls: { count: classes.length, cls, x, y: f(5), prevX: x, prevY: f(5), sx: f(1), sy: f(1), cos: f(1), sin: f(0), hp: new Float32Array(N).fill(10), speedMult: new Float32Array(N).fill(1) },
    classStats: { speed: new Float64Array(CLASS_COUNT).fill(9) },
    autoSpeed: 1,
    spawnFx: { head: 0, cls: new Uint8Array(32) },
    coinFx: { head: 0, x: new Float32Array(64), y: new Float32Array(64) },
    board: { startX: 10, startY: 10 },
  };
}

const maxHp = new Float64Array(CLASS_COUNT).fill(10);
const wear = (): number => 0;
const all = { minX: -100, minY: -100, maxX: 100, maxY: 100 };

function defsWith(pairs: Array<[number, SkinDef]>): (SkinDef | null)[] {
  const d: (SkinDef | null)[] = new Array<SkinDef | null>(CLASS_COUNT).fill(null);
  for (const [c, s] of pairs) d[c] = s;
  return d;
}

function skins(): GameSkins {
  return new GameSkins(80, 64, fakeFactory().make);
}

describe('GameSkins (renderer bridge)', () => {
  it('draws every class in its Default skin when nothing is equipped (smooth trails for all balls)', () => {
    const s = skins();
    expect(s.active).toBe(false); // before the first setSkins, the renderer draws everything
    s.setSkins(defsWith([]));
    expect(s.active).toBe(true);
    expect([...s.slotOf].every((v) => v >= 0)).toBe(true);
    expect(s.idOf.every((id) => id === 'default')).toBe(true);
    // The mini uses the Splitter's Default.
    expect(s.slotOf[CLS_MINI]).toBe(s.slotOf[CLS_SPLITTER]);
    expect(s.engine!.sprites[s.slotOf[CLS_BASIC]!]!.def.id).toBe('basic.default');
    const bt = new BounceTracker(N);
    s.frame(view([CLS_BASIC, CLS_HEAVY]), bt, maxHp, wear, 1, 1, 1 / 60, 20, all, 0, 0, 1000, 1000);
    expect(s.drawn).toBe(2);
  });

  it('draws equipped skins and the other classes in their Defaults; the mini follows the Splitter skin', () => {
    const s = skins();
    s.setSkins(defsWith([[CLS_BASIC, common]]));
    expect(s.slotOf[CLS_BASIC]).toBe(0);
    expect(s.engine!.sprites[s.slotOf[CLS_HEAVY]!]!.def.id).toBe('heavy.default');
    expect(s.idOf[CLS_HEAVY]).toBe('default');
    expect(s.idOf[CLS_BASIC]).toBe(common.id);
    const bt = new BounceTracker(N);
    s.frame(view([CLS_BASIC, CLS_HEAVY, CLS_BASIC, CLS_MINI]), bt, maxHp, wear, 1, 1, 1 / 60, 20, all, 0, 0, 1000, 1000);
    expect(s.drawn).toBe(4);
    s.drawTrails(ctx, 0, 0);
    s.drawBodies(ctx, 0, 0);
    s.drawEffects(ctx, 0, 0);

    s.setSkins(defsWith([[CLS_SPLITTER, splitterSkin], [CLS_MINI, splitterSkin]]));
    expect(s.engine!.sprites[s.slotOf[CLS_SPLITTER]!]!.def.id).toBe('splitter.test');
    expect(s.slotOf[CLS_MINI]).toBe(s.slotOf[CLS_SPLITTER]);
    s.frame(view([CLS_SPLITTER, CLS_MINI, CLS_MINI, CLS_BASIC]), bt, maxHp, wear, 1, 2, 1 / 60, 20, all, 0, 0, 1000, 1000);
    expect(s.drawn).toBe(4);
  });

  it('fires spawn entrances, bounce bursts and break effects for skinned balls only', () => {
    const s = skins();
    s.setSkins(defsWith([[CLS_BASIC, leg]]));
    const e = s.engine!;
    const v = view([CLS_BASIC, CLS_HEAVY]);
    const bt = new BounceTracker(N);
    s.frame(v, bt, maxHp, wear, 1, 1, 1 / 60, 20, all, 0, 0, 1000, 1000); // first frame syncs the read positions
    // Spawns: a Basic (legendary skin: entrance) and a Heavy (Default: none).
    v.spawnFx.cls[0] = CLS_BASIC;
    v.spawnFx.cls[1] = CLS_HEAVY;
    v.spawnFx.head = 2;
    // A break next to the Basic ball (x = 2, y = 5) and one far from it.
    v.coinFx.x[0] = 2.5;
    v.coinFx.y[0] = 5.5;
    v.coinFx.x[1] = 40;
    v.coinFx.y[1] = 40;
    v.coinFx.head = 2;
    // A bounce of ball 0 on this frame (time 2).
    bt.at[0] = 2;
    bt.axis[0] = 0;
    s.frame(v, bt, maxHp, wear, 1, 2, 1 / 60, 20, all, 0, 0, 1000, 1000);
    expect(e.stats.spawns).toBe(1);
    expect(e.stats.breaks).toBe(1);
    expect(e.stats.bounces).toBe(1);
    // Nothing new: no more events.
    s.frame(v, bt, maxHp, wear, 1, 3, 1 / 60, 20, all, 0, 0, 1000, 1000);
    expect(e.stats.spawns).toBe(1);
    expect(e.stats.breaks).toBe(1);
  });

  it('looks at no more than SKIN_BREAKS_PER_FRAME breaks per frame', () => {
    const s = skins();
    s.setSkins(defsWith([[CLS_BASIC, leg]]));
    const v = view([CLS_BASIC]);
    const bt = new BounceTracker(N);
    s.frame(v, bt, maxHp, wear, 1, 1, 1 / 60, 20, all, 0, 0, 1000, 1000);
    for (let k = 0; k < 64; k++) {
      v.coinFx.x[k] = 2;
      v.coinFx.y[k] = 5;
    }
    v.coinFx.head = 64;
    s.frame(v, bt, maxHp, wear, 1, 2, 1 / 60, 20, all, 0, 0, 1000, 1000);
    // 32 looked at; the engine starts at most BREAK_FX_PER_FRAME break effects per frame and skips the rest.
    expect(s.engine!.stats.breaks + s.engine!.stats.skipped).toBe(32);
    expect(s.engine!.stats.breaks).toBe(BREAK_FX_PER_FRAME);
  });
});

describe('GameSkins crowd level of detail', () => {
  it('gives the full look to at most RICH_CAP visible balls; the rest use the plain crowd version', () => {
    expect(isRich(leg)).toBe(true);
    expect(isRich(common)).toBe(false);
    const lite = liteSkin(leg);
    expect(lite.trail.kind).toBe('plain');
    expect(lite.effects).toBeUndefined();
    expect(lite.body.kind === 'pixels' && lite.body.glow).toBeFalsy();
    expect(lite.body.kind === 'pixels' && leg.body.kind === 'pixels' && lite.body.rows).toBe(leg.body.kind === 'pixels' && leg.body.rows);

    const s = new GameSkins(80, 400, fakeFactory().make);
    s.setSkins(defsWith([[CLS_BASIC, leg]]));
    const many = 300;
    const f = (v: number): Float64Array => new Float64Array(many).fill(v);
    const v: SkinGameView = {
      balls: { count: many, cls: new Uint8Array(many), x: f(5), y: f(5), prevX: f(5), prevY: f(5), sx: f(1), sy: f(1), cos: f(1), sin: f(0), hp: new Float32Array(many).fill(10), speedMult: new Float32Array(many).fill(1) },
      classStats: { speed: new Float64Array(CLASS_COUNT).fill(9) },
      autoSpeed: 1,
      spawnFx: { head: 0, cls: new Uint8Array(32) },
      coinFx: { head: 0, x: new Float32Array(64), y: new Float32Array(64) },
      board: { startX: 10, startY: 10 },
    };
    s.frame(v, new BounceTracker(many), maxHp, wear, 1, 1, 1 / 60, 20, all, 0, 0, 1000, 1000);
    expect(s.drawn).toBe(many);
    expect(s.crowded).toBe(many - RICH_CAP);
    // A cheap skin has no crowd version.
    s.setSkins(defsWith([[CLS_BASIC, common]]));
    s.frame(v, new BounceTracker(many), maxHp, wear, 1, 2, 1 / 60, 20, all, 0, 0, 1000, 1000);
    expect(s.crowded).toBe(0);
  });

  it('does not rebuild sprites while the cell keeps changing (zoom); rebuilds once it is stable', () => {
    const s = skins();
    s.setSkins(defsWith([[CLS_BASIC, leg], [CLS_HEAVY, { ...leg, id: 'heavy.test', cls: 'heavy' }]]));
    const bt = new BounceTracker(N);
    const v = view([CLS_BASIC, CLS_HEAVY]);
    let t = 1;
    s.frame(v, bt, maxHp, wear, 1, t, 1 / 60, 8, all, 0, 0, 1000, 1000);
    const e = s.engine!;
    const first = e.builds;
    expect(first).toBe(e.sprites.length + 1);
    // 60 frames of an easing zoom: the cell changes every frame.
    for (let i = 1; i <= 60; i++) {
      t += 1 / 60;
      s.frame(v, bt, maxHp, wear, 1, t, 1 / 60, 8 + i, all, 0, 0, 1000, 1000);
      s.drawTrails(ctx, 0, 0);
      s.drawBodies(ctx, 0, 0);
      s.drawEffects(ctx, 0, 0);
    }
    expect(e.builds - first).toBeLessThanOrEqual(2);
    // Stable at 68: every skin (one per frame, crowd copies with their full skin) and the stamps catch up.
    for (let i = 0; i < 20; i++) {
      t += 1 / 60;
      s.frame(v, bt, maxHp, wear, 1, t, 1 / 60, 68, all, 0, 0, 1000, 1000);
    }
    for (const sp of e.sprites) {
      expect(sp.cell).toBe(68);
      expect(sp.builds).toBeLessThanOrEqual(2);
    }
    expect(e.stamps.cell).toBe(68);
    expect(e.stamps.builds).toBe(2);
  });

  it('crowd copies share the body canvases of their full skin; a new skin set drops old stamps', () => {
    const f = fakeFactory();
    const s = new GameSkins(80, 64, f.make);
    s.setSkins(defsWith([[CLS_BASIC, leg]]));
    const e = s.engine!;
    // Slot 0 = the legendary; then the other classes' Defaults; the crowd copy comes last.
    const full = e.sprites[0]!;
    const lite = e.sprites[e.sprites.length - 1]!;
    expect(lite.def.id).toBe(`${leg.id}#lite`);
    expect(lite!.shared).toBe(true);
    expect(lite!.body).toBe(full!.body);
    expect(lite!.lodBody).toBe(full!.lodBody);
    s.frame(view([CLS_BASIC]), new BounceTracker(N), maxHp, wear, 1, 1, 1 / 60, 20, all, 0, 0, 1000, 1000);
    expect(full!.builds).toBe(1);
    expect(lite!.bodyHalf).toBe(full!.bodyHalf);
    const legStamps = e.stamps.size;
    expect(legStamps).toBeGreaterThan(0);
    s.setSkins(defsWith([[CLS_BASIC, common]]));
    s.setSkins(defsWith([[CLS_BASIC, leg]]));
    expect(e.stamps.size).toBe(legStamps);
  });
});
