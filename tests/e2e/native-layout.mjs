import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, symlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { unzipSync, strFromU8 } from 'fflate';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';
import { saveBoardPng } from './screenshot.mjs';

const { TESSERA_WORKSPACE_URL: workspace, TESSERA_CDP_URL: cdp, TESSERA_NATIVE_REFERENCE_DIR: references, TESSERA_EVIDENCE_DIR: evidence } = process.env;
assert(workspace && cdp && references && evidence, 'Set the local fixture workspace, CDP, native reference and evidence paths.');
assert.equal(new URL(workspace).origin, 'http://localhost:19001');
assert(['localhost', '127.0.0.1'].includes(new URL(cdp).hostname));
const supplementary = process.env.TESSERA_LAYOUT_PROBE === '1';
const boardName = supplementary ? 'ATLAS layout API probe' : 'ATLAS — Project operations';
const samples = supplementary ? ['probe'] : ['light', 'dark', 'compact'];
const firstSample = samples[0];
const basePort = Number(process.env.TESSERA_LAYOUT_PORT_BASE ?? (supplementary ? 19031 : 19028));
const output = resolve(evidence);
await mkdir(output, { recursive: true });
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const json = (file, data) => writeFile(join(output, file), `${JSON.stringify(data, null, 2)}\n`);
const saved = [];
const log = message => { saved.push(message); console.log(message); };
const reference = {};
for (const name of samples) {
  const proof = JSON.parse(await readFile(join(references, `native-${name}.json`), 'utf8'));
  const bytes = await readFile(join(references, `penpot-${name}.png`));
  assert.equal(sha256(bytes), proof.sha256);
  assert.equal(proof.observation.board.name, boardName);
  if (!supplementary) assert.equal(proof.observation.theme, name === 'dark' ? 'Dark' : 'Light');
  reference[name] = { ...proof, image: PNG.sync.read(bytes) };
  await writeFile(join(output, `penpot-${name}.png`), bytes);
  await json(`native-${name}.json`, proof);
}
const browser = await chromium.connectOverCDP(cdp, { timeout: 60_000 });
const context = browser.contexts()[0];
assert(context.pages().length <= 1, 'Use one dedicated automation tab.');
const page = context.pages()[0] ?? await context.newPage();
const servers = [];
let keep = false;

