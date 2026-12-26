import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { unzipSync, strFromU8 } from 'fflate';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';
import { saveBoardPng } from './screenshot.mjs';

const { TESSERA_CDP_URL: cdp, TESSERA_WORKSPACE_URL: workspace, TESSERA_NATIVE_REFERENCE_DIR: nativeDir, TESSERA_EVIDENCE_DIR: evidence } = process.env;
assert(cdp && workspace && nativeDir && evidence, 'Set the dedicated CDP, MONOGRAPH workspace, references and evidence paths.');
assert(['localhost', '127.0.0.1'].includes(new URL(cdp).hostname));
assert.equal(new URL(workspace).origin, 'http://localhost:19001');
const dir = resolve(evidence);
await mkdir(dir, { recursive: true });
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const write = (file, value) => writeFile(join(dir, file), `${JSON.stringify(value, null, 2)}\n`);
const roles = ['mobile', 'tablet', 'desktop'];
const minimum = { mobile: 0, tablet: 768, desktop: 1200 };
const basePort = Number(process.env.TESSERA_RESPONSIVE_PORT_BASE ?? 19039);
const widths = [320, 390, 480, 767, 768, 1024, 1199, 1200, 1440, 1920];
const nominal = { mobile: 390, tablet: 768, desktop: 1440 };
const columns = { mobile: 1, tablet: 2, desktop: 3 };
const roleAt = width => width >= minimum.desktop ? 'desktop' : width >= minimum.tablet ? 'tablet' : 'mobile';
const capitalized = role => role[0].toUpperCase() + role.slice(1);
const logLines = [];
const log = message => { logLines.push(message); console.log(message); };
const refs = {};
for (const [role, theme] of [...roles.flatMap(role => ['light', 'dark'].map(theme => [role, theme])), ['tablet', '1024']]) {
  const key = `${role}-${theme}`;
  const report = JSON.parse(await readFile(join(nativeDir, `native-${key}.json`), 'utf8'));
  const bytes = await readFile(join(nativeDir, `penpot-${key}.png`));
  assert.equal(sha256(bytes), report.sha256);
  assert.equal(report.version, '2.20.0');
  assert.equal(report.theme, theme === 'dark' ? 'Dark' : 'Light');
  const image = PNG.sync.read(bytes);
  assert.equal(image.width, theme === '1024' ? 1024 : nominal[role]);
  refs[key] = { ...report, image };
  await writeFile(join(dir, `penpot-${key}.png`), bytes);
  await write(`native-${key}.json`, report);
}

const browser = await chromium.connectOverCDP(cdp, { timeout: 60_000 });
const context = browser.contexts()[0];
assert(context.pages().length <= 1, 'Use a single dedicated automation tab.');
const page = context.pages()[0] ?? await context.newPage();
const servers = [];
let keep = false;

