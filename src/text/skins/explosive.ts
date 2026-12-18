/**
 * Explosive skin names and flavour (writer; docs/specs/skins.md §6).
 * One entry per skin id in src/skins/explosive.ts: a name of at most 18 characters
 * (unique across all skins; no real brands, people or other games'
 * characters) and one short line of flavour.
 */
import type { SkinText } from '../../skins/types';

export const EXPLOSIVE_SKIN_TEXT: Readonly<Record<string, SkinText>> = {
  'explosive.cherry-bomb': { name: 'Cherry Bomb', flavour: 'Sweet on the outside. Sour for the pixels.' },
  'explosive.sea-mine': { name: 'Drifting Sea Mine', flavour: 'Spiky, salty, and not for touching.' },
  'explosive.powder-keg': { name: 'Powder Keg', flavour: 'Smells like smoke and bad decisions.' },
  'explosive.ladybug': { name: 'Lucky Ladybug', flavour: 'Landed on your box. Brought a bang.' },
  'explosive.firecracker': { name: 'Firecracker', flavour: 'Tiny wrap, loud opinions.' },
  'explosive.pineapple': { name: 'Pineapple Grenade', flavour: 'Fruit salad for walls. The pin is out.' },
  'explosive.lava-rock': { name: 'Cracked Basalt', flavour: 'Cold outside, furious inside.' },
  'explosive.cannonball': { name: 'Broadside Ball', flavour: 'Fired once, bounces forever.' },
  'explosive.hazard': { name: 'Hazard Stripes', flavour: 'Warning signs are only suggestions.' },
  'explosive.detonator': { name: 'Big Red Button', flavour: 'Do not press. Everyone presses.' },
  'explosive.chili-bomb': { name: 'Ghost Chili Bomb', flavour: 'Mild? No. Medium? Also no.' },
  'explosive.nitro-flask': { name: 'Nitro Flask', flavour: 'Shake well. Actually, do not.' },
  'explosive.firework-shell': { name: 'Festival Shell', flavour: 'Built for a finale. Used on boxes.' },
  'explosive.countdown': { name: 'Three Two One', flavour: 'The count always ends somewhere loud.' },
  'explosive.sparkler': { name: 'Fizzing Fuse', flavour: 'The spark cannot sit still.' },
  'explosive.siren': { name: 'Panic Siren', flavour: 'Flashing light, flashing pixels.' },
  'explosive.pinwheel': { name: 'Spinwheel Burst', flavour: 'Spins up, lets go, lights the sky.' },
  'explosive.doom-skull': { name: 'Skull Cracker', flavour: 'It grins because you are in range.' },
  'explosive.reactor': { name: 'Meltdown Core', flavour: 'Rings pulse faster as things go wrong.' },
  'explosive.cataclysm': { name: 'The Last Cataclysm', flavour: 'Three little bombs orbit. Something bigger is coming.' },
};
