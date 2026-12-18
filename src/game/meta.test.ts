import { describe, expect, it } from 'vitest';
import { TUTORIAL_POINTS } from '../config/balance';
import { Game } from './game';
import { loadLevelPictures } from './levels';
import { beatenPictures, Meta, META_KEY, parseMeta, slotFacts, slotKey } from './meta';
import { MemorySaveStore, saveToJson } from './save';
import { newGameSkippingTutorial } from './slots';
import { nodeIndex } from './tree';

const DEF = { sound: true, shake: true, haptics: true };

describe('meta', () => {
  it('slot 1 keeps the old save key', () => {
    expect(slotKey(1)).toBe('bounce-breaker:save');
    expect(slotKey(2)).toBe('bounce-breaker:save:2');
    expect(slotKey(3)).toBe('bounce-breaker:save:3');
  });

  it('missing or broken meta is fresh', () => {
    expect(parseMeta(null, DEF).fresh).toBe(true);
    expect(parseMeta('{oops', DEF).fresh).toBe(true);
    const m = parseMeta(null, { sound: false, shake: true, haptics: true }).meta;
    expect(m.tutorialDone).toBe(false);
    expect(m.settings.sound).toBe(false);
    expect(m.unlockedClasses).toEqual(['basic']);
    expect(m.lastSlot).toBe(1);
  });

  it('keeps unknown fields and sections through a round trip', async () => {
    const store = new MemorySaveStore(META_KEY);
    await store.save(JSON.stringify({ v: 1, tutorialDone: true, skins: { v: 3, owned: ['a'] }, futureThing: 7 }));
    const { meta } = await Meta.load(store, DEF);
    expect(meta.getSection('skins')).toEqual({ v: 3, owned: ['a'] });
    meta.setSection('skins', { v: 3, owned: ['a', 'b'] });
    const again = parseMeta(await store.load(), DEF).meta;
    expect(again.skins).toEqual({ v: 3, owned: ['a', 'b'] });
    expect(again.futureThing).toBe(7);
    expect(again.tutorialDone).toBe(true);
    expect(() => meta.setSection('gallery', [])).toThrow();
  });

  it('a meta from a newer build is backed up and kept whole (skins survive a rollback)', async () => {
    const store = new MemorySaveStore(META_KEY);
    const raw = JSON.stringify({ v: 2, tutorialDone: true, gallery: ['p0'], skins: { owned: ['gold'] }, newV2Field: { x: 1 } });
    await store.save(raw);
    const { meta, fresh } = await Meta.load(store, DEF);
    expect(fresh).toBe(false);
    expect(store.items.get(`${META_KEY}-backup-v2`)).toBe(raw);
    expect(meta.data.v).toBe(2);
    expect(meta.tutorialDone).toBe(true);
    meta.save();
    const after = JSON.parse((await store.load())!);
    expect(after.skins).toEqual({ owned: ['gold'] });
    expect(after.newV2Field).toEqual({ x: 1 });
    expect(after.gallery).toEqual(['p0']);
    expect(after.v).toBe(2);
  });

  it('an unreadable meta is backed up before starting fresh', async () => {
    const store = new MemorySaveStore(META_KEY);
    await store.save('{broken');
    const { fresh } = await Meta.load(store, DEF);
    expect(fresh).toBe(true);
    expect(store.items.get(`${META_KEY}-corrupt`)).toBe('{broken');
    expect(parseMeta(null, DEF).backupSuffix).toBeNull();
    expect(parseMeta(JSON.stringify({ v: 1 }), DEF).backupSuffix).toBeNull();
  });

  it('cleans bad values', () => {
    const m = parseMeta(JSON.stringify({ v: 1, gallery: ['p1', 'p1', 3], unlockedClasses: ['heavy', 'nope', 'mini'], lastSlot: 9 }), DEF).meta;
    expect(m.gallery).toEqual(['p1']);
    expect(m.unlockedClasses).toEqual(['basic', 'heavy']);
    expect(m.lastSlot).toBe(1);
  });

  it('beaten pictures: heart after the tutorial, a map after its Tier 3', () => {
    expect(beatenPictures(0)).toEqual([]);
    expect(beatenPictures(1)).toEqual(['p0']);
    expect(beatenPictures(3)).toEqual(['p0']);
    expect(beatenPictures(4)).toEqual(['p0', 'p1']);
    expect(beatenPictures(7)).toEqual(['p0', 'p1', 'flower']);
    expect(beatenPictures(49)).toHaveLength(17);
    expect(beatenPictures(500)).toHaveLength(17);
  });

  it('noteSlot merges and notifies only on news', async () => {
    const { meta } = await Meta.load(new MemorySaveStore(META_KEY), DEF);
    let calls = 0;
    meta.onChange(() => calls++);
    expect(meta.noteSlot(4, ['basic', 'bouncy'])).toBe(true);
    expect(meta.tutorialDone).toBe(true);
    expect(meta.gallery).toEqual(['p0', 'p1']);
    expect(meta.unlockedClasses).toEqual(['basic', 'bouncy']);
    expect(meta.noteSlot(2, ['basic'])).toBe(false);
    expect(calls).toBe(1);
  });

  it('slot facts read a real save', () => {
    const game = new Game(loadLevelPictures());
    expect(slotFacts(null)).toBeNull();
    const tut = slotFacts(saveToJson(game, 0))!;
    expect(tut.tier).toBe(0);
    expect(tut.inRun).toBe(true);
    expect(tut.classes).toEqual(['basic']);
    game.setTier(10);
    game.tree[nodeIndex('heavyUnlock')] = 1;
    const facts = slotFacts(saveToJson(game, 0))!;
    expect(facts.tier).toBe(10);
    expect(facts.classes).toEqual(['basic', 'heavy']);
  });

  it('a new slot skips the tutorial: tier 1, tutorial points, tree screen, no run', () => {
    const game = new Game(loadLevelPictures());
    game.settings.sound = false;
    newGameSkippingTutorial(game);
    expect(game.tier).toBe(1);
    expect(game.skillPoints).toBe(TUTORIAL_POINTS);
    expect(game.runPhase).toBe('summary');
    expect(game.screen).toBe('tree');
    expect(game.settings.sound).toBe(false);
    const facts = slotFacts(saveToJson(game, 0))!;
    expect(facts.inRun).toBe(false);
    expect(facts.tier).toBe(1);
  });
});
