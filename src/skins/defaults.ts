/**
 * The Default skin of every class: today's look (src/ui/fx/ballLooks.ts),
 * re-expressed as a skin so the game draws every ball through one path.
 * Always owned, not counted in a class's 20 box skins. Read straight from
 * BALL_LOOKS, so the Defaults can never drift from it.
 */
import { BALL_CLASSES } from '../config/balance';
import { BALL_LOOKS } from '../ui/fx/ballLooks';
import { classId } from './body';
import { SKIN_CLASSES, type SkinClass, type SkinDef } from './types';

/** Midas's white sparkle hopping round the rim (renderer.ts SPARKLE). */
const MIDAS_SPARKLE = '#ffffff';

function defaultSkin(cls: SkinClass): SkinDef {
  const lk = BALL_LOOKS[classId(cls)]!;
  const mini = BALL_LOOKS[BALL_CLASSES.findIndex((c) => c.key === 'mini')] ?? lk;
  return {
    id: `${cls}.default`,
    cls,
    rarity: 'common',
    source: 'default',
    body: {
      kind: 'classic',
      fill: lk.fill,
      rim: lk.rim,
      accent: lk.accent,
      detail: lk.detail,
      ...(cls === 'midas' ? { sparkle: MIDAS_SPARKLE } : {}),
      ...(cls === 'splitter' ? { mini: { fill: mini.fill, trail: mini.trail, trailCore: mini.trailCore, ...(mini.rim !== null ? { rim: mini.rim } : {}) } } : {}),
    },
    trail: { kind: 'plain', colors: [lk.trail, lk.trailCore], width: 0.9 },
  };
}

/** Default skins in SKIN_CLASSES order. */
export const DEFAULT_SKINS: readonly SkinDef[] = SKIN_CLASSES.map(defaultSkin);
