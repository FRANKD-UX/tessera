import { defineConfig } from 'vite';
import { origins } from './vite.origins.ts';

export default defineConfig(({ mode }) => {
  const config = origins(mode);
  return {
    base: './',
    define: config.define,
    preview: { cors: { origin: config.penpot } },
  };
});
