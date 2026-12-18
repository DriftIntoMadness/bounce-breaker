/**
 * Bouncy box skins (content session for "bouncy"; docs/specs/skins.md §1).
 *
 * Put this class's 20 box skins here: 8 common, 5 uncommon, 4 rare, 2 epic,
 * 1 legendary. Each is a plain SkinDef with `cls: 'bouncy'`, `source: 'box'` and
 * an id 'bouncy.<slug>'. Keep the bouncy hue family and class mark (readability rule)
 * and climb the rarity ladder. Format, kinds and copyable examples:
 * src/skins/README.md and src/skins/examples.ts. Names and flavour text go in
 * src/text/skins/bouncy.ts. Check with `npm run skins:check -- bouncy` and look at
 * them in the skin lab (/bounce-breaker/skinlab.html?cls=bouncy).
 */
import type { SkinDef } from './types';

export const BOUNCY_SKINS: readonly SkinDef[] = [];
