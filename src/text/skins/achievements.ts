/**
 * Names and flavour of the achievement skins (src/skins/achievements.ts),
 * by skin id. Kept apart from the per-class files so the achievement-skin
 * work never collides with the per-class box-skin work. Name ≤ 18 characters.
 */
import type { SkinText } from '../../skins/types';

export const ACHIEVEMENT_SKIN_TEXT: Readonly<Record<string, SkinText>> = {};
