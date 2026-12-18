/**
 * Skin lab URL parameters (pure; tested):
 *   cls=<class>            class tab (default basic)
 *   size=tiny|normal|closeup|huge   ball ~4 / ~10 / ~24 / ~48 device px (default normal)
 *   seed=<n>               seed for everything random (default 1)
 *   skin=<id>              only this skin, big
 *   stress=<n>             n balls (1–1000) of one skin in one box, with an FPS counter
 *   freeze=<seconds>       run that long on a fixed 1/60 s step, then stop (stable screenshots)
 */
import { SKIN_CLASSES, type SkinClass } from '../skins/types';

export type LabSize = 'tiny' | 'normal' | 'closeup' | 'huge';
export const LAB_SIZES: readonly LabSize[] = ['tiny', 'normal', 'closeup', 'huge'];
/** Ball diameter target in device px per size. */
export const SIZE_PX: Readonly<Record<LabSize, number>> = { tiny: 4, normal: 10, closeup: 24, huge: 48 };

export interface LabParams {
  cls: SkinClass;
  size: LabSize;
  seed: number;
  skin: string | null;
  stress: number;
  freeze: number | null;
}

export function parseLabParams(search: string): LabParams {
  const p = new URLSearchParams(search);
  const cls = p.get('cls') as SkinClass | null;
  const size = p.get('size') as LabSize | null;
  const seed = Number(p.get('seed'));
  const stress = Number(p.get('stress'));
  const freeze = Number(p.get('freeze'));
  let skin = p.get('skin');
  if (skin !== null && skin.trim() === '') skin = null;
  const skinCls = skin?.split('.')[0] as SkinClass | undefined;
  return {
    cls: cls && SKIN_CLASSES.includes(cls) ? cls : skinCls && SKIN_CLASSES.includes(skinCls) ? skinCls : 'basic',
    size: size && LAB_SIZES.includes(size) ? size : 'normal',
    seed: p.has('seed') && Number.isFinite(seed) ? Math.floor(seed) >>> 0 : 1,
    skin,
    stress: p.has('stress') && Number.isFinite(stress) ? Math.max(0, Math.min(1000, Math.floor(stress))) : 0,
    freeze: p.has('freeze') && Number.isFinite(freeze) && freeze > 0 ? Math.min(60, freeze) : null,
  };
}

/** The lab URL query with some parameters changed (null removes one). */
export function labQuery(search: string, change: Readonly<Record<string, string | null>>): string {
  const p = new URLSearchParams(search);
  for (const [k, v] of Object.entries(change)) {
    if (v === null) p.delete(k);
    else p.set(k, v);
  }
  const s = p.toString();
  return s ? `?${s}` : '';
}
