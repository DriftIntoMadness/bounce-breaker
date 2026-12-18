/**
 * Names and flavour of the achievement skins (src/skins/achievements.ts),
 * by skin id. Kept apart from the per-class files so the achievement-skin
 * work never collides with the per-class box-skin work. Name ≤ 18 characters.
 */
import type { SkinText } from '../../skins/types';

export const ACHIEVEMENT_SKIN_TEXT: Readonly<Record<string, SkinText>> = {
  'basic.ach-first-cracks': { name: 'Hairline Hero', flavour: '1,000 pixels broken. Now the ball shows a few cracks.' },
  'bouncy.ach-boing': { name: 'Boing Boing Coil', flavour: '500 pixels of pure spring. Boing, boing, boing.' },
  'basic.ach-band-aid': { name: 'Not Today Patch', flavour: 'Lost your first run. Patched up and back for more.' },
  'burning.ach-ember': { name: 'Slow Burn Ember', flavour: 'Glows low, burns long. 1,000 pixels of patience.' },
  'bouncy.ach-champion': { name: 'Crowned Bouncer', flavour: 'The first boss fell. Wear the crown, catch the confetti.' },
  'drill.ach-deep-core': { name: 'Deep Core Bit', flavour: '1,000 pixels drilled. It just keeps on spinning.' },
  'splitter.ach-family-tree': { name: 'Family Seed Pod', flavour: '500 minis later, this pod is ready to pop.' },
  'seeker.ach-homing': { name: 'Homing Ping', flavour: '1,000 pixels found. The radar never misses.' },
  'drill.ach-wrecking': { name: 'Wrecking Crew Bit', flavour: '25,000 pixels down. Sparks fly wherever it goes.' },
  'midas.ach-nugget': { name: 'Gold Digger Nugget', flavour: '500 pixels broken by Midas. This lump caught a glint.' },
  'explosive.ach-dynamite': { name: 'Demolition Bundle', flavour: '500 bombs fired. Mind the fuse.' },
  'explosive.ach-supernova': { name: 'Supernova Core', flavour: '1,000 pixels blasted. The core runs red hot.' },
  'seeker.ach-bullseye': { name: 'Dead-Eye Rings', flavour: '5,000 crits. It never misses the middle.' },
  'heavy.ach-anvil': { name: 'Heavyweight Anvil', flavour: '100 Heavy balls summoned. Dust falls where it lands.' },
  'midas.ach-treasure': { name: "Collector's Gem", flavour: '12 boxes opened. One shiny gem to show for it.' },
  'splitter.ach-mitosis': { name: 'Big Family Cell', flavour: '2,500 minis and counting. This one is splitting again.' },
  'burning.ach-phoenix': { name: 'Wildfire Phoenix', flavour: '10,000 pixels burned. It rises from its own flames.' },
  'heavy.ach-titan': { name: 'Boss Hunter Titan', flavour: '10 bosses beaten. The ground shakes when it lands.' },
  'basic.ach-masterpiece': { name: 'Masterpiece', flavour: '100,000 pixels broken. Now it paints a little too.' },
};
