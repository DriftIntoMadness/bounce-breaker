/**
 * Largest whole-number cell size (in device pixels) that fits a grid of
 * `cols` cells across `availablePx`, leaving `marginPx` on each side.
 * Whole numbers keep pixel art crisp. Never returns less than 1.
 */
export function fitCellSize(availablePx: number, cols: number, marginPx: number): number {
  if (cols <= 0) return 1;
  const usable = availablePx - marginPx * 2;
  return Math.max(1, Math.floor(usable / cols));
}
