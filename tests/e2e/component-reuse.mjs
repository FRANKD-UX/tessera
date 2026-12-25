import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { unzipSync, strFromU8 } from 'fflate';

const dir = resolve(process.env.TESSERA_EVIDENCE_DIR ?? '');
const endpoint = process.env.TESSERA_CDP_URL;
assert(endpoint && process.env.TESSERA_EVIDENCE_DIR, 'Set the existing Chrome CDP endpoint and FORMA evidence directory.');
const archivePath = join(dir, 'tessera-react-project.zip');
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const archive = await readFile(archivePath);
const zipHash = digest(archive);
const entries = unzipSync(archive);
const graph = JSON.parse(strFromU8(entries['src/components/component-manifest.json']));
const byDefinition = new Map(graph.definitions.map(definition => [definition.id, definition]));
const cards = graph.instances.filter(instance => instance.file.endsWith('/ProductCard.tsx'));
const buttons = graph.instances.filter(instance => instance.file.endsWith('/Button.tsx'));
assert.equal(cards.length, 3);
assert.equal(buttons.length, 3);
const expectedNames = ['Oak Lounge Chair', 'Fold Dining Chair', 'Studio Shell Chair'];
const expectedPrices = ['$480', '$365', '$520'];
const expectedBadges = ['NEW', 'STUDIO', 'LIMITED'];

