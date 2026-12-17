// Generates the app icons as PNG files from a small original pixel-art grid.
// No image libraries needed: writes PNGs directly with Node's zlib.
// Run with: npm run icons
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const BG = [0x14, 0x10, 0x1f];
const PALETTE = {
  f: [0x3b, 0x31, 0x56], // frame
  r: [0xe8, 0x34, 0x4a], // red pixel
  d: [0xa0, 0x1c, 0x34], // dark red pixel
  y: [0xff, 0xc8, 0x3d], // yellow pixel
  o: [0xf0, 0x8a, 0x24], // orange pixel
  w: [0xff, 0xff, 0xff], // ball
  g: [0xb8, 0xa8, 0xe8], // ball trail
};

// 16x16 picture: a wall of pixels with a ball breaking out of the middle.
const ART = [
  '................',
  '.ffffffffffffff.',
  '.fyyoorrrrooyyf.',
  '.fyoorrddrrooyf.',
  '.foorrd..drroof.',
  '.forrd....drrof.',
  '.frrd......drrf.',
  '.frd...gg...drf.',
  '.frd..gwwg..drf.',
  '.frd..gwwg..drf.',
  '.frrd..gg..drrf.',
  '.forrd....drrof.',
  '.foorrd..drroof.',
  '.fyoorrddrrooyf.',
  '.ffffffffffffff.',
  '................',
];

function crc32(buf) {
  let c;
  const table = crc32.table ??= Array.from({ length: 256 }, (_, n) => {
    c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  let crc = 0xffffffff;
  for (const b of buf) crc = table[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

/** size: output px. padding: fraction of size kept as background (for maskable icons). */
function makePng(size, padding) {
  const cells = ART.length;
  const inner = Math.floor((size * (1 - padding * 2)) / cells) * cells;
  const cell = inner / cells;
  const off = Math.floor((size - inner) / 2);
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 3 + 1);
    raw[rowStart] = 0; // filter: none
    for (let x = 0; x < size; x++) {
      let color = BG;
      const cx = Math.floor((x - off) / cell);
      const cy = Math.floor((y - off) / cell);
      if (cx >= 0 && cy >= 0 && cx < cells && cy < cells) {
        color = PALETTE[ART[cy][cx]] ?? BG;
      }
      const p = rowStart + 1 + x * 3;
      raw[p] = color[0];
      raw[p + 1] = color[1];
      raw[p + 2] = color[2];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type: RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync('public/icons', { recursive: true });
writeFileSync('public/icons/icon-192.png', makePng(192, 0));
writeFileSync('public/icons/icon-512.png', makePng(512, 0));
// Maskable icons get cropped to a circle/squircle by Android, so keep a safe margin.
writeFileSync('public/icons/maskable-512.png', makePng(512, 0.12));
console.log('Icons written to public/icons/');
