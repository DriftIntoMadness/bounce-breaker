/**
 * Achievement skins (piece 4; docs/specs/skins.md §4). At least one per
 * class. Each has `source: 'achievement'` and `achievement: '<achievement id>'`
 * (the id from the achievement list in src/config/skins.ts); its rarity is the
 * designer's call and its looks follow the ladder for that rarity. They never
 * come from boxes. Names and flavour go in src/text/skins/<class>.ts like any
 * other skin of that class.
 */
import type { SkinDef } from './types';

export const ACHIEVEMENT_SKINS: readonly SkinDef[] = [];
