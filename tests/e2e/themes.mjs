import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, symlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { unzipSync, strFromU8 } from 'fflate';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

const workspace = process.env.TESSERA_WORKSPACE_URL;
const cdp = process.env.TESSERA_CDP_URL;
const output = process.env.TESSERA_EVIDENCE_DIR;
assert(workspace && cdp && output, 'Set the disposable workspace URL, Chrome CDP URL and evidence directory.');
assert.equal(new URL(workspace).origin, 'http://localhost:19001');
assert(['localhost', '127.0.0.1'].includes(new URL(cdp).hostname));
const dir = resolve(output);
await mkdir(dir, { recursive: true });
const boardName = 'AUREL — Portfolio overview';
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
  await page.goto(workspace, { waitUntil: 'commit', timeout: 60_000 });
  const layer = page.getByTestId('layer-tree').getByText(boardName, { exact: true });
  await layer.click({ timeout: 90_000 });
}
async function open(page, port, reinstall = false) {
  const url = `http://localhost:${port}/manifest.json`;
  const manifest = await (await fetch(url)).json();
  await page.bringToFront();
  await page.keyboard.press('Control+Alt+p');
  const input = page.getByPlaceholder('Write a plugin URL');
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
  const pending = page.waitForEvent('download', { timeout: 75_000 });
  await control.click();
  const file = await pending;
  assert.equal(await file.failure(), null);
  return readFile(await file.path());
}
async function choose(editor, theme) {
  let iframe = editor.locator('iframe[src*="19015"]');
  if (!(await iframe.count())) {
    await visit(editor);
    iframe = await open(editor, 19015);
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
  assert.equal(png.height, 800);
  await save(`penpot-${theme.toLowerCase()}.png`, Uint8Array.from(bytes));
  const baselines = await ui.locator('pre').evaluate(() => {
    const svg = new TextDecoder().decode(window.fixtureReference.svg);
    return Array.from(new DOMParser().parseFromString(svg, 'image/svg+xml').querySelectorAll('text'),
      text => [text.textContent.trim().replace(/\s+/g, ' '), Number(text.getAttribute('y'))]);
  });
  await save(`native-${theme.toLowerCase()}.json`, { baselines, observation, sha256: digest(Uint8Array.from(bytes)) });
  return { png, baselines, observation };
}
async function capture(pluginPage) {
  await visit(pluginPage);
  const iframe = await open(pluginPage, 19003, process.env.TESSERA_REINSTALL_PLUGIN === '1');
  const ui = iframe.contentFrame();
  async function getZip() {
    await ui.getByRole('button', { name: 'Capture selected boards' }).click();
    await ui.getByRole('status').filter({ hasText: /Capture complete/ }).waitFor();
    const ir = JSON.parse(await ui.getByTestId('ir').textContent());
    assert.equal(ir.tokens.catalog.state, 'value');
    const ack = ui.getByLabel('I acknowledge the partial export findings for this capture.');
    if (await ack.count()) await ack.check();
    await ui.getByRole('button', { name: 'Build project ZIP' }).click();
    await ui.getByTestId('export-status').filter({ hasText: /Project ZIP ready/ }).waitFor();
    const archive = await download(pluginPage, ui.getByRole('link', { name: 'Download project ZIP' }));
    return { archive, ir };
  }
  const first = await getZip();
  const second = await getZip();
  assert.deepEqual(first.archive, second.archive);
  await ui.getByRole('heading', { name: 'React project export' }).scrollIntoViewIfNeeded();
  await iframe.screenshot({ path: join(dir, 'plugin.png') });
  await save('aurel-react-project.zip', first.archive);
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
  await target.setViewportSize({ width: 1240, height: 930 });
  await target.goto(origin);
  await target.getByText('Portfolio overview', { exact: true }).waitFor();
  const fontLoaded = await target.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].some(face => face.family.includes('Tessera Source Sans Pro') && face.status === 'loaded');
  });
  assert(fontLoaded, 'The packaged font did not load.');
  return network;
}

