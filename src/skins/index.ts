/**
 * Skin registry: every skin of the game by class and by id.
 * Order inside a class: Default, box skins (common → legendary, file order
 * inside a rarity), achievement skins. The artists' examples are separate
 * (EXAMPLE_SKINS): never in the game, never in a box.
 */
import { RARITIES } from '../config/balance';
import { ACHIEVEMENT_SKINS } from './achievements';
import { BASIC_SKINS } from './basic';
import { BOUNCY_SKINS } from './bouncy';
import { BURNING_SKINS } from './burning';
import { DEFAULT_SKINS } from './defaults';
import { DRILL_SKINS } from './drill';
import { EXAMPLE_SKINS } from './examples';
import { EXPLOSIVE_SKINS } from './explosive';
import { HEAVY_SKINS } from './heavy';
import { MIDAS_SKINS } from './midas';
import { SEEKER_SKINS } from './seeker';
import { SPLITTER_SKINS } from './splitter';
import { SKIN_CLASSES, type SkinClass, type SkinDef } from './types';

export { EXAMPLE_SKINS };

/** Box skins per class, as written in src/skins/<class>.ts. */
export const BOX_SKIN_FILES: Readonly<Record<SkinClass, readonly SkinDef[]>> = {
  basic: BASIC_SKINS,
  bouncy: BOUNCY_SKINS,
  burning: BURNING_SKINS,
  drill: DRILL_SKINS,
  splitter: SPLITTER_SKINS,
  seeker: SEEKER_SKINS,
  midas: MIDAS_SKINS,
  explosive: EXPLOSIVE_SKINS,
  heavy: HEAVY_SKINS,
};

const byRarity = (a: SkinDef, b: SkinDef): number => RARITIES.indexOf(a.rarity) - RARITIES.indexOf(b.rarity);

function classList(cls: SkinClass): readonly SkinDef[] {
  return [
    ...DEFAULT_SKINS.filter((s) => s.cls === cls),
    ...[...BOX_SKIN_FILES[cls]].sort(byRarity),
    ...ACHIEVEMENT_SKINS.filter((s) => s.cls === cls),
  ];
}

/** Game skins per class: Default, box skins, achievement skins. */
export const SKINS_BY_CLASS: Readonly<Record<SkinClass, readonly SkinDef[]>> = Object.fromEntries(SKIN_CLASSES.map((c) => [c, classList(c)])) as Record<SkinClass, readonly SkinDef[]>;

/** Every game skin (no examples). */
export const ALL_SKINS: readonly SkinDef[] = SKIN_CLASSES.flatMap((c) => SKINS_BY_CLASS[c]);

const BY_ID = new Map<string, SkinDef>();
for (const s of [...ALL_SKINS, ...EXAMPLE_SKINS]) if (!BY_ID.has(s.id)) BY_ID.set(s.id, s);

/** A skin by id (examples included); undefined when unknown (e.g. an id from a newer save). */
export function skinById(id: string): SkinDef | undefined {
  return BY_ID.get(id);
}

/** Game skins of a class (Default first). */
export function skinsOfClass(cls: SkinClass): readonly SkinDef[] {
  return SKINS_BY_CLASS[cls];
}

/** The Default skin of a class. */
export function defaultSkinOf(cls: SkinClass): SkinDef {
  return SKINS_BY_CLASS[cls][0]!;
}

/** Skins a box can give for a class (source 'box'). */
export function boxSkinsOf(cls: SkinClass): readonly SkinDef[] {
  return SKINS_BY_CLASS[cls].filter((s) => s.source === 'box');
}
