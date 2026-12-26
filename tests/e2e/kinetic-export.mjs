import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { unzipSync, strFromU8 } from 'fflate';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';
import { downloadThroughUi } from './download.mjs';
import { cases, overlayTargets, pages, roles, widths } from './kinetic-cases.mjs';
import { frameMotion, installObserver, liveMotion, raster } from './kinetic-motion-samples.mjs';

const { TESSERA_CDP_URL: cdp, TESSERA_WORKSPACE_URL: workspace, TESSERA_NATIVE_REFERENCE_DIR: native, TESSERA_EVIDENCE_DIR: out } = process.env;
assert(cdp && workspace && native && out);
assert(['127.0.0.1', 'localhost'].includes(new URL(cdp).hostname));
assert.equal(new URL(workspace).origin, 'http://localhost:19001');
await mkdir(out, { recursive: true });
const read = async (dir, file) => JSON.parse(await readFile(join(dir, file), 'utf8'));
const save = (name, value) => writeFile(join(out, name), `${JSON.stringify(value, null, 2)}\n`);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const reference = { light: await read(native, 'light.json'), dark: await read(native, 'dark.json') };
const sequences = await read(native, 'native-motion.json');
const browser = await chromium.connectOverCDP(cdp);
const [context] = browser.contexts();
assert.equal(context.pages().length, 1);
const [page] = context.pages();
const servers = [];
let keep = false;

