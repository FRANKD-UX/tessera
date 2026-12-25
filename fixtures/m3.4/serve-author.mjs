import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';

const page = process.env.AUREL_PAGE ?? '';
if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(page)) throw new Error('Set AUREL_PAGE to a disposable empty page ID.');
const origin = 'http://localhost:19001';
const html = `<!doctype html><meta charset="utf-8"><title>AUREL author</title>
<button value="author">Author AUREL</button><button value="rebind">Resume bindings</button><button value="Light">Light</button><button value="Dark">Dark</button><button value="read">Read public metadata</button><pre></pre><script>
document.querySelectorAll('button').forEach(button => button.onclick = () => {
  document.querySelector('pre').textContent = 'Waiting for Penpot…';
  window.fixtureReference = undefined;
  parent.postMessage(button.value, ${JSON.stringify(origin)});
});
addEventListener('message', event => {
  if (event.origin !== ${JSON.stringify(origin)} || event.source !== parent) return;
  const { reference, ...report } = event.data;
  window.fixtureReference = reference;
  document.querySelector('pre').textContent = JSON.stringify(report);
});</script>`;
const routes = new Map([
  ['/manifest.json', ['application/json', JSON.stringify({ name: 'AUREL synthetic fixture author', description: 'Authors an isolated synthetic dashboard', code: 'author.js', version: 2, permissions: ['content:read', 'content:write', 'library:read'] })]],
  ['/author.html', ['text/html', html]],
]);
createServer((request, response) => {
  const path = new URL(request.url, origin).pathname;
  const route = path === '/author.js'
    ? ['application/javascript', readFileSync(new URL('./author.js', import.meta.url), 'utf8').replace('__PAGE__', page)]
    : routes.get(path);
  if (!route) return response.writeHead(404).end();
  response.writeHead(200, { 'Content-Type': route[0], 'Access-Control-Allow-Origin': origin, 'Cache-Control': 'no-store' }).end(route[1]);
}).listen(19015, '127.0.0.1');
