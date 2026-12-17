import type { PictureDef } from '../levels/types';

/** A validated picture, flattened into typed arrays (row-major, index = row × width + col). */
export interface Picture {
  id: string;
  name: string;
  width: number;
  height: number;
  startCol: number;
  startRow: number;
  /** Base HP per cell; 0 = empty cell (including the start cell). */
  baseHp: Float64Array;
  /** Palette index per cell (into `colors`); 255 = empty. */
  colorIndex: Uint8Array;
  /** Palette colours as '#rrggbb', in palette order. */
  colors: string[];
  /** Palette colours as 0xRRGGBB numbers, same order as `colors`. */
  colorsRgb: number[];
  /** Number of pixel (non-empty) cells. */
  pixelCount: number;
  /** Sum of base HP of all pixel cells. */
  totalBaseHp: number;
}

export const EMPTY_COLOR = 255;

const KEY_RE = /^[A-Za-z0-9]$/;
const COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const SPECIAL_CHARS = '.BGX';

function fail(def: PictureDef, msg: string): never {
  throw new Error(`Picture "${def.id}": ${msg}`);
}

/**
 * Validates a picture definition (docs/specs/phase2-core.md "Picture data
 * format") and converts it to typed arrays. Throws an Error naming the
 * problem. `specials` is validated if present but otherwise ignored.
 */
export function loadPicture(def: PictureDef): Picture {
  const rows = def.rows;
  if (!Array.isArray(rows) || rows.length === 0) fail(def, 'rows is empty');
  const height = rows.length;
  const width = rows[0]!.length;
  if (width === 0) fail(def, 'row 0 is empty');
  for (let r = 0; r < height; r++) {
    if (rows[r]!.length !== width) {
      fail(def, `ragged rows: row ${r} has ${rows[r]!.length} characters, expected ${width}`);
    }
  }

  const keys = Object.keys(def.palette);
  if (keys.length === 0) fail(def, 'palette is empty');
  if (keys.length > 254) fail(def, 'palette has too many entries');
  const colors: string[] = [];
  const colorsRgb: number[] = [];
  const hpOf = new Map<string, number>();
  const idxOf = new Map<string, number>();
  for (const key of keys) {
    if (!KEY_RE.test(key) || key === 'S') {
      fail(def, `bad palette key "${key}" (must be one letter or digit, not "." or "S")`);
    }
    const entry = def.palette[key]!;
    if (typeof entry.color !== 'string' || !COLOR_RE.test(entry.color)) {
      fail(def, `bad colour "${String(entry.color)}" for palette key "${key}" (must be #rrggbb)`);
    }
    if (typeof entry.hp !== 'number' || !Number.isInteger(entry.hp) || entry.hp <= 0) {
      fail(def, `bad hp ${String(entry.hp)} for palette key "${key}" (must be a positive whole number)`);
    }
    idxOf.set(key, colors.length);
    hpOf.set(key, entry.hp);
    colors.push(entry.color.toLowerCase());
    colorsRgb.push(parseInt(entry.color.slice(1), 16));
  }

  const n = width * height;
  const baseHp = new Float64Array(n);
  const colorIndex = new Uint8Array(n).fill(EMPTY_COLOR);
  let startCol = -1;
  let startRow = -1;
  let starts = 0;
  let pixelCount = 0;
  let totalBaseHp = 0;
  for (let r = 0; r < height; r++) {
    const row = rows[r]!;
    for (let c = 0; c < width; c++) {
      const ch = row[c]!;
      if (ch === '.') continue;
      if (ch === 'S') {
        starts++;
        startCol = c;
        startRow = r;
        continue;
      }
      const hp = hpOf.get(ch);
      if (hp === undefined) fail(def, `unknown character "${ch}" at row ${r}, column ${c}`);
      const i = r * width + c;
      baseHp[i] = hp;
      colorIndex[i] = idxOf.get(ch)!;
      pixelCount++;
      totalBaseHp += hp;
    }
  }
  if (starts === 0) fail(def, 'no start cell "S"');
  if (starts > 1) fail(def, `${starts} start cells "S" (need exactly one)`);
  if (pixelCount === 0) fail(def, 'no pixels');

  if (def.specials !== undefined) {
    const sp = def.specials;
    if (sp.length !== height) fail(def, `specials has ${sp.length} rows, expected ${height}`);
    for (let r = 0; r < height; r++) {
      if (sp[r]!.length !== width) {
        fail(def, `specials row ${r} has ${sp[r]!.length} characters, expected ${width}`);
      }
      for (let c = 0; c < width; c++) {
        const ch = sp[r]![c]!;
        if (!SPECIAL_CHARS.includes(ch)) fail(def, `unknown special "${ch}" at row ${r}, column ${c}`);
        if (ch !== '.' && baseHp[r * width + c] === 0) {
          fail(def, `special "${ch}" at row ${r}, column ${c} is not on a pixel cell`);
        }
      }
    }
  }

  return {
    id: def.id,
    name: def.name,
    width,
    height,
    startCol,
    startRow,
    baseHp,
    colorIndex,
    colors,
    colorsRgb,
    pixelCount,
    totalBaseHp,
  };
}
