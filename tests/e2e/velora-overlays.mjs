import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { strFromU8, unzipSync } from 'fflate';
import pixelmatch from 'pixelmatch';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import { openCases, overlayTargets, pages, roles, widths } from './velora-cases.mjs';

const { TESSERA_CDP_URL: cdp, TESSERA_WORKSPACE_URL: workspace, TESSERA_NATIVE_REFERENCE_DIR: native, TESSERA_EVIDENCE_DIR: output } = process.env;
assert(cdp && workspace && native && output);
assert(['127.0.0.1', 'localhost'].includes(new URL(cdp).hostname));
assert.equal(new URL(workspace).origin, 'http://localhost:19001');
await mkdir(output, { recursive: true });
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const save = (name, value) => writeFile(join(output, name), `${JSON.stringify(value, null, 2)}\n`);
const read = async (dir, file) => JSON.parse(await readFile(join(dir, file), 'utf8'));
const reference = { light: await read(native, 'light.json'), dark: await read(native, 'dark.json') };
const nativeOpen = await read(native, 'open-native.json');
const browser = await chromium.connectOverCDP(cdp, { timeout: 60_000 });
const [context] = browser.contexts();
assert.equal(context.pages().length, 1);
const [page] = context.pages();
let keep = false;
const servers = [];
const sections = [];

