import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';

const page = process.env.KINETIC_PAGE ?? '';
if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(page)) throw Error('Set KINETIC_PAGE to the disposable canvas ID.');
const origin = 'http://localhost:19001';
const photos = ['hero', 'detail'].flatMap(kind => ['desktop', 'tablet', 'mobile'].map(role => `${kind}-${role}`)).concat('preview');
const manifest = { name: 'KINETIC synthetic design author', code: 'author.js', version: 2,
  permissions: ['content:read', 'content:write', 'library:read', 'library:write'] };
const html = `<!doctype html><meta charset="utf-8"><title>KINETIC fixture</title>
${['Author', 'Light', 'Dark', 'Select boards'].map(label => `<button>${label}</button>`).join('')}<pre></pre><script>
const origin = ${JSON.stringify(origin)};
const journal = document.querySelector('pre');
for (const button of document.querySelectorAll('button')) button.onclick = async () => {
  journal.textContent = 'Waiting for Penpot…';
  try {
    const action = button.textContent;
    const images = action === 'Author' ? Object.fromEntries(await Promise.all(${JSON.stringify(photos)}.map(async name => {
      const response = await fetch('/assets/' + name + '.jpg');
      if (!response.ok) throw Error('Photograph unavailable: ' + name);
      return [name, new Uint8Array(await response.arrayBuffer())];
    }))) : undefined;
    parent.postMessage({ action, images }, origin);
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
  let value;
  if (path === '/manifest.json') value = ['application/json', JSON.stringify(manifest)];
  if (path === '/author.html') value = ['text/html', html];
  if (path === '/author.js') value = ['application/javascript', readFileSync(new URL('./author.js', import.meta.url), 'utf8').replace('__PAGE__', page)];
  const image = photos.find(name => path === `/assets/${name}.jpg`);
  if (image) value = ['image/jpeg', readFileSync(new URL(`./assets/${image}.jpg`, import.meta.url))];
  if (!value) return response.writeHead(404).end();
  response.writeHead(200, { 'Content-Type': value[0], 'Access-Control-Allow-Origin': origin, 'Cache-Control': 'no-store' }).end(value[1]);
}).listen(19061, '127.0.0.1');
