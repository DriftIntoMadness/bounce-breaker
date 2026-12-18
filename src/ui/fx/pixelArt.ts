/**
 * Tiny pixel-art masks for overlays and sprites: rows of characters, '.' is
 * transparent, every other character is a key into a colour map. Rastered
 * to any whole-pixel size with nearest-neighbour sampling (no smoothing,
 * no gradients). Built once per cell size; never per frame.
 */
export type Mask = readonly string[];

/** Colour index per device pixel of a size × size raster: 0 = transparent, k + 1 = keys[k]. */
export function rasterMask(mask: Mask, size: number, keys: string): Uint8Array {
  const out = new Uint8Array(size * size);
  const mh = mask.length;
  const mw = mh > 0 ? mask[0]!.length : 0;
  if (size <= 0 || mh === 0 || mw === 0) return out;
  for (let y = 0; y < size; y++) {
    const row = mask[Math.min(mh - 1, Math.floor(((y + 0.5) * mh) / size))]!;
    for (let x = 0; x < size; x++) {
      const ch = row[Math.min(mw - 1, Math.floor(((x + 0.5) * mw) / size))]!;
      if (ch === '.') continue;
      const k = keys.indexOf(ch);
      if (k >= 0) out[y * size + x] = k + 1;
    }
  }
  return out;
}

/** Parses '#rrggbb' to 0xrrggbb. */
export function hexRgb(hex: string): number {
  return parseInt(hex.slice(1, 7), 16) & 0xffffff;
}

/**
 * Draws a mask into a size × size canvas (resized and cleared). `colors[k]`
 * is the '#rrggbb' colour of key `keys[k]`. Setup-time only (allocates).
 */
export function paintMask(canvas: HTMLCanvasElement, mask: Mask, size: number, keys: string, colors: readonly string[]): void {
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d')!;
  const img = g.createImageData(size, size);
  const px = rasterMask(mask, size, keys);
  const d = img.data;
  for (let i = 0; i < px.length; i++) {
    const k = px[i]!;
    if (k === 0) continue;
    const v = hexRgb(colors[k - 1]!);
    d[i * 4] = (v >> 16) & 255;
    d[i * 4 + 1] = (v >> 8) & 255;
    d[i * 4 + 2] = v & 255;
    d[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}
