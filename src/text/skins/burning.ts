/**
 * Burning skin names and flavour (writer; docs/specs/skins.md §6).
 * One entry per skin id in src/skins/burning.ts: a name of at most 18 characters
 * (unique across all skins; no real brands, people or other games'
 * characters) and one short line of flavour.
 */
import type { SkinText } from '../../skins/types';

export const BURNING_SKIN_TEXT: Readonly<Record<string, SkinText>> = {};
