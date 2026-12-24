import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { origins } from './vite.origins.ts';

export default defineConfig(({ mode }) => ({
  define: origins(mode).define,
  publicDir: false,
  build: {
    emptyOutDir: false,
    lib: {
      entry: resolve(import.meta.dirname, 'src/host/index.ts'),
      name: 'TesseraPlugin',
      formats: ['iife'],
      fileName: () => 'plugin.js',
    },
  },
}));
