import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { unzipSync, strFromU8 } from 'fflate';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';
import { saveBoardPng } from './screenshot.mjs';

const { TESSERA_CDP_URL: cdp, TESSERA_WORKSPACE_URL: workspace, TESSERA_NATIVE_REFERENCE_DIR: native, TESSERA_EVIDENCE_DIR: output } = process.env;
assert(cdp && workspace && native && output);
assert(['localhost', '127.0.0.1'].includes(new URL(cdp).hostname));
assert.equal(new URL(workspace).origin, 'http://localhost:19001');
await mkdir(output, { recursive: true });
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const save = (name, data) => writeFile(join(output, name), `${JSON.stringify(data, null, 2)}\n`);
const logLines = [];
const log = value => { logLines.push(value); console.log(value); };
const pages = [{ key: 'home', name: 'Home', path: '/' }, { key: 'destinations', name: 'Destinations', path: '/destinations' },
  { key: 'detail', name: 'Alpine House', path: '/destinations/alpine' }, { key: 'about', name: 'About', path: '/about' }];
const roles = ['mobile', 'tablet', 'desktop'];
const widths = { mobile: 390, tablet: 768, desktop: 1280 };
const starts = { mobile: 0, tablet: 768, desktop: 1200 };
const portBase = Number(process.env.TESSERA_MERIDIAN_PORT_BASE ?? 19047);
const refs = new Map();
for (const { key } of pages) for (const role of roles) for (const theme of ['light', 'dark']) {
  const name = `${key}-${role}-${theme}`;
  const report = JSON.parse(await readFile(join(native, `native-${name}.json`), 'utf8'));
  const bytes = await readFile(join(native, `penpot-${name}.png`));
  assert.equal(sha(bytes), report.sha256);
  const image = PNG.sync.read(bytes);
  assert.equal(image.width, widths[role]);
  refs.set(name, { ...report, image });
  await writeFile(join(output, `penpot-${name}.png`), bytes);
  await save(`native-${name}.json`, report);
}

