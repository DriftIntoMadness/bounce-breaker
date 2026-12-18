/**
 * Names and flavour of the Default skins and of the artists' reference
 * examples (src/skins/defaults.ts, src/skins/examples.ts). Writer may revise.
 */
import type { SkinText } from '../../skins/types';

export const DEFAULT_SKIN_TEXT: Readonly<Record<string, SkinText>> = {
  'basic.default': { name: 'Classic White', flavour: 'Where every run begins.' },
  'bouncy.default': { name: 'Classic Green', flavour: 'Springy, simple, green.' },
  'burning.default': { name: 'Classic Flame', flavour: 'Warm to the touch. Very warm.' },
  'drill.default': { name: 'Classic Steel', flavour: 'Plain steel, sharp purpose.' },
  'splitter.default': { name: 'Classic Split', flavour: 'One ball, many opinions.' },
  'seeker.default': { name: 'Classic Eye', flavour: 'It always knows where to look.' },
  'midas.default': { name: 'Classic Gold', flavour: 'Old gold, still shining.' },
  'explosive.default': { name: 'Classic Bomb', flavour: 'Lit and ready.' },
  'heavy.default': { name: 'Classic Iron', flavour: 'Heavy, dark and honest.' },
};

export const EXAMPLE_SKIN_TEXT: Readonly<Record<string, SkinText>> = {
  'basic.ex-common': { name: 'Chalk Dot', flavour: 'Example: a new pattern, plain trail.' },
  'basic.ex-uncommon': { name: 'Pearl Stripe', flavour: 'Example: finer detail, outline, styled trail.' },
  'basic.ex-rare': { name: 'Moon Blink', flavour: 'Example: animated body, sparkle trail, bounce burst.' },
  'basic.ex-epic': { name: 'Frost Glow', flavour: 'Example: glow, glowing trail, ambient snow.' },
  'basic.ex-legendary': { name: 'Starlight Crown', flavour: 'Example: orbits, rainbow trail, break burst, entrance.' },
};
