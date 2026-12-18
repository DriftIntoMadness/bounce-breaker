/**
 * Wear stages of a ball sprite (phase 2c "Readout"): brightness per stage and
 * a red rim on the last one. renderer.ts imports these and darkens with a black
 * overlay (WEAR_SHADE, same brightness); skin pixel bodies darken by HSL
 * lightness instead, so bright colours keep their hue and saturation (no olive-grey).
 */
export const WEAR_STAGES = 4;
export const WEAR_BRIGHTNESS = [1, 0.85, 0.7, 0.55] as const;
export const WEAR_SHADE = ['', 'rgba(0,0,0,0.15)', 'rgba(0,0,0,0.3)', 'rgba(0,0,0,0.45)'] as const;
export const WEAR_RIM = '#ff3b30';
