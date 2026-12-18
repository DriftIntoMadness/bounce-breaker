/**
 * Midas skin names and flavour (writer; docs/specs/skins.md §6).
 * One entry per skin id in src/skins/midas.ts: a name of at most 18 characters
 * (unique across all skins; no real brands, people or other games'
 * characters) and one short line of flavour.
 */
import type { SkinText } from '../../skins/types';

export const MIDAS_SKIN_TEXT: Readonly<Record<string, SkinText>> = {
  // Common
  'midas.coin-stack': { name: 'Gold Tower', flavour: 'Stacked high. Spends itself.' },
  'midas.bullion': { name: 'Vault Bar', flavour: 'Locked away for years. Now it bounces.' },
  'midas.tarnished': { name: 'Dusty Fortune', flavour: 'Old, worn, and still rich.' },
  'midas.money-bag': { name: 'Cash Sack', flavour: 'Heavy with coins. Tied up tight.' },
  'midas.lucky-die': { name: 'High Roller', flavour: 'Gilded dice. Lucky five.' },
  'midas.doubloon': { name: 'Buried Doubloon', flavour: 'Skull on the front. X marks the spot.' },
  'midas.bronze-medal': { name: 'Third Place', flavour: 'Bronze on the podium. Still pays.' },
  'midas.piggy': { name: 'Oink Bank', flavour: 'Full of coins. Please do not shake.' },
  // Uncommon
  'midas.crown-jewel': { name: 'Jewel Band', flavour: 'Ruby, sapphire, and a lot of attitude.' },
  'midas.lapis-band': { name: 'Lapis Lord', flavour: 'Gold and blue. Straight from a pharaoh.' },
  'midas.sun-medallion': { name: 'Sun Coin', flavour: 'Shines bright. Pays brighter.' },
  'midas.golden-apple': { name: 'Orchard Gold', flavour: 'Picked from a very rich tree.' },
  'midas.golden-key': { name: 'Skeleton Key', flavour: 'Opens every vault. Gem included.' },
  // Rare
  'midas.flip-coin': { name: 'Heads or Tails', flavour: 'Spin it. You win either way.' },
  'midas.hourglass': { name: 'Sands of Gold', flavour: 'Every grain is worth a coin.' },
  'midas.armillary': { name: 'Gilded Orrery', flavour: 'Rings turn. Riches orbit.' },
  'midas.trophy': { name: 'Grand Prize', flavour: 'First place. Shiny proof.' },
  // Epic
  'midas.dragon-hoard': { name: 'Wyrm Hoard', flavour: 'It sleeps on the pile. One eye open.' },
  'midas.jackpot': { name: 'Jackpot Reel', flavour: 'Star, gem, coin. Line them up.' },
  // Legendary
  'midas.kings-ransom': { name: "King's Ransom", flavour: 'Everything it touches turns to gold.' },
};