const browser = await chromium.connectOverCDP(cdp, { timeout: 60_000 });
const context = browser.contexts()[0];
assert(context.pages().length <= 1);
const page = context.pages()[0] ?? await context.newPage();
const servers = [];
let keep = false;
async function capture() {
  assert.equal(new URL(page.url()).searchParams.get('file-id'), new URL(workspace).searchParams.get('file-id'), 'Run the fixture Select boards action first.');
  await page.bringToFront();
  await page.setViewportSize({ width: 1440, height: 1050 });
  const input = page.getByPlaceholder('Write a plugin URL');
  if (!await input.isVisible()) {
    await page.getByRole('button', { name: 'Main menu' }).dispatchEvent('click');
    await page.getByTestId('plugins').dispatchEvent('click');
    await page.getByText('Plugins manager', { exact: true }).dispatchEvent('click');
  }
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
  const frame = page.locator('iframe[src*="19003"]');
  const ui = frame.contentFrame();
  await ui.getByTestId('selection').filter({ hasText: /Capture will include only/ }).waitFor();
  const images = ui.getByLabel('Read Penpot-hosted image fills');
  if (!await images.isChecked()) await images.dispatchEvent('click');
  const rejected = [];
  async function exportOne(first) {
    const button = ui.getByRole('button', { name: 'Capture selected boards' });
    const state = ui.getByRole('status').filter({ hasText: /Capture complete|Capture stopped/ });
    for (let attempt = 0; attempt < 3; attempt++) {
      await button.dispatchEvent('click');
      await state.waitFor({ timeout: 110_000 });
      if ((await state.innerText()).includes('Capture complete')) break;
      assert(attempt < 2 && (await ui.locator('body').innerText()).includes('The source changed during capture'), await ui.locator('body').innerText());
      await ui.getByRole('button', { name: 'Refresh selection' }).dispatchEvent('click');
    }
    const ir = JSON.parse(await ui.getByTestId('ir').textContent());
    assert.equal(ir.boards.length, 12);
    const ids = new Map(ir.boards.map(board => [ir.nodes.find(node => node.id === board.root).sourceId, board.id]));
    const choice = (item, role) => ids.get(refs.get(`${item.key}-${role}-light`).source.id);
    const routing = ui.getByLabel('Configure routed pages');
    if (!await routing.isChecked()) await routing.dispatchEvent('click');
    await ui.getByLabel('Routed Tablet starts at (px)').fill(String(starts.tablet));
    await ui.getByLabel('Routed Desktop starts at (px)').fill(String(starts.desktop));
    for (const [index, item] of pages.entries()) {
      const i = index + 1;
      if (!await ui.getByLabel(`Page ${i} name`, { exact: true }).count()) await ui.getByRole('button', { name: 'Add logical page' }).dispatchEvent('click');
      await ui.getByLabel(`Page ${i} name`, { exact: true }).fill(item.name);
      await ui.getByLabel(`Page ${i} path`, { exact: true }).fill(item.path);
      for (const role of roles) await ui.getByLabel(`Page ${i} ${role} board`, { exact: true }).selectOption(choice(item, role));
    }
    const landing = ui.getByLabel('Make page 1 the landing page');
    if (!await landing.isChecked()) await landing.dispatchEvent('click');
    if (first) {
      async function reject(pattern) {
        const alert = ui.getByRole('alert').filter({ hasText: pattern });
        await alert.waitFor();
        assert.equal(await ui.getByRole('button', { name: 'Build project ZIP' }).count(), 0);
        rejected.push(await alert.innerText());
      }
      await ui.getByLabel('Page 4 path', { exact: true }).fill('/destinations');
      await reject(/different URL path/);
      await ui.getByLabel('Page 4 path', { exact: true }).fill('//external.example');
      await reject(/safe paths/);
      await ui.getByLabel('Page 4 path', { exact: true }).fill('/about');
      await ui.getByLabel('Page 4 mobile board', { exact: true }).selectOption(choice(pages[0], 'mobile'));
      await reject(/only one page and viewport/);
      await ui.getByLabel('Page 4 mobile board', { exact: true }).selectOption(choice(pages[3], 'mobile'));
    }
    const configured = JSON.parse(await ui.getByTestId('routing-ir').textContent());
    assert.deepEqual(configured.routes, { landing: '/', pages: pages.map(item => ({ name: item.name, path: item.path,
      viewports: roles.map(role => ({ role, boardId: choice(item, role), minWidth: starts[role] })) })) });
    const permissions = ui.getByTestId('image-permission');
    await permissions.nth(14).waitFor();
    assert.equal(await permissions.count(), 15);
    for (const choice of await permissions.all()) await choice.selectOption('redistribution-permitted');
    const confirm = ui.getByLabel('I acknowledge the partial export findings for this capture.');
    if (await confirm.count() && !await confirm.isChecked()) await confirm.dispatchEvent('click');
    await ui.getByRole('button', { name: 'Build project ZIP' }).dispatchEvent('click');
    await ui.getByTestId('export-status').filter({ hasText: /Project ZIP ready/ }).waitFor();
    const pending = page.waitForEvent('download');
    await ui.getByRole('link', { name: 'Download project ZIP' }).click({ force: true });
    const result = await pending;
    assert.equal(await result.failure(), null);
    return { ir: configured, archive: await readFile(await result.path()) };
  }
  const first = await exportOne(true);
  assert.deepEqual(first, await exportOne(false));
  await ui.getByRole('heading', { name: 'React project export' }).scrollIntoViewIfNeeded();
  await frame.screenshot({ path: join(output, 'plugin.png'), timeout: 60_000 });
  await save('routing.ir.json', first.ir);
  await save('route-configuration.json', { ...first.ir.routes, rejected, originalZipSha256: sha(first.archive) });
  await writeFile(join(output, 'meridian-react-project.zip'), first.archive);
  log(`Verified actual route controls and two byte-identical plugin downloads: ${sha(first.archive)}.`);
  return first;
}

