import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';

const page = process.env.VERTEX_PAGE ?? '';
if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(page)) throw new Error('Set VERTEX_PAGE to the designated empty synthetic page ID.');
const origin = 'http://localhost:19001';
const images = ['hero', 'ridge', 'basin'];
const manifest = { name: 'VERTEX synthetic fixture author', description: 'Creates the disposable VERTEX qualification fixture', code: 'author.js', version: 2,
  permissions: ['content:read', 'content:write', 'library:read', 'library:write'] };
const html = `<!doctype html><meta charset="utf-8"><title>VERTEX author</title>
<button>Author VERTEX</button><button>Light</button><button>Dark</button><pre></pre><script>
const origin = ${JSON.stringify(origin)};
const journal = document.querySelector('pre');
for (const button of document.querySelectorAll('button')) button.onclick = async () => {
  journal.textContent = 'Waiting for Penpot…';
  try {
    const action = button.textContent;
    const photos = action === 'Author VERTEX' ? Object.fromEntries(await Promise.all(${JSON.stringify(images)}.map(async name => {
      const response = await fetch('/assets/' + name + '.jpg');
      if (!response.ok) throw Error('Failed to load one fixture photograph.');
      return [name, new Uint8Array(await response.arrayBuffer())];
    }))) : undefined;
    parent.postMessage({ action, photos }, origin);
  } catch (error) { journal.textContent = JSON.stringify({ error: String(error) }); }
};
addEventListener('message', event => {
  if (event.origin !== origin || event.source !== parent) return;
  const { reference, ...report } = event.data;
  window.fixtureReference = reference;
  journal.textContent = JSON.stringify(report);
});</script>`;

createServer((request, response) => {
  const path = new URL(request.url, origin).pathname;
  let content;
  if (path === '/manifest.json') content = ['application/json', JSON.stringify(manifest)];
  if (path === '/author.html') content = ['text/html', html];
  if (path === '/author.js') content = ['application/javascript', readFileSync(new URL('./author.js', import.meta.url), 'utf8').replace('__PAGE__', page)];
  const image = images.find(name => path === `/assets/${name}.jpg`);
  if (image) content = ['image/jpeg', readFileSync(new URL(`./assets/${image}.jpg`, import.meta.url))];
  if (!content) return response.writeHead(404).end();
  response.writeHead(200, { 'Content-Type': content[0], 'Access-Control-Allow-Origin': origin, 'Cache-Control': 'no-store' }).end(content[1]);
}).listen(19025, '127.0.0.1');
