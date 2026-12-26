import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, symlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { unzipSync, strFromU8 } from 'fflate';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';
import { saveBoardPng } from './screenshot.mjs';
import { downloadThroughUi } from './download.mjs';
import { openWorkspace } from './penpot-workspace.mjs';

const workspace = process.env.TESSERA_WORKSPACE_URL;
const cdp = process.env.TESSERA_CDP_URL;
const output = process.env.TESSERA_EVIDENCE_DIR;
assert(workspace && cdp && output, 'Set the disposable workspace URL, Chrome CDP URL and evidence directory.');
assert.equal(new URL(workspace).origin, 'http://localhost:19001');
assert(['localhost', '127.0.0.1'].includes(new URL(cdp).hostname));
const dir = resolve(output);
await mkdir(dir, { recursive: true });
const vertex = process.env.TESSERA_THEME_FIXTURE === 'vertex';
const boardName = vertex ? 'VERTEX — Terrain intelligence' : 'AUREL — Portfolio overview';
const fixturePort = vertex ? 19025 : 19015;
const archiveName = vertex ? 'vertex-react-project.zip' : 'aurel-react-project.zip';
const boardHeight = vertex ? 1056 : 800;
const aliasName = vertex ? 'semantic.signal' : 'semantic.highlight';
const basePort = Number(process.env.TESSERA_THEME_PORT_BASE ?? 19016);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const log = [];
const print = message => { log.push(message); console.log(message); };
const save = (name, data) => writeFile(join(dir, name), typeof data === 'string' || data instanceof Uint8Array ? data : `${JSON.stringify(data, null, 2)}\n`);