function server(path, command, port) {
  const origin = `http://127.0.0.1:${port}`;
  const child = spawn('npm', ['run', command, '--', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
    { cwd: path, stdio: 'ignore', detached: true });
  child.unref(); servers.push(child);
  const ready = (async () => {
    for (let attempt = 0; attempt < 100; attempt++) {
      if (child.exitCode !== null) throw Error(`${command} exited ${child.exitCode}.`);
      try { if ((await fetch(origin)).ok) return; } catch { /* Starting. */ }
      await new Promise(resolve => setTimeout(resolve, 250));
    }
    throw Error(`Could not start ${origin}.`);
  })();
  return { origin, ready };
}

try {
  const receiptFile = join(output, 'route-configuration.json');
  const { archive, ir } = process.env.TESSERA_REUSE_CAPTURE === '1' ? {
    archive: await readFile(join(output, 'meridian-react-project.zip')), ir: JSON.parse(await readFile(join(output, 'routing.ir.json'), 'utf8')),
  } : await capture();
  const receipt = JSON.parse(await readFile(receiptFile, 'utf8'));
  assert.equal(sha(archive), receipt.originalZipSha256);
  const entries = unzipSync(archive);
  const manifest = JSON.parse(strFromU8(entries['export-manifest.json']));
  const findings = JSON.parse(strFromU8(entries['export-diagnostics.json']));
  const components = JSON.parse(strFromU8(entries['src/components/component-manifest.json']));
  const tokens = JSON.parse(strFromU8(entries['src/design-system/tokens.json']));
  assert.deepEqual(manifest.routes, ir.routes);
  assert(manifest.flows.some(flow => flow.startingBoard === ir.routes.pages[0].viewports.find(view => view.role === 'desktop').boardId));
  assert(findings.diagnostics.some(item => item.code === 'TRIGGER_UNSUPPORTED'));
  assert(findings.diagnostics.some(item => item.code === 'NAV_TARGET_NOT_MAPPED'));
  assert.equal(components.instances.filter(item => item.file.endsWith('/TravelNavigation.tsx')).length, 12);
  assert.equal(components.instances.filter(item => item.file.endsWith('/DestinationCard.tsx')).length, 6);
  for (const asset of manifest.assets) assert.equal(sha(entries[asset.path]), asset.sha256);
  assert.equal(manifest.assets.filter(asset => asset.mime === 'image/jpeg').length, 15);
  await save('component-manifest.json', components);
  await save('export-diagnostics.json', findings);
  await writeFile(join(output, 'generated-navigation.tsx'), entries['src/navigation.tsx']);
  await writeFile(join(output, 'generated-routed-pages.tsx'), entries['src/pages/routed-pages.tsx']);

  const stage = await mkdtemp(join('/tmp/opencode', 'meridian-verified-'));
  execFileSync('unzip', ['-q', join(output, 'meridian-react-project.zip'), '-d', stage]);
  for (const args of [['install'], ['run', 'build']]) log(execFileSync('npm', args, { cwd: stage, timeout: 120_000 }).toString().trim());
  const dev = server(stage, 'dev', portBase);
  const prod = server(stage, 'preview', portBase + 1);
  await page.goto('about:blank');
  let allowed;
  const denied = [];
  const issues = [];
  page.on('pageerror', error => issues.push(error.message));
  await page.route('**/*', route => {
    const origin = new URL(route.request().url()).origin;
    if (origin === allowed) return route.continue();
    denied.push(origin); return route.abort();
  });
  await page.routeWebSocket(/.*/, ws => {
    if (new URL(ws.url()).host === new URL(allowed).host) return ws.connectToServer();
    denied.push(new URL(ws.url()).origin); return ws.close();
  });
  const expectedNodes = new Map(ir.nodes.map(node => [node.sourceId, node]));
  const light = tokens.contexts.find(theme => theme.label === 'Light');
  const dark = tokens.contexts.find(theme => theme.label.endsWith('Dark'));
  async function waitPath(path) { await page.locator(`[data-logical-page="${path}"]`).waitFor(); assert.equal(new URL(page.url()).pathname, path); }
  async function root(origin, path, width) {
    await page.goto('about:blank'); allowed = origin;
    await page.setViewportSize({ width, height: 2000 });
    await page.goto(origin + path);
    await waitPath(path);
  }
  async function inspect(width, path) {
    await page.setViewportSize({ width, height: 2000 });
    const role = width >= 1200 ? 'desktop' : width >= 768 ? 'tablet' : 'mobile';
    await page.locator(`[data-viewport-layout="${role}"]`).waitFor();
    await waitPath(path);
    await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map(image => image.decode())); });
    const data = await page.evaluate(() => {
      const main = document.querySelector('main');
      const root = main.getBoundingClientRect();
      return { views: document.querySelectorAll('[data-logical-page]').length, width: innerWidth, body: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth, rootWidth: root.width, transform: getComputedStyle(main).transform,
        theme: document.querySelector('[data-tessera-theme]')?.dataset.tesseraTheme, stamp: window.meridianStamp,
        overhang: [...main.querySelectorAll('[data-source-id]')].flatMap(el => {
          const box = el.getBoundingClientRect();
          return box.left < -.06 || box.right > root.right + .06 ? [el.dataset.sourceId] : [];
        }) };
    });
    assert.equal(data.views, 1);
    assert.equal(data.width, width);
    assert(data.body <= data.client);
    assert.equal(data.rootWidth, data.client);
    assert.equal(data.transform, 'none');
    assert.deepEqual(data.overhang, []);
    return { path, role, ...data };
  }
  await dev.ready;
  await root(dev.origin, '/', 1280);
  await page.getByRole('link', { name: 'Explore destinations', exact: true }).click();
  await waitPath('/destinations');
  log('Development server: authored Home action navigated to Destinations.');
  await prod.ready;
  await root(prod.origin, '/', 1280);
  await page.getByLabel('Preview theme').selectOption(dark.key);
  const sequence = [];
  await page.getByRole('link', { name: 'Explore destinations', exact: true }).click();
  await waitPath('/destinations'); sequence.push('/destinations');
  await page.getByRole('link', { name: /Alpine House/ }).click();
  await waitPath('/destinations/alpine'); sequence.push('/destinations/alpine');
  await page.getByRole('button', { name: 'Previous page', exact: true }).click();
  await waitPath('/destinations'); sequence.push('/destinations (authored back)');
  await page.goForward(); await waitPath('/destinations/alpine'); sequence.push('/destinations/alpine (browser forward)');
  await page.goBack(); await waitPath('/destinations'); sequence.push('/destinations (browser back)');
  const about = page.getByRole('link', { name: 'About', exact: true });
  for (let i = 0; i < 12 && !await about.evaluate(el => el === document.activeElement); i++) await page.keyboard.press('Tab');
  assert(await about.evaluate(el => el === document.activeElement && el.matches(':focus-visible') && getComputedStyle(el).outlineStyle === 'solid'));
  await page.keyboard.press('Enter'); await waitPath('/about'); sequence.push('/about (keyboard)');
  const external = page.getByRole('link', { name: 'Partner journal', exact: true });
  assert.equal(await external.getAttribute('href'), 'https://example.com/');
  assert.equal(await external.getAttribute('target'), '_blank');
  assert.equal(await external.getAttribute('rel'), 'noopener noreferrer');
  for (const label of ['Archive preview', 'Press notes']) {
    assert(await page.getByText(label, { exact: true }).isVisible());
    assert.equal(await page.getByRole('link', { name: label, exact: true }).count(), 0);
  }
  await page.getByRole('link', { name: 'Return to Meridian', exact: true }).click();
  await waitPath('/'); sequence.push('/ (authored return)');
  assert.equal(await page.getByLabel('Preview theme').inputValue(), dark.key);

  const viewports = [];
  for (const { path } of pages) {
    await root(prod.origin, path, 1280);
    assert.equal(await page.getByLabel('Preview theme').inputValue(), dark.key);
    await page.evaluate(() => { window.meridianStamp = 'unchanged'; });
    const initial = await inspect(1280, path);
    for (const width of [320, 390, 767, 768, 1199, 1200, 1280, 1920]) viewports.push(await inspect(width, path));
    assert.deepEqual(await inspect(1280, path), initial);
  }
  assert(viewports.every(item => item.stamp === 'unchanged' && item.theme === dark.key));
  await save('viewport-routing.json', viewports);
  await root(prod.origin, '/destinations/alpine', 1280);
  await page.reload(); await waitPath('/destinations/alpine');
  assert.equal(await page.getByLabel('Preview theme').inputValue(), dark.key);
  await page.goto(`${prod.origin}/unknown-route`);
  await page.locator('[data-route-not-found]').waitFor();
  await page.getByRole('link', { name: 'Go to the landing page' }).click(); await waitPath('/');
  assert.equal(await page.getByLabel('Preview theme').inputValue(), dark.key);
  await save('navigation-results.json', { sequence, directRoutes: pages.map(page => page.path), refreshed: '/destinations/alpine', notFound: '/unknown-route',
    visibleKeyboardFocus: true, theme: dark.key, external: 'https://example.com/', unresolvedAndUnsupportedRemainStatic: true });
  log('Production: authored routes, keyboard focus, authored back, browser history, all deep links, refresh, not-found and persistent theme passed.');

  const comparisons = [];
  const authoredPath = new Map(ir.routes.pages.flatMap(page => page.viewports.map(item => {
    const board = ir.boards.find(board => board.id === item.boardId);
    return [ir.nodes.find(node => node.id === board.root).sourceId, page.path];
  })));
  const linkResults = [];
  for (const { key, path } of pages) for (const role of roles) for (const theme of ['light', 'dark']) {
    const label = `${key}-${role}-${theme}`;
    const ref = refs.get(label);
    await root(prod.origin, path, widths[role]);
    await page.getByLabel('Preview theme').selectOption((theme === 'light' ? light : dark).key);
    await inspect(widths[role], path);
    const actual = PNG.sync.read(await saveBoardPng(page, join(output, `react-${label}.png`)));
    assert.deepEqual([actual.width, actual.height], [ref.image.width, ref.image.height]);
    const diff = new PNG({ width: actual.width, height: actual.height });
    const differing = pixelmatch(ref.image.data, actual.data, diff.data, actual.width, actual.height, { threshold: .1, includeAA: true });
    await writeFile(join(output, `diff-${label}.png`), PNG.sync.write(diff));
    const actualBoxes = new Map(await page.locator('[data-source-id]').evaluateAll(elements => elements.map(el => {
      const { x, y, width, height } = el.getBoundingClientRect();
      const marker = el.querySelector('[data-text-baseline]');
      const anchor = el.matches('p, a, button') ? el.querySelector(':scope > span') : null;
      return [el.dataset.sourceId, { x, y, width, height, baseline: marker?.getBoundingClientRect().top ?? anchor?.getBoundingClientRect().bottom,
        element: el.localName, href: el.getAttribute('href') }];
    })));
    assert.equal(actualBoxes.size, ref.source.layers.length);
    for (const layer of ref.source.layers.filter(layer => layer.interactions.length === 1)) {
      const action = layer.interactions[0];
      const actual = actualBoxes.get(expectedNodes.get(layer.id).id);
      const href = action.trigger !== 'click' ? undefined : action.kind === 'navigate-to' ? authoredPath.get(action.destination) : action.url;
      if (href) { assert.equal(actual.element, 'a'); assert.equal(actual.href, href); }
      else if (action.trigger === 'click' && action.kind === 'previous-screen') assert.equal(actual.element, 'button');
      else assert(!['a', 'button'].includes(actual.element), `A missing or unsupported source was made interactive: ${layer.name}.`);
      linkResults.push({ label, sourceId: layer.id, authored: action, element: actual.element, href: actual.href });
    }
    const geometry = ref.source.layers.filter(node => node.visible !== false).map(layer => {
      const node = expectedNodes.get(layer.id);
      const browser = actualBoxes.get(node.id);
      const { x, y, width, height } = layer.bounds;
      const expected = { x: x - ref.source.bounds.x, y: y - ref.source.bounds.y, width, height };
      const differences = Object.keys(expected).map(key => Math.abs(expected[key] - browser[key]));
      if (node.type === 'text' && Number.isFinite(browser.baseline)) {
        const label = node.text.value.characters.split('\n')[0].trim().replace(/\s+/g, ' ');
        const match = ref.baselines.filter(([value, yy, xx]) => label.startsWith(value) && xx >= x - 1 && xx <= x + width + 1 && yy >= y && yy <= y + height);
        assert(match.length, `Missing native baseline: ${label}`);
        differences.push(Math.abs(Math.min(...match.map(line => line[1])) - ref.source.bounds.y - browser.baseline));
      }
      return { name: layer.name, expected, actual: browser, maxCssPx: Math.max(...differences) };
    });
    const fraction = differing / (actual.width * actual.height);
    const maxGeometry = Math.max(...geometry.map(item => item.maxCssPx));
    comparisons.push({ label, width: actual.width, height: actual.height, differing, fraction, maxGeometry, geometry });
    log(`${label}: ${differing}/${actual.width * actual.height} flagged, ${maxGeometry} CSS px max deviation.`);
  }
  await save('visual-comparison.json', { threshold: .1, includeAA: true, comparisons, offOriginRequests: denied.length, browserErrors: issues });
  await save('authored-link-verification.json', linkResults);
  assert.deepEqual(denied, []);
  assert.deepEqual(issues, []);
  for (const result of comparisons) {
    assert(result.fraction <= .01, `Pixel gate exceeded: ${result.label}`);
    assert(result.maxGeometry <= 2, `Geometry gate exceeded: ${result.label}`);
  }
  keep = process.env.TESSERA_KEEP_REVIEW === '1';
  if (keep) {
    await root(prod.origin, '/', 1280);
    await page.getByLabel('Preview theme').selectOption(light.key);
    log(`Unmodified MERIDIAN preview: ${prod.origin}.`);
  }
  await writeFile(join(output, 'live-checks.txt'), `${logLines.join('\n')}\n`);
} finally {
  for (const [index, child] of servers.entries()) {
    if (keep && index === 1) continue;
    if (child.pid && child.exitCode === null) {
      try { process.kill(-child.pid, 'SIGTERM'); } catch (error) { if (error.code !== 'ESRCH') throw error; }
    }
  }
  await browser.close();
}
