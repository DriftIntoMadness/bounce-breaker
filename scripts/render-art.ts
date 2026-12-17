// Renders every picture in src/levels to PNG previews in qa/art/ and checks
// the art requirements per picture (RULES below; p1 from docs/specs/phase2-core.md
// "Requirements for picture 1", p0/p2 from the level 0-2 brief).
// No image libraries: PNGs are written directly with Node's zlib (same approach as make-icons.mjs).
// Run with: npm run render-art
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { deflateSync } from 'node:zlib';
import type { PictureDef } from '../src/levels/types';
import { LEVELS } from '../src/levels';

type Rgb = [number, number, number];

/**
 * Pictures to preview: every level in LEVELS (play order), or only the files
 * given on the command line, e.g. `npm run render-art -- src/levels/panda.ts`
 * (every PictureDef exported by those files).
 */
const ARG_FILES = process.argv.slice(2);
const PICTURES: PictureDef[] = ARG_FILES.length > 0 ? await loadPictureFiles(ARG_FILES) : LEVELS;

async function loadPictureFiles(files: string[]): Promise<PictureDef[]> {
  const out: PictureDef[] = [];
  for (const f of files) {
    const mod = (await import(pathToFileURL(resolve(f)).href)) as Record<string, unknown>;
    for (const v of Object.values(mod)) {
      const p = v as Partial<PictureDef> | null;
      if (p && typeof p === 'object' && typeof p.id === 'string' && Array.isArray(p.rows) && typeof p.palette === 'object') out.push(p as PictureDef);
    }
  }
  if (out.length === 0) throw new Error(`no PictureDef exports found in: ${files.join(', ')}`);
  return out;
}

/** Extra hard requirements per picture id (the economy depends on them). Ranges are inclusive. */
interface PictureRules {
  width: [number, number];
  height: [number, number];
  pixels: [number, number];
  /** Omit when the total is free (reported only). */
  totalHp?: [number, number];
  allowedHp: number[];
  /** HP every silhouette pixel must have (any of these), or null when no outline is required. */
  outlineHp: number[] | null;
  /** Number of HP-1 pixels, or omit for no limit. */
  softCount?: [number, number];
  /** HP-1 pixels must lie within this Chebyshev distance of S, or null for anywhere. */
  softRadius: number | null;
  /**
   * The zoomed-in start view (every cell within START_VIEW_RADIUS of S, S excluded):
   * 'pixels' = no empty cells, 'soft' = every cell an HP-1 pixel, null = no rule.
   */
  startView: 'pixels' | 'soft' | null;
  /** S within this many cells of the grid centre. */
  startMaxOffset: number;
  paletteSize: [number, number];
}
/** Rules for main levels that have no entry in RULES (the 15 new maps). */
const DEFAULT_RULES: PictureRules = {
  width: [20, 40],
  height: [24, 48],
  pixels: [300, 1600],
  allowedHp: [1, 2, 3, 6, 9, 12],
  outlineHp: [6, 9, 12],
  softRadius: null,
  startView: 'soft',
  startMaxOffset: 3,
  paletteSize: [4, 8],
};
const RULES: Record<string, PictureRules> = {
  // Level 0, tutorial: tiny, HP 1 and 2 only.
  p0: {
    width: [8, 12],
    height: [10, 14],
    pixels: [50, 70],
    totalHp: [70, 100],
    allowedHp: [1, 2],
    outlineHp: null,
    softRadius: null,
    startView: 'pixels',
    startMaxOffset: 1,
    paletteSize: [3, 5],
  },
  // Level 1.
  p2: {
    width: [18, 22],
    height: [24, 28],
    pixels: [300, 420],
    totalHp: [1400, 2000],
    allowedHp: [1, 2, 3, 6, 9],
    outlineHp: [6, 9],
    // 48 cells of the 7 x 7 start view plus a rounded rim one cell further out.
    softCount: [55, 75],
    softRadius: 4,
    startView: 'soft',
    startMaxOffset: 2,
    paletteSize: [4, 7],
  },
  // Level 2, the gift box.
  p1: {
    width: [28, 28],
    height: [36, 36],
    pixels: [750, 850],
    totalHp: [5000, 6000],
    allowedHp: [1, 3, 6, 9, 12],
    outlineHp: [12],
    softCount: [30, 50],
    softRadius: 3,
    startView: null,
    startMaxOffset: 2,
    paletteSize: [4, 8],
  },
};