async function compare(target, theme, source, ir, key, label) {
  await target.getByLabel('Preview theme').selectOption(key);
  const board = target.locator('main');
  const image = PNG.sync.read(await board.screenshot({ path: join(dir, `${label}-${theme}.png`), scale: 'css' }));
  assert.equal(image.width, source.png.width);
  assert.equal(image.height, source.png.height);
  const diff = new PNG({ width: image.width, height: image.height });
  const differing = pixelmatch(source.png.data, image.data, diff.data, image.width, image.height, { threshold: 0.1, includeAA: true });
  await save(`${label}-${theme}-diff.png`, PNG.sync.write(diff));
  const actual = new Map(await target.locator('[data-source-id]').evaluateAll(elements => elements.map(el => {
    const { x, y, width, height } = el.getBoundingClientRect();
    const baseline = el.matches('p') ? el.querySelector('span')?.getBoundingClientRect().bottom : undefined;
    const style = getComputedStyle(el);
    return [el.dataset.sourceId, { x, y, width, height, baseline, size: style.fontSize, radius: style.borderRadius,
      opacity: style.opacity, shadow: style.boxShadow, gradient: el.querySelector('svg linearGradient') !== null }];
  })));
  const root = ir.nodes.find(node => node.id === ir.boards[0].root).geometry.pageBounds;
  const lines = new Map();
  for (const [text, y] of source.baselines) lines.set(text, [...lines.get(text) ?? [], y]);
  assert.equal(actual.size, ir.nodes.length);
  const geometry = ir.nodes.map(node => {
    const measured = actual.get(node.id);
    const bounds = node.geometry.pageBounds;
    const expected = { x: bounds.x - root.x, y: bounds.y - root.y, width: bounds.width, height: bounds.height };
    const deltas = Object.keys(expected).map(key => Math.abs(expected[key] - measured[key]));
    if (node.type === 'text') {
      const label = node.text.value.characters.trim().replace(/\s+/g, ' ');
      const matches = lines.get(label)?.filter(y => y >= bounds.y && y <= bounds.y + bounds.height);
      assert(matches?.length === 1 && Number.isFinite(measured.baseline), `Missing or ambiguous native baseline for ${label}`);
      deltas.push(Math.abs(matches[0] - root.y - measured.baseline));
    }
    return { layer: node.name.value, maxCssPx: Math.max(...deltas) };
  });
  const maxGeometry = Math.max(...geometry.map(layer => layer.maxCssPx));
  const fraction = differing / (image.width * image.height);
  print(`${label} ${theme}: ${differing}/${image.width * image.height} differing pixels; ${maxGeometry} CSS px maximum geometry delta.`);
  const measured = name => actual.get(ir.nodes.find(node => node.name.value === name)?.id);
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
    ?? context.pages().find(page => page.url() === 'about:blank') ?? await context.newPage();
  const refs = { light: await reference(editor, 'Light'), dark: await reference(editor, 'Dark') };
  assert.notEqual(refs.light.observation.canvas, refs.dark.observation.canvas, 'The native board did not switch theme.');
  assert.notDeepEqual(refs.light.png.data, refs.dark.png.data, 'The native references must cover distinct authored states.');
  print('Captured distinct native 1200 × 800 light and dark PNGs at 1×.');
  if (!process.env.TESSERA_REFERENCE_DIR) await choose(editor, 'Light');
  const { archive, ir } = await capture(editor);
  const entries = unzipSync(archive);
  const system = JSON.parse(strFromU8(entries['src/design-system/tokens.json']));
  const diagnostics = JSON.parse(strFromU8(entries['export-diagnostics.json']));
  assert(system.contexts.length === 2, 'Expected two authored themes');
  const [light, dark] = system.contexts;
  assert.equal(light.label, 'Light');
  assert.match(dark.label, /Dark$/);
  for (const [theme, item] of Object.entries({ light, dark })) {
    const native = new Map(refs[theme].observation.sets.flatMap(set => set.tokens.map(token => [token.name, token])));
    const alias = item.resolved['semantic.highlight'];
    assert.equal(alias.reference, 'semantic.accent');
    assert.equal(item.resolved['semantic.accent'].reference, 'palette.accent');
    const resolved = native.get('semantic.highlight').resolved;
    assert.equal(alias.value, String(resolved).toLowerCase());
    assert.equal(item.resolved['space.dashboard-gutter'].reference, 'space.panel-padding');
    for (const [name, resolved] of Object.entries(item.resolved)) {
      const observed = native.get(name)?.resolved;
      if (resolved.type === 'color') assert.equal(resolved.value, String(observed).toLowerCase(), `Penpot color differs for ${theme}/${name}`);
      if (typeof observed === 'number') assert.equal(Number.parseFloat(resolved.value), observed, `Penpot scalar differs for ${theme}/${name}`);
    }
  }
  await save('token-extraction.json', { light: refs.light.observation, dark: refs.dark.observation });
  await save('alias-resolution.json', { contexts: system.contexts, bindings: system.bindings });
  await save('diagnostics.json', diagnostics);
  const bound = system.bindings.filter(item => item.name === 'semantic.highlight' && item.property === 'fill');
  assert(bound.length >= 7, 'Expected semantic alias bindings across navigation, vectors and indicators');
  const nativeBindings = new Map(refs.light.observation.bindings.map(item => [item.id, item.tokens]));
  const byId = new Map(ir.nodes.map(node => [node.id, node]));
  for (const binding of system.bindings) assert.equal(nativeBindings.get(byId.get(binding.sourceId).sourceId)?.[binding.property], binding.name);
  const stage = await mkdtemp(join(dir, 'aurel-app-'));
  execFileSync('unzip', ['-q', join(dir, 'aurel-react-project.zip'), '-d', stage]);
  for (const command of [['install'], ['run', 'build']]) print(execFileSync('npm', command, { cwd: stage }).toString().trim());
  const dev = server(stage, 'dev', 19016);
  const production = server(stage, 'preview', 19017);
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
      const hex = item.resolved['semantic.highlight'].value;
      const rgb = `rgb(${(hex.slice(1).match(/../g) ?? []).map(part => parseInt(part, 16)).join(', ')})`;
      assert(ink.every(item => item.value === rgb), `The ${theme} semantic alias did not reach all dependent properties.`);
      switching[`${label}-${theme}`] = { cssTheme: item.key, ink };
    }
    assert.deepEqual(blocked, []);
    assert.deepEqual(errors, []);
  }
  await save('visual-comparison.json', { measurements: metrics, offOriginRequests: 0 });
  await save('theme-switching.json', switching);
  const copy = await mkdtemp(join(dir, 'aurel-propagation-'));
  execFileSync('unzip', ['-q', join(dir, 'aurel-react-project.zip'), '-d', copy]);
  const cssPath = join(copy, 'src/design-system/tokens.css');
  const css = await readFile(cssPath, 'utf8');
  const variable = light.resolved['semantic.accent'].css;
  const replaced = css.replace(new RegExp(`(${variable}: )[^;]+;`), '$1#B842DA;');
  assert.notEqual(replaced, css);
  await writeFile(cssPath, replaced);
  await symlink(join(stage, 'node_modules'), join(copy, 'node_modules'), 'dir');
  const mutation = server(copy, 'dev', 19018);
  await mutation.ready;
  const changedPage = editor;
  const network = await blockedPage(changedPage, mutation.origin);
  const changed = await boundInk(changedPage, bound);
  assert(changed.every(item => item.value === 'rgb(184, 66, 218)'));
  assert.deepEqual(network.blocked, []);
  assert.equal(digest(await readFile(join(dir, 'aurel-react-project.zip'))), digest(archive));
  for (const [path, bytes] of Object.entries(entries)) {
    if (bytes.length === 0 || path === 'src/design-system/tokens.css') continue;
    assert.equal(digest(await readFile(join(copy, path))), digest(bytes), `${path} was modified during the propagation test.`);
  }
  await save('token-propagation.json', { variable, originalZipSha256: digest(archive), onlyChangedFile: 'src/design-system/tokens.css',
    original: switching['production-light'].ink, changed });
  for (const result of Object.values(metrics).flatMap(themes => Object.values(themes))) {
    assert(result.fraction <= 0.01, 'Theme exceeds the 1% pixel gate');
    assert(result.maxGeometry <= 2, 'Theme exceeds the 2 CSS px geometry gate');
  }
  keep = process.env.TESSERA_KEEP_REVIEW === '1';
  if (keep) {
    await blockedPage(editor, production.origin);
    await editor.getByLabel('Preview theme').selectOption(dark.key);
    await editor.screenshot({ path: join(dir, 'theme-selector.png') });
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
