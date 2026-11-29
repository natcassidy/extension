// Renders the egg sprite into PNG icons (16, 32, 48, 128 px) with a tiny PNG
// encoder, so icons come from the same sprite data as the app.
// Usage: node --experimental-strip-types scripts/make-icons.ts
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';
import { EGG, colourOf } from '../src/sprites/sprites.ts';

function crc32(buf: Buffer): number {
  let c = ~0;
  for (const byte of buf) {
    c ^= byte;
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  }
  return ~c >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function png(size: number): Buffer {
  // Egg is 16×16; pad by 0 and scale by a whole number, centred.
  const scale = Math.max(1, Math.floor(size / EGG.w));
  const offset = Math.floor((size - EGG.w * scale) / 2);
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // filter: none
    for (let x = 0; x < size; x++) {
      const sx = Math.floor((x - offset) / scale);
      const sy = Math.floor((y - offset) / scale);
      const code = EGG.rows[sy]?.[sx] ?? '.';
      const hex = colourOf(code);
      const i = y * (size * 4 + 1) + 1 + x * 4;
      if (hex && sx >= 0 && sy >= 0) {
        const n = parseInt(hex.slice(1), 16);
        raw[i] = (n >> 16) & 255;
        raw[i + 1] = (n >> 8) & 255;
        raw[i + 2] = n & 255;
        raw[i + 3] = 255;
      }
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const out = join(import.meta.dirname, '..', 'public', 'icons');
for (const size of [16, 32, 48, 128]) {
  writeFileSync(join(out, `icon-${size}.png`), png(size));
  console.log(`icon-${size}.png`);
}