const CELL_PX = 16;
/** Cells on each side of S in the first, zoomed-in view (CAMERA_MARGIN_CELLS in the phase 2b spec). */
const START_VIEW_RADIUS = 3;
const START_CELL_PX = 32;
const BG: Rgb = [0x14, 0x10, 0x1f];
const FRAME: Rgb = [0x3b, 0x31, 0x56];
const WHITE: Rgb = [0xff, 0xff, 0xff];
const DIM_BRIGHTNESS = 0.55; // in-game brightness of a pixel at ~0 HP
const OUT_DIR = 'qa/art';

// ---------- PNG encoding ----------

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (const b of buf) crc = CRC_TABLE[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

class Image {
  readonly data: Buffer;
  constructor(
    readonly width: number,
    readonly height: number,
    fill: Rgb,
  ) {
    this.data = Buffer.alloc(width * height * 3);
    this.rect(0, 0, width, height, fill);
  }
  rect(x0: number, y0: number, w: number, h: number, c: Rgb): void {
    for (let y = Math.max(0, y0); y < Math.min(this.height, y0 + h); y++) {
      for (let x = Math.max(0, x0); x < Math.min(this.width, x0 + w); x++) {
        const p = (y * this.width + x) * 3;
        this.data[p] = c[0];
        this.data[p + 1] = c[1];
        this.data[p + 2] = c[2];
      }
    }
  }
  png(): Buffer {
    const stride = this.width * 3 + 1;
    const raw = Buffer.alloc(stride * this.height);
    for (let y = 0; y < this.height; y++) {
      raw[y * stride] = 0; // filter: none
      this.data.copy(raw, y * stride + 1, y * this.width * 3, (y + 1) * this.width * 3);
    }
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(this.width, 0);
    ihdr.writeUInt32BE(this.height, 4);
    ihdr[8] = 8; // bit depth
    ihdr[9] = 2; // colour type: RGB
    return Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      chunk('IHDR', ihdr),
      chunk('IDAT', deflateSync(raw, { level: 9 })),
      chunk('IEND', Buffer.alloc(0)),
    ]);
  }
}

// ---------- helpers ----------

function hexToRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
}

function scale(c: Rgb, f: number): Rgb {
  return [Math.round(c[0] * f), Math.round(c[1] * f), Math.round(c[2] * f)];
}

