import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';

const page = process.env.VELORA_PAGE ?? '';
if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(page)) throw Error('Set VELORA_PAGE to the disposable VELORA page ID.');
const penpot = 'http://localhost:19001';
const files = ['hero', 'detail', 'card', 'alternate'].flatMap(key => ['desktop', 'tablet', 'mobile'].map(role => `${key}-${role}`)).concat('preview');
const manifest = { name: 'VELORA synthetic storefront author', code: 'author.js', version: 2,
  permissions: ['content:read', 'content:write', 'library:read', 'library:write'] };
const buttons = ['Author', 'Align categories', 'Light', 'Dark', 'Select boards', 'Read probe copy'];
const html = `<!doctype html><meta charset="utf-8"><title>VELORA fixture</title>${buttons.map(action => `<button>${action}</button>`).join('')}
<pre></pre><script>
const origin = ${JSON.stringify(penpot)};
const report = document.querySelector('pre');
for (const button of document.querySelectorAll('button')) button.onclick = async () => {
  report.textContent = 'Waiting for Penpot…';
  try {
    const action = button.textContent;
    const photos = action === 'Author' ? Object.fromEntries(await Promise.all(${JSON.stringify(files)}.map(async key => {
      const result = await fetch('/assets/' + key + '.jpg');
      if (!result.ok) throw Error('Unable to read licensed photograph ' + key);
      return [key, new Uint8Array(await result.arrayBuffer())];
    }))) : undefined;
    parent.postMessage({ action, photos }, origin);
  } catch (error) { report.textContent = JSON.stringify({ error: String(error) }); }
};
addEventListener('message', event => {
  if (event.origin !== origin || event.source !== parent) return;
  const { references, ...metadata } = event.data;
  window.nativeReferences = references;
  report.textContent = JSON.stringify(metadata);
});</script>`;

createServer((request, response) => {
  const path = new URL(request.url, penpot).pathname;
  let entry;
  if (path === '/manifest.json') entry = ['application/json', JSON.stringify(manifest)];
  if (path === '/author.html') entry = ['text/html', html];
  if (path === '/author.js') entry = ['application/javascript', readFileSync(new URL('./author.js', import.meta.url), 'utf8').replace('__PAGE__', page)];
  const photo = files.find(file => `/assets/${file}.jpg` === path);
  if (photo) entry = ['image/jpeg', readFileSync(new URL(`./assets/${photo}.jpg`, import.meta.url))];
  if (!entry) return response.writeHead(404).end();
  response.writeHead(200, { 'Content-Type': entry[0], 'Access-Control-Allow-Origin': penpot, 'Cache-Control': 'no-store' }).end(entry[1]);
}).listen(19054, '127.0.0.1');