const browser = await chromium.connectOverCDP(cdp, { timeout: 60_000 });
const context = browser.contexts()[0];
const servers = [];
let keep = false;
const networks = new WeakMap();
async function visit(page) {
  await page.bringToFront();
  await openWorkspace(page, workspace, { waitUntil: 'commit', timeout: 60_000 });
  const layer = page.getByTestId('layer-tree').getByText(boardName, { exact: true });
  await layer.dispatchEvent('click', {}, { timeout: 90_000 });
}
async function open(page, port, reinstall = false) {
  const url = `http://localhost:${port}/manifest.json`;
  const manifest = await (await fetch(url)).json();
  await page.bringToFront();
  const input = page.getByPlaceholder('Write a plugin URL');
  if (!await input.isVisible()) {
    await page.getByRole('button', { name: 'Main menu' }).dispatchEvent('click');
    await page.getByTestId('plugins').dispatchEvent('click');
    await page.getByText('Plugins manager', { exact: true }).dispatchEvent('click');
  }
  await input.waitFor();
  const plugin = page.getByText(manifest.name, { exact: true });
  if (port === 19003) assert.deepEqual(manifest.permissions, ['content:read', 'library:read', 'allow:downloads']);
  if (reinstall && await plugin.count()) {
    await plugin.locator('../..').getByRole('button', { name: 'Remove plugin' }).dispatchEvent('click');
    await page.getByRole('button', { name: 'Remove plugin', exact: true }).last().dispatchEvent('click');
    await plugin.waitFor({ state: 'detached' });
  }
  if (!await plugin.count()) {
    await input.fill(url);
    await page.getByRole('button', { name: 'Install', exact: true }).dispatchEvent('click');
    await page.getByRole('button', { name: 'Allow', exact: true }).dispatchEvent('click');
  }
  await plugin.locator('../..').getByRole('button', { name: 'Open', exact: true }).dispatchEvent('click');
  const iframe = page.locator(`iframe[src*="${port}"]`);
  await iframe.waitFor({ state: 'attached', timeout: 60_000 });
  return iframe;
}
async function download(page, control) {
  const { bytes } = await downloadThroughUi(page, () => control.click(), { timeout: 75_000 });
  return bytes;
}
async function choose(editor, theme) {
  let iframe = editor.locator(`iframe[src*="${fixturePort}"]`);
  if (!(await iframe.count())) {
    await visit(editor);
    iframe = await open(editor, fixturePort);
  }
  const ui = iframe.contentFrame();
  await ui.getByRole('button', { name: theme, exact: true }).dispatchEvent('click');
  const raw = await ui.locator('pre').filter({ hasText: /"version"|"error"/ }).innerText({ timeout: 120_000 });
  const observation = JSON.parse(raw);
  assert(!observation.error, observation.error);
  assert.equal(observation.version, '2.20.0');
  assert(observation.renderer.includes('render-wasm/v1'));
  assert.deepEqual(observation.themes.filter(item => item.active).map(item => item.name), [theme]);
  print(`Penpot applied ${theme}; bound canvas is ${observation.canvas}.`);
  return { observation, ui };
}
async function reference(editor, theme) {
  const saved = process.env.TESSERA_REFERENCE_DIR;
  if (saved) {
    const key = theme.toLowerCase();
    const metadata = JSON.parse(await readFile(join(saved, `native-${key}.json`), 'utf8'));
    const bytes = await readFile(join(saved, `penpot-${key}.png`));
    assert.equal(metadata.observation.board, boardName);
    assert.deepEqual(metadata.observation.themes.filter(item => item.active).map(item => item.name), [theme]);
    assert.equal(digest(bytes), metadata.sha256);
    await save(`penpot-${key}.png`, bytes);
    return { ...metadata, png: PNG.sync.read(bytes) };
  }
  const { observation, ui } = await choose(editor, theme);
  const bytes = await ui.locator('pre').evaluate(() => Array.from(window.fixtureReference.png));
  const png = PNG.sync.read(Buffer.from(bytes));
  assert.equal(png.width, 1200);
  assert.equal(png.height, boardHeight);
  await save(`penpot-${theme.toLowerCase()}.png`, Uint8Array.from(bytes));
  const baselines = await ui.locator('pre').evaluate(() => {
    const svg = new TextDecoder().decode(window.fixtureReference.svg);
    return Array.from([...new DOMParser().parseFromString(svg, 'image/svg+xml').querySelectorAll('text')].filter(text => !text.closest('[filter]')),
      text => [text.textContent.trim().replace(/\s+/g, ' '), Number(text.getAttribute('y'))]);
  });
  await save(`native-${theme.toLowerCase()}.json`, { baselines, observation, sha256: digest(Uint8Array.from(bytes)) });
  return { png, baselines, observation };
}
async function capture(pluginPage) {
  await visit(pluginPage);
  const iframe = await open(pluginPage, 19003, process.env.TESSERA_REINSTALL_PLUGIN === '1');
  const ui = iframe.contentFrame();
  if (vertex) {
    const images = ui.getByLabel('Read Penpot-hosted image fills');
    if (!await images.isChecked()) await images.dispatchEvent('click');
    assert(await images.isChecked());
  }
  async function getZip() {
    await ui.getByRole('button', { name: 'Capture selected boards' }).dispatchEvent('click');
    await ui.getByRole('status').filter({ hasText: /Capture complete/ }).waitFor();
    const ir = JSON.parse(await ui.getByTestId('ir').textContent());
    assert.equal(ir.tokens.catalog.state, 'value');
    if (vertex) {
      const permissions = ui.getByTestId('image-permission');
      await permissions.nth(2).waitFor();
      assert.equal(await permissions.count(), 3);
      for (const item of await permissions.all()) await item.selectOption('redistribution-permitted');
    }
    const ack = ui.getByLabel('I acknowledge the partial export findings for this capture.');
    if (await ack.count() && !await ack.isChecked()) await ack.dispatchEvent('click');
    await ui.getByRole('button', { name: 'Build project ZIP' }).dispatchEvent('click');
    await ui.getByTestId('export-status').filter({ hasText: /Project ZIP ready/ }).waitFor();
    const archive = await download(pluginPage, ui.getByRole('link', { name: 'Download project ZIP' }));
    return { archive, ir };
  }
  const first = await getZip();
  const second = await getZip();
  assert.deepEqual(first.archive, second.archive);
  assert.deepEqual(first.ir, second.ir);
  await ui.getByRole('heading', { name: 'React project export' }).scrollIntoViewIfNeeded();
  await iframe.screenshot({ path: join(dir, 'plugin.png') });
  await save(archiveName, first.archive);
  if (vertex) {
    await save('selected-board.ir.json', first.ir);
    await save('capture-sha256.txt', `${digest(first.archive)}\n`);
  }
  print(`Two packaged-plugin downloads matched: ${digest(first.archive)}`);
  return first;
}