async function capture() {
  assert.equal(new URL(page.url()).searchParams.get('file-id'), new URL(workspace).searchParams.get('file-id'), 'Run Select boards first.');
  await page.setViewportSize({ width: 1440, height: 1060 });
  const input = page.getByPlaceholder('Write a plugin URL');
  if (!await input.isVisible()) {
    await page.getByRole('button', { name: 'Main menu' }).dispatchEvent('click');
    await page.getByTestId('plugins').dispatchEvent('click');
    await page.getByText('Plugins manager', { exact: true }).dispatchEvent('click');
  }
  await input.waitFor();
  const manifest = await (await fetch('http://localhost:19003/manifest.json')).json();
  assert.deepEqual(manifest.permissions, ['content:read', 'library:read', 'allow:downloads']);
  const entry = page.getByText(manifest.name, { exact: true });
  if (!await entry.count()) {
    await input.fill('http://localhost:19003/manifest.json');
    await page.getByRole('button', { name: 'Install', exact: true }).dispatchEvent('click');
    await page.getByRole('button', { name: 'Allow', exact: true }).dispatchEvent('click');
  }
  await entry.locator('../..').getByRole('button', { name: 'Open', exact: true }).dispatchEvent('click');
  const frame = page.locator('iframe[src*="19003"]');
  const ui = frame.contentFrame();
  await ui.getByTestId('selection').filter({ hasText: /Capture will include only/ }).waitFor();
  const images = ui.getByLabel('Read Penpot-hosted image fills');
  if (!await images.isChecked()) await images.dispatchEvent('click');
  const archiveDirectory = await mkdtemp(join('/tmp/opencode', 'velora-downloads-'));
  let downloadIndex = 0;
  async function exportOne() {
    const button = ui.getByRole('button', { name: 'Capture selected boards' });
    const state = ui.getByRole('status').filter({ hasText: /Capture complete|Capture stopped/ });
    for (let attempt = 0; attempt < 3; attempt++) {
      await button.dispatchEvent('click');
      await state.waitFor({ timeout: 100_000 });
      if ((await state.innerText()).includes('Capture complete')) break;
      const detail = await ui.locator('body').innerText();
      assert(attempt < 2 && detail.includes('The source changed during capture'), detail);
      await ui.getByRole('button', { name: 'Refresh selection' }).dispatchEvent('click');
    }
    const ir = JSON.parse(await ui.getByTestId('ir').textContent());
    assert.equal(ir.boards.length, 12);
    const ids = new Map(ir.boards.map(board => [ir.nodes.find(node => node.id === board.root).sourceId, board.id]));
    const idOf = key => ids.get(reference.light.boards[key].id);
    for (const target of overlayTargets) {
      const label = `VELORA / ${target.key}`;
      const choice = ui.getByLabel(`Use ${label} as an overlay`, { exact: true });
      if (!await choice.isChecked()) await choice.dispatchEvent('click');
      await ui.getByLabel(`${label} accessible name`).fill(target.name);
      await ui.getByLabel(`${label} modality`).selectOption(target.mode);
    }
    const alignment = ui.getByLabel('Use board alignment only after verifying automatic anchors are the base board');
    if (!await alignment.isChecked()) await alignment.dispatchEvent('click');
    const routeOption = ui.getByLabel('Configure routed pages');
    if (!await routeOption.isChecked()) await routeOption.dispatchEvent('click');
    await ui.getByLabel('Routed Tablet starts at (px)').fill('768');
    await ui.getByLabel('Routed Desktop starts at (px)').fill('1200');
    for (const [index, item] of pages.entries()) {
      const i = index + 1;
      if (!await ui.getByLabel(`Page ${i} name`, { exact: true }).count()) await ui.getByRole('button', { name: 'Add logical page' }).dispatchEvent('click');
      await ui.getByLabel(`Page ${i} name`, { exact: true }).fill(item.name);
      await ui.getByLabel(`Page ${i} path`, { exact: true }).fill(item.path);
      for (const role of roles) await ui.getByLabel(`Page ${i} ${role} board`, { exact: true }).selectOption(idOf(`${item.key}-${role}`));
    }
    const landing = ui.getByLabel('Make page 1 the landing page');
    if (!await landing.isChecked()) await landing.dispatchEvent('click');
    const configured = JSON.parse(await ui.getByTestId('routing-ir').textContent());
    assert.equal(configured.overlays.targets.length, overlayTargets.length);
    assert(configured.overlays.targets.every(item => overlayTargets.some(target => item.boardId === idOf(target.key) && item.name === target.name && item.mode === target.mode)));
    assert(configured.overlayActions.some(action => action.trigger === 'mouse-enter'));
    for (const item of await ui.getByTestId('image-permission').all()) await item.selectOption('redistribution-permitted');
    const accept = ui.getByLabel('I acknowledge the partial export findings for this capture.');
    if (await accept.count() && !await accept.isChecked()) await accept.dispatchEvent('click');
    await ui.getByRole('button', { name: 'Build project ZIP' }).dispatchEvent('click');
    await ui.getByTestId('export-status').filter({ hasText: /Project ZIP ready/ }).waitFor();
    for (let attempt = 0; ; attempt++) {
      const pending = page.waitForEvent('download');
      await ui.getByRole('link', { name: 'Download project ZIP' }).click({ force: true });
      const result = await pending;
      assert.equal(await result.failure(), null);
      const downloaded = join(archiveDirectory, `${++downloadIndex}.zip`);
      try {
        await result.saveAs(downloaded);
        return { ir: configured, archive: await readFile(downloaded) };
      } catch (error) {
        if (attempt >= 2 || !String(error).includes('ENOENT')) throw error;
      }
    }
  }
  const first = await exportOne();
  assert.deepEqual(first, await exportOne());
  await save('interaction.ir.json', first.ir);
  await writeFile(join(output, 'velora-react-project.zip'), first.archive);
  await save('capture.json', { sha256: digest(first.archive), pluginPermissions: manifest.permissions, byteIdenticalDownloads: 2 });
  await ui.getByRole('heading', { name: 'React project export' }).scrollIntoViewIfNeeded();
  await frame.screenshot({ path: join(output, 'plugin.png') });
  console.log(`Two identical installed-plugin ZIPs: ${digest(first.archive)}.`);
  return first;
}

