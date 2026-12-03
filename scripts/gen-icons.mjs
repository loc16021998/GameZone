// Generates every PWA / browser icon with zero dependencies:
//   icon-16/32.png (favicons), icon-96/144/192/256/384/512.png, apple-touch-icon.png (180),
//   icon-maskable-192/512.png
//   icon-maskable-512.png (artwork shrunk into the 80 % safe zone, so Android's circle/squircle masks never crop the face)
// shapes are rasterised by hand and encoded as PNG with node:zlib.
// Run: npm run icons
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const BG = hex('#ffcf5c'), INK = hex('#2d2235'), SKIN = hex('#ffd6ad'), HAIR = hex('#3b2a20');
const CHEEK = hex('#ff9a8a'), WHITE = hex('#ffffff'), DROP = hex('#7cc8ff'), RED = hex('#ff5d5d');

/** Colour of the icon at normalised coords (u, v) in [0,1]. Painter's algorithm, last match wins. */
function shade(u, v) {
  let c = BG;
  const d = (x, y) => Math.hypot(u - x, v - y);
  const head = d(0.5, 0.56);
  if (head < 0.335) c = INK;
  if (head < 0.31) c = SKIN;
  // hair cap with zig-zag fringe
  const fringe = 0.42 + 0.03 * Math.abs(Math.sin(u * 28));
  if (head < 0.31 && v < fringe) c = HAIR;
  if (d(0.53, 0.2) < 0.045) c = HAIR;
  if (d(0.37, 0.65) < 0.04 || d(0.63, 0.65) < 0.04) c = CHEEK;
  // big shocked eyes
  for (const ex of [0.4, 0.6]) {
    if (d(ex, 0.55) < 0.06) c = INK;
    if (d(ex, 0.55) < 0.045) c = WHITE;
    if (d(ex + 0.005, 0.56) < 0.02) c = INK;
  }
  // mouth "O"
  const mo = Math.hypot((u - 0.5) / 0.045, (v - 0.72) / 0.055);
  if (mo < 1) c = INK;
  if (mo < 0.55) c = RED;
  // sweat drop
  const sd = Math.hypot((u - 0.8) / 0.035, (v - 0.43) / 0.05);
  if (sd < 1.25) c = INK;
  if (sd < 1) c = DROP;
  return c;
}

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function png(size, safe = 1) {
  const SS = 3; // supersampling for smooth edges
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0;
      for (let sy = 0; sy < SS; sy++)
        for (let sx = 0; sx < SS; sx++) {
          const u = ((x + (sx + 0.5) / SS) / size - 0.5) / safe + 0.5;
          const v = ((y + (sy + 0.5) / SS) / size - 0.5) / safe + 0.5;
          const c = shade(u, v);
          r += c[0]; g += c[1]; b += c[2];
        }
      const o = y * (size * 3 + 1) + 1 + x * 3;
      raw[o] = r / (SS * SS); raw[o + 1] = g / (SS * SS); raw[o + 2] = b / (SS * SS);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync('public/icons', { recursive: true });
const outputs = [
  ['icon-16.png', 16, 1],
  ['icon-32.png', 32, 1],
  ['icon-96.png', 96, 1],
  ['icon-144.png', 144, 1],
  ['apple-touch-icon.png', 180, 1],
  ['icon-192.png', 192, 1],
  ['icon-256.png', 256, 1],
  ['icon-384.png', 384, 1],
  ['icon-512.png', 512, 1],
  // maskable: artwork inside the 80 % safe circle, so circle / squircle / teardrop masks never crop the face
  ['icon-maskable-192.png', 192, 0.78],
  ['icon-maskable-512.png', 512, 0.78],
];
for (const [name, size, safe] of outputs) {
  writeFileSync(`public/icons/${name}`, png(size, safe));
  console.log(`public/icons/${name}`);
}
