// Draws the app icon (#18): a book in the primary colour of docs/design-system.md with a
// violet spine and a light check mark, same shape as src/components/logo.tsx.
// Writes src/app/favicon.ico (16, 32 and 48 pixel PNG images) and src/app/apple-icon.png
// (180 pixels, square: the device rounds the corners). Node built-ins only.
//
//   node scripts/generate-favicon.mjs
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';

const PRIMARY = [0x2b, 0x62, 0xc4];
const SPINE = [0x6d, 0x45, 0xc2]; // tone-violet
const SPINE_WIDTH = 0.24;
const MARK = [0xf9, 0xfb, 0xfe]; // primary-foreground
const SIZES = [16, 32, 48];
const SAMPLES = 4;
const CHECK = [
  [0.38, 0.52],
  [0.54, 0.68],
  [0.82, 0.35],
];
const STROKE = 0.13;
const RADIUS = 0.22;

function insideRoundedSquare(x, y) {
  const dx = Math.max(RADIUS - x, x - (1 - RADIUS), 0);
  const dy = Math.max(RADIUS - y, y - (1 - RADIUS), 0);
  return dx * dx + dy * dy <= RADIUS * RADIUS;
}

function distanceToSegment(px, py, [ax, ay], [bx, by]) {
  const t = Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
  return Math.hypot(px - (ax + t * (bx - ax)), py - (ay + t * (by - ay)));
}

const onMark = (x, y) =>
  Math.min(distanceToSegment(x, y, CHECK[0], CHECK[1]), distanceToSegment(x, y, CHECK[1], CHECK[2])) <= STROKE / 2;

function render(size, rounded) {
  const rgba = Buffer.alloc(size * size * 4);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let fill = 0;
      let mark = 0;
      let spine = 0;
      for (let sy = 0; sy < SAMPLES; sy++) {
        for (let sx = 0; sx < SAMPLES; sx++) {
          const x = (px + (sx + 0.5) / SAMPLES) / size;
          const y = (py + (sy + 0.5) / SAMPLES) / size;
          if (rounded && !insideRoundedSquare(x, y)) continue;
          fill++;
          if (onMark(x, y)) mark++;
          else if (x < SPINE_WIDTH) spine++;
        }
      }
      const at = (py * size + px) * 4;
      const total = fill || 1;
      for (let c = 0; c < 3; c++)
        rgba[at + c] = Math.round((PRIMARY[c] * (total - mark - spine) + MARK[c] * mark + SPINE[c] * spine) / total);
      rgba[at + 3] = Math.round((255 * fill) / (SAMPLES * SAMPLES));
    }
  }
  return rgba;
}

function chunk(type, data) {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])) >>> 0, 0);
  return Buffer.concat([head, data, crc]);
}

function png(size, rounded = true) {
  const rgba = render(size, rounded);
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const images = SIZES.map((size) => png(size));
const header = Buffer.alloc(6 + 16 * images.length);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(images.length, 4);
let offset = header.length;
images.forEach((image, i) => {
  const at = 6 + i * 16;
  header[at] = SIZES[i];
  header[at + 1] = SIZES[i];
  header.writeUInt16LE(1, at + 4);
  header.writeUInt16LE(32, at + 6);
  header.writeUInt32LE(image.length, at + 8);
  header.writeUInt32LE(offset, at + 12);
  offset += image.length;
});
const target = resolve(import.meta.dirname, '../src/app/favicon.ico');
writeFileSync(target, Buffer.concat([header, ...images]));
console.log(`wrote ${target}`);
const appleTarget = resolve(import.meta.dirname, '../src/app/apple-icon.png');
writeFileSync(appleTarget, png(180, false));
console.log(`wrote ${appleTarget}`);
