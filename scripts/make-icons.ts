// Renders the egg sprite into PNG icons (16, 32, 48, 128 px), so icons come
// from the same sprite data as the app.
// Usage: node --experimental-strip-types scripts/make-icons.ts
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { EGG, colourOf } from '../src/sprites/sprites.ts';
import { encodePng } from './png.ts';

function png(size: number): Buffer {
  // Egg is 16×16; scale by a whole number, centred.
  const scale = Math.max(1, Math.floor(size / EGG.w));
  const offset = Math.floor((size - EGG.w * scale) / 2);
  return encodePng(size, size, (x, y) => {
    const sx = Math.floor((x - offset) / scale);
    const sy = Math.floor((y - offset) / scale);
    if (sx < 0 || sy < 0) return null;
    return colourOf(EGG.rows[sy]?.[sx] ?? '.');
  });
}

const out = join(import.meta.dirname, '..', 'public', 'icons');
for (const size of [16, 32, 48, 128]) {
  writeFileSync(join(out, `icon-${size}.png`), png(size));
  console.log(`icon-${size}.png`);
}
