import { describe, expect, it } from 'vitest';
import { DEFAULT_SKINS } from '../../skins/defaults';
import { EXAMPLE_SKINS } from '../../skins/examples';
import { LOD_PX } from '../../skins/catalog';
import { fakeFactory } from './fakeCanvas.test-util';
import { SkinSprites, StampCache } from './sprites';
import { WEAR_STAGES } from './wear';

const legendary = EXAMPLE_SKINS.find((s) => s.rarity === 'legendary')!;
const basic = DEFAULT_SKINS.find((s) => s.cls === 'basic')!;
const splitter = DEFAULT_SKINS.find((s) => s.cls === 'splitter')!;

describe('SkinSprites cache', () => {
  it('holds one body sprite per frame and wear stage, plus tiny body, glow and orbits', () => {
    const f = fakeFactory();
    const s = new SkinSprites(legendary, f.make);
    const frames = 3;
    expect(s.body.length).toBe(frames * WEAR_STAGES);
    expect(s.lodBody.length).toBe(WEAR_STAGES);
    expect(s.glow).not.toBeNull();
    expect(s.orbit.length).toBe(3);
    expect(f.counters.canvases).toBe(s.canvasCount);
  });

  it('builds only when the cell size changes, and reuses its canvases', () => {
    const f = fakeFactory();
    const s = new SkinSprites(legendary, f.make);
    const made = f.counters.canvases;
    s.setCell(20);
    s.setCell(20);
    expect(s.builds).toBe(1);
    const calls = f.counters.calls;
    s.setCell(20);
    expect(f.counters.calls).toBe(calls);
    s.setCell(40);
    expect(s.builds).toBe(2);
    expect(f.counters.canvases).toBe(made);
    expect(s.D).toBe(20);
  });

  it('switches to the tiny look under LOD_PX device px', () => {
    const s = new SkinSprites(legendary, fakeFactory().make);
    s.setCell(Math.floor((LOD_PX - 1) / 0.5));
    expect(s.lod).toBe(true);
    s.setCell(24);
    expect(s.lod).toBe(false);
  });

  it('classic Default bodies never use the tiny look and have no glow; only Splitter has minis', () => {
    const a = new SkinSprites(basic, fakeFactory().make);
    a.setCell(4);
    expect(a.lod).toBe(false);
    expect(a.glow).toBeNull();
    expect(a.mini.length).toBe(0);
    expect(new SkinSprites(splitter, fakeFactory().make).mini.length).toBe(WEAR_STAGES);
  });
});

describe('StampCache', () => {
  it('gives each (shape, colour, size) one stable index and re-renders the same list on a cell change', () => {
    const f = fakeFactory();
    const c = new StampCache(f.make);
    const a = c.get('star', '#fff', 0.3, 0.5);
    const b = c.get('heart', '#f00', 0.3, 0.5);
    expect(c.get('star', '#fff', 0.3, 0.5)).toBe(a);
    expect(b).not.toBe(a);
    c.setCell(20);
    const w = c.canvases[a]!.width;
    c.setCell(40);
    expect(c.size).toBe(2);
    expect(f.counters.canvases).toBe(2);
    expect(c.canvases[a]!.width).toBeGreaterThan(w);
  });
});
