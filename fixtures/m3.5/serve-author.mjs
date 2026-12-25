import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';

const page = process.env.FORMA_PAGE ?? '';
if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(page)) throw new Error('Set FORMA_PAGE to a disposable empty page ID.');
const origin = 'http://localhost:19001';
const photos = ['oak', 'ash', 'shell', 'studio'];
const manifest = { name: 'FORMA synthetic fixture author', description: 'Authors an isolated synthetic furniture storefront', code: 'author.js', version: 2,
  permissions: ['content:read', 'content:write', 'library:read', 'library:write'] };
const html = `<!doctype html><meta charset="utf-8"><title>FORMA author</title>
<button value="author">Author FORMA</button><button value="read">Read public metadata</button><button value="reference">Capture native reference</button><pre></pre><script>
const origin = ${JSON.stringify(origin)};
const journal = document.querySelector('pre');
document.querySelectorAll('button').forEach(button => button.onclick = async () => {
  journal.textContent = 'Waiting for Penpot…';
  try {
    const photos = button.value === 'author' ? Object.fromEntries(await Promise.all(${JSON.stringify(photos)}.map(async name => {
      const response = await fetch('/assets/' + name + '.jpg');
      if (!response.ok) throw Error('Unable to load the synthetic photo.');
      return [name, new Uint8Array(await response.arrayBuffer())];
    }))) : undefined;
    parent.postMessage({ action: button.value, photos }, origin);
  } catch (error) { journal.textContent = JSON.stringify({ error: String(error) }); }
});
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
  const asset = photos.find(name => path === `/assets/${name}.jpg`);
  if (asset) content = ['image/jpeg', readFileSync(new URL(`./assets/${asset}.jpg`, import.meta.url))];
  if (!content) return response.writeHead(404).end();
  response.writeHead(200, { 'Content-Type': content[0], 'Access-Control-Allow-Origin': origin, 'Cache-Control': 'no-store' }).end(content[1]);
}).listen(19020, '127.0.0.1');
