import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';

const page = process.env.MERIDIAN_PAGE ?? '';
if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(page)) throw Error('Set MERIDIAN_PAGE to a disposable page ID.');
const origin = 'http://localhost:19001';
const names = ['home', 'destinations', 'detail', 'about'];
const roles = ['desktop', 'tablet', 'mobile'];
const images = [...names, 'card'].flatMap(name => roles.map(role => `${name}-${role}`));
const manifest = { name: 'MERIDIAN synthetic fixture author', description: 'Authors an isolated connected travel fixture', code: 'author.js', version: 2,
  permissions: ['content:read', 'content:write', 'library:read', 'library:write'] };
const buttons = ['Probe', 'Author', ...names.flatMap(name => ['Light', 'Dark'].map(theme => `${name} ${theme}`)), 'Select boards'];
const html = `<!doctype html><meta charset="utf-8"><title>MERIDIAN fixture</title>
${buttons.map(label => `<button>${label}</button>`).join('')}<pre></pre><script>
const origin = ${JSON.stringify(origin)};
const journal = document.querySelector('pre');
for (const button of document.querySelectorAll('button')) button.onclick = async () => {
  journal.textContent = 'Waiting for Penpot…';
  try {
    const action = button.textContent;
    const photos = action === 'Author' ? Object.fromEntries(await Promise.all(${JSON.stringify(images)}.map(async name => {
      const result = await fetch('/assets/' + name + '.jpg');
      if (!result.ok) throw Error('Could not read the licensed fixture photograph.');
      return [name, new Uint8Array(await result.arrayBuffer())];
    }))) : undefined;
    parent.postMessage({ action, photos }, origin);
  } catch (error) { journal.textContent = JSON.stringify({error: String(error)}); }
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
  const image = images.find(name => path === `/assets/${name}.jpg`);
  if (image) content = ['image/jpeg', readFileSync(new URL(`./assets/${image}.jpg`, import.meta.url))];
  if (!content) return response.writeHead(404).end();
  response.writeHead(200, { 'Content-Type': content[0], 'Access-Control-Allow-Origin': origin, 'Cache-Control': 'no-store' }).end(content[1]);
}).listen(19046, '127.0.0.1');
