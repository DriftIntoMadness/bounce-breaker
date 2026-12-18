/**
 * Burning box skins (content session for "burning"; docs/specs/skins.md §1).
 *
 * Put this class's 20 box skins here: 8 common, 5 uncommon, 4 rare, 2 epic,
 * 1 legendary. Each is a plain SkinDef with `cls: 'burning'`, `source: 'box'` and
 * an id 'burning.<slug>'. Keep the burning hue family and class mark (readability rule)
 * and climb the rarity ladder. Format, kinds and copyable examples:
 * src/skins/README.md and src/skins/examples.ts. Names and flavour text go in
 * src/text/skins/burning.ts. Check with `npm run skins:check -- burning` and look at
 * them in the skin lab (/bounce-breaker/skinlab.html?cls=burning).
 */
import type { SkinDef } from './types';

export const BURNING_SKINS: readonly SkinDef[] = [];
