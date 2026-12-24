import { loadEnv } from 'vite';

function validate(value: string): string {
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol) || url.origin !== value) {
    throw new Error('Tessera requires exact HTTP(S) origins without a path.');
  }
  return url.origin;
}

export function origins(mode: string) {
  const env = loadEnv(mode, process.cwd());
  const penpot = validate(env.VITE_TESSERA_PENPOT_ORIGIN || 'http://localhost:19001');
  const plugin = validate(env.VITE_TESSERA_PLUGIN_ORIGIN || 'http://localhost:19003');
  return {
    penpot,
    define: { __TESSERA_PENPOT_ORIGIN__: JSON.stringify(penpot), __TESSERA_PLUGIN_ORIGIN__: JSON.stringify(plugin) },
  };
}
