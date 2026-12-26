import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';

const page = process.env.ATLAS_PAGE ?? '';
if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(page)) throw Error('Set ATLAS_PAGE to a disposable page ID.');
const origin = 'http://localhost:19001';
const manifest = { name: 'ATLAS synthetic fixture author', description: 'Creates disposable native-layout fixtures', code: 'author.js', version: 2,
  permissions: ['content:read', 'content:write', 'library:read', 'library:write'] };
const html = `<!doctype html><meta charset=utf-8><title>ATLAS fixture</title>
<button>Probe</button><button>Probe reference</button><button>Author ATLAS</button><button>Light</button><button>Dark</button><button>Compact</button><pre></pre><script>
const origin = ${JSON.stringify(origin)};
const journal = document.querySelector('pre');
for (const button of document.querySelectorAll('button')) button.onclick = () => {
  journal.textContent = 'Waiting for Penpot…';
  parent.postMessage(button.textContent, origin);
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
  if (!content) return response.writeHead(404).end();
  response.writeHead(200, { 'Content-Type': content[0], 'Access-Control-Allow-Origin': origin, 'Cache-Control': 'no-store' }).end(content[1]);
}).listen(19026, '127.0.0.1');
