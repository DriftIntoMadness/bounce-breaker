import { COLLAPSE_BLINK_HZ, COLLAPSE_BLINK_TINT, DAMAGE_MIN_BRIGHTNESS, HIT_FLASH_S } from '../config/balance';

/**
 * Colour (0xRRGGBB) to draw a pixel cell with, or −1 if the cell is empty.
 * - hit in the last HIT_FLASH_S game seconds → pure white;
 * - otherwise base colour × (0.55 + 0.45 × hp ÷ maxHp);
 * - collapsing pixels are mixed 50% with white on odd eighths of a game second.
 * Allocation-free; the renderer converts the number to a fillStyle.
 */
export function cellColor(
  rgb: number,
  hp: number,
  maxHp: number,
  lastHitTime: number,
  gameTime: number,
  collapsing: boolean,
): number {
  if (!(hp > 0)) return -1;
  if (gameTime - lastHitTime < HIT_FLASH_S) return 0xffffff;
  const f = DAMAGE_MIN_BRIGHTNESS + (1 - DAMAGE_MIN_BRIGHTNESS) * (hp >= maxHp ? 1 : hp / maxHp);
  let r = ((rgb >> 16) & 255) * f;
  let g = ((rgb >> 8) & 255) * f;
  let b = (rgb & 255) * f;
  if (collapsing && (Math.floor(gameTime * COLLAPSE_BLINK_HZ) & 1) === 1) {
    r += (255 - r) * COLLAPSE_BLINK_TINT;
    g += (255 - g) * COLLAPSE_BLINK_TINT;
    b += (255 - b) * COLLAPSE_BLINK_TINT;
  }
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
}
