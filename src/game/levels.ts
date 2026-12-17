import { MAPS, TUTORIAL_MAP } from '../config/balance';
import { LEVELS as PICTURE_DEFS } from '../levels';
import { loadPicture, type Picture } from './picture';

/**
 * Every picture the game can play: the tutorial (TUTORIAL_MAP) and each id in
 * MAPS that exists in src/levels/index.ts (missing maps are skipped, spec
 * phase 2c "Map file missing"), validated. Order: tutorial first, then MAPS order.
 */
export function loadLevelPictures(): Picture[] {
  const out: Picture[] = [];
  for (const id of [TUTORIAL_MAP, ...MAPS]) {
    const def = PICTURE_DEFS.find((p) => p.id === id);
    if (def) out.push(loadPicture(def));
  }
  if (out.length === 0) throw new Error('No level pictures found in src/levels/index.ts');
  return out;
}