/** Relative luminance (0..1), sRGB. */
function luminance(c: Rgb): number {
  const lin = c.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

const isPixel = (ch: string): boolean => ch !== '.' && ch !== 'S';

// ---------- validation ----------

interface Stats {
  width: number;
  height: number;
  start: { x: number; y: number } | null;
  pixels: number;
  totalHp: number;
  counts: Map<string, number>;
  softCount: number;
}

function validate(pic: PictureDef): { errors: string[]; warnings: string[]; stats: Stats } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const { rows, palette } = pic;
  const height = rows.length;
  const width = rows[0]?.length ?? 0;
  const counts = new Map<string, number>();
  let start: { x: number; y: number } | null = null;
  let starts = 0;
  let pixels = 0;
  let totalHp = 0;
  let softCount = 0;

  const rules: PictureRules | undefined = RULES[pic.id] ?? DEFAULT_RULES;

  // Palette.
  const keys = Object.keys(palette);
  const [palMin, palMax] = rules?.paletteSize ?? [4, 8];
  if (keys.length < palMin || keys.length > palMax) errors.push(`palette has ${keys.length} entries, needs ${palMin} to ${palMax}`);
  for (const key of keys) {
    const entry = palette[key];
    if (!/^[A-Za-z0-9]$/.test(key) || key === 'S') errors.push(`palette key '${key}' must be one letter or digit, not 'S' or '.'`);
    if (!/^#[0-9a-fA-F]{6}$/.test(entry.color)) errors.push(`palette '${key}' colour '${entry.color}' is not #rrggbb`);
    if (!Number.isInteger(entry.hp) || entry.hp <= 0) errors.push(`palette '${key}' hp ${entry.hp} is not a positive whole number`);
    counts.set(key, 0);
  }

  // Grid.
  if (height === 0) errors.push('rows is empty');
  rows.forEach((row, y) => {
    if (row.length !== width) errors.push(`row ${y} is ${row.length} wide, expected ${width}`);
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === 'S') {
        starts++;
        start = { x, y };
      } else if (ch !== '.') {
        const entry = palette[ch];
        if (!entry) {
          errors.push(`unknown character '${ch}' at column ${x}, row ${y}`);
          continue;
        }
        pixels++;
        totalHp += entry.hp;
        counts.set(ch, (counts.get(ch) ?? 0) + 1);
        if (entry.hp === 1) softCount++;
      }
    }
  });
  if (starts !== 1) errors.push(`found ${starts} start cells 'S', needs exactly 1`);
  for (const [key, n] of counts) if (n === 0) warnings.push(`palette '${key}' is never used`);

  const stats: Stats = { width, height, start, pixels, totalHp, counts, softCount };
  if (errors.length > 0 || !start) return { errors, warnings, stats };
  const s: { x: number; y: number } = start;
  const at = (x: number, y: number): string => (x < 0 || y < 0 || x >= width || y >= height ? '.' : rows[y][x]);
  const hpAt = (x: number, y: number): number => (isPixel(at(x, y)) ? palette[at(x, y)].hp : 0);

  // Start cell near the centre.
  const cx = (width - 1) / 2;
  const cy = (height - 1) / 2;
  const off = Math.hypot(s.x - cx, s.y - cy);
  const startMax = rules?.startMaxOffset ?? 2;
  if (off > startMax) {
    errors.push(`S at (${s.x}, ${s.y}) is ${off.toFixed(2)} cells from the centre (${cx}, ${cy}), max ${startMax}`);
  }

  // Soft area: all 8 neighbours of S are HP 1, every HP-1 cell near S.
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if ((dx || dy) && hpAt(s.x + dx, s.y + dy) !== 1) {
        errors.push(`neighbour (${s.x + dx}, ${s.y + dy}) of S is not an HP-1 pixel`);
      }
    }
  }
  const softRadius = rules ? rules.softRadius : 3;
  if (softRadius !== null) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (hpAt(x, y) === 1 && Math.max(Math.abs(x - s.x), Math.abs(y - s.y)) > softRadius) {
          errors.push(`HP-1 pixel at (${x}, ${y}) is more than ${softRadius} cells from S`);
        }
      }
    }
  }

  // Soft colour must be a lighter shade of what surrounds it.
  const softKeys = keys.filter((k) => palette[k].hp === 1);
  const around = new Map<string, number>();
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (hpAt(x, y) !== 1) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ch = at(x + dx, y + dy);
        if (isPixel(ch) && palette[ch].hp !== 1) around.set(ch, (around.get(ch) ?? 0) + 1);
      }
    }
  }
  const surround = [...around.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  for (const k of softKeys) {
    if (surround && luminance(hexToRgb(palette[k].color)) <= luminance(hexToRgb(palette[surround].color))) {
      errors.push(`soft colour '${k}' should be lighter than '${surround}' around it`);
    }
  }

  // Picture-specific rules.
  const inRange = (v: number, [lo, hi]: [number, number]): boolean => v >= lo && v <= hi;
  const fmt = ([lo, hi]: [number, number]): string => (lo === hi ? `${lo}` : `${lo}-${hi}`);
  if (rules) {
    if (!inRange(width, rules.width) || !inRange(height, rules.height)) {
      errors.push(`size is ${width} x ${height}, needs ${fmt(rules.width)} x ${fmt(rules.height)}`);
    }
    if (pixels < rules.pixels[0] || pixels > rules.pixels[1]) {
      errors.push(`${pixels} pixels, needs ${rules.pixels[0]}-${rules.pixels[1]}`);
    }
    if (rules.totalHp && !inRange(totalHp, rules.totalHp)) {
      errors.push(`total base HP ${totalHp}, needs ${fmt(rules.totalHp)}`);
    }
    for (const k of keys) {
      if (!rules.allowedHp.includes(palette[k].hp)) {
        errors.push(`palette '${k}' hp ${palette[k].hp} not allowed (use ${rules.allowedHp.join(', ')})`);
      }
    }
    if (rules.startView) {
      for (let dy = -START_VIEW_RADIUS; dy <= START_VIEW_RADIUS; dy++) {
        for (let dx = -START_VIEW_RADIUS; dx <= START_VIEW_RADIUS; dx++) {
          if (!dx && !dy) continue;
          const x = s.x + dx;
          const y = s.y + dy;
          if (!isPixel(at(x, y))) errors.push(`start view: cell (${x}, ${y}) near S is empty`);
          else if (rules.startView === 'soft' && hpAt(x, y) !== 1) {
            errors.push(`start view: cell (${x}, ${y}) near S has HP ${hpAt(x, y)}, needs HP 1`);
          }
        }
      }
    }
    if (rules.softCount && !inRange(softCount, rules.softCount)) {
      errors.push(`${softCount} HP-1 pixels, needs ${fmt(rules.softCount)}`);
    }
    // Outline: every pixel touching the outside (empty cell other than S, or the grid edge) is outline HP.
    const outline = rules.outlineHp;
    let bad = 0;
    for (let y = 0; y < height && outline; y++) {
      for (let x = 0; x < width; x++) {
        if (!isPixel(at(x, y)) || outline.includes(hpAt(x, y))) continue;
        const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) return true;
          return rows[ny][nx] === '.';
        });
        if (edge) {
          bad++;
          if (bad <= 5) errors.push(`silhouette pixel (${x}, ${y}) has HP ${hpAt(x, y)}, outline needs HP ${outline.join(' or ')}`);
        }
      }
    }
    if (bad > 5) errors.push(`...and ${bad - 5} more silhouette pixels without outline HP`);
  } else {
    warnings.push(`no size/HP rules defined for '${pic.id}' in scripts/render-art.ts`);
  }

  // Specials layer (phase 4): same size, only on pixel cells.
  if (pic.specials) {
    if (pic.specials.length !== height) errors.push(`specials has ${pic.specials.length} rows, expected ${height}`);
    pic.specials.forEach((row, y) => {
      if (row.length !== width) errors.push(`specials row ${y} is ${row.length} wide, expected ${width}`);
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.') continue;
        if (!'BGX'.includes(ch)) errors.push(`specials: unknown '${ch}' at (${x}, ${y})`);
        else if (!isPixel(at(x, y))) errors.push(`specials: '${ch}' at (${x}, ${y}) is not on a pixel`);
      }
    });
  }

  return { errors, warnings, stats };
}