async function capture() {
  assert.equal(new URL(page.url()).searchParams.get('file-id'), new URL(workspace).searchParams.get('file-id'),
    'Use the fixture’s Select boards action before capture in this tab.');
  await page.bringToFront();
  await page.setViewportSize({ width: 1440, height: 1020 });
  const input = page.getByPlaceholder('Write a plugin URL');
  if (!await input.isVisible()) {
    await page.getByRole('button', { name: 'Main menu' }).dispatchEvent('click');
    await page.getByTestId('plugins').dispatchEvent('click');
    await page.getByText('Plugins manager', { exact: true }).dispatchEvent('click');
  }
  await input.waitFor();
  const manifestUrl = 'http://localhost:19003/manifest.json';
  const manifest = await (await fetch(manifestUrl)).json();
  assert.deepEqual(manifest.permissions, ['content:read', 'library:read', 'allow:downloads']);
  const plugin = page.getByText(manifest.name, { exact: true });
  if (!await plugin.count()) {
    await input.fill(manifestUrl);
    await page.getByRole('button', { name: 'Install', exact: true }).dispatchEvent('click');
    await page.getByRole('button', { name: 'Allow', exact: true }).dispatchEvent('click');
  }
  await plugin.locator('../..').getByRole('button', { name: 'Open', exact: true }).dispatchEvent('click');
  const frame = page.locator('iframe[src*="19003"]');
  const panel = frame.contentFrame();
  await panel.getByTestId('selection').filter({ hasText: /Capture will include only/ }).waitFor();
  const images = panel.getByLabel('Read Penpot-hosted image fills');
  if (!await images.isChecked()) await images.dispatchEvent('click');
  assert(await images.isChecked());
  const validations = [];

  async function download(first) {
    const capture = panel.getByRole('button', { name: 'Capture selected boards' });
    const result = panel.getByRole('status').filter({ hasText: /Capture complete|Capture stopped/ });
    for (let attempt = 0; attempt < 3; attempt++) {
      await capture.dispatchEvent('click');
      await result.waitFor({ timeout: 100_000 });
      if ((await result.innerText()).includes('Capture complete')) break;
      assert(attempt < 2 && (await panel.locator('body').innerText()).includes('The source changed during capture'),
        await panel.locator('body').innerText());
      await panel.getByRole('button', { name: 'Refresh selection' }).dispatchEvent('click');
    }
    const ir = JSON.parse(await panel.getByTestId('ir').textContent());
    assert.equal(ir.boards.length, 3);
    const boards = Object.fromEntries(roles.map(role => {
      const id = refs[`${role}-light`].board.id;
      return [role, ir.boards.find(board => ir.nodes.find(node => node.id === board.root).sourceId === id).id];
    }));
    const toggle = panel.getByLabel('Map captured boards to responsive viewports');
    if (!await toggle.isChecked()) await toggle.dispatchEvent('click');
    const choose = (role, id) => panel.getByLabel(`${capitalized(role)} board`, { exact: true }).selectOption(id);
    const breakpoint = (role, number) => panel.getByLabel(`${capitalized(role)} starts at (px)`).fill(String(number));
    for (const role of roles) await choose(role, boards[role]);
    await breakpoint('tablet', minimum.tablet);
    await breakpoint('desktop', minimum.desktop);
    if (first) {
      async function blocked(pattern) {
        const alert = panel.getByRole('alert').filter({ hasText: pattern });
        await alert.waitFor();
        assert.equal(await panel.getByRole('button', { name: 'Build project ZIP' }).count(), 0);
        validations.push(await alert.innerText());
      }
      await choose('desktop', boards.tablet);
      await blocked(/different captured board/);
      await choose('desktop', boards.desktop);
      await breakpoint('tablet', 1400);
      await blocked(/increasing order/);
      await breakpoint('tablet', 900);
      await blocked(/captured tablet width/);
      await breakpoint('tablet', minimum.tablet);
    }
    const configured = JSON.parse(await panel.getByTestId('responsive-ir').textContent());
    assert.deepEqual(configured.responsive, roles.map(role => ({ role, boardId: boards[role], minWidth: minimum[role] })));
    const permissions = panel.getByTestId('image-permission');
    await permissions.nth(11).waitFor();
    assert.equal(await permissions.count(), 12);
    for (const item of await permissions.all()) await item.selectOption('redistribution-permitted');
    const acknowledge = panel.getByLabel('I acknowledge the partial export findings for this capture.');
    if (await acknowledge.count() && !await acknowledge.isChecked()) await acknowledge.dispatchEvent('click');
    await panel.getByRole('button', { name: 'Build project ZIP' }).dispatchEvent('click');
    await panel.getByTestId('export-status').filter({ hasText: /Project ZIP ready/ }).waitFor();
    const pending = page.waitForEvent('download');
    await panel.getByRole('link', { name: 'Download project ZIP' }).click({ force: true });
    const output = await pending;
    assert.equal(await output.failure(), null);
    return { ir: configured, archive: await readFile(await output.path()) };
  }
  const first = await download(true);
  const second = await download(false);
  assert.deepEqual(first, second);
  await panel.getByRole('heading', { name: 'React project export' }).scrollIntoViewIfNeeded();
  await frame.screenshot({ path: join(dir, 'plugin.png'), timeout: 60_000 });
  await writeFile(join(dir, 'monograph-react-project.zip'), first.archive);
  await write('responsive.ir.json', first.ir);
  await write('mapping.json', { ranges: first.ir.responsive, rejectedInputs: validations, zipSha256: sha256(first.archive) });
  log(`Actual plugin validation blocked duplicate boards, wrong order and incompatible widths. Two exact downloads: ${sha256(first.archive)}.`);
  return first;
}

