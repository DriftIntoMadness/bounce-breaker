/**
 * Drill box skins (content session for "drill"; docs/specs/skins.md §1).
 *
 * Put this class's 20 box skins here: 8 common, 5 uncommon, 4 rare, 2 epic,
 * 1 legendary. Each is a plain SkinDef with `cls: 'drill'`, `source: 'box'` and
 * an id 'drill.<slug>'. Keep the drill hue family and class mark (readability rule)
 * and climb the rarity ladder. Format, kinds and copyable examples:
 * src/skins/README.md and src/skins/examples.ts. Names and flavour text go in
 * src/text/skins/drill.ts. Check with `npm run skins:check -- drill` and look at
 * them in the skin lab (/bounce-breaker/skinlab.html?cls=drill).
 */
import type { SkinDef } from './types';

export const DRILL_SKINS: readonly SkinDef[] = [];
