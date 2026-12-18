/**
 * Burning skin names and flavour (writer; docs/specs/skins.md §6).
 * One entry per skin id in src/skins/burning.ts: a name of at most 18 characters
 * (unique across all skins; no real brands, people or other games'
 * characters) and one short line of flavour.
 */
import type { SkinText } from '../../skins/types';

export const BURNING_SKIN_TEXT: Readonly<Record<string, SkinText>> = {
  // Commons
  'burning.candle-wax': { name: 'Melty Candle', flavour: 'Drips down the sides. The flame never gets the hint.' },
  'burning.sunny-grin': { name: 'Sunny Grin', flavour: 'Cheerful face, hot head. Pixels start to worry.' },
  'burning.hotrod-decal': { name: 'Hot Rod Decal', flavour: 'Painted-on flames, so fast it set the real thing alight.' },
  'burning.honeycomb': { name: 'Honeycomb Heat', flavour: 'Sweet and sticky. One cell is already on fire.' },
  'burning.marigold': { name: 'Marigold', flavour: 'Ruffled petals, a flame for a heart.' },
  'burning.paper-lantern': { name: 'Paper Lantern', flavour: 'Glows from within. Please keep it away from the picture.' },
  'burning.knit-flame': { name: 'Cosy Knit', flavour: 'Hand-knitted warmth. A little too warm.' },
  'burning.citrus-slice': { name: 'Citrus Slice', flavour: 'Zesty, bright, and it leaves a burn mark.' },
  // Uncommons
  'burning.fire-opal': { name: 'Fire Opal', flavour: 'A gem with a flame trapped inside. It wants out.' },
  'burning.fox-kit': { name: 'Fox Kit', flavour: 'Tiny paws, bushy tail, hot on the trail.' },
  'burning.caution-stripe': { name: 'Hot Surface', flavour: 'The sign says do not touch. The pixels touched.' },
  'burning.lava-lamp': { name: 'Lava Lamp', flavour: 'Blobs rise, blobs sink, pixels burn.' },
  'burning.dragon-scale': { name: 'Dragon Scales', flavour: 'Shed by something big and hot. Still warm.' },
  // Rares
  'burning.flicker-wick': { name: 'Flicker Wick', flavour: 'A flame that dances on every bounce.' },
  'burning.sparkler': { name: 'Party Sparkler', flavour: 'Fizz, crackle, light up the picture.' },
  'burning.fire-pinwheel': { name: 'Fire Pinwheel', flavour: 'It spins, it sparks, and it sets things on fire.' },
  'burning.hearth-sprite': { name: 'Hearth Sprite', flavour: 'A cheeky little flame that loves to light things up.' },
  // Epics
  'burning.solar-flare': { name: 'Solar Flare', flavour: 'A tiny sun that boils over. Pixels melt on contact.' },
  'burning.bluecore-blaze': { name: 'Blue Core Blaze', flavour: 'Hotter than hot. Even the heart burns blue.' },
  // Legendary
  'burning.inferno-comet': { name: 'Inferno Comet', flavour: 'Falls out of a pillar of fire. The wisps follow.' },
};
