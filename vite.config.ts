import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// Builds an unpacked Manifest V3 extension into dist/.
// public/ (manifest, fonts, icons) is copied as-is.
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'chrome120',
    modulePreload: { polyfill: false },
    rollupOptions: {
      input: {
        newtab: resolve(import.meta.dirname, 'newtab.html'),
        options: resolve(import.meta.dirname, 'options.html'),
      },
    },
  },
});
