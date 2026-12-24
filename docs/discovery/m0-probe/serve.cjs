const {createServer} = require('node:http');
const {readFileSync} = require('node:fs');
const files = new Map([
  ['/manifest.json', 'application/json'],
  ['/probe.js', 'text/javascript'],
  ['/probe.html', 'text/html'],
  ['/fflate.js', 'text/javascript'],
]);
createServer((request, response) => {
  // Penpot appends a build-version query to its manifest request.
  const pathname = new URL(request.url, 'http://localhost').pathname;
  const type = files.get(pathname);
  if (!type) { response.writeHead(404).end(); return; }
  response.writeHead(200, {'Content-Type': type, 'Access-Control-Allow-Origin': 'http://localhost:19001'});
  const file = pathname === '/fflate.js' ? '/node_modules/fflate/esm/browser.js' : pathname;
  response.end(readFileSync(__dirname + file));
}).listen(19002, '127.0.0.1', () => {
  console.log('Probe manifest: http://localhost:19002/manifest.json');
});
