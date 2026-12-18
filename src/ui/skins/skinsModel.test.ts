import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, DEFAULT_SKIN_ID, SKIN_CLASSES } from '../../config/skins';
import { AchievementTracker, ACHIEVEMENT_RING } from '../../game/achievements';
import { CLASS_COUNT, CLS_BASIC, CLS_MINI, CLS_SPLITTER } from '../../game/economy';
import { Game } from '../../game/game';
import { loadLevelPictures } from '../../game/levels';
import { saveToJson } from '../../game/save';
import { SkinAccount } from '../../game/skinAccount';
import { C_PIXELS } from '../../game/skinCounters';
import { EXAMPLE_SKINS } from '../../skins/examples';
import { makeSkinCatalog, type SkinCatalogEntry } from '../../game/skinState';
import { BOX_SKINS_PER_CLASS, RARITIES } from '../../config/skins';
import {
  applySkinParams,
  boxOutcome,
  canOpenBox,
  catalogEntries,
  CheckTimer,
  collectionGrid,
  gridCount,
  oddsLine,
  oldSlotStats,
  parseSkinParams,
  pityLine,
  registryCatalog,
  renderDefs,
  skinName,
  ToastQueue,
  totalCount,
} from './skinsModel';

const exIds = EXAMPLE_SKINS.map((s) => s.id);

function account(examples = true): SkinAccount {
  return new SkinAccount(registryCatalog(examples), () => true, 7);
}

/** Only the 5 example skins (as Basic box skins), none of the real content. */
function examplesOnly(): SkinAccount {
  return new SkinAccount(makeSkinCatalog(catalogEntries(true, [])), () => true, 7);
}

describe('catalogue', () => {
  it('has no example skins unless asked; with them, the 5 examples are Basic box skins', () => {
    expect(catalogEntries(false).some((e) => exIds.includes(e.id))).toBe(false);
    const ex = catalogEntries(true).filter((e) => exIds.includes(e.id));
    expect(ex).toHaveLength(5);
    expect(ex.every((e) => e.cls === 'basic' && e.source === 'box')).toBe(true);
    const cat = registryCatalog(true);
    expect(cat.boxSkins('basic', 'legendary')).toContain('basic.ex-legendary');
    expect(cat.skinClass('basic.ex-rare')).toBe('basic');
    expect(registryCatalog(false).skinClass('basic.ex-rare')).toBeNull();
  });

  it('the tutorial box gives the Basic uncommon example when only the examples are in', () => {
    const acc = examplesOnly();
    acc.grantTutorialBox();
    const r = acc.openBox(1)!;
    expect(r.skinId).toBe('basic.ex-uncommon');
    expect(acc.skins.owned.has('basic.ex-uncommon')).toBe(true);
  });
});

describe('oldSlotStats', () => {
  it('reads tier and lifetime stats from a real save; null for missing or broken saves', () => {
    const g = new Game(loadLevelPictures());
    g.tier = 13;
    g.stats.pixelsBroken = 30_000;
    g.stats.runsFailed = 2;
    g.stats.bombsLaunched = 5;
    const s = oldSlotStats(saveToJson(g, 0))!;
    expect(s).toEqual({ tier: 13, pixelsBroken: 30_000, bombsLaunched: 5, runsFailed: 2 });
    expect(oldSlotStats(null)).toBeNull();
    expect(oldSlotStats('{nope')).toBeNull();
  });
});