async function capture() {
  await page.bringToFront();
  await page.setViewportSize({ width: 1320, height: 950 });
  await page.goto(workspace, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('layer-tree').getByText(boardName, { exact: true }).dispatchEvent('click');
  await page.getByRole('button', { name: 'Main menu' }).dispatchEvent('click');
  await page.getByTestId('plugins').dispatchEvent('click');
  await page.getByText('Plugins manager', { exact: true }).dispatchEvent('click');
  const input = page.getByPlaceholder('Write a plugin URL');
  await input.waitFor();
  const url = 'http://localhost:19003/manifest.json';
  const manifest = await (await fetch(url)).json();
  assert.deepEqual(manifest.permissions, ['content:read', 'library:read', 'allow:downloads']);
  const entry = page.getByText(manifest.name, { exact: true });
  if (!await entry.count()) {
    await input.fill(url);
    await page.getByRole('button', { name: 'Install', exact: true }).dispatchEvent('click');
    await page.getByRole('button', { name: 'Allow', exact: true }).dispatchEvent('click');
  }
  await entry.locator('../..').getByRole('button', { name: 'Open', exact: true }).dispatchEvent('click');
  const iframe = page.locator('iframe[src*="19003"]');
  const ui = iframe.contentFrame();
  await ui.getByTestId('selection').filter({ hasText: /Capture will include only/ }).waitFor();
  async function download() {
    await ui.getByRole('button', { name: 'Capture selected boards' }).dispatchEvent('click');
    try { await ui.getByRole('status').filter({ hasText: /Capture complete/ }).waitFor({ timeout: 45_000 }); }
    catch (error) { console.error(await ui.locator('body').innerText()); throw error; }
    const ir = JSON.parse(await ui.getByTestId('ir').textContent());
    const acknowledge = ui.getByLabel('I acknowledge the partial export findings for this capture.');
    if (await acknowledge.count() && !await acknowledge.isChecked()) await acknowledge.dispatchEvent('click');
    await ui.getByRole('button', { name: 'Build project ZIP' }).dispatchEvent('click');
    await ui.getByTestId('export-status').filter({ hasText: /Project ZIP ready/ }).waitFor();
    const link = ui.getByRole('link', { name: 'Download project ZIP' });
    const pending = page.waitForEvent('download');
    await link.click({ force: true });
    const item = await pending;
    assert.equal(await item.failure(), null);
    return { ir, archive: await readFile(await item.path()) };
  }
  const first = await download();
  const second = await download();
  assert.deepEqual(first.archive, second.archive);
  assert.deepEqual(first.ir, second.ir);
  assert.equal(first.ir.nodes.find(node => node.id === first.ir.boards[0].root).sourceId, reference[firstSample].observation.board.id);
  assert(first.ir.nodes.find(node => node.id === first.ir.boards[0].root).flow);
  await writeFile(join(output, 'atlas-react-project.zip'), first.archive);
  await json('captured-layout.ir.json', first.ir);
  await iframe.screenshot({ path: join(output, 'plugin.png'), timeout: 60_000 });
  log(`Two identical installed-plugin downloads: ${sha256(first.archive)}.`);
  return first;
}

function server(path, mode, port) {
  const origin = `http://127.0.0.1:${port}`;
  const child = spawn('npm', ['run', mode, '--', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
    { cwd: path, stdio: 'ignore', detached: true });
  child.unref(); servers.push(child);
  const ready = (async () => {
    for (let i = 0; i < 100; i++) {
      if (child.exitCode !== null) throw Error(`${mode} exited (${child.exitCode}).`);
      try { if ((await fetch(origin)).ok) return; } catch { /* Starting. */ }
      await new Promise(resolve => setTimeout(resolve, 250));
    }
    throw Error(`No readiness response at ${origin}.`);
  })();
  return { origin, ready };
}

const flatten = (node, output = new Map()) => {
  output.set(node.id, node);
  for (const child of node.children ?? []) flatten(child, output);
  return output;
};

try {
  const { archive, ir } = process.env.TESSERA_REUSE_CAPTURE === '1' ? {
    archive: await readFile(join(output, 'atlas-react-project.zip')), ir: JSON.parse(await readFile(join(output, 'captured-layout.ir.json'), 'utf8')),
  } : await capture();
  const entries = unzipSync(archive);
  const manifest = JSON.parse(strFromU8(entries['export-manifest.json']));
  const components = entries['src/components/component-manifest.json'] ? JSON.parse(strFromU8(entries['src/components/component-manifest.json'])) : { instances: [] };
  const themes = entries['src/design-system/tokens.json'] ? JSON.parse(strFromU8(entries['src/design-system/tokens.json'])) : { contexts: [] };
  const verified = JSON.parse(strFromU8(entries['export-diagnostics.json']));
  const root = ir.nodes.find(node => node.id === ir.boards[0].root);
  assert.equal(root.sourceId, reference[firstSample].observation.board.id);
  assert(manifest.features.includes('native CSS flex') && manifest.features.includes('native CSS grid'));
  const taskCalls = components.instances.filter(item => item.file.endsWith('/TaskCard.tsx'));
  const layoutCss = Object.keys(entries).filter(file => file.endsWith('.css')).map(file => strFromU8(entries[file])).join('\n');
  if (supplementary) {
    assert.match(layoutCss, /grid-template-columns: 65px minmax\(0, 1fr\) minmax\(0, 2fr\)/);
    assert.match(layoutCss, /grid-column: 1 \/ span 2/);
    assert.match(layoutCss, /grid-row: 1 \/ span 2/);
    assert.match(layoutCss, /flex-wrap: wrap/);
  } else {
    assert.equal(taskCalls.length, 3);
    assert.equal(new Set(taskCalls.map(item => item.definitionId)).size, 1);
    assert.match(layoutCss, /grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\) minmax\(0, 1fr\)/);
    assert.match(layoutCss, /row-gap: var\(--tessera-space_ddashboard-gap\)/);
  }
  await json('component-manifest.json', components);
  await json('diagnostics.json', verified);
  const stage = await mkdtemp(join('/tmp/opencode', 'atlas-qualification-'));
  const original = join(stage, 'original');
  await mkdir(original);
  execFileSync('unzip', ['-q', join(output, 'atlas-react-project.zip'), '-d', original]);
  for (const command of [['install'], ['run', 'build']]) log(execFileSync('npm', command, { cwd: original, timeout: 120_000 }).toString().trim());
  const dev = server(original, 'dev', basePort);
  const production = server(original, 'preview', basePort + 1);
  await page.goto('about:blank');
  let allowed;
  const denied = [];
  const issues = [];
  await page.route('**/*', route => {
    const origin = new URL(route.request().url()).origin;
    if (origin === allowed) return route.continue();
    denied.push(origin); return route.abort();
  });
  await page.routeWebSocket(/.*/, ws => {
    if (new URL(ws.url()).host === new URL(allowed).host) return ws.connectToServer();
    denied.push(new URL(ws.url()).origin); return ws.close();
  });
  page.on('pageerror', error => issues.push(error.message));
  async function visit(service, width) {
    await page.goto('about:blank');
    await service.ready;
    allowed = service.origin;
    await page.setViewportSize({ width, height: 900 });
    await page.goto(allowed);
    if (supplementary) await page.locator('main[data-source-id]').waitFor();
    else await page.getByText('Project operations', { exact: true }).waitFor();
    await page.evaluate(() => document.fonts.ready);
  }
  const measured = async () => new Map(await page.locator('[data-source-id]').evaluateAll(elements => elements.map(el => {
    const { x, y, width, height } = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    const baseline = el.matches('p') ? el.querySelector('span')?.getBoundingClientRect().bottom : undefined;
    const richBaseline = el.querySelector('[data-text-baseline]')?.getBoundingClientRect().top;
    return [el.dataset.sourceId, { x, y, width, height, display: s.display, position: s.position, gap: [s.rowGap, s.columnGap],
      columns: s.gridTemplateColumns, direction: s.flexDirection, baseline, richBaseline }];
  })));
  const theme = label => themes.contexts.find(item => label === 'dark' ? item.label.endsWith('Dark') : item.label === 'Light');
  const metrics = {};
  for (const [mode, service] of Object.entries({ development: dev, production })) {
    await visit(service, reference[firstSample].image.width);
    metrics[mode] = {};
    for (const name of samples) {
      const native = reference[name];
      if (name === 'compact') await page.setViewportSize({ width: 936, height: 900 });
      if (!supplementary) await page.getByLabel('Preview theme').selectOption(theme(name).key);
      const expected = flatten(native.observation.board);
      const original = native.image;
      const actual = PNG.sync.read(await saveBoardPng(page, join(output, `${mode}-${name}.png`)));
      assert.deepEqual([actual.width, actual.height], [original.width, original.height]);
      const diff = new PNG({ width: original.width, height: original.height });
      const differing = pixelmatch(original.data, actual.data, diff.data, original.width, original.height, { threshold: .1, includeAA: true });
      await writeFile(join(output, `${mode}-${name}-diff.png`), PNG.sync.write(diff));
      const map = await measured();
      assert.equal(map.size, ir.nodes.length);
      const geometry = ir.nodes.map(node => {
        const src = expected.get(node.sourceId);
        const actual = map.get(node.id);
        const wants = { x: src.bounds.x - native.observation.board.bounds.x, y: src.bounds.y - native.observation.board.bounds.y,
          width: src.bounds.width, height: src.bounds.height };
        return { sourceId: node.id, name: src.name, expected: wants, actual,
          maxCssPx: Math.max(...Object.keys(wants).map(key => Math.abs(wants[key] - actual[key]))) };
      });
      const baselines = ir.nodes.filter(node => node.type === 'text').flatMap(node => {
        const observed = expected.get(node.sourceId).bounds;
        const rich = node.text.value.rich;
        const label = (rich ? node.text.value.characters.split('\n')[0] : node.text.value.characters).trim().replace(/\s+/g, ' ');
        const y = rich ? map.get(node.id).richBaseline : map.get(node.id).baseline;
        if (!Number.isFinite(y)) return [];
        const candidates = native.baselines.filter(([item, y, x]) => (rich ? label.startsWith(item) : label === item) &&
          x >= observed.x - 1 && x <= observed.x + observed.width + 1 && y >= observed.y && y <= observed.y + observed.height).map(line => line[1]);
        assert(candidates.length, `Missing native text baseline for ${label}`);
        const baseline = Math.min(...candidates) - native.observation.board.bounds.y;
        return [{ name: node.name.value, expected: baseline, actual: y, maxCssPx: Math.abs(baseline - y) }];
      });
      const maxGeometry = Math.max(...[...geometry, ...baselines].map(record => record.maxCssPx));
      const layout = name => geometry.find(item => item.name === name).actual;
      const features = supplementary ? {
        reverse: layout('Wrapped reverse row'), grid: layout('Row-major tracks'), overlay: layout('Authored absolute child'), autoGrid: layout('Automatic placement strip'),
      } : { grid: layout('Three-column metric grid'), header: layout('Flexible dashboard header'), panel: layout('Flexible task panel') };
      assert.equal(features.grid.display, 'grid');
      if (supplementary) {
        assert.equal(features.reverse.display, 'flex');
        assert.equal(features.overlay.position, 'absolute');
        assert.equal(features.autoGrid.display, 'grid');
      } else {
        assert.equal(features.header.display, 'flex');
        assert.equal(layout('Task Card').position, 'relative');
      }
      const fraction = differing / (original.width * original.height);
      metrics[mode][name] = { width: original.width, height: original.height, differing, fraction, maxGeometry, geometry, baselines,
        features };
      log(`${mode}/${name}: ${differing}/${original.width * original.height} flagged; maximum geometry ${maxGeometry} CSS px.`);
    }
  }
  assert.deepEqual(denied, []);
  assert.deepEqual(issues, []);
  await json('layout-comparison.json', { threshold: .1, includeAA: true, measurements: metrics, offOriginRequests: denied.length });
  for (const modes of Object.values(metrics)) for (const result of Object.values(modes)) {
    assert(result.fraction <= .01, 'Pixel gate exceeded.');
    assert(result.maxGeometry <= 2, 'Geometry gate exceeded.');
  }
  if (!supplementary) {
  const originalState = metrics.production.light.geometry;
  const compact = metrics.production.compact.geometry;
  const byName = (items, name) => items.find(item => item.name === name);
  assert(byName(compact, 'Three-column metric grid').actual.width < byName(originalState, 'Three-column metric grid').actual.width);
  const descriptions = items => items.filter(item => item.name === 'Task description');
  assert(descriptions(compact).some((item, i) => item.actual.height > descriptions(originalState)[i].actual.height), 'The narrower board must reflow at least one description.');

  const mutation = join(stage, 'spacing-copy');
  await mkdir(mutation);
  execFileSync('unzip', ['-q', join(output, 'atlas-react-project.zip'), '-d', mutation]);
  await symlink(join(original, 'node_modules'), join(mutation, 'node_modules'), 'dir');
  const tokenPath = 'src/design-system/tokens.css';
  const previous = await readFile(join(mutation, tokenPath), 'utf8');
  const changed = previous.replace(/(--tessera-space_dregular:\s*)14px;/, (_, prefix) => `${prefix}22px;`);
  assert.notEqual(changed, previous);
  await writeFile(join(mutation, tokenPath), changed);
  await visit(server(mutation, 'dev', basePort + 2), 1160);
  const revised = await measured();
  const effects = ['Dashboard content', 'Three-column metric grid', 'Flexible task panel'].map((name) => {
    const node = ir.nodes.find(node => node.name.value === name);
    const before = byName(originalState, name).actual;
    const after = revised.get(node.id);
    assert(after.gap.includes('22px'));
    assert(before.gap.includes('14px'));
    return { name, before: before.gap, after: after.gap };
  });
  for (const [path, value] of Object.entries(entries)) {
    if (path.endsWith('/') || path === tokenPath) continue;
    assert.equal(sha256(await readFile(join(mutation, path))), sha256(value));
  }
  assert.equal(sha256(await readFile(join(output, 'atlas-react-project.zip'))), sha256(archive));
  assert.deepEqual(denied, []);
  assert.deepEqual(issues, []);
  await json('layout-mutation.json', { changedFile: tokenPath, originalZipSha256: sha256(archive), effects });
  keep = process.env.TESSERA_KEEP_REVIEW === '1';
  if (keep) {
    await visit(production, 1160);
    await page.getByLabel('Preview theme').selectOption(theme('dark').key);
    log(`Review: ${production.origin}; the unchanged ATLAS preview remains on the single automation tab.`);
  }
  }
  await writeFile(join(output, 'live-checks.txt'), `${saved.join('\n')}\n`);
} finally {
  for (const [index, process] of servers.entries()) {
    if (keep && index === 1) continue;
    if (process.pid && process.exitCode === null) {
      try { globalThis.process.kill(-process.pid, 'SIGTERM'); }
      catch (error) { if (error.code !== 'ESRCH') throw error; }
    }
  }
  await browser.close();
}
