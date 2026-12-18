/**
 * Basic skin names and flavour (writer; docs/specs/skins.md §6).
 * One entry per skin id in src/skins/basic.ts: a name of at most 18 characters
 * (unique across all skins; no real brands, people or other games'
 * characters) and one short line of flavour.
 */
import type { SkinText } from '../../skins/types';

export const BASIC_SKIN_TEXT: Readonly<Record<string, SkinText>> = {
  'basic.baseball': { name: 'Backyard Fastball', flavour: 'Thrown hard, stitched tight, never goes foul.' },
  'basic.golf': { name: 'Dimple Drive', flavour: 'Hit the picture, not the fairway.' },
  'basic.onigiri': { name: 'Rice Ball Rumble', flavour: 'Packed lunch, unpacked pictures.' },
  'basic.snowball': { name: 'Snowball Fight', flavour: 'Lumpy, cold, and aimed right at the art.' },
  'basic.eggshell': { name: 'Speckled Egg', flavour: 'Cracks pictures instead of itself. Mostly.' },
  'basic.smiley': { name: 'Grin and Bounce', flavour: 'Smiles through every single hit.' },
  'basic.peppermint': { name: 'Peppermint Spin', flavour: 'Sweet to look at, rude to pixels.' },
  'basic.sprinkles': { name: 'Sprinkle Party', flavour: 'Frosted white, topped with chaos.' },
  'basic.soccer': { name: 'Kickabout Panels', flavour: 'Black pentagon, white panels, zero offside calls.' },
  'basic.porcelain': { name: 'Blue Willow Ball', flavour: 'Fine china. Handle with care, or do not.' },
  'basic.cloud': { name: 'Cumulus Bump', flavour: 'Soft as a cloud, and it still breaks things.' },
  'basic.notebook': { name: 'Margin Scribble', flavour: 'Doodled in class, now top of the grade.' },
  'basic.marshmallow': { name: 'Toasty Puff', flavour: 'Squishy middle, golden edge, no regrets.' },
  'basic.disco': { name: 'Mirror Ball Mayhem', flavour: 'Every bounce is a dance move.' },
  'basic.snowglobe': { name: 'Winter in a Jar', flavour: 'Shake it up. The pixels will fall.' },
  'basic.yarn': { name: 'Loose Thread', flavour: 'One tug away from chaos.' },
  'basic.clock': { name: 'Tick Tock Bounce', flavour: 'Right on time for every break.' },
  'basic.ghost': { name: 'Friendly Haunt', flavour: 'Boo! It only haunts pictures.' },
  'basic.dandelion': { name: 'Wishing Puff', flavour: 'Blow once and a whole picture drifts away.' },
  'basic.seraph': { name: 'Halo Wings', flavour: 'Descends in light. Leaves nothing standing.' },
};
