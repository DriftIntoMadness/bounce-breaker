/**
 * Bouncy skin names and flavour (writer; docs/specs/skins.md §6).
 * One entry per skin id in src/skins/bouncy.ts: a name of at most 18 characters
 * (unique across all skins; no real brands, people or other games'
 * characters) and one short line of flavour.
 */
import type { SkinText } from '../../skins/types';

export const BOUNCY_SKIN_TEXT: Readonly<Record<string, SkinText>> = {
  // Common
  'bouncy.tennis': { name: 'Courtside Fuzz', flavour: 'Fuzzy felt, perfect lob. Game, set, match.' },
  'bouncy.lime': { name: 'Lime Twist', flavour: 'One squeeze of lime, one zesty hit.' },
  'bouncy.frog': { name: 'Bug-Eye Frog', flavour: 'Ribbit! Spotted a wall, going in.' },
  'bouncy.watermelon': { name: 'Melon Rind', flavour: 'Stripy outside, juicy dreams inside.' },
  'bouncy.kiwi': { name: 'Kiwi Half', flavour: 'Fuzzy outside, seedy inside.' },
  'bouncy.clover': { name: 'Four-Leaf Charm', flavour: 'Four leaves for four lucky hits.' },
  'bouncy.turtle': { name: 'Hexshell', flavour: 'Slow and steady, shell first.' },
  'bouncy.playground': { name: 'Recess Rubber', flavour: 'Smells like summer and scraped knees.' },
  // Uncommon
  'bouncy.slime': { name: 'Gloop Drop', flavour: 'Sticky, shiny, and a little bit rude.' },
  'bouncy.trampoline': { name: 'Backyard Mat', flavour: 'Springs on every side. Up and away.' },
  'bouncy.jade': { name: 'Jade Marble', flavour: 'Cool, smooth and quietly lucky.' },
  'bouncy.lilypad': { name: 'Lily Pad Leap', flavour: 'The launch pad every frog wants.' },
  'bouncy.bamboo': { name: 'Bamboo Spring', flavour: 'Bends, never breaks, snaps right back.' },
  // Rare
  'bouncy.emerald': { name: 'Emerald Gleam', flavour: 'A glint sweeps past on every turn.' },
  'bouncy.sprout': { name: 'Waving Sprout', flavour: 'Two tiny leaves say hi to every pixel.' },
  'bouncy.superball': { name: 'Star Stripe', flavour: 'Comes back higher than it has any right to.' },
  'bouncy.circuit': { name: 'Blinkboard', flavour: 'Wired for fun. LEDs blink on every hit.' },
  // Epic
  'bouncy.aurora': { name: 'Northern Glow', flavour: 'Green ribbons of light, dancing in the dark.' },
  'bouncy.volt': { name: 'Live Wire', flavour: 'Crackles on every hit. Do not lick.' },
  // Legendary
  'bouncy.living-world': { name: 'Eden Orbit', flavour: 'A tiny jungle world, spinning through your picture.' },
};