describe('debug params', () => {
  it('parses boxes / allskins / equip / exskins', () => {
    expect(parseSkinParams('')).toEqual({ boxes: null, allSkins: false, equip: [], examples: false });
    expect(parseSkinParams('?boxes=3&allskins=1&exskins=1')).toEqual({ boxes: 3, allSkins: true, equip: [], examples: true });
    expect(parseSkinParams('?equip=heavy.a, drill.b,').equip).toEqual(['heavy.a', 'drill.b']);
    // Equipping an example turns the examples on.
    expect(parseSkinParams('?equip=basic.ex-legendary').examples).toBe(true);
    expect(parseSkinParams('?boxes=-1').boxes).toBeNull();
    expect(parseSkinParams('?boxes=abc').boxes).toBeNull();
  });

  it('applies them: boxes set (same after a reload), everything owned, a skin equipped', () => {
    const acc = account(true);
    const entries = catalogEntries(true);
    expect(applySkinParams(acc, parseSkinParams('?boxes=4'), entries)).toBe(true);
    expect(acc.boxes).toBe(4);
    expect(applySkinParams(acc, parseSkinParams('?boxes=4'), entries)).toBe(false);
    applySkinParams(acc, parseSkinParams('?allskins=1'), entries);
    for (const e of entries) expect(acc.skins.owned.has(e.id)).toBe(true);
    applySkinParams(acc, parseSkinParams('?equip=basic.ex-legendary'), entries);
    expect(acc.skins.equipped.basic).toBe('basic.ex-legendary');
    applySkinParams(acc, parseSkinParams('?equip=basic.default'), entries);
    expect(acc.skins.equipped.basic).toBe(DEFAULT_SKIN_ID);
    // A comma list equips several classes at once.
    applySkinParams(acc, parseSkinParams('?equip=basic.ex-legendary,basic.default'), entries);
    expect(acc.skins.equipped.basic).toBe(DEFAULT_SKIN_ID);
    // An unknown id changes nothing.
    expect(applySkinParams(acc, parseSkinParams('?equip=basic.nope'), entries)).toBe(false);
  });
});

describe('CheckTimer', () => {
  it('is due every 0.5 game seconds and restarts when game time goes back', () => {
    const t = new CheckTimer(0.5);
    expect(t.due(0)).toBe(true);
    expect(t.due(0.4)).toBe(false);
    expect(t.due(0.5)).toBe(true);
    expect(t.due(0.9)).toBe(false);
    expect(t.due(1.01)).toBe(true);
    // A new run: game time starts again.
    expect(t.due(0.1)).toBe(false);
    expect(t.due(0.6)).toBe(true);
  });
});

describe('ToastQueue', () => {
  it('queues unlocks in order from the ring buffer, at most the ring size between polls', () => {
    const tr = new AchievementTracker();
    const q = new ToastQueue();
    q.sync(tr);
    tr.counters[C_PIXELS] = 25_000; // pixels_1k and pixels_25k
    tr.check(() => {});
    q.poll(tr);
    expect(q.size).toBe(2);
    const a = q.next();
    const b = q.next();
    expect(ACHIEVEMENTS[a]!.id).toBe('pixels_1k');
    expect(ACHIEVEMENTS[b]!.id).toBe('pixels_25k');
    expect(q.next()).toBe(-1);
    // Many unlocks at once: only the last ACHIEVEMENT_RING are still in the ring.
    tr.counters.fill(1e9);
    const n = tr.check(() => {});
    q.poll(tr);
    expect(n).toBeGreaterThan(ACHIEVEMENT_RING);
    expect(q.size).toBe(ACHIEVEMENT_RING);
  });
});

describe('renderDefs', () => {
  it('null (Default) per game class; a skinned Splitter also skins the mini', () => {
    const acc = account(true);
    expect(renderDefs(acc.skins.equipped).every((d) => d === null)).toBe(true);
    expect(renderDefs(acc.skins.equipped)).toHaveLength(CLASS_COUNT);
    acc.skins.owned.add('basic.ex-epic');
    acc.equip('basic', 'basic.ex-epic');
    const d = renderDefs(acc.skins.equipped);
    expect(d[CLS_BASIC]!.id).toBe('basic.ex-epic');
    expect(d[CLS_SPLITTER]).toBeNull();
    expect(d[CLS_MINI]).toBeNull();
  });
});

