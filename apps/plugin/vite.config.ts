import { defineConfig } from 'vite';
import { origins } from './vite.origins.ts';

export default defineConfig(({ mode }) => {
  const config = origins(mode);
  return {
    base: './',
    define: config.define,
    // Release TARs give every file a fixed mtime, so a same-length replacement
    // can have the same weak static validator despite referencing new assets.
    preview: { cors: { origin: config.penpot }, headers: { 'Cache-Control': 'no-store' } },
  };
});
