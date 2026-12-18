/** All skin text (names + flavour) by skin id. */
import type { SkinText } from '../../skins/types';
import { ACHIEVEMENT_SKIN_TEXT } from './achievements';
import { BASIC_SKIN_TEXT } from './basic';
import { BOUNCY_SKIN_TEXT } from './bouncy';
import { BURNING_SKIN_TEXT } from './burning';
import { DEFAULT_SKIN_TEXT, EXAMPLE_SKIN_TEXT } from './defaults';
import { DRILL_SKIN_TEXT } from './drill';
import { EXPLOSIVE_SKIN_TEXT } from './explosive';
import { HEAVY_SKIN_TEXT } from './heavy';
import { MIDAS_SKIN_TEXT } from './midas';
import { SEEKER_SKIN_TEXT } from './seeker';
import { SPLITTER_SKIN_TEXT } from './splitter';

/** Text of every game skin (Defaults, box and achievement skins). */
export const SKIN_TEXT: Readonly<Record<string, SkinText>> = {
  ...DEFAULT_SKIN_TEXT,
  ...BASIC_SKIN_TEXT,
  ...BOUNCY_SKIN_TEXT,
  ...BURNING_SKIN_TEXT,
  ...DRILL_SKIN_TEXT,
  ...SPLITTER_SKIN_TEXT,
  ...SEEKER_SKIN_TEXT,
  ...MIDAS_SKIN_TEXT,
  ...EXPLOSIVE_SKIN_TEXT,
  ...HEAVY_SKIN_TEXT,
  ...ACHIEVEMENT_SKIN_TEXT,
};

export { EXAMPLE_SKIN_TEXT };

/** Name and flavour of a skin (examples included); undefined when not written yet. */
export function skinText(id: string): SkinText | undefined {
  return SKIN_TEXT[id] ?? EXAMPLE_SKIN_TEXT[id];
}
