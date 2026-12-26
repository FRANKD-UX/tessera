import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';

const page = process.env.VELORA_PAGE ?? '';
if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(page)) throw Error('Set VELORA_PAGE to the disposable source page ID.');
const origin = 'http://localhost:19001';
const manifest = { name: 'VELORA synthetic overlay probe', code: 'probe.js', version: 2,
  permissions: ['content:read', 'content:write', 'library:read', 'library:write'] };
const ui = `<!doctype html><meta charset="utf-8"><button>Run overlay probe</button><pre></pre><script>
const parentOrigin = ${JSON.stringify(origin)};
document.querySelector('button').onclick = () => parent.postMessage('probe', parentOrigin);
addEventListener('message', event => {
  if (event.origin === parentOrigin && event.source === parent) document.querySelector('pre').textContent = JSON.stringify(event.data);
});
</script>`;
createServer((request, response) => {
  const path = new URL(request.url, origin).pathname;
  const entry = path === '/manifest.json' ? ['application/json', JSON.stringify(manifest)]
    : path === '/probe.html' ? ['text/html', ui]
    : path === '/probe.js' ? ['application/javascript', readFileSync(new URL('./probe.js', import.meta.url), 'utf8').replace('__PAGE__', page)]
    : undefined;
  if (!entry) return response.writeHead(404).end();
  response.writeHead(200, { 'Content-Type': entry[0], 'Access-Control-Allow-Origin': origin, 'Cache-Control': 'no-store' }).end(entry[1]);
}).listen(19053, '127.0.0.1');