const scratch = resolve(process.env.TESSERA_SCRATCH_DIR ?? '/tmp/opencode');
await mkdir(scratch, { recursive: true });
const stage = await mkdtemp(join(scratch, 'forma-proof-'));
const original = join(stage, 'original');
const modified = join(stage, 'modified');
for (const path of [original, modified]) {
  await mkdir(path);
  execFileSync('unzip', ['-q', archivePath, '-d', path]);
}
const servers = [];
async function runServer(command, cwd, port) {
  const origin = `http://127.0.0.1:${port}`;
  const child = spawn('npm', ['run', command, '--', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
    { cwd, detached: true, stdio: 'ignore' });
  child.unref();
  servers.push(child);
  for (let attempt = 0; attempt < 90; attempt++) {
    if (child.exitCode !== null) throw new Error(`${command} exited (${child.exitCode}).`);
    try { if ((await fetch(origin)).ok) return origin; } catch { /* Local server is starting. */ }
    await new Promise(ready => setTimeout(ready, 250));
  }
  throw new Error(`Could not start ${command} on the review port.`);
}
const chrome = await chromium.connectOverCDP(endpoint, { timeout: 60_000 });
let keep = false;
try {
  execFileSync('npm', ['install'], { cwd: original, stdio: 'inherit', timeout: 120_000 });
  execFileSync('npm', ['run', 'build'], { cwd: original, stdio: 'inherit', timeout: 120_000 });
  await symlink(join(original, 'node_modules'), join(modified, 'node_modules'), 'dir');
  const preview = await runServer('preview', original, 19023);
  const context = chrome.contexts()[0];
  const page = context.pages()[0] ?? await context.newPage();
  await page.bringToFront();
  await page.setViewportSize({ width: 1120, height: 840 });
  let allowed = preview;
  const offOrigin = [];
  await page.route('**/*', route => {
    const origin = new URL(route.request().url()).origin;
    if (origin === allowed) return route.continue();
    offOrigin.push(origin); return route.abort();
  });
  await page.routeWebSocket(/.*/, websocket => {
    if (new URL(websocket.url()).host === new URL(allowed).host) return websocket.connectToServer();
    offOrigin.push(new URL(websocket.url()).origin); return websocket.close();
  });

  async function read(origin) {
    allowed = origin;
    await page.goto(origin);
    await page.getByText('Objects for living', { exact: true }).waitFor();
    return page.evaluate(async ({ cards, buttons, layers, tones }) => {
      await document.fonts.ready;
      await Promise.all([...document.images].map(image => image.decode()));
      const find = id => [...document.querySelectorAll('[data-source-id]')].find(element => element.dataset.sourceId === id);
      return {
        cards: await Promise.all(cards.map(async ({ sourceId }) => {
          const card = find(sourceId);
          const exact = name => layers.filter(layer => layer.name === name).map(layer => find(layer.sourceId)).find(el => el && card.contains(el));
          const material = exact('Material');
          const image = await fetch(card.querySelector('img').currentSrc);
          if (!image.ok) throw new Error('An authored product image was not reachable locally.');
          const checksum = new Uint8Array(await crypto.subtle.digest('SHA-256', await image.arrayBuffer()));
          return { sourceId, name: exact('Product name').textContent, price: exact('Price').textContent,
            material: material.textContent, materialColor: getComputedStyle(material).color, materialDisplay: getComputedStyle(material).display,
            badge: exact('Caption').textContent, asset: Array.from(checksum, byte => byte.toString(16).padStart(2, '0')).join(''), fill: getComputedStyle(card).backgroundColor };
        })),
        buttons: buttons.map(({ sourceId, definitionId }) => {
          const button = find(sourceId);
          const inset = button.querySelector('[aria-hidden]');
          return { sourceId, tone: tones[definitionId], label: button.textContent, fill: getComputedStyle(button).backgroundColor,
            inset: inset ? getComputedStyle(inset).boxShadow : undefined };
        }),
      };
    }, { cards, buttons, layers: graph.layers, tones: Object.fromEntries(buttons.map(item => [item.definitionId,
      byDefinition.get(item.definitionId).variant.axes.find(axis => axis.name === 'Tone')?.value])) });
  }

  const before = await read(preview);
  assert.deepEqual(before.cards.map(card => card.name), expectedNames);
  assert.deepEqual(before.cards.map(card => card.price), expectedPrices);
  assert.deepEqual(before.cards.map(card => card.badge), expectedBadges);
  assert.equal(new Set(before.cards.map(card => card.asset)).size, 3);
  assert.equal(before.cards[1].materialColor, 'rgb(115, 83, 68)');
  assert.equal(before.cards[2].materialDisplay, 'none');
  assert.equal(before.buttons.find(button => button.tone === 'Primary').fill, 'rgb(63, 87, 68)');
  assert.match(before.buttons.find(button => button.tone === 'Outline').inset, /inset/);

  async function edit(path, expression, replacement) {
    const file = join(modified, path);
    const previous = await readFile(file, 'utf8');
    const next = previous.replace(expression, replacement);
    assert.notEqual(next, previous, `Could not find the edit target in ${path}.`);
    await writeFile(file, next);
  }
  const module = 'src/components/ProductCard/ProductCard.module.css';
  const tokens = 'src/design-system/tokens.css';
  await edit(module, /(\.productCard\s*\{[^}]*background-color:\s*)#[a-f\d]{6}/i, '$1#E0EBDD');
  await edit(tokens, /(--tessera-semantic_daction:\s*)[^;]+;/, '$1#704F76;');
  const mutation = await runServer('dev', modified, 19024);
  const after = await read(mutation);
  assert(after.cards.every(card => card.fill === 'rgb(224, 235, 221)'));
  assert.deepEqual(after.cards.map(card => ({ ...card, fill: undefined })), before.cards.map(card => ({ ...card, fill: undefined })));
  assert.equal(after.buttons.find(button => button.tone === 'Primary').fill, 'rgb(112, 79, 118)');
  assert.deepEqual(after.buttons.filter(button => button.tone !== 'Primary'), before.buttons.filter(button => button.tone !== 'Primary'));
  assert.deepEqual(offOrigin, []);
  for (const [path, bytes] of Object.entries(entries)) {
    if (path.endsWith('/') || path === module || path === tokens) continue;
    assert.equal(digest(await readFile(join(modified, path))), digest(bytes), `Unrelated file changed: ${path}`);
  }
  assert.equal(digest(await readFile(archivePath)), zipHash);
  await page.locator('main').screenshot({ path: join(dir, 'component-change.png'), timeout: 90_000 });
  await writeFile(join(dir, 'component-reuse-proof.json'), `${JSON.stringify({ before, after, changedFiles: [module, tokens], originalZipSha256: zipHash, offOriginRequests: offOrigin.length }, null, 2)}\n`);
  await read(preview);
  keep = process.env.TESSERA_KEEP_REVIEW === '1';
  console.log(`Shared implementation and token propagation verified; original ZIP remains ${zipHash}.`);
  if (keep) console.log(`FORMA review: ${preview}; the existing single tab is on the unmodified standalone export.`);
} finally {
  for (const [index, child] of servers.entries()) {
    if (keep && index === 0) continue;
    if (child.pid && child.exitCode === null) {
      try { process.kill(-child.pid, 'SIGTERM'); } catch (error) { if (error.code !== 'ESRCH') throw error; }
    }
  }
  if (keep) await rm(modified, { recursive: true, force: true });
  else await rm(stage, { recursive: true, force: true });
  await chrome.close();
}
