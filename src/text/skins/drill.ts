/**
 * Drill skin names and flavour (writer; docs/specs/skins.md §6).
 * One entry per skin id in src/skins/drill.ts: a name of at most 18 characters
 * (unique across all skins; no real brands, people or other games'
 * characters) and one short line of flavour.
 */
import type { SkinText } from '../../skins/types';

export const DRILL_SKIN_TEXT: Readonly<Record<string, SkinText>> = {
  // Common
  'drill.rivets': { name: 'Rivet Plate', flavour: 'Six rivets and not one of them loose.' },
  'drill.titanium': { name: 'Heat Tint', flavour: 'Baked in the oven, dressed like a sunset.' },
  'drill.hex-bolt': { name: 'Hex Bolt', flavour: 'Hex appeal, torqued to the max.' },
  'drill.blueprint': { name: 'Blueprint', flavour: 'Measure twice. Bounce once.' },
  'drill.robo-pal': { name: 'Robot Pal', flavour: 'Friendly beeps. Firm handshake.' },
  'drill.meteor-iron': { name: 'Meteor Iron', flavour: 'Older than your oldest grudge.' },
  'drill.chrome': { name: 'Chrome Mirror', flavour: 'Shiny enough to check your hair in.' },
  'drill.auger': { name: 'Auger Twist', flavour: 'One twist and the floor gives up.' },
  // Uncommon
  'drill.tread-plate': { name: 'Tread Plate', flavour: 'Grippy enough to climb a wall.' },
  'drill.frost-steel': { name: 'Frost Steel', flavour: 'Cold-forged. Extra chilly on contact.' },
  'drill.headlamp': { name: "Miner's Helmet", flavour: 'Lamp on, head down, pixels out.' },
  'drill.circuit': { name: 'Etched Circuit', flavour: 'Zero chill, all signal.' },
  'drill.porthole': { name: 'Three-Jaw Chuck', flavour: 'Three jaws, one hungry hole.' },
  // Rare
  'drill.sawblade': { name: 'Buzz Saw', flavour: 'Zzzzip. And the wall is two walls.' },
  'drill.turbine': { name: 'Turbine', flavour: 'Spins up fast and blows the picture away.' },
  'drill.mole-bot': { name: 'Mole Bot', flavour: 'Blinks twice, then goes underground.' },
  'drill.clockwork': { name: 'Clockwork', flavour: 'Tick, tick, crunch. Right on schedule.' },
  // Epic
  'drill.plasma-bore': { name: 'Plasma Bore', flavour: 'Core lit, vents glowing. Walls beware.' },
  'drill.diamond-core': { name: 'Diamond Core', flavour: 'Hardest gem in the box. Shiniest too.' },
  // Legendary
  'drill.vortex-borer': { name: 'Vortex Borer', flavour: 'It does not dig the picture. It unwinds it.' },
};