// ---------- rendering ----------

/** Picture with 1 cell of frame and 1 cell of background margin, as in the game. */
function render(pic: PictureDef, cellColor: (ch: string) => Rgb): Image {
  const h = pic.rows.length;
  const w = pic.rows[0].length;
  const img = new Image((w + 4) * CELL_PX, (h + 4) * CELL_PX, BG);
  img.rect(CELL_PX, CELL_PX, (w + 2) * CELL_PX, (h + 2) * CELL_PX, FRAME);
  img.rect(2 * CELL_PX, 2 * CELL_PX, w * CELL_PX, h * CELL_PX, BG);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = pic.rows[y][x];
      const px = (x + 2) * CELL_PX;
      const py = (y + 2) * CELL_PX;
      if (isPixel(ch)) img.rect(px, py, CELL_PX, CELL_PX, cellColor(ch));
      if (ch === 'S') {
        const dot = CELL_PX / 4;
        img.rect(px + (CELL_PX - dot) / 2, py + (CELL_PX - dot) / 2, dot, dot, WHITE);
      }
    }
  }
  return img;
}

/** The first, zoomed-in view: (2r+1) x (2r+1) cells around S, frame cells drawn as in the game. */
function renderStart(pic: PictureDef, s: { x: number; y: number }, cellColor: (ch: string) => Rgb): Image {
  const h = pic.rows.length;
  const w = pic.rows[0].length;
  const n = 2 * START_VIEW_RADIUS + 1;
  const img = new Image(n * START_CELL_PX, n * START_CELL_PX, BG);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = s.x - START_VIEW_RADIUS + i;
      const y = s.y - START_VIEW_RADIUS + j;
      const px = i * START_CELL_PX;
      const py = j * START_CELL_PX;
      const inside = x >= 0 && y >= 0 && x < w && y < h;
      const frame = !inside && x >= -1 && y >= -1 && x <= w && y <= h;
      if (frame) img.rect(px, py, START_CELL_PX, START_CELL_PX, FRAME);
      if (!inside) continue;
      const ch = pic.rows[y][x];
      if (isPixel(ch)) img.rect(px, py, START_CELL_PX, START_CELL_PX, cellColor(ch));
      if (ch === 'S') {
        const dot = START_CELL_PX / 4;
        img.rect(px + (START_CELL_PX - dot) / 2, py + (START_CELL_PX - dot) / 2, dot, dot, WHITE);
      }
    }
  }
  return img;
}