function start(dir, command, port) {
  const origin = `http://127.0.0.1:${port}`;
  const child = spawn('npm', ['run', command, '--', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
    { cwd: dir, stdio: 'ignore', detached: true });
  child.unref(); servers.push(child);
  const ready = (async () => {
    for (let attempt = 0; attempt < 100; attempt++) {
      if (child.exitCode !== null) throw Error(`${command} exited (${child.exitCode}).`);
      try { if ((await fetch(origin)).ok) return; } catch { /* Starting. */ }
      await new Promise(resolve => setTimeout(resolve, 250));
    }
    throw Error(`No response from ${origin}.`);
  })();
  return { origin, ready };
}

try {
  const { archive, ir } = process.env.TESSERA_REUSE_CAPTURE === '1' ? {
    archive: await readFile(join(dir, 'monograph-react-project.zip')), ir: JSON.parse(await readFile(join(dir, 'responsive.ir.json'), 'utf8')),
  } : await capture();
  const receipt = JSON.parse(await readFile(join(dir, 'mapping.json'), 'utf8'));
  assert.equal(sha256(archive), receipt.zipSha256);
  assert.deepEqual(ir.responsive, receipt.ranges);
  for (const role of roles) {
    const board = ir.boards.find(board => ir.responsive.find(item => item.role === role).boardId === board.id);
    assert.equal(ir.nodes.find(node => node.id === board.root).sourceId, refs[`${role}-light`].board.id);
  }
  const entries = unzipSync(archive);
  const manifest = JSON.parse(strFromU8(entries['export-manifest.json']));
  const components = JSON.parse(strFromU8(entries['src/components/component-manifest.json']));
  const themes = JSON.parse(strFromU8(entries['src/design-system/tokens.json']));
  const [light, dark] = themes.contexts;
  assert.deepEqual(manifest.responsive, ir.responsive);
  assert.equal(manifest.assets.filter(asset => asset.mime === 'image/jpeg').length, 12);
  for (const asset of manifest.assets) {
    assert.equal(sha256(entries[asset.path]), asset.sha256);
    if (asset.mime) assert(asset.sources.every(item => item.permission === 'redistribution-permitted'));
  }
  const cards = components.instances.filter(item => item.file.endsWith('/ProjectCard.tsx'));
  assert.equal(cards.length, 9);
  assert.equal(new Set(cards.map(item => item.definitionId)).size, 1);
  const css = strFromU8(entries['src/styles/responsive-board.module.css']);
  assert.match(css, /@media \(width < 768px\)/);
  assert.match(css, /@media \(width >= 768px\) and \(width < 1200px\)/);
  assert.match(css, /@media \(width >= 1200px\)/);
  assert.match(css, /display: grid/);
  assert.match(css, /display: flex/);
  await writeFile(join(dir, 'responsive-board.module.css'), css);
  await write('component-manifest.json', components);
  await write('export-manifest.json', manifest);
  const stage = await mkdtemp(join('/tmp/opencode', 'monograph-'));
  execFileSync('unzip', ['-q', join(dir, 'monograph-react-project.zip'), '-d', stage]);
  for (const command of [['install'], ['run', 'build']]) log(execFileSync('npm', command, { cwd: stage, timeout: 120_000 }).toString().trim());
  const dev = start(stage, 'dev', basePort);
  const prod = start(stage, 'preview', basePort + 1);
  await page.goto('about:blank');
  let origin;
  const denied = [];
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const requestOrigin = new URL(route.request().url()).origin;
    if (requestOrigin === origin) return route.continue();
    denied.push(requestOrigin); return route.abort();
  });
  await page.routeWebSocket(/.*/, ws => {
    if (new URL(ws.url()).host === new URL(origin).host) return ws.connectToServer();
    denied.push(new URL(ws.url()).origin); return ws.close();
  });
  const sourceIds = new Map(ir.nodes.map(node => [node.sourceId, node.id]));
  async function viewport(width, height = 2400) {
    await page.setViewportSize({ width, height });
    const role = roleAt(width);
    const layout = page.locator(`[data-viewport-layout="${role}"]`);
    await layout.waitFor();
    await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map(image => image.decode())); });
    assert.equal(await page.locator('[data-viewport-layout]').count(), 1);
    assert.equal(await page.locator('main').count(), 1);
    const names = Object.fromEntries([...refs[`${role}-light`].board.layers].reverse().map(layer => [layer.name, sourceIds.get(layer.id)]));
    const metrics = await page.evaluate(({ names, role }) => {
      const root = document.querySelector('main');
      const get = name => [...document.querySelectorAll('[data-source-id]')].find(el => el.dataset.sourceId === names[name]);
      const grid = get('Project grid');
      const hero = get('Hero photograph').querySelector('img');
      const rect = el => el.getBoundingClientRect();
      const right = root.getBoundingClientRect().right;
      const overhang = [...root.querySelectorAll('[data-source-id]')].flatMap(element => {
        const box = rect(element);
        return getComputedStyle(element).display !== 'none' && (box.left < -.06 || box.right > right + .06)
          ? [{ id: element.dataset.sourceId, left: box.left, right: box.right }] : [];
      });
      return { role, width: innerWidth, height: innerHeight, clientWidth: document.documentElement.clientWidth,
        documentWidth: document.documentElement.scrollWidth, mainWidth: rect(root).width, transform: getComputedStyle(root).transform,
        columns: getComputedStyle(grid).gridTemplateColumns.split(/\s+/).length, tracks: getComputedStyle(grid).gridTemplateColumns,
        menu: Boolean(get('Menu presentation')), navigation: Boolean(get('Studio Navigation')), outline: [...root.querySelectorAll('p')].some(p => p.textContent.trim() === 'Studio enquiries'),
        heroWidth: rect(hero).width, heroNaturalWidth: hero.naturalWidth, photoFit: getComputedStyle(hero).objectFit,
        noteHeight: get('Mobile studio note') && rect(get('Mobile studio note')).height, theme: document.querySelector('[data-tessera-theme]')?.dataset.tesseraTheme,
        mountedLayers: root.querySelectorAll('[data-source-id]').length + 1, stamp: window.fixtureStamp, overhang };
    }, { names, role });
    assert.equal(metrics.role, role);
    assert.equal(metrics.width, width);
    assert.equal(metrics.mainWidth, metrics.clientWidth);
    assert(metrics.documentWidth <= metrics.clientWidth, `Horizontal document overflow at ${width}px.`);
    assert.deepEqual(metrics.overhang, [], `One or more rendered layers overhang the viewport at ${width}px.`);
    assert.equal(metrics.transform, 'none');
    assert.equal(metrics.columns, columns[role]);
    assert.equal(metrics.menu, role === 'mobile');
    assert.equal(metrics.navigation, role !== 'mobile');
    assert.equal(metrics.outline, role !== 'mobile');
    assert.equal(metrics.mountedLayers, refs[`${role}-light`].board.layers.length);
    assert(metrics.heroWidth > 0 && metrics.heroWidth <= width && metrics.heroNaturalWidth > 0);
    assert.equal(metrics.photoFit, 'fill');
    return metrics;
  }

  const measurements = {};
  const viewportMatrix = [];
  async function compare(name, mode) {
    const [role, theme] = name.split('-');
    const reference = refs[name];
    const width = reference.image.width;
    await viewport(width);
    await page.getByLabel('Preview theme').selectOption((theme === 'dark' ? dark : light).key);
    const actual = PNG.sync.read(await saveBoardPng(page, join(dir, `${mode}-${name}.png`)));
    const expected = reference.image;
    assert.deepEqual([actual.width, actual.height], [expected.width, expected.height]);
    const diff = new PNG({ width, height: actual.height });
    const differing = pixelmatch(expected.data, actual.data, diff.data, width, actual.height, { threshold: .1, includeAA: true });
    await writeFile(join(dir, `${mode}-${name}-diff.png`), PNG.sync.write(diff));
    const map = new Map(await page.locator('[data-source-id]').evaluateAll(elements => elements.map(el => {
      const rect = el.getBoundingClientRect();
      const baseline = el.matches('p') ? el.querySelector('span')?.getBoundingClientRect().bottom : el.querySelector('[data-text-baseline]')?.getBoundingClientRect().top;
      return [el.dataset.sourceId, { x: rect.x, y: rect.y, width: rect.width, height: rect.height, baseline }];
    })));
    const root = reference.board.layers[0].bounds;
    const sourceNodes = new Map(ir.nodes.map(node => [node.sourceId, node]));
    assert.equal(map.size, reference.board.layers.length);
    const geometry = reference.board.layers.filter(layer => layer.visible !== false).map(layer => {
      const id = sourceIds.get(layer.id);
      const box = map.get(id);
      assert(box, `Missing visible layer ${layer.name}.`);
      const { x, y, width, height } = layer.bounds;
      const want = { x: x - root.x, y: y - root.y, width, height };
      const deviations = Object.keys(want).map(key => Math.abs(want[key] - box[key]));
      if (Number.isFinite(box.baseline) && layer.type === 'text') {
        const value = sourceNodes.get(layer.id).text.value.characters.trim().replace(/\s+/g, ' ');
        const lines = reference.baselines.filter(([text, baseline, start]) => (value === text || value.startsWith(text)) &&
          start >= x - 1 && start <= x + width + 1 && baseline >= y && baseline <= y + height).map(line => line[1]);
        assert(lines.length, `Missing native baseline for ${value}.`);
        deviations.push(Math.abs(Math.min(...lines) - root.y - box.baseline));
      }
      return { name: layer.name, sourceId: id, expected: want, actual: box, maxCssPx: Math.max(...deviations) };
    });
    const regions = geometry.filter(item => ['Studio header', 'Editorial opening', 'Hero photograph', 'Project grid', 'Project Card'].includes(item.name)).map(item => {
      const box = item.expected;
      const left = Math.max(0, Math.floor(box.x)), right = Math.min(width, Math.round(box.x + box.width));
      const top = Math.max(0, Math.floor(box.y)), bottom = Math.min(diff.height, Math.round(box.y + box.height));
      let changed = 0;
      for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) {
        const i = 4 * (y * diff.width + x);
        changed += Number(diff.data[i] === 255 && !diff.data[i + 1] && !diff.data[i + 2]);
      }
      return { name: item.name, sourceId: item.sourceId, changed, pixels: (bottom - top) * (right - left) };
    });
    const result = { role, width, height: actual.height, differing, fraction: differing / (width * actual.height),
      maxGeometry: Math.max(...geometry.map(item => item.maxCssPx)), geometry, regions };
    log(`${mode}/${name}: ${differing}/${width * actual.height} flagged; ${result.maxGeometry} CSS px worst geometry.`);
    return result;
  }

  for (const [name, service] of Object.entries({ development: dev, production: prod })) {
    await service.ready;
    await page.goto('about:blank');
    origin = service.origin;
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(origin);
    await page.getByText('Light, held in place.', { exact: true }).waitFor();
    await page.getByLabel('Preview theme').selectOption(dark.key);
    await page.evaluate(() => { window.fixtureStamp = 'same-document'; });
    const before = await viewport(1440);
    const run = [];
    for (const width of widths) run.push(await viewport(width));
    const scrolling = [];
    for (const width of [320, 768, 1440]) scrolling.push(await viewport(width, 820));
    const restored = await viewport(1440);
    assert.deepEqual(restored, before);
    assert([...run, ...scrolling].every(item => item.theme === dark.key && item.stamp === 'same-document'));
    const at = width => run.find(item => item.width === width);
    assert(at(320).noteHeight > at(480).noteHeight, 'Mobile editorial copy must wrap naturally.');
    assert(at(480).heroWidth > at(320).heroWidth && at(1024).heroWidth > at(768).heroWidth);
    viewportMatrix.push({ mode: name, widths: run, scrolling, restored });
    await write('viewport-matrix.json', viewportMatrix);
    measurements[name] = {};
    for (const sample of Object.keys(refs)) measurements[name][sample] = await compare(sample, name);
  }
  await write('visual-comparison.json', { threshold: .1, includeAA: true, measurements, offOriginRequests: denied.length, browserErrors: errors });
  assert.deepEqual(denied, []);
  assert.deepEqual(errors, []);
  for (const samples of Object.values(measurements)) for (const sample of Object.values(samples)) {
    assert(sample.fraction <= .01, 'Pixel gate exceeded.');
    assert(sample.maxGeometry <= 2, 'Geometry gate exceeded.');
  }
  keep = process.env.TESSERA_KEEP_REVIEW === '1';
  if (keep) {
    await viewport(1440);
    await page.getByLabel('Preview theme').selectOption(light.key);
    log(`Unmodified review preview left running: ${prod.origin}.`);
  }
  await writeFile(join(dir, 'live-checks.txt'), `${logLines.join('\n')}\n`);
} finally {
  for (const [index, child] of servers.entries()) {
    if (keep && index === 1) continue;
    if (child.pid && child.exitCode === null) {
      try { process.kill(-child.pid, 'SIGTERM'); } catch (error) { if (error.code !== 'ESRCH') throw error; }
    }
  }
  await browser.close();
}