async function capture() {
  assert.equal(new URL(page.url()).searchParams.get('file-id'), new URL(workspace).searchParams.get('file-id'), 'Select the authored KINETIC boards first.');
  await page.setViewportSize({ width: 1440, height: 1050 });
  const input = page.getByPlaceholder('Write a plugin URL');
  if (!await input.isVisible()) {
    await page.getByRole('button', { name: 'Main menu' }).dispatchEvent('click');
    await page.getByTestId('plugins').dispatchEvent('click');
    await page.getByText('Plugins manager', { exact: true }).dispatchEvent('click');
  }
  await input.waitFor();
  const origin = 'http://localhost:19003';
  const manifest = await (await fetch(`${origin}/manifest.json`)).json();
  assert.deepEqual(manifest.permissions, ['content:read', 'library:read', 'allow:downloads']);
  const entry = page.getByText(manifest.name, { exact: true });
  if (!await entry.count()) {
    await input.fill(`${origin}/manifest.json`);
    await page.getByRole('button', { name: 'Install', exact: true }).dispatchEvent('click');
    await page.getByRole('button', { name: 'Allow', exact: true }).dispatchEvent('click');
  }
  await entry.locator('../..').getByRole('button', { name: 'Open', exact: true }).dispatchEvent('click');
  const iframe = page.locator('iframe[src*="19003"]');
  const ui = iframe.contentFrame();
  await ui.getByTestId('selection').filter({ hasText: /Capture will include only/ }).waitFor();
  const images = ui.getByLabel('Read Penpot-hosted image fills');
  if (!await images.isChecked()) await images.dispatchEvent('click');

  async function exportOne() {
    const capture = ui.getByRole('button', { name: 'Capture selected boards' });
    for (let attempt = 0; ; attempt++) {
      await capture.dispatchEvent('click');
      const status = ui.getByRole('status').filter({ hasText: /Capture complete|Capture stopped/ });
      const message = await status.innerText({ timeout: 100_000 });
      if (message.includes('Capture complete')) break;
      const body = await ui.locator('body').innerText();
      assert(attempt < 2 && body.includes('The source changed during capture'), body);
      await ui.getByRole('button', { name: 'Refresh selection' }).dispatchEvent('click');
    }
    const ir = JSON.parse(await ui.getByTestId('ir').textContent());
    assert.equal(ir.boards.length, 9);
    const ids = new Map(ir.boards.map(board => [ir.nodes.find(node => node.id === board.root).sourceId, board.id]));
    const idOf = key => ids.get(reference.light.boards[key].id);
    for (const { key, name } of overlayTargets) {
      const label = `KINETIC / ${key}`;
      const opt = ui.getByLabel(`Use ${label} as an overlay`, { exact: true });
      if (!await opt.isChecked()) await opt.dispatchEvent('click');
      await ui.getByLabel(`${label} accessible name`).fill(name);
      await ui.getByLabel(`${label} modality`).selectOption('modal');
    }
    const alignment = ui.getByLabel('Use board alignment only after verifying automatic anchors are the base board');
    if (!await alignment.isChecked()) await alignment.dispatchEvent('click');
    const routed = ui.getByLabel('Configure routed pages');
    if (!await routed.isChecked()) await routed.dispatchEvent('click');
    await ui.getByLabel('Routed Tablet starts at (px)').fill('768');
    await ui.getByLabel('Routed Desktop starts at (px)').fill('1200');
    for (const [index, item] of pages.entries()) {
      const number = index + 1;
      if (!await ui.getByLabel(`Page ${number} name`, { exact: true }).count()) await ui.getByRole('button', { name: 'Add logical page' }).dispatchEvent('click');
      await ui.getByLabel(`Page ${number} name`, { exact: true }).fill(item.name);
      await ui.getByLabel(`Page ${number} path`, { exact: true }).fill(item.path);
      for (const role of roles) await ui.getByLabel(`Page ${number} ${role} board`, { exact: true }).selectOption(idOf(`${item.key}-${role}`));
    }
    const landing = ui.getByLabel('Make page 1 the landing page');
    if (!await landing.isChecked()) await landing.dispatchEvent('click');
    const configured = JSON.parse(await ui.getByTestId('routing-ir').textContent());
    const actual = new Map([...configured.interactions, ...configured.overlayActions].filter(item => item.animation).map(action => [action.sourceId, action.animation]));
    for (const board of Object.values(reference.light.boards)) for (const layer of board.layers) {
      for (const action of layer.actions.filter(item => item.animation)) {
        assert.deepEqual(actual.get(ir.nodes.find(node => node.sourceId === layer.id)?.id), action.animation, layer.name);
      }
    }
    const permissions = await ui.getByTestId('image-permission').all();
    assert.equal(permissions.length, 7);
    for (const permission of permissions) await permission.selectOption('redistribution-permitted');
    const acknowledge = ui.getByLabel('I acknowledge the partial export findings for this capture.');
    if (await acknowledge.count() && !await acknowledge.isChecked()) await acknowledge.dispatchEvent('click');
    await ui.getByRole('button', { name: 'Build project ZIP' }).dispatchEvent('click');
    await ui.getByTestId('export-status').filter({ hasText: /Project ZIP ready/ }).waitFor();
    const { bytes: archive } = await downloadThroughUi(page, () => ui.getByRole('link', { name: 'Download project ZIP' }).click({ force: true }));
    return { ir: configured, archive };
  }
  const first = await exportOne();
  assert.deepEqual(first, await exportOne());
  await save('motion.ir.json', first.ir);
  await save('capture.json', { sha256: digest(first.archive), installedPluginPermissions: manifest.permissions, byteIdenticalDownloads: 2 });
  await writeFile(join(out, 'kinetic-react-project.zip'), first.archive);
  await ui.getByRole('heading', { name: 'React project export' }).scrollIntoViewIfNeeded();
  await iframe.screenshot({ path: join(out, 'plugin.png') });
  console.log(`Actual installed-plugin ZIPs match: ${digest(first.archive)}.`);
  return first;
}