function server(stage, command, port) {
  const origin = `http://127.0.0.1:${port}`;
  const process = spawn('npm', ['run', command, '--', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
    { cwd: stage, detached: true, stdio: 'ignore' });
  process.unref();
  servers.push(process);
  const ready = (async () => {
    for (let attempt = 0; attempt < 80; attempt++) {
      if (process.exitCode !== null) throw new Error(`${command} exited ${process.exitCode}.`);
      try { if ((await fetch(origin)).ok) return; } catch { /* Starting up. */ }
      await new Promise(resolve => setTimeout(resolve, 250));
    }
    throw new Error(`${command} did not start.`);
  })();
  return { origin, ready };
}

async function blockedPage(target, origin) {
  // Closing the preceding document first avoids counting Penpot reconnects during navigation.
  await target.goto('about:blank');
  let network = networks.get(target);
  if (!network) {
    network = { origin, blocked: [], errors: [] };
    networks.set(target, network);
    target.on('pageerror', error => network.errors.push(error.message));
    await target.route('**/*', route => {
      const host = new URL(route.request().url()).origin;
      if (host === network.origin) return route.continue();
      network.blocked.push(host); return route.abort();
    });
    await target.routeWebSocket(/.*/, ws => {
      if (new URL(ws.url()).host === new URL(network.origin).host) return ws.connectToServer();
      network.blocked.push(new URL(ws.url()).origin); return ws.close();
    });
  }
  network.origin = origin;
  network.blocked = [];
  network.errors = [];
  await target.setViewportSize({ width: 1240, height: boardHeight + 130 });
  await target.goto(origin);
  await target.getByText(vertex ? 'behind the risk.' : 'Portfolio overview', { exact: true }).waitFor();
  const fontLoaded = await target.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map(image => image.decode()));
    return [...document.fonts].some(face => face.family.includes('Tessera Source Sans Pro') && face.status === 'loaded');
  });
  assert(fontLoaded, 'The packaged font did not load.');
  return network;
}

