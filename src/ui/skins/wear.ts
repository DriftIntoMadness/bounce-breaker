/**
 * Wear stages of a ball sprite (phase 2c "Readout"), the same values as
 * renderer.ts: a darker shade per stage and a red rim on the last one.
 * (renderer.ts keeps its own copy until the integration engineer switches it to this module.)
 */
export const WEAR_STAGES = 4;
export const WEAR_SHADE = ['', 'rgba(0,0,0,0.15)', 'rgba(0,0,0,0.3)', 'rgba(0,0,0,0.45)'] as const;
export const WEAR_RIM = '#ff3b30';
