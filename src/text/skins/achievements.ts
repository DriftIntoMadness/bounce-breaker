/**
 * Names and flavour of the achievement skins (src/skins/achievements.ts),
 * by skin id. Kept apart from the per-class files so the achievement-skin
 * work never collides with the per-class box-skin work. Name ≤ 18 characters.
 * Trophy names are short and bold; the flavour never repeats the requirement
 * (the collection already shows the achievement and its progress).
 */
import type { SkinText } from '../../skins/types';

export const ACHIEVEMENT_SKIN_TEXT: Readonly<Record<string, SkinText>> = {
  'basic.ach-first-cracks': { name: 'Kintsugi', flavour: 'Every crack mended with gold. Broken never looked so good.' },
  'bouncy.ach-boing': { name: 'Boing', flavour: 'Squash it, stretch it, let it go. Boing.' },
  'basic.ach-band-aid': { name: 'Comeback', flavour: 'Knocked down once. Patched up and grinning.' },
  'burning.ach-ember': { name: 'Smolder', flavour: 'No hurry. It burns slow and it burns long.' },
  'bouncy.ach-champion': { name: 'Champion', flavour: 'A crown nobody hands out. It was won.' },
  'drill.ach-deep-core': { name: 'Corebreaker', flavour: 'Spins all the way down and never looks back.' },
  'splitter.ach-family-tree': { name: 'Seedling', flavour: 'One little pod, a whole family waiting inside.' },
  'seeker.ach-homing': { name: 'Sonar', flavour: 'Ping. Ping. Ping. Found you.' },
  'drill.ach-wrecking': { name: 'Sparkstorm', flavour: 'Stand back. Sparks fly wherever it goes.' },
  'midas.ach-nugget': { name: 'Nugget', flavour: 'A lump of luck that never stops glinting.' },
  'explosive.ach-dynamite': { name: 'Dynamite', flavour: 'Light the fuse, then run.' },
  'explosive.ach-supernova': { name: 'Supernova', flavour: "A star's last word, and it is a loud one." },
  'seeker.ach-bullseye': { name: 'Lock-On', flavour: 'The brackets close. Then it is over.' },
  'heavy.ach-anvil': { name: 'Anvil', flavour: 'Struck a thousand times and still ringing.' },
  'midas.ach-treasure': { name: 'Treasure', flavour: 'One sapphire set in gold. Finders keepers.' },
  'splitter.ach-mitosis': { name: 'Mitosis', flavour: 'One cell, two cells, soon a whole crowd.' },
  'burning.ach-phoenix': { name: 'Phoenix', flavour: 'It burns out, then it rises again.' },
  'heavy.ach-titan': { name: 'Titan', flavour: 'Walks like a mountain. The rune keeps burning.' },
  'basic.ach-masterpiece': { name: 'Masterpiece', flavour: 'The whole picture, broken into one last work of art.' },
};
