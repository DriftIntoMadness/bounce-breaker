/**
 * Achievement skins (piece 4; docs/specs/skins.md §4). At least one per
 * class. Each has `source: 'achievement'` and `achievement: '<achievement id>'`
 * (the id from the achievement list in src/config/skins.ts); its rarity is the
 * designer's call and its looks follow the ladder for that rarity. They never
 * come from boxes. Names and flavour go in src/text/skins/achievements.ts (not the per-class
 * files, which other work owns).
 */
import type { SkinDef } from './types';

export const ACHIEVEMENT_SKINS: readonly SkinDef[] = [];
