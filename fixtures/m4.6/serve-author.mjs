import { createServer } from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';

const page = process.env.AETHER_PAGE ?? '';
if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(page)) throw Error('Set AETHER_PAGE to a disposable source page.');
const origin = 'http://localhost:19001';
const photos = readdirSync(new URL('./assets/', import.meta.url)).filter(file => /^[a-z-]+\.jpg$/.test(file)).sort();
const manifest = { name: 'AETHER synthetic studio author', code: 'author.js', version: 2,
  permissions: ['content:read', 'content:write', 'library:read', 'library:write'] };
const actions = ['Author', 'Light', 'Dark', 'Dark Work', 'Use Dark', 'Select boards'];
const html = `<!doctype html><meta charset="utf-8"><title>AETHER fixture</title>${actions.map(item => `<button>${item}</button>`).join('')}<pre></pre><script>
const origin = ${JSON.stringify(origin)};
const journal = document.querySelector('pre');
for (const button of document.querySelectorAll('button')) button.onclick = async () => {
  journal.textContent = 'Waiting for Penpot…';
  try {
    const action = button.textContent;
    const photos = action === 'Author' ? Object.fromEntries(await Promise.all(${JSON.stringify(photos)}.map(async file => {
      const bytes = await fetch('/assets/' + file);
      if (!bytes.ok) throw Error('Missing fixture photograph ' + file);
      return [file.slice(0,-4), Uint8Array.from(new Uint8Array(await bytes.arrayBuffer()))];
    }))) : undefined;
    parent.postMessage({ action, photos }, origin);
  } catch (error) { journal.textContent = JSON.stringify({ error: String(error) }); }
};
addEventListener('message', event => {
  if (event.origin !== origin || event.source !== parent) return;
  const { references, ...report } = event.data;
  window.references = references;
  journal.textContent = JSON.stringify(report);
});</script>`;

createServer((request, response) => {
  const path = new URL(request.url, origin).pathname;
  let body;
  if (path === '/manifest.json') body = ['application/json', JSON.stringify(manifest)];
  if (path === '/author.html') body = ['text/html', html];
  if (path === '/author.js') body = ['application/javascript', readFileSync(new URL('./author.js', import.meta.url), 'utf8').replace('__PAGE__', page)];
  const photo = photos.find(file => path === `/assets/${file}`);
  if (photo) body = ['image/jpeg', readFileSync(new URL(`./assets/${photo}`, import.meta.url))];
  if (!body) return response.writeHead(404).end();
  response.writeHead(200, { 'Content-Type': body[0], 'Access-Control-Allow-Origin': origin, 'Cache-Control': 'no-store' }).end(body[1]);
}).listen(19066, '127.0.0.1');
