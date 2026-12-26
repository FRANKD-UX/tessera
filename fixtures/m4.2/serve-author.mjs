import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';

const page = process.env.MONOGRAPH_PAGE ?? '';
if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(page)) throw Error('Set MONOGRAPH_PAGE to a disposable empty page.');
const origin = 'http://localhost:19001';
const roles = ['desktop', 'tablet', 'mobile'];
const assets = ['hero', 'ridge', 'studio', 'loft'].flatMap(name => roles.map(role => `${name}-${role}`));
const manifest = { name: 'MONOGRAPH synthetic fixture author', description: 'Creates three disposable source boards', code: 'author.js', version: 2,
  permissions: ['content:read', 'content:write', 'library:read', 'library:write'] };
const html = `<!doctype html><meta charset="utf-8"><title>MONOGRAPH fixture</title>
<button>Author</button><button>Light</button><button>Dark</button><button>Tablet 1024</button><button>Select boards</button><pre></pre><script>
const origin = ${JSON.stringify(origin)};
const journal = document.querySelector('pre');
for (const button of document.querySelectorAll('button')) button.onclick = async () => {
  journal.textContent = 'Waiting for Penpot…';
  try {
    const action = button.textContent;
    const photos = action === 'Author' ? Object.fromEntries(await Promise.all(${JSON.stringify(assets)}.map(async key => {
      const response = await fetch('/assets/' + key + '.jpg');
      if (!response.ok) throw Error('Cannot load licensed fixture photography.');
      return [key, new Uint8Array(await response.arrayBuffer())];
    }))) : undefined;
    parent.postMessage({ action, photos }, origin);
  } catch (error) { journal.textContent = JSON.stringify({ error: String(error) }); }
};
addEventListener('message', event => {
  if (event.origin !== origin || event.source !== parent) return;
  const { references, ...report } = event.data;
  window.fixtureReferences = references;
  journal.textContent = JSON.stringify(report);
});</script>`;
createServer((request, response) => {
  const path = new URL(request.url, origin).pathname;
  let content;
  if (path === '/manifest.json') content = ['application/json', JSON.stringify(manifest)];
  if (path === '/author.html') content = ['text/html', html];
  if (path === '/author.js') content = ['application/javascript', readFileSync(new URL('./author.js', import.meta.url), 'utf8').replace('__PAGE__', page)];
  const asset = assets.find(key => path === `/assets/${key}.jpg`);
  if (asset) content = ['image/jpeg', readFileSync(new URL(`./assets/${asset}.jpg`, import.meta.url))];
  if (!content) return response.writeHead(404).end();
  response.writeHead(200, { 'Content-Type': content[0], 'Access-Control-Allow-Origin': origin, 'Cache-Control': 'no-store' }).end(content[1]);
}).listen(19037, '127.0.0.1');