async function serve(stage, script, port) {
  const child = spawn('npm', ['run', script, '--', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { cwd: stage, stdio: 'ignore', detached: true });
  child.unref(); servers.push(child);
  const url = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 100; i++) {
    if (child.exitCode !== null) throw Error(`${script} exited ${child.exitCode}`);
    try { if ((await fetch(url)).ok) return url; } catch { /* Starting. */ }
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  throw Error(`${script} server never became ready`);
}

function measuredTiming(tracks) {
  return tracks.map(({ start, done, endTime, raf, canceled }) => {
    const gaps = raf.slice(1).map((item, index) => item.now - raf[index].now);
    return { expected: endTime, elapsed: Number.isFinite(start) ? done - start : null,
      differenceMs: Number.isFinite(start) ? Math.abs(done - start - endTime) : null, maxRafGapMs: Math.max(0, ...gaps), canceled: Boolean(canceled) };
  });
}

try {
  const { ir, archive } = process.env.TESSERA_REUSE_CAPTURE === '1' ? { ir: await read(out, 'motion.ir.json'), archive: await readFile(join(out, 'kinetic-react-project.zip')) } : await capture();
  assert.equal(digest(archive), (await read(out, 'capture.json')).sha256);
  const files = unzipSync(archive);
  const text = path => strFromU8(files[path]);
  const manifest = JSON.parse(text('export-manifest.json'));
  assert.deepEqual(manifest.navigation, ir.interactions);
  assert.deepEqual(manifest.overlayActions, ir.overlayActions);
  assert.equal(manifest.assets.filter(asset => asset.mime === 'image/jpeg').length, 7);
  for (const asset of manifest.assets) assert.equal(digest(files[asset.path]), asset.sha256);
  const componentManifest = JSON.parse(text('src/components/component-manifest.json'));
  assert.equal(componentManifest.instances.filter(item => item.file.endsWith('/RangeSpecification.tsx')).length, 12);
  await save('export-manifest.json', manifest);
  await save('component-manifest.json', componentManifest);
  for (const path of ['src/motion.ts', 'src/navigation.tsx', 'src/overlays.tsx', 'src/pages/routed-pages.tsx', 'export-diagnostics.json']) {
    await writeFile(join(out, path.startsWith('src/') ? `generated-${path.split('/').at(-1)}` : path), files[path]);
  }
  const stage = await mkdtemp(join('/tmp/opencode', 'kinetic-original-'));
  execFileSync('unzip', ['-q', join(out, 'kinetic-react-project.zip'), '-d', stage]);
  for (const args of [['ci'], ['run', 'build']]) console.log(execFileSync('npm', args, { cwd: stage, timeout: 120_000 }).toString());
  const basePort = Number(process.env.TESSERA_KINETIC_PORT_BASE ?? 19062);
  const dev = await serve(stage, 'dev', basePort), prod = await serve(stage, 'preview', basePort + 1);
  const denied = [], errors = [];
  await page.goto('about:blank');
  let origin = dev;
  await page.route('**/*', route => {
    const requestOrigin = new URL(route.request().url()).origin;
    if (requestOrigin === origin) return route.continue();
    denied.push(requestOrigin); return route.abort();
  });
  await page.routeWebSocket(/.*/, socket => {
    if (new URL(socket.url()).host === new URL(origin).host) return socket.connectToServer();
    denied.push(new URL(socket.url()).origin); return socket.close();
  });
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(installObserver);
  const tokens = JSON.parse(text('src/design-system/tokens.json'));
  const themes = Object.fromEntries(tokens.contexts.map(item => [item.label === 'Light' ? 'light' : 'dark', item.key]));
  const nodeIds = new Map(ir.nodes.map(node => [node.sourceId, node.id]));
  const resolvePath = key => pages.find(item => item.key === key.split('-')[0]).path;
  const overlay = key => page.getByRole('dialog', { name: overlayTargets.find(item => item.key === key).name, exact: true });
  const action = (text, role = 'button') => page.getByRole(role, { name: text, exact: true });
  async function visit(key, appearance = 'light') {
    const role = key.split('-')[1];
    const path = resolvePath(key);
    await page.setViewportSize({ width: widths[role], height: 1250 });
    await page.goto(origin + path);
    await page.locator(`[data-logical-page="${path}"][data-viewport-layout="${role}"]`).waitFor();
    await page.getByLabel('Preview theme').selectOption(themes[appearance]);
    await ready();
  }
  const ready = () => page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map(image => image.decode())); });
  const noPlayers = () => page.waitForFunction(() => document.getAnimations().length === 0 && !document.querySelector('[data-motion-surface="outgoing"]'));
  const verifyPath = async path => {
    await page.locator(`[data-logical-page="${path}"]`).waitFor();
    assert.equal(new URL(page.url()).pathname, path);
  };
  const press = async (name, role = 'button') => { const control = action(name, role); await control.focus(); await page.keyboard.press('Enter'); };
  async function prepare(scenario) {
    await visit(scenario.board);
    if (scenario.setup) {
      await action(scenario.setup === 'preview' ? 'View vehicle angle' : 'Powertrain').click();
      await overlay(scenario.setup).waitFor(); await noPlayers();
    }
    return page.locator('main').boundingBox();
  }
  const activate = scenario => () => action(scenario.label, scenario.target.includes('-') ? 'link' : 'button').click();

  await visit('studio-desktop');
  await liveMotion(page, () => action('Explore the K1 concept', 'link').click(), 2);
  await verifyPath('/concept'); await noPlayers();
  console.log('Development: authored dissolve played and settled.');
  await page.goto('about:blank');
  origin = prod;
  const behavior = [];
  await visit('studio-desktop', 'dark');
  await page.evaluate(() => { window.kineticDocument = 'same'; });
  await press('Explore the K1 concept', 'link'); await verifyPath('/concept');
  await press('KINETIC', 'link'); await verifyPath('/');
  await noPlayers();
  assert.equal(await page.evaluate(() => window.kineticDocument), 'same');
  assert.equal(await page.getByLabel('Preview theme').inputValue(), themes.dark);
  await page.goBack(); await verifyPath('/concept'); await noPlayers();
  await page.goForward(); await verifyPath('/'); await noPlayers();
  behavior.push('Rapid navigation and browser history completed with one logical board, no reload and unchanged Dark.');

  await visit('studio-tablet');
  await press('K1 concept', 'link'); await verifyPath('/concept');
  await page.waitForFunction(() => document.getAnimations().length > 0);
  await page.getByLabel('Preview theme').selectOption(themes.dark);
  await noPlayers(); assert.equal(await page.getByLabel('Preview theme').inputValue(), themes.dark);
  assert.equal(await page.evaluate(() => window.kineticMotion.preferenceListeners()), 0);
  behavior.push('A theme change during push retained the requested route and released the motion listener.');

  await visit('concept-desktop', 'dark');
  await press('View vehicle angle'); await overlay('preview').waitFor();
  await page.keyboard.press('Escape'); await overlay('preview').waitFor({ state: 'detached' }); await noPlayers();
  assert(await action('View vehicle angle').evaluate(el => document.activeElement === el));
  await press('View vehicle angle'); await overlay('preview').waitFor(); await noPlayers();
  await press('Energy profile'); await overlay('power').waitFor();
  await page.keyboard.press('Escape'); await overlay('power').waitFor({ state: 'detached' }); await noPlayers();
  assert(await overlay('preview').isVisible());
  await page.setViewportSize({ width: 768, height: 1250 });
  await page.locator('[data-viewport-layout="tablet"]').waitFor();
  assert.equal(await page.locator('[data-overlay-board], [data-overlay-backdrop]').count(), 0);
  assert.equal(await page.evaluate(() => document.documentElement.style.overflow), '');
  await verifyPath('/concept'); assert.equal(await page.getByLabel('Preview theme').inputValue(), themes.dark);
  behavior.push('Escape during opening, repeated open, nested interruption, responsive unmount, focus and scroll cleanup passed.');

  await visit('concept-desktop'); await press('View vehicle angle'); await overlay('preview').waitFor();
  await page.waitForFunction(() => document.getAnimations().length > 0);
  await page.setViewportSize({ width: 390, height: 1250 });
  await page.locator('[data-viewport-layout="mobile"]').waitFor(); await noPlayers();
  assert.equal(await page.locator('[data-overlay-board], [data-overlay-backdrop]').count(), 0);
  assert.equal(await page.evaluate(() => window.kineticMotion.preferenceListeners()), 0);
  behavior.push('Changing the active breakpoint interrupted real playback and released the overlay player.');

  await visit('studio-mobile', 'dark');
  await press('Menu'); await overlay('menu').waitFor(); await noPlayers();
  await press('K1 concept', 'link'); await verifyPath('/concept'); await noPlayers();
  assert.equal(await page.locator('[data-overlay-board], [data-overlay-backdrop]').count(), 0);
  assert.equal(await page.getByLabel('Preview theme').inputValue(), themes.dark);
  behavior.push('Mobile overlay navigation removed the old stack and played the authored transition.');

  await visit('concept-tablet'); await press('View vehicle angle'); await overlay('preview').waitFor();
  await page.waitForFunction(() => document.getAnimations().length > 0);
  await page.emulateMedia({ reducedMotion: 'reduce' }); await noPlayers(); assert(await overlay('preview').isVisible());
  assert.equal(await page.evaluate(() => window.kineticMotion.preferenceListeners()), 0);
  await visit('studio-desktop'); await press('Explore the K1 concept', 'link'); await verifyPath('/concept');
  assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
  await press('View vehicle angle'); await overlay('preview').waitFor();
  assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
  await press('Close preview'); await overlay('preview').waitFor({ state: 'detached' });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  behavior.push('Reduced motion interrupted an active animation and preserved final route, open and close states with zero players or listeners.');
  await save('lifecycle.json', { behavior, unauthorizedRequests: denied, errors });

  const visual = [];
  const dimensionError = (expected, found) => Math.max(...['x', 'y', 'width', 'height'].map(field => Math.abs(expected[field] - found[field])));
  async function compare(name, expectedFile, hash, board, panels = []) {
    const bytes = await readFile(join(native, expectedFile));
    assert.equal(digest(bytes), hash);
    await writeFile(join(out, expectedFile), bytes);
    const expected = PNG.sync.read(bytes);
    const main = await page.locator('main').boundingBox();
    assert(Math.abs(main.width - expected.width) <= 1.01 && Math.abs(main.height - expected.height) <= 1.01, name);
    const actual = PNG.sync.read(await raster(page, { ...main, width: expected.width, height: expected.height }, join(out, `react-${name}.png`)));
    const diff = new PNG({ width: expected.width, height: expected.height });
    const pixels = pixelmatch(expected.data, actual.data, diff.data, expected.width, expected.height, { threshold: .1, includeAA: true });
    await writeFile(join(out, `diff-${name}.png`), PNG.sync.write(diff));
    const box = await page.evaluate(() => {
      const base = document.querySelector('main').getBoundingClientRect();
      const rect = element => { const { x, y, width, height } = element.getBoundingClientRect(); return { x: x - base.x, y: y - base.y, width, height }; };
      return { layers: Object.fromEntries([...document.querySelectorAll('[data-source-id]')].map(el => [el.dataset.sourceId, rect(el)])),
        panels: [...document.querySelectorAll('[data-overlay-board]')].map(el => ({ ...rect(el), board: el.dataset.overlayBoard })),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        transform: getComputedStyle(document.querySelector('main')).transform };
    });
    assert.equal(box.overflow, 0); assert.equal(box.transform, 'none'); assert.equal(box.panels.length, panels.length);
    const layerGeometry = board.layers.filter(layer => layer.visible !== false).map(layer => {
      const { x, y, width, height } = layer.bounds;
      const found = box.layers[nodeIds.get(layer.id)];
      assert(found, layer.name);
      return { layer: layer.name, delta: dimensionError({ x: x - board.bounds.x, y: y - board.bounds.y, width, height }, found) };
    });
    const overlayGeometry = panels.map((expected, index) => {
      const found = box.panels[index]; assert(found.board.endsWith(expected.id));
      return { expected, found, delta: dimensionError(expected, found) };
    });
    const fraction = pixels / (expected.width * expected.height);
    const maxGeometry = Math.max(...layerGeometry.map(item => item.delta), ...overlayGeometry.map(item => item.delta));
    visual.push({ name, fraction, pixels, maxGeometry, layerGeometry, overlayGeometry });
    console.log(`${name}: ${(fraction * 100).toFixed(3)}%; ${maxGeometry.toFixed(4)} CSS px.`);
  }

  for (const route of pages) for (const role of roles) for (const appearance of ['light', 'dark']) {
    const key = `${route.key}-${role}`, name = `${key}-${appearance}`;
    const board = reference[appearance].boards[key]; await visit(key, appearance);
    await compare(name, `penpot-${name}.png`, board.sha256, board);
  }
  const animation = [];
  function isObservable(sample, track) {
    // Earlier native sampling receipts recorded the origin and delta but no explicit box flag.
    // The absent route surface reports the zero rect at document origin, outside the viewer board.
    return sample.visible ?? (sample.x + track.baseline.x !== 0 || sample.y + track.baseline.y !== 0);
  }
  for (const scenario of cases) {
    const nativeCase = sequences.find(item => item.key === scenario.key);
    assert(nativeCase, scenario.key);
    await prepare(scenario);
    let timing = await liveMotion(page, activate(scenario), scenario.tracks);
    const stable = track => !track.canceled && track.differenceMs !== null && track.differenceMs <= 50 && track.maxRafGapMs <= 50;
    for (let retry = 0; retry < 2 && !measuredTiming(timing).every(stable); retry++) {
      await prepare(scenario);
      timing = await liveMotion(page, activate(scenario), scenario.tracks);
    }
    await noPlayers(); await ready();
    const board = reference.light.boards[scenario.target.includes('-') ? scenario.target : scenario.board];
    await compare(`${scenario.key}-settled`, nativeCase.settledFile, nativeCase.sha256, board, nativeCase.positions);
    const bounds = await prepare(scenario);
    const frames = await frameMotion(page, activate(scenario), scenario.tracks, bounds, out, `react-${scenario.key}`);
    const nativeOptions = nativeCase.frames.timing.map(({ duration, delay, easing }) => ({ duration, delay, easing }));
    const exportedOptions = frames.timing.map(({ duration, delay, easing }) => ({ duration, delay, easing }));
    assert.deepEqual(exportedOptions, nativeOptions, scenario.key);
    const samples = frames.samples.map((sample, sampleIndex) => {
      const nativeSample = nativeCase.frames.samples[sampleIndex];
      return { fraction: sample.fraction, nativeFile: nativeSample.file, reactFile: sample.file,
        players: sample.players.map((player, index) => {
          const ref = nativeSample.players[index];
          const first = nativeCase.frames.samples[0].players[index], start = frames.samples[0].players[index];
          const track = nativeCase.frames.timing[index];
          const comparable = isObservable(ref, track) && isObservable(first, track) && player.visible && start.visible;
          const travel = Math.max(...nativeCase.frames.samples.map(frame => Math.hypot(frame.players[index].x - first.x, frame.players[index].y - first.y)));
          const positionDelta = comparable ? Math.hypot(ref.x - first.x - (player.x - start.x), ref.y - first.y - (player.y - start.y)) : null;
          return { native: ref, react: player, positionDelta, opacityDelta: comparable ? Math.abs(ref.opacity - player.opacity) : null,
            positionTolerance: Math.max(3, travel * .01), comparable };
        }) };
    });
    for (const frame of nativeCase.frames.samples) await writeFile(join(out, frame.file), await readFile(join(native, frame.file)));
    animation.push({ key: scenario.key, nativeOptions, exportedOptions, nativeTiming: measuredTiming(nativeCase.timing),
      exportedTiming: measuredTiming(timing), samples, nativeClock: nativeCase.timing, exportedClock: timing });
    await save('animation-comparison.json', animation);
    await save('visual-comparison.json', { threshold: .1, includeAA: true, denied, errors, comparisons: visual });
  }
  assert.deepEqual(denied, []); assert.deepEqual(errors, []);
  for (const result of visual) { assert(result.fraction <= .01, `${result.name}: pixels`); assert(result.maxGeometry <= 2, `${result.name}: geometry`); }
  for (const result of animation) for (const sample of result.samples) for (const player of sample.players) {
    if (!player.comparable) continue;
    assert(player.positionDelta <= player.positionTolerance, `${result.key} ${sample.fraction}: position progress`);
    assert(player.opacityDelta <= .03, `${result.key} ${sample.fraction}: opacity progress`);
  }
  // Flag imprecise native scheduling rather than treating timing metadata as a playback measurement.
  for (const result of animation) for (const track of result.exportedTiming) {
    assert(!track.canceled && track.differenceMs !== null && track.differenceMs <= 50 && track.maxRafGapMs <= 50, `${result.key}: exported timing`);
  }
  keep = process.env.TESSERA_KEEP_REVIEW === '1';
  if (keep) { await visit('studio-desktop'); console.log(`Unmodified KINETIC preview: ${prod}/`); }
} finally {
  for (const [index, child] of servers.entries()) {
    if (keep && index === 1) continue;
    if (child.exitCode === null && child.pid) try { process.kill(-child.pid, 'SIGTERM'); } catch (error) { if (error.code !== 'ESRCH') throw error; }
  }
  await browser.close();
}