function hpShade(hp: number, maxHp: number): Rgb {
  // HP 1 -> near white, max HP -> dark grey.
  const t = maxHp > 1 ? (hp - 1) / (maxHp - 1) : 0;
  const v = Math.round(235 - t * 185);
  return [v, v, v];
}

// ---------- main ----------

mkdirSync(OUT_DIR, { recursive: true });
let failed = false;

for (const pic of PICTURES) {
  const { errors, warnings, stats } = validate(pic);
  console.log(`\n${pic.id} "${pic.name}"`);
  console.log(`  size        ${stats.width} x ${stats.height}`);
  console.log(`  pixels      ${stats.pixels} (empty ${stats.width * stats.height - stats.pixels - 1})`);
  console.log(`  total HP    ${stats.totalHp}`);
  console.log(`  HP-1 cells  ${stats.softCount}`);
  if (stats.start) console.log(`  start S     column ${stats.start.x}, row ${stats.start.y}`);
  console.log('  palette');
  for (const [key, entry] of Object.entries(pic.palette)) {
    const n = stats.counts.get(key) ?? 0;
    console.log(`    ${key}  ${entry.color}  hp ${String(entry.hp).padStart(2)}  x ${String(n).padStart(3)}  = ${n * entry.hp} HP`);
  }
  for (const w of warnings) console.log(`  WARNING: ${w}`);

  if (errors.length === 0 || stats.width > 0) {
    try {
      const color = (ch: string): Rgb => hexToRgb(pic.palette[ch]?.color ?? '#ff00ff');
      const maxHp = Math.max(...Object.values(pic.palette).map((e) => e.hp));
      writeFileSync(`${OUT_DIR}/${pic.id}.png`, render(pic, color).png());
      writeFileSync(`${OUT_DIR}/${pic.id}-hp.png`, render(pic, (ch) => hpShade(pic.palette[ch]?.hp ?? maxHp, maxHp)).png());
      writeFileSync(`${OUT_DIR}/${pic.id}-dim.png`, render(pic, (ch) => scale(color(ch), DIM_BRIGHTNESS)).png());
      let extra = '';
      if (stats.start) {
        writeFileSync(`${OUT_DIR}/${pic.id}-start.png`, renderStart(pic, stats.start, color).png());
        extra = `, ${pic.id}-start.png`;
      }
      console.log(`  wrote ${OUT_DIR}/${pic.id}.png, ${pic.id}-hp.png, ${pic.id}-dim.png${extra}`);
    } catch (e) {
      errors.push(`could not render: ${(e as Error).message}`);
    }
  }

  if (errors.length > 0) {
    failed = true;
    console.log(`  FAIL (${errors.length} problem${errors.length > 1 ? 's' : ''}):`);
    for (const e of errors) console.log(`    - ${e}`);
  } else {
    console.log('  PASS: all requirements met');
  }
}

if (failed) {
  console.error('\nrender-art: some pictures do not meet the requirements (see above).');
  process.exit(1);
}
