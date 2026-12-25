import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';

const pageId = process.env.EFFECTS_PAGE ?? '';
if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(pageId)) {
  throw new Error('Set EFFECTS_PAGE to the ID of the designated empty synthetic page.');
}
const penpotOrigin = 'http://localhost:19001';
const script = readFileSync(new URL('./author.js', import.meta.url), 'utf8').replace('__PAGE__', pageId);
const manifest = {
  name: 'M3.3 synthetic effects author', description: 'Create only the designated empty synthetic board',
  code: 'author.js', version: 2, permissions: ['content:read', 'content:write'],
};
const html = `<!doctype html><meta charset="utf-8">
<button>Author synthetic effects board</button><pre></pre><script>
const origin = ${JSON.stringify(penpotOrigin)};
document.querySelector('button').onclick = event => {
  event.currentTarget.disabled = true;
  parent.postMessage('build-m33-fixture', origin);
};
addEventListener('message', event => {
  if (event.origin === origin && event.source === parent) document.querySelector('pre').textContent = JSON.stringify(event.data);
});</script>`;
const routes = new Map([
  ['/manifest.json', ['application/json', JSON.stringify(manifest)]],
  ['/author.js', ['application/javascript', script]],
  ['/author.html', ['text/html', html]],
]);
createServer((request, response) => {
  const route = routes.get(new URL(request.url, 'http://localhost').pathname);
  if (!route) return response.writeHead(404).end();
  response.writeHead(200, { 'Content-Type': route[0], 'Access-Control-Allow-Origin': penpotOrigin }).end(route[1]);
}).listen(19012, '127.0.0.1');
