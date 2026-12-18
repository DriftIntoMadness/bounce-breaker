/**
 * Heavy skin names and flavour (writer; docs/specs/skins.md §6).
 * One entry per skin id in src/skins/heavy.ts: a name of at most 18 characters
 * (unique across all skins; no real brands, people or other games'
 * characters) and one short line of flavour.
 */
import type { SkinText } from '../../skins/types';

export const HEAVY_SKIN_TEXT: Readonly<Record<string, SkinText>> = {
  // Common
  'heavy.cannonball': { name: 'Dud Cannonball', flavour: 'Never fired. Still hits like it was.' },
  'heavy.rivets': { name: 'Rivet Rascal', flavour: 'Held together by pure stubbornness.' },
  'heavy.granite': { name: 'Rock Solid', flavour: 'Not a pebble. Not even close.' },
  'heavy.bowling': { name: 'Strike Force', flavour: 'Three holes, zero mercy.' },
  'heavy.manhole': { name: 'Cover Charge', flavour: 'Lifted from the street. You are welcome.' },
  'heavy.coal': { name: 'Lump of Coal', flavour: 'Bad news, delivered in a very dense lump.' },
  'heavy.grump': { name: 'Grumpy Iron', flavour: 'Frowns for a living. Pays well.' },
  'heavy.ton': { name: 'One Tonne', flavour: 'It says T. It means it.' },
  // Uncommon
  'heavy.damascus': { name: 'Folded Steel', flavour: 'A thousand folds. Not one wrinkle.' },
  'heavy.chainmail': { name: 'Chain Reaction', flavour: 'Every link is in on it.' },
  'heavy.knight': { name: 'Sir Clunk', flavour: 'Charges first, asks questions never.' },
  'heavy.vault': { name: 'Combo Lock', flavour: 'The code is "smash". Works every time.' },
  'heavy.mossy': { name: 'Moss Boss', flavour: 'Gathers no rolling. Gathers moss.' },
  // Rare
  'heavy.cogwork': { name: 'Cogwheel Crusher', flavour: 'Wound tight, ground fine.' },
  'heavy.golem': { name: 'Golem Heart', flavour: 'Stone cold. Eyes wide awake.' },
  'heavy.forge': { name: 'Molten Ingot', flavour: 'Still glowing. Mind your fingers.' },
  'heavy.moon': { name: 'Lunar Lump', flavour: 'A whole moon, minus the gravity jokes.' },
  // Epic
  'heavy.storm': { name: 'Stormforged Mass', flavour: 'Lightning struck it twice. It struck back harder.' },
  'heavy.horizon': { name: 'Gravity Well', flavour: 'Everything falls in. Nobody files a complaint.' },
  // Legendary
  'heavy.worldbreaker': { name: 'Worldbreaker', flavour: 'Fell from the sky. Landed on your picture.' },
};