async function serve(stage, script, port) {
  const proc = spawn('npm', ['run', script, '--', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { cwd: stage, stdio: 'ignore', detached: true });
  proc.unref(); servers.push(proc);
  const origin = `http://127.0.0.1:${port}`;
  for (let attempt = 0; attempt < 80; attempt++) {
    if (proc.exitCode !== null) throw Error(`${script} exited ${proc.exitCode}`);
    try { if ((await fetch(origin)).ok) return origin; } catch { /* Starting. */ }
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  throw Error(`${script} did not start`);
}

try {
  const { ir, archive } = process.env.TESSERA_REUSE_CAPTURE === '1' ? {
    ir: await read(output, 'interaction.ir.json'), archive: await readFile(join(output, 'velora-react-project.zip')),
  } : await capture();
  assert.equal(digest(archive), (await read(output, 'capture.json')).sha256);
  const files = unzipSync(archive);
  const manifest = JSON.parse(strFromU8(files['export-manifest.json']));
  const findings = JSON.parse(strFromU8(files['export-diagnostics.json']));
  assert.deepEqual(manifest.overlayActions, ir.overlayActions);
  assert(findings.diagnostics.some(item => item.code === 'OVERLAY_CONFLICT_CLICK'));
  assert(findings.diagnostics.some(item => item.code === 'OVERLAY_TARGET_NOT_CONFIGURED'));
  for (const asset of manifest.assets) assert.equal(digest(files[asset.path]), asset.sha256);
  const components = JSON.parse(strFromU8(files['src/components/component-manifest.json']));
  assert.equal(components.instances.filter(item => item.file.endsWith('/EditorialProductCard.tsx')).length, 6);
  await save('component-manifest.json', components);
  await save('export-manifest.json', manifest);
  await save('export-diagnostics.json', findings);
  await writeFile(join(output, 'generated-overlays.tsx'), files['src/overlays.tsx']);
  await writeFile(join(output, 'generated-overlay-boards.tsx'), files['src/pages/overlay-boards.tsx']);
  const stage = await mkdtemp(join('/tmp/opencode', 'velora-verified-'));
  execFileSync('unzip', ['-q', join(output, 'velora-react-project.zip'), '-d', stage]);
  for (const args of [['install'], ['run', 'build']]) console.log(execFileSync('npm', args, { cwd: stage, timeout: 120_000 }).toString());
  const dev = await serve(stage, 'dev', 19055);
  const prod = await serve(stage, 'preview', 19056);
  const denied = [], errors = [];
  await page.goto('about:blank');
  let allowed;
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const origin = new URL(route.request().url()).origin;
    if (origin === allowed) return route.continue();
    denied.push(origin); return route.abort();
  });
  await page.routeWebSocket(/.*/, socket => {
    if (new URL(socket.url()).host === new URL(allowed).host) return socket.connectToServer();
    denied.push(new URL(socket.url()).origin); return socket.close();
  });
  await page.addInitScript(() => {
    const types = new Map(['keydown', 'click', 'focusin'].map(kind => [kind, new Set()]));
    const add = document.addEventListener.bind(document), remove = document.removeEventListener.bind(document);
    document.addEventListener = (type, listener, options) => { types.get(type)?.add(listener); return add(type, listener, options); };
    document.removeEventListener = (type, listener, options) => { types.get(type)?.delete(listener); return remove(type, listener, options); };
    window.veloraListeners = () => [...types].map(([type, set]) => [type, set.size]);
  });
  const tokens = JSON.parse(strFromU8(files['src/design-system/tokens.json']));
  const theme = Object.fromEntries(tokens.contexts.map(item => [item.label === 'Light' ? 'light' : 'dark', item.key]));
  async function visit(board, appearance = 'light', origin = prod) {
    allowed = origin;
    const [key, role] = board.split('-');
    const path = pages.find(item => item.key === key).path;
    await page.setViewportSize({ width: widths[role], height: 1720 });
    await page.goto(origin + path);
    await page.locator(`[data-logical-page="${path}"] [data-source-id]`).first().waitFor();
    await page.getByLabel('Preview theme').selectOption(theme[appearance]);
    await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map(image => image.decode())); });
  }
  const dialog = key => page.getByRole('dialog', { name: overlayTargets.find(item => item.key === key).name, exact: true });
  const count = () => page.locator('[data-overlay-board]').count();
  async function none() { await page.locator('[data-overlay-board]').first().waitFor({ state: 'detached' }); assert.equal(await count(), 0); }
  async function press(label, key = 'Enter') {
    const control = page.getByRole('button', { name: label, exact: true });
    await control.focus(); await page.keyboard.press(key); return control;
  }

  await visit('home-mobile', 'light', dev);
  await press('Menu'); await dialog('menu').waitFor(); await page.keyboard.press('Escape'); await none();
  sections.push('Development server: keyboard menu open and Escape passed.');
  await visit('detail-desktop', 'dark');
  await page.keyboard.press('Tab');
  const opener = page.getByRole('button', { name: 'Enlarge product image', exact: true });
  await opener.focus();
  assert(await opener.evaluate(el => el.matches(':focus-visible') && getComputedStyle(el).outlineStyle === 'solid'));
  await page.keyboard.press('Space');
  await dialog('preview').waitFor();
  assert.equal(await dialog('preview').getAttribute('aria-modal'), 'true');
  assert(await page.locator('main').evaluate(el => el.closest('[inert]') !== null));
  assert.equal(await page.evaluate(() => document.documentElement.style.overflow), 'hidden');
  assert(await page.locator('[data-tessera-theme]').getAttribute('data-tessera-theme') === theme.dark);
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press(i % 2 ? 'Shift+Tab' : 'Tab');
    assert(await dialog('preview').evaluate(el => el.contains(document.activeElement)));
  }
  await dialog('preview').getByRole('button', { name: 'View size guide' }).click();
  await dialog('size').waitFor();
  assert.equal(await count(), 2);
  assert.equal(await dialog('size').getAttribute('aria-modal'), 'true');
  await page.mouse.click(10, 10);
  assert.equal(await count(), 2, 'The topmost overlay did not opt into outside dismissal.');
  assert(await dialog('size').evaluate(el => el.contains(document.activeElement)));
  await page.keyboard.press('Escape');
  await dialog('preview').waitFor();
  assert(await dialog('preview').getByRole('button', { name: 'View size guide' }).evaluate(el => document.activeElement === el));
  await dialog('preview').getByRole('button', { name: 'Close image' }).click();
  await none(); assert(await opener.evaluate(el => document.activeElement === el));
  await page.keyboard.press('Enter'); await dialog('preview').waitFor();
  await page.mouse.click(10, 10); await none();
  assert(await opener.evaluate(el => document.activeElement === el));
  assert.equal(await page.evaluate(() => document.documentElement.style.overflow), '');
  sections.push('Nested modal ordering, Tab and Shift+Tab containment, dim and outside dismissal, explicit close, focus restoration and dark theme passed.');

  await visit('home-tablet');
  const baselineListeners = await page.evaluate(() => window.veloraListeners());
  await press('Bag (1)'); await dialog('bag').waitFor();
  await page.getByLabel('Preview theme').selectOption(theme.dark);
  assert(await dialog('bag').isVisible());
  assert.equal(await page.locator('[data-tessera-theme]').getAttribute('data-tessera-theme'), theme.dark);
  await press('Bag (1)'); await none();
  for (let cycle = 0; cycle < 12; cycle++) {
    const trigger = await press('Bag (1)');
    await dialog('bag').waitFor(); assert.equal(await trigger.getAttribute('aria-expanded'), 'true');
    await page.keyboard.press('Enter'); await none();
    assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
  }
  assert.deepEqual(await page.evaluate(() => window.veloraListeners()), baselineListeners);
  const cat = page.getByRole('button', { name: 'Categories', exact: true });
  await cat.hover(); await dialog('categories').waitFor();
  await page.mouse.move(widths.tablet - 2, 500); await none();
  await press('Categories'); await dialog('categories').waitFor(); await page.keyboard.press('Escape'); await none();
  for (const name of ['Archive lookbook', 'Showroom notes']) {
    assert(await page.getByText(name, { exact: true }).isVisible());
    assert.equal(await page.getByRole('button', { name, exact: true }).count(), 0);
  }
  sections.push('Twelve toggle cycles, listener cleanup, hover enter/leave, keyboard alternative, ambiguous and missing target handling passed.');

  await visit('home-mobile', 'dark');
  await press('Menu'); await dialog('menu').waitFor();
  await dialog('menu').getByRole('link', { name: 'Shop the look' }).click(); await none();
  await page.locator('[data-logical-page="/atelier-jacket"]').waitFor();
  assert.equal(await page.getByLabel('Preview theme').inputValue(), theme.dark);
  await press('Size guide'); await dialog('size').waitFor();
  await page.setViewportSize({ width: 768, height: 1720 });
  await page.locator('[data-viewport-layout="tablet"]').waitFor(); await none();
  assert.equal(new URL(page.url()).pathname, '/atelier-jacket');
  assert.equal(await page.getByLabel('Preview theme').inputValue(), theme.dark);
  sections.push('Mobile route change and active breakpoint change clear overlays and preserve route/theme as specified.');
  const responsive = [];
  for (const route of pages) {
    await visit(`${route.key}-mobile`, 'dark');
    for (const width of [320, 390, 767, 768, 1199, 1200, 1280, 1920]) {
      const role = width < 768 ? 'mobile' : width < 1200 ? 'tablet' : 'desktop';
      await page.setViewportSize({ width, height: 510 });
      await page.locator(`[data-viewport-layout="${role}"]`).waitFor();
      const dimensions = await page.evaluate(() => {
        const root = document.documentElement;
        const main = document.querySelector('main');
        return { width: innerWidth, availableWidth: root.clientWidth, scrollWidth: root.scrollWidth,
          boardWidth: main.getBoundingClientRect().width, transform: getComputedStyle(main).transform,
          mounted: document.querySelectorAll('[data-viewport-layout]').length };
      });
      assert.equal(dimensions.availableWidth, dimensions.scrollWidth);
      assert.equal(dimensions.availableWidth, dimensions.boardWidth);
      assert.equal(dimensions.transform, 'none'); assert.equal(dimensions.mounted, 1);
      assert.equal(new URL(page.url()).pathname, route.path);
      assert.equal(await page.getByLabel('Preview theme').inputValue(), theme.dark);
      responsive.push({ path: route.path, role, ...dimensions });
    }
  }
  await visit('home-mobile', 'light');
  await page.setViewportSize({ width: 320, height: 510 });
  await press('Menu'); await dialog('menu').waitFor();
  const mobileModal = await dialog('menu').boundingBox();
  assert(mobileModal.x >= 0 && mobileModal.x + mobileModal.width <= 320 && mobileModal.height <= 510);
  await page.keyboard.press('Escape'); await none();
  await save('browser-interactions.json', { sections, toggleCycles: 12, baselineListeners, responsive, mobileModal, denied, errors });

  const comparisons = [];
  const nodeIds = new Map(ir.nodes.map(node => [node.sourceId, node.id]));
  async function compare(name, expectedHash, nativeBoard, expectedOverlays = []) {
    const ref = await readFile(join(native, `penpot-${name}.png`));
    assert.equal(digest(ref), expectedHash);
    await writeFile(join(output, `penpot-${name}.png`), ref);
    const before = PNG.sync.read(ref);
    const root = await page.locator('main').boundingBox();
    // Public PNG export may ceil a floating-point board edge. Compare its full native raster,
    // including any final extra row; check the CSS board geometry independently below.
    assert(Math.abs(root.width - before.width) <= 1.01 && Math.abs(root.height - before.height) <= 1.01, name);
    const visible = PNG.sync.read(await page.screenshot({ omitBackground: true }));
    const after = new PNG({ width: before.width, height: before.height });
    // Crop the captured viewport without asking Chrome to resize the surface to a clipped rectangle.
    PNG.bitblt(visible, after, Math.round(root.x), Math.round(root.y), before.width, before.height, 0, 0);
    await writeFile(join(output, `react-${name}.png`), PNG.sync.write(after));
    const diff = new PNG({ width: after.width, height: after.height });
    const pixels = pixelmatch(before.data, after.data, diff.data, after.width, after.height, { threshold: .1, includeAA: true });
    await writeFile(join(output, `diff-${name}.png`), PNG.sync.write(diff));
    const actual = await page.evaluate(() => {
      const main = document.querySelector('main').getBoundingClientRect();
      const box = el => { const { x, y, width, height } = el.getBoundingClientRect(); return { x: x - main.x, y: y - main.y, width, height }; };
      return { nodes: Object.fromEntries([...document.querySelectorAll('[data-source-id]')].map(el => [el.dataset.sourceId, box(el)])),
        overlays: [...document.querySelectorAll('[data-overlay-board]')].map(el => ({ destination: el.dataset.overlayBoard, ...box(el) })),
        dim: [...document.querySelectorAll('[data-overlay-backdrop]')].map(el => getComputedStyle(el).backgroundColor),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, transform: getComputedStyle(document.querySelector('main')).transform };
    });
    assert.equal(actual.overflow, 0); assert.equal(actual.transform, 'none');
    assert.equal(actual.overlays.length, expectedOverlays.length, `${name}: overlay count after screenshot`);
    const metrics = (expected, bounds) => Math.max(...['x', 'y', 'width', 'height'].map(key => Math.abs(expected[key] - bounds[key])));
    const geometry = nativeBoard.layers.filter(layer => layer.visible !== false).map(layer => {
      const { x, y, width, height } = layer.bounds;
      const bounds = { x: x - nativeBoard.bounds.x, y: y - nativeBoard.bounds.y, width, height };
      return { layer: layer.name, delta: metrics(bounds, actual.nodes[nodeIds.get(layer.id)]) };
    });
    const overlayGeometry = expectedOverlays.map((expected, index) => {
      const item = actual.overlays[index];
      assert(item.destination.endsWith(expected.id));
      const nativeOverlay = Object.values(reference.light.boards).find(board => board.id === expected.id);
      const layers = nativeOverlay.layers.filter(layer => layer.visible !== false).map(layer => {
        const { x, y, width, height } = layer.bounds;
        const expectedBox = { x: expected.x + x - nativeOverlay.bounds.x, y: expected.y + y - nativeOverlay.bounds.y, width, height };
        return { layer: layer.name, delta: metrics(expectedBox, actual.nodes[nodeIds.get(layer.id)]) };
      });
      return { expected, actual: item, layers, delta: Math.max(metrics(expected, item), ...layers.map(layer => layer.delta)) };
    });
    const fraction = pixels / (before.width * before.height);
    const maxGeometry = Math.max(...geometry.map(item => item.delta), ...overlayGeometry.map(item => item.delta));
    comparisons.push({ name, pixels, fraction, maxGeometry, geometry, overlayGeometry, background: actual.dim });
    console.log(`${name}: ${(fraction * 100).toFixed(3)}%; ${maxGeometry.toFixed(4)} CSS px.`);
  }
  for (const { key } of pages) for (const role of roles) for (const appearance of ['light', 'dark']) {
    const board = `${key}-${role}`;
    const expected = reference[appearance].boards[board];
    await visit(board, appearance);
    await compare(`${board}-${appearance}`, expected.sha256, expected);
  }
  for (const scenario of openCases) {
    const referenceCase = nativeOpen.find(item => item.key === scenario.key);
    await visit(scenario.board);
    if (scenario.hover) await page.getByRole('button', { name: scenario.label, exact: true }).hover();
    else await page.getByRole('button', { name: scenario.label, exact: true }).click();
    await dialog(scenario.target).waitFor();
    if (scenario.nested) {
      await dialog(scenario.target).getByRole('button', { name: 'View size guide' }).click();
      await dialog(scenario.nested).waitFor();
    }
    await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map(image => image.decode())); });
    await compare(`open-${scenario.key}`, referenceCase.sha256, reference.light.boards[scenario.board], referenceCase.positions);
    const visibleDimmers = dim => dim.filter(color => color === 'rgba(0, 0, 0, 0.2)').length;
    assert.equal(visibleDimmers(comparisons.at(-1).background), visibleDimmers(referenceCase.dim), scenario.key);
  }
  await save('visual-comparison.json', { threshold: .1, includeAA: true, offOriginRequests: denied, browserErrors: errors, comparisons });
  assert.deepEqual(denied, []); assert.deepEqual(errors, []);
  for (const item of comparisons) { assert(item.fraction <= .01, `${item.name}: pixel gate`); assert(item.maxGeometry <= 2, `${item.name}: geometry gate`); }
  keep = process.env.TESSERA_KEEP_REVIEW === '1';
  if (keep) { await visit('home-desktop'); console.log(`Unmodified VELORA review: ${prod}.`); }
} finally {
  for (const [index, proc] of servers.entries()) {
    if (keep && index === 1) continue;
    if (proc.exitCode === null && proc.pid) try { process.kill(-proc.pid, 'SIGTERM'); } catch (error) { if (error.code !== 'ESRCH') throw error; }
  }
  await browser.close();
}
