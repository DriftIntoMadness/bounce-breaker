import { LEVELS } from '../config/balance';
import { LEVELS as PICTURE_DEFS } from '../levels';
import { loadPicture, type Picture } from './picture';

/**
 * Every level's picture in play order (LEVELS in balance.ts), looked up by id
 * from src/levels/ and validated. Throws a clear Error for an unknown id.
 */
export function loadLevelPictures(): Picture[] {
  return LEVELS.map((l) => {
    const def = PICTURE_DEFS.find((p) => p.id === l.id);
    if (!def) throw new Error(`Level picture "${l.id}" not found in src/levels/index.ts`);
    return loadPicture(def);
  });
}
