/**
 * Splitter skin names and flavour (writer; docs/specs/skins.md §6).
 * One entry per skin id in src/skins/splitter.ts: a name of at most 18 characters
 * (unique across all skins; no real brands, people or other games'
 * characters) and one short line of flavour.
 */
import type { SkinText } from '../../skins/types';

export const SPLITTER_SKIN_TEXT: Readonly<Record<string, SkinText>> = {
  // Common
  'splitter.plum': { name: 'Ripe Plum', flavour: 'Split it open. One pit, plenty of minis.' },
  'splitter.zipper': { name: 'Zip Pouch', flavour: 'Unzip it and out pour the minis.' },
  'splitter.harlequin': { name: 'Harlequin', flavour: 'Diamonds everywhere, one dark seam.' },
  'splitter.cracked-egg': { name: 'Crack-a-Ball', flavour: 'Hatching a whole flock of minis.' },
  'splitter.big-brain': { name: 'Big Brain', flavour: 'Two hemispheres, two good ideas.' },
  'splitter.beetle': { name: 'Scarab Split', flavour: 'The shell seam opens. Minis take flight.' },
  'splitter.jam-cookie': { name: 'Jam Sandwich', flavour: 'Twist it apart for the sweet part.' },
  'splitter.clam': { name: 'Clam Up', flavour: 'Shuts tight. Opens into many pearls.' },
  // Uncommon
  'splitter.geode': { name: 'Geode Break', flavour: 'Crack it open. Sparkles inside.' },
  'splitter.patchwork': { name: 'Patchwork Pal', flavour: 'Stitched together, coming apart on purpose.' },
  'splitter.domino': { name: 'Domino Duo', flavour: 'Two sides, one big knock-down.' },
  'splitter.stained-glass': { name: 'Shattered Glass', flavour: 'Pretty window. Prettier shards.' },
  'splitter.twins': { name: 'Back to Back', flavour: 'Twins who never agree on direction.' },
  // Rare
  'splitter.chomper': { name: 'Chomper', flavour: 'Chomp! Now there are crumbs everywhere.' },
  'splitter.butterfly': { name: 'Split Wings', flavour: 'One flutter, and the whole swarm takes off.' },
  'splitter.rune-stone': { name: 'Forked Rune', flavour: 'The glyph forks, glows, and so do you.' },
  'splitter.double-spin': { name: 'Double Spin', flavour: 'Two wheels, one ball, spinning opposite ways.' },
  // Epic
  'splitter.void-rift': { name: 'Void Rift', flavour: 'Reality tears. Minis spill out.' },
  'splitter.nebula': { name: 'Galaxy Swirl', flavour: 'Two bright arms spin off, one by one.' },
  // Legendary
  'splitter.twin-star': { name: 'Binary Star', flavour: 'One star, two halves, double the glory.' },
};