describe('collection grid', () => {
  it('lists Default, box skins, then the class achievement skins, with owned / equipped', () => {
    const acc = account(true);
    const items = collectionGrid(acc, 'basic', true);
    expect(items[0]!.kind).toBe('default');
    expect(items[0]!.owned).toBe(true);
    expect(items[0]!.equipped).toBe(true);
    expect(items.filter((i) => i.kind === 'box').map((i) => i.id)).toEqual(expect.arrayContaining(exIds));
    const ach = items.filter((i) => i.kind === 'achievement');
    expect(ach.map((i) => ACHIEVEMENTS[i.ach]!.id)).toEqual(['pixels_1k', 'first_fail', 'pixels_100k']);
    expect(gridCount(items)).toEqual({ owned: 1, total: items.length });
    acc.skins.owned.add('basic.ex-rare');
    acc.equip('basic', 'basic.ex-rare');
    const again = collectionGrid(acc, 'basic', true);
    expect(again.find((i) => i.id === 'basic.ex-rare')!.equipped).toBe(true);
    expect(again[0]!.equipped).toBe(false);
    expect(gridCount(again).owned).toBe(2);
  });

  it('every class has its Default and at least one achievement skin; the total adds the classes up', () => {
    const acc = account(false);
    let total = 0;
    for (const c of SKIN_CLASSES) {
      const items = collectionGrid(acc, c, false);
      expect(items[0]!.id).toBe(DEFAULT_SKIN_ID);
      expect(items.some((i) => i.kind === 'achievement')).toBe(true);
      total += items.length;
    }
    expect(totalCount(acc, false)).toEqual({ owned: SKIN_CLASSES.length, total });
  });
});

describe('text helpers', () => {
  it('odds and pity lines come from the config', () => {
    expect(oddsLine()).toBe('Common 50% · Uncommon 28% · Rare 14% · Epic 6% · Legendary 2%');
    expect(pityLine()).toBe('Rare+ at least every 4 boxes, Epic+ every 8, Legendary every 12.');
  });
  it('a skin without written text gets a name from its id', () => {
    expect(skinName('basic.moon-blink', undefined)).toBe('Moon Blink');
    expect(skinName('heavy.ach-titan', undefined)).toBe('Titan');
    expect(skinName('basic.x', 'Given')).toBe('Given');
  });
});

describe('box guard (never waste a box while content is landing)', () => {
  it('no Basic box skins in the catalogue: the tutorial box and rolled boxes wait', () => {
    const acc = new SkinAccount(makeSkinCatalog([]), () => false, 1);
    acc.grantTutorialBox();
    expect(boxOutcome(acc)).toBe('wait');
    expect(canOpenBox(acc)).toBe(false);
    acc.skins.tutorialBoxPending = false;
    expect(boxOutcome(acc)).toBe('wait');
    expect(acc.boxes).toBe(1);
  });

  it('with only the examples: a skin can come out until all 5 are owned, then it waits (Basic has fewer than 20)', () => {
    const acc = examplesOnly();
    acc.grantTutorialBox();
    expect(boxOutcome(acc)).toBe('skin');
    expect(canOpenBox(acc)).toBe(true);
    for (const id of exIds) acc.skins.owned.add(id);
    expect(boxOutcome(acc)).toBe('wait');
    expect(canOpenBox(acc)).toBe(false);
  });

  it('a skin of any unlocked class is enough; locked classes do not count', () => {
    const entries: SkinCatalogEntry[] = [{ id: 'bouncy.a', cls: 'bouncy', rarity: 'common', source: 'box' }];
    let bouncy = false;
    const acc = new SkinAccount(makeSkinCatalog(entries), (c) => c === 'bouncy' && bouncy, 1);
    acc.addBoxes(1);
    expect(boxOutcome(acc)).toBe('wait');
    bouncy = true;
    expect(boxOutcome(acc)).toBe('skin');
  });

  it('everything owned with every unlocked class complete (20): skill points (D2.7) and the box opens', () => {
    const entries: SkinCatalogEntry[] = [];
    for (const r of RARITIES) for (let k = 0; k < BOX_SKINS_PER_CLASS[r]; k++) entries.push({ id: `basic.${r}-${k}`, cls: 'basic', rarity: r, source: 'box' });
    const acc = new SkinAccount(makeSkinCatalog(entries), () => false, 1);
    for (const e of entries) acc.skins.owned.add(e.id);
    acc.addBoxes(1);
    expect(boxOutcome(acc)).toBe('points');
    expect(canOpenBox(acc)).toBe(true);
    expect(acc.openBox(5)!.points).toBeGreaterThan(0);
    expect(canOpenBox(acc)).toBe(false); // no box left
  });
});