async function compare(target, theme, source, ir, key, label) {
  await target.getByLabel('Preview theme').selectOption(key);
  const image = PNG.sync.read(await saveBoardPng(target, join(dir, `${label}-${theme}.png`)));
  assert.equal(image.width, source.png.width);
  assert.equal(image.height, source.png.height);
  const diff = new PNG({ width: image.width, height: image.height });
  const differing = pixelmatch(source.png.data, image.data, diff.data, image.width, image.height, { threshold: 0.1, includeAA: true });
  await save(`${label}-${theme}-diff.png`, PNG.sync.write(diff));
  const actual = new Map(await target.locator('[data-source-id]').evaluateAll(elements => elements.map(el => {
    const { x, y, width, height } = el.getBoundingClientRect();
    const baseline = el.matches('p') ? el.querySelector('span')?.getBoundingClientRect().bottom : undefined;
    const style = getComputedStyle(el);
    const marker = el.querySelector('[data-text-baseline]');
    return [el.dataset.sourceId, { x, y, width, height, baseline, size: style.fontSize, radius: style.borderRadius,
      display: style.display, background: style.backgroundColor, backdrop: style.backdropFilter, filter: style.filter, overflow: style.overflow,
      opacity: style.opacity, shadow: style.boxShadow, gradient: el.querySelector(':scope > svg linearGradient') !== null,
      radial: el.querySelector(':scope > svg radialGradient') !== null, vector: el.querySelector(':scope > svg path') !== null,
      richBaseline: marker?.getBoundingClientRect().top, contents: el.textContent,
      photo: el.querySelector(':scope > img')?.currentSrc }];
  })));
  const root = ir.nodes.find(node => node.id === ir.boards[0].root).geometry.pageBounds;
  const lines = new Map();
  for (const [text, y] of source.baselines) lines.set(text, [...lines.get(text) ?? [], y]);
  assert.equal(actual.size, ir.nodes.length);
  const geometry = ir.nodes.filter(node => actual.get(node.id).display !== 'none').map(node => {
    const measured = actual.get(node.id);
    const bounds = node.geometry.pageBounds;
    const expected = { x: bounds.x - root.x, y: bounds.y - root.y, width: bounds.width, height: bounds.height };
    const deltas = Object.keys(expected).map(key => Math.abs(expected[key] - measured[key]));
    if (node.type === 'text' && node.text.value.rich) {
      const expected = bounds.y - root.y + node.text.value.rich.lineBaselines[0];
      assert(Number.isFinite(measured.richBaseline), `Missing editable rich baseline for ${node.name.value}`);
      assert.equal(measured.contents.replace(/\s/g, ''), node.text.value.characters.replace(/\s/g, ''));
      deltas.push(Math.abs(expected - measured.richBaseline));
    } else if (node.type === 'text') {
      const label = node.text.value.characters.trim().replace(/\s+/g, ' ');
      const matches = new Set(lines.get(label)?.filter(y => y >= bounds.y && y <= bounds.y + bounds.height));
      assert(matches.size === 1 && Number.isFinite(measured.baseline), `Missing or ambiguous native baseline for ${label}`);
      deltas.push(Math.abs([...matches][0] - root.y - measured.baseline));
    }
    return { layer: node.name.value, maxCssPx: Math.max(...deltas) };
  });
  const maxGeometry = Math.max(...geometry.map(layer => layer.maxCssPx));
  const fraction = differing / (image.width * image.height);
  print(`${label} ${theme}: ${differing}/${image.width * image.height} differing pixels; ${maxGeometry} CSS px maximum geometry delta.`);
  const measured = name => actual.get(ir.nodes.find(node => node.name.value === name)?.id);
  if (vertex) {
    const features = { layeredLinear: measured('Hero layered gradients').gradient, layeredRadial: measured('Hero layered gradients').radial,
      glass: measured('Glass caption').backdrop, blur: measured('Atmospheric blur').filter,
      mask: measured('Rounded telemetry mask').overflow, maskSource: measured('Telemetry mask source').display,
      vector: measured('Masked vector trace').vector, featureShadow: measured('Feature Card').shadow,
      photos: [...actual.values()].filter(item => item.photo).map(item => item.photo.split('/').at(-1)) };
    assert(features.layeredLinear && features.layeredRadial && features.vector);
    assert.match(features.glass, /^blur\(/);
    assert.match(features.blur, /^blur\(/);
    assert.equal(features.mask, 'hidden');
    assert.equal(features.maskSource, 'none');
    assert.notEqual(features.featureShadow, 'none');
    assert.equal(features.photos.length, 4);
    assert.equal(new Set(features.photos).size, 3);
    const regions = ir.nodes.filter(node => node.componentPart?.head || ['Hero layered gradients', 'Glass caption', 'Rounded telemetry mask', 'Editorial introduction'].includes(node.name.value)).map(node => {
      const b = node.geometry.pageBounds;
      const left = Math.max(0, Math.floor(b.x - root.x));
      const top = Math.max(0, Math.floor(b.y - root.y));
      const right = Math.min(image.width, Math.round(b.x - root.x + b.width));
      const bottom = Math.min(image.height, Math.round(b.y - root.y + b.height));
      let changed = 0;
      for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) {
        const i = 4 * (y * image.width + x);
        changed += Number(diff.data[i] === 255 && diff.data[i + 1] === 0 && diff.data[i + 2] === 0);
      }
      return { name: node.name.value, sourceId: node.id, definition: node.component.value, changed, pixels: (right - left) * (bottom - top) };
    });
    return { width: image.width, height: image.height, threshold: 0.1, includeAA: true, differing, fraction, maxGeometry, geometry, features, regions };
  }
  const features = { labelSize: measured('Net asset value').size, panelRadius: measured('Net asset value card').radius,
    allocationOpacity: measured('Fixed income allocation bar').opacity, chartGradient: measured('Performance vector area').gradient,
    panelShadow: measured('Net asset value card').shadow };
  assert.equal(features.labelSize, '14px');
  assert.equal(features.panelRadius, '16px');
  assert.equal(features.allocationOpacity, '0.78');
  assert.equal(features.chartGradient, true);
  assert.notEqual(features.panelShadow, 'none');
  const samples = [[5, 60, 'sidebar'], [230, 235, 'canvas'], [355, 249, 'metric panel'], [1100, 701, 'holdings panel'],
    [949, 402, 'allocation fill'], [374, 514, 'gradient chart'], [998, 270, 'shadow outside card']].map(([x, y, feature]) => {
    const offset = (image.width * y + x) * 4;
    const native = [...source.png.data.subarray(offset, offset + 4)];
    const exported = [...image.data.subarray(offset, offset + 4)];
    const maxChannelDelta = Math.max(...native.map((channel, index) => Math.abs(channel - exported[index])));
    assert(maxChannelDelta <= 12, `${theme}: ${feature} differs at ${x},${y} (${maxChannelDelta} / 255).`);
    return { x, y, feature, native, exported, maxChannelDelta };
  });
  return { width: image.width, height: image.height, threshold: 0.1, includeAA: true, differing, fraction, maxGeometry, geometry, samples, features };
}

async function boundInk(page, bindings) {
  return page.evaluate(bindings => bindings.map(binding => {
    const layer = [...document.querySelectorAll('[data-source-id]')].find(element => element.dataset.sourceId === binding.sourceId);
    const value = layer?.querySelector('svg path') ? getComputedStyle(layer.querySelector('svg path')).fill
      : layer?.matches('p') ? getComputedStyle(layer).color : layer ? getComputedStyle(layer).backgroundColor : null;
    return { ...binding, value };
  }), bindings);
}

try {
  const fileId = new URL(workspace).searchParams.get('file-id');
  const editor = context.pages().find(page => new URL(page.url()).searchParams.get('file-id') === fileId)
    ?? context.pages()[0] ?? await context.newPage();
  if (vertex && process.env.TESSERA_AUTHOR_FIXTURE === '1') {
    await openWorkspace(editor, workspace, { waitUntil: 'domcontentloaded' });
    const ui = (await open(editor, fixturePort)).contentFrame();
    await ui.getByRole('button', { name: 'Author VERTEX' }).dispatchEvent('click');
    const result = JSON.parse(await ui.locator('pre').filter({ hasText: /"version"|"error"/ }).innerText({ timeout: 180_000 }));
    assert(!result.error, result.error);
    assert.equal(result.board, boardName);
    print(`Authored VERTEX with ${result.components.length} public component heads.`);
  }
  const refs = { light: await reference(editor, 'Light'), dark: await reference(editor, 'Dark') };
  assert.notEqual(refs.light.observation.canvas, refs.dark.observation.canvas, 'The native board did not switch theme.');
  assert.notDeepEqual(refs.light.png.data, refs.dark.png.data, 'The native references must cover distinct authored states.');
  print(`Captured distinct native 1200 × ${boardHeight} light and dark PNGs at 1×.`);
  if (!process.env.TESSERA_REFERENCE_DIR) await choose(editor, 'Light');
  async function resumeCapture() {
    assert(vertex && process.env.TESSERA_REFERENCE_DIR, 'Saved capture requires the VERTEX fixture and verified native references.');
    const archive = await readFile(join(dir, archiveName));
    assert.equal(digest(archive), (await readFile(join(dir, 'capture-sha256.txt'), 'utf8')).trim());
    print(`Resumed from the verified identical packaged VERTEX downloads: ${digest(archive)}`);
    return { archive, ir: JSON.parse(await readFile(join(dir, 'selected-board.ir.json'), 'utf8')) };
  }
  const { archive, ir } = await (process.env.TESSERA_REUSE_CAPTURE === '1' ? resumeCapture() : capture(editor));
  const entries = unzipSync(archive);
  const system = JSON.parse(strFromU8(entries['src/design-system/tokens.json']));
  const componentGraph = vertex ? JSON.parse(strFromU8(entries['src/components/component-manifest.json'])) : undefined;
  const diagnostics = JSON.parse(strFromU8(entries['export-diagnostics.json']));
  assert(system.contexts.length === 2, 'Expected two authored themes');
  const [light, dark] = system.contexts;
  assert.equal(light.label, 'Light');
  assert.match(dark.label, /Dark$/);
  for (const [theme, item] of Object.entries({ light, dark })) {
    const native = new Map(refs[theme].observation.sets.flatMap(set => set.tokens.map(token => [token.name, token])));
    const alias = item.resolved[aliasName];
    assert.equal(alias.reference, 'semantic.accent');
    assert.equal(item.resolved['semantic.accent'].reference, 'palette.accent');
    const resolved = native.get(aliasName).resolved;
    assert.equal(alias.value, String(resolved).toLowerCase());
    if (!vertex) assert.equal(item.resolved['space.dashboard-gutter'].reference, 'space.panel-padding');
    for (const [name, resolved] of Object.entries(item.resolved)) {
      const observed = native.get(name)?.resolved;
      if (resolved.type === 'color') assert.equal(resolved.value, String(observed).toLowerCase(), `Penpot color differs for ${theme}/${name}`);
      if (typeof observed === 'number') assert.equal(Number.parseFloat(resolved.value), observed, `Penpot scalar differs for ${theme}/${name}`);
    }
  }
  await save('token-extraction.json', { light: refs.light.observation, dark: refs.dark.observation });
  await save('alias-resolution.json', { contexts: system.contexts, bindings: system.bindings });
  await save('diagnostics.json', diagnostics);
  const bound = system.bindings.filter(item => item.name === aliasName && item.property === 'fill');
  assert(bound.length >= 7, 'Expected semantic alias bindings across navigation, vectors and indicators');
  const nativeBindings = new Map(refs.light.observation.bindings.map(item => [item.id, item.tokens]));
  const byId = new Map(ir.nodes.map(node => [node.id, node]));
  for (const binding of system.bindings) assert.equal(nativeBindings.get(byId.get(binding.sourceId).sourceId)?.[binding.property], binding.name);
  let cards = [];
  if (vertex) {
    const manifests = JSON.parse(strFromU8(entries['export-manifest.json']));
    assert.equal(manifests.assets.filter(asset => asset.mime === 'image/jpeg').length, 3);
    assert.equal(refs.light.observation.boardId, byId.get(ir.boards[0].root).sourceId);
    assert.equal(refs.dark.observation.boardId, refs.light.observation.boardId);
    cards = componentGraph.instances.filter(instance => instance.file.endsWith('/FeatureCard.tsx'));
    assert.equal(cards.length, 3);
    assert.equal(new Set(cards.map(card => card.definitionId)).size, 1);
    assert.equal(componentGraph.instances.filter(instance => instance.file.endsWith('/PricingCard.tsx')).length, 2);
    assert.equal(componentGraph.instances.filter(instance => instance.file.endsWith('/Navigation.tsx')).length, 2);
    for (const [file, axis, values] of [['Action', 'Tone', ['Primary', 'Secondary']], ['StatusBadge', 'Kind', ['Live', 'Verified']]]) {
      const source = strFromU8(entries[`src/components/${file}/${file}.tsx`]);
      for (const value of values) assert(source.includes(`"${axis}": "${value}"`));
    }
    for (const change of ['asset', 'paint', 'text', 'tokens']) assert(componentGraph.layers.some(layer => layer.comparison === 'derived' && layer.differences.includes(change)));
    const source = new Map(refs.light.observation.components.map(item => [item.shape, item]));
    for (const item of componentGraph.instances) {
      const native = source.get(byId.get(item.sourceId).sourceId);
      assert.equal(item.definitionId, `component:${native.library}:${native.definition}`);
    }
    await save('component-manifest.json', componentGraph);
  }
  const stage = await mkdtemp(join(dir, vertex ? 'vertex-app-' : 'aurel-app-'));
  execFileSync('unzip', ['-q', join(dir, archiveName), '-d', stage]);
  for (const command of [['install'], ['run', 'build']]) print(execFileSync('npm', command, { cwd: stage }).toString().trim());
  const dev = server(stage, 'dev', basePort);
  const production = server(stage, 'preview', basePort + 1);
  const metrics = {};
  const switching = {};
  for (const [label, service] of Object.entries({ development: dev, production })) {
    await service.ready;
    const page = editor;
    const { blocked, errors } = await blockedPage(page, service.origin);
    metrics[label] = {};
    for (const [theme, item] of Object.entries({ light, dark })) {
      metrics[label][theme] = await compare(page, theme, refs[theme], ir, item.key, label);
      const ink = await boundInk(page, bound);
      const hex = item.resolved[aliasName].value;
      const rgb = `rgb(${(hex.slice(1).match(/../g) ?? []).map(part => parseInt(part, 16)).join(', ')})`;
      assert(ink.every(item => item.value === rgb), `The ${theme} semantic alias did not reach all dependent properties.`);
      switching[`${label}-${theme}`] = { cssTheme: item.key, ink };
    }
    assert.deepEqual(blocked, []);
    assert.deepEqual(errors, []);
  }
  await save('visual-comparison.json', { measurements: metrics, offOriginRequests: 0 });
  await save('theme-switching.json', switching);
  const copy = await mkdtemp(join(dir, vertex ? 'vertex-propagation-' : 'aurel-propagation-'));
  execFileSync('unzip', ['-q', join(dir, archiveName), '-d', copy]);
  const cssPath = join(copy, 'src/design-system/tokens.css');
  const css = await readFile(cssPath, 'utf8');
  const variable = light.resolved['semantic.accent'].css;
  const replaced = css.replace(new RegExp(`(${variable}: )[^;]+;`), '$1#B842DA;');
  assert.notEqual(replaced, css);
  await writeFile(cssPath, replaced);
  const changedFiles = ['src/design-system/tokens.css'];
  const sharedStyles = vertex ? 'src/components/FeatureCard/FeatureCard.module.css' : undefined;
  async function cardState(page) {
    return page.evaluate(ids => ids.map(id => {
      const card = [...document.querySelectorAll('[data-source-id]')].find(el => el.dataset.sourceId === id);
      return { id, text: [...card.querySelectorAll('p')].map(text => text.textContent.trim()).join(' '), background: getComputedStyle(card).backgroundColor,
        image: card.querySelector('img').currentSrc.split('/').at(-1)?.match(/image-([0-9a-f]{64})/)?.[1] };
    }), cards.map(card => card.sourceId));
  }
  let beforeCards;
  if (sharedStyles) {
    await editor.getByLabel('Preview theme').selectOption(light.key);
    beforeCards = await cardState(editor);
    const path = join(copy, sharedStyles);
    const original = await readFile(path, 'utf8');
    const replacement = original.replace(/(\.featureCard\s*\{[^}]*background-color:\s*)var\(--tessera-semantic_dsurface\)/, '$1#F3DFC7');
    assert.notEqual(replacement, original);
    await writeFile(path, replacement);
    changedFiles.push(sharedStyles);
  }
  await symlink(join(stage, 'node_modules'), join(copy, 'node_modules'), 'dir');
  const mutation = server(copy, 'dev', basePort + 2);
  await mutation.ready;
  const changedPage = editor;
  const network = await blockedPage(changedPage, mutation.origin);
  const changed = await boundInk(changedPage, bound);
  assert(changed.every(item => item.value === 'rgb(184, 66, 218)'));
  assert.deepEqual(network.blocked, []);
  assert.equal(digest(await readFile(join(dir, archiveName))), digest(archive));
  for (const [path, bytes] of Object.entries(entries)) {
    if (bytes.length === 0 || changedFiles.includes(path)) continue;
    assert.equal(digest(await readFile(join(copy, path))), digest(bytes), `${path} was modified during the propagation test.`);
  }
  await save('token-propagation.json', { variable, originalZipSha256: digest(archive), onlyChangedFile: 'src/design-system/tokens.css',
    original: switching['production-light'].ink, changed });
  if (sharedStyles) {
    const after = await cardState(editor);
    assert(after.every(card => card.background === 'rgb(243, 223, 199)'));
    assert.deepEqual(after.map(card => [card.id, card.text, card.image]), beforeCards.map(card => [card.id, card.text, card.image]));
    assert(after[0].text.includes('LIVE Parcel screening') && after[1].text.includes('VERIFIED Watershed models') &&
      after[2].text.includes('LIVE Portfolio monitoring'));
    await save('component-propagation.json', { changedFiles, before: beforeCards, after, originalZipSha256: digest(archive), offOriginRequests: network.blocked.length });
    await saveBoardPng(editor, join(dir, 'modified-copy.png'));
  }
  for (const result of Object.values(metrics).flatMap(themes => Object.values(themes))) {
    assert(result.fraction <= 0.01, 'Theme exceeds the 1% pixel gate');
    assert(result.maxGeometry <= 2, 'Theme exceeds the 2 CSS px geometry gate');
  }
  keep = process.env.TESSERA_KEEP_REVIEW === '1';
  if (keep) {
    await blockedPage(editor, production.origin);
    await editor.getByLabel('Preview theme').selectOption(dark.key);
    if (vertex) await saveBoardPng(editor, join(dir, 'review-preview.png'));
    else await editor.screenshot({ path: join(dir, 'theme-selector.png') });
    print(`Review app: ${production.origin}; the reusable qualification tab is on the Dark preview.`);
  }
  await save('live-checks.txt', `${log.join('\n')}\n`);
} finally {
  for (const [index, process] of servers.entries()) {
    if (keep && index === 1) continue;
    if (process.pid && process.exitCode === null) {
      try { globalThis.process.kill(-process.pid, 'SIGTERM'); } catch (error) { if (error.code !== 'ESRCH') throw error; }
    }
  }
  await browser.close();
}
