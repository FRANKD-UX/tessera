import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { strFromU8, unzipSync } from 'fflate';
import pixelmatch from 'pixelmatch';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import { saveBoardPng } from './screenshot.mjs';
import { downloadThroughUi } from './download.mjs';
import { openWorkspace } from './penpot-workspace.mjs';

const workspace = process.env.TESSERA_WORKSPACE_URL;
const profile = process.env.TESSERA_CHROME_PROFILE;
const cdp = process.env.TESSERA_CDP_URL;
const evidence = process.env.TESSERA_EVIDENCE_DIR;
const chrome = process.env.CHROME_BIN;
const boardName = process.env.TESSERA_BOARD_LABEL || 'Board';
const fieldnotes = process.env.TESSERA_VISUAL_FIXTURE === 'fieldnotes';
const assetFixture = process.env.TESSERA_VISUAL_FIXTURE === 'assets';
const effectsFixture = process.env.TESSERA_VISUAL_FIXTURE === 'effects';
const componentsFixture = process.env.TESSERA_VISUAL_FIXTURE === 'components';
const expectedText = process.env.TESSERA_EXPECTED_TEXT || (componentsFixture ? 'Objects for living' : effectsFixture ? 'See the signal.' : fieldnotes ? 'Take the' : assetFixture ? 'Morning field guide' : 'Tessera M2');
assert(workspace && (profile || cdp) && evidence, 'Set the synthetic TESSERA_WORKSPACE_URL, TESSERA_CHROME_PROFILE (or TESSERA_CDP_URL) and TESSERA_EVIDENCE_DIR.');
assert.equal(new URL(workspace).origin, 'http://localhost:19001', 'This fixture harness expects the local qualified Penpot origin.');
await mkdir(evidence, { recursive: true });
const logLines = [];
const log = message => { logLines.push(message); console.log(message); };
const sha256 = data => createHash('sha256').update(data).digest('hex');
const run = promisify(execFile);

async function nativeBaselinesFor(page, svg) {
  return page.evaluate(svg => {
    const dom = new DOMParser().parseFromString(svg, 'image/svg+xml');
    // Native board SVG may replicate text inside the filtered drop-shadow pass.
    return [...dom.querySelectorAll('text')].filter(text => !text.closest('[filter]')).map(text => {
      const label = text.textContent.trim().replace(/\s+/g, ' ');
      const y = text.getAttribute('y');
      return [label, y === null ? null : Number(y)];
    });
  }, svg);
}

async function readSavedExport() {
  const directory = process.env.TESSERA_NATIVE_REFERENCE_DIR;
  assert(cdp, 'Resume requires the existing dedicated CDP tab.');
  const ir = JSON.parse(await readFile(join(evidence, 'selected-board.ir.json'), 'utf8'));
  const archive = await readFile(join(evidence, 'tessera-react-project.zip'));
  const reference = await readFile(join(evidence, 'penpot-reference.png'));
  const original = PNG.sync.read(reference);
  const saved = await readFile(join(evidence, 'capture-metadata.json'), 'utf8').catch(error => {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  });
  if (saved) {
    const metadata = JSON.parse(saved);
    assert.equal(metadata.boardId, ir.boards[0].id);
    assert.equal(metadata.archiveSha256, sha256(archive));
    assert.equal(metadata.referenceSha256, sha256(reference));
    log(`Resumed from the verified packaged downloads and native reference: ${metadata.archiveSha256}.`);
    return { archive, ir, nativeBaselines: metadata.baselineEvidence === 'published-raster-only' ? undefined : metadata.nativeBaselines, original };
  }
  assert(componentsFixture && directory, 'The saved capture metadata or original FORMA reference directory is required.');
  const board = ir.nodes.find(node => node.id === ir.boards[0].root);
  const probe = JSON.parse(await readFile(join(directory, 'host-probe.json'), 'utf8'));
  assert.equal(board.sourceId, probe.board.id);
  const browser = await chromium.connectOverCDP(cdp);
  try {
    const page = browser.contexts()[0].pages()[0];
    const nativeBaselines = await nativeBaselinesFor(page, await readFile(join(directory, 'penpot.svg'), 'utf8'));
    log(`Resumed from the already verified identical packaged downloads: ${sha256(archive)}.`);
    return { archive, ir, nativeBaselines, original };
  } finally { await browser.close(); }
}

async function getExports() {
  const attached = cdp ? await chromium.connectOverCDP(cdp) : undefined;
  const context = attached ? attached.contexts()[0] : await chromium.launchPersistentContext(profile, {
    executablePath: chrome, headless: true, acceptDownloads: true,
    viewport: { width: 1440, height: 960 }, deviceScaleFactor: 1,
    args: ['--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const page = context.pages()[0] ?? await context.newPage();
  if (attached) await page.setViewportSize({ width: 1440, height: 960 });
  page.setDefaultTimeout(30_000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));

  async function openPlugin(port, replacing) {
    const url = `http://localhost:${port}/manifest.json`;
    const manifest = await (await fetch(url)).json();
    if (port === 19003) assert.deepEqual(manifest.permissions, ['content:read', 'library:read', 'allow:downloads']);
    await page.bringToFront();
    await openWorkspace(page, workspace, { waitUntil: 'domcontentloaded', timeout: 65_000 });
    await page.getByText('Layers', { exact: true }).first().dispatchEvent('click');
    await page.getByTestId('layer-tree').getByText(boardName, { exact: true }).dispatchEvent('click');
    const input = page.getByPlaceholder('Write a plugin URL');
    if (!await input.isVisible()) {
      await page.getByRole('button', { name: 'Main menu' }).dispatchEvent('click');
      await page.getByTestId('plugins').dispatchEvent('click');
      await page.getByText('Plugins manager', { exact: true }).dispatchEvent('click');
    }
    await input.waitFor();
    if (replacing && await page.getByText(replacing, { exact: true }).count()) {
      await page.getByText(replacing, { exact: true }).locator('../..').getByRole('button', { name: 'Remove plugin' }).dispatchEvent('click');
      await page.getByRole('button', { name: 'Remove plugin', exact: true }).last().dispatchEvent('click');
    }
    const entry = page.getByText(manifest.name, { exact: true });
    if (!(await entry.count())) {
      await input.fill(url);
      await page.getByRole('button', { name: 'Install', exact: true }).dispatchEvent('click');
      await page.getByRole('button', { name: 'Allow', exact: true }).dispatchEvent('click');
    }
    await entry.locator('../..').getByRole('button', { name: 'Open', exact: true }).dispatchEvent('click');
    return page.locator(`iframe[src*="${port}"]`);
  }

  async function download(link) {
    await link.waitFor({ state: 'visible' });
    return downloadThroughUi(page, () => link.click({ force: true }));
  }

  try {
    const iframe = await openPlugin(19003, 'Tessera M1');
    const plugin = iframe.contentFrame();
    await plugin.getByTestId('selection').filter({ hasText: /Capture will include only/ }).waitFor();
    assert.equal(await plugin.locator('section').first().locator('li').count(), 1);
    const imagesOption = plugin.getByLabel('Read Penpot-hosted image fills');
    if (!await imagesOption.isChecked()) await imagesOption.dispatchEvent('click');
    assert(await imagesOption.isChecked());
    const capture = plugin.getByRole('button', { name: 'Capture selected boards' });
    const build = plugin.getByRole('button', { name: 'Build project ZIP' });
    const acknowledge = plugin.getByLabel('I acknowledge the partial export findings for this capture.');
    const link = plugin.getByRole('link', { name: 'Download project ZIP' });
    let verifiedWithholding = false;

    async function downloadZip() {
      if (!await acknowledge.isChecked()) await acknowledge.dispatchEvent('click');
      assert(await acknowledge.isChecked());
      await build.dispatchEvent('click');
      await plugin.getByTestId('export-status').filter({ hasText: /Project ZIP ready/ }).waitFor();
      const archive = await download(link);
      assert.equal(archive.name, 'tessera-react-project.zip');
      return archive;
    }

    async function captureZip() {
      await capture.dispatchEvent('click');
      await plugin.getByRole('status').filter({ hasText: /Capture complete/ }).waitFor();
      await build.waitFor();
      assert(await build.isDisabled(), 'A partial capture must require acknowledgment');
      const decisions = plugin.getByTestId('image-permission');
      assert.equal(await decisions.count(), componentsFixture ? 4 : effectsFixture ? 0 : assetFixture ? 2 : 1);
      if (!effectsFixture) assert((await plugin.locator('section').filter({ has: plugin.getByRole('heading', { name: 'React project export' }) }).textContent()).includes('IMAGE_NOT_APPROVED'));
      if (assetFixture && !verifiedWithholding) {
        const withheld = unzipSync((await downloadZip()).bytes);
        assert(!Object.keys(withheld).some(path => /\.(?:png|jpg)$/.test(path)));
        const warnings = JSON.parse(strFromU8(withheld['export-diagnostics.json'])).diagnostics;
        assert.equal(warnings.filter(item => item.code === 'IMAGE_NOT_APPROVED').length, 3);
        log('Actual partial download with permission withheld packaged no images and diagnosed all three omitted paints.');
        verifiedWithholding = true;
      }
      for (const decision of await decisions.all()) {
        assert.equal(await decision.inputValue(), '', 'Image inclusion requires a fresh explicit consent decision');
        await decision.selectOption(componentsFixture ? 'redistribution-permitted' : 'owned');
      }
      assert.equal(await link.count(), 0, 'Changing image permissions invalidates the previous download');
      assert(await build.isDisabled(), 'Changing image permissions requires acknowledgment again');
      const archive = await downloadZip();
      const raw = await plugin.getByTestId('ir').textContent();
      return { archive, raw };
    }

    const first = await captureZip();
    const second = await captureZip();
    assert.equal(first.raw, second.raw);
    assert.deepEqual(first.archive.bytes, second.archive.bytes);
    await plugin.getByRole('heading', { name: 'React project export' }).scrollIntoViewIfNeeded();
    await iframe.screenshot({ path: join(evidence, 'plugin.png') });
    log(`Two actual plugin downloads were byte-identical: ${sha256(first.archive.bytes)}.`);

    const ir = JSON.parse(first.raw);
    let native;
    if (componentsFixture) {
      const directory = process.env.TESSERA_NATIVE_REFERENCE_DIR;
      assert(directory, 'Provide the FORMA public native reference directory.');
      const probe = JSON.parse(await readFile(join(directory, 'host-probe.json'), 'utf8'));
      assert.equal(probe.version, ir.sourceVersion);
      assert.equal(probe.board.id, ir.nodes.find(node => node.id === ir.boards[0].root).sourceId);
      assert.equal(probe.board.name, boardName);
      native = { 'reference.png': await readFile(join(directory, 'penpot.png')), 'reference.svg': await readFile(join(directory, 'penpot.svg')) };
    } else {
      const source = (await openPlugin(19002)).contentFrame();
      const runProbe = source.getByRole('button', { name: 'Run read-only probe' });
      await runProbe.evaluate(async button => {
        if (!button.onclick && document.readyState !== 'complete') {
          await new Promise(loaded => window.addEventListener('load', loaded, { once: true }));
        }
        if (!button.onclick) throw new Error('The reference probe UI did not load its script.');
      });
      await runProbe.dispatchEvent('click');
      native = unzipSync((await download(source.getByRole('button', { name: 'Download evidence ZIP', disabled: false }))).bytes);
      const details = JSON.parse(strFromU8(native['probe.json']));
      assert.equal(details.tree.board, boardName);
      assert.deepEqual(details.tree.selection, ['board']);
      assert.equal(details.tree.width, ir.boards[0].width);
      assert.equal(details.tree.height, ir.boards[0].height);
      assert.equal(details.tree.children.length, ir.nodes.find(node => node.id === ir.boards[0].root).children.length);
    }
    const nativeBaselines = await nativeBaselinesFor(page, strFromU8(native['reference.svg']));
    if (!componentsFixture) assert.equal(nativeBaselines.length, ir.nodes.filter(node => node.type === 'text').length);
    assert(nativeBaselines.every(([, y]) => Number.isFinite(y)));
    assert.equal(errors.length, 0, errors.join('\n'));
    await writeFile(join(evidence, 'tessera-react-project.zip'), first.archive.bytes);
    await writeFile(join(evidence, 'selected-board.ir.json'), `${first.raw}\n`);
    await writeFile(join(evidence, 'penpot-reference.png'), native['reference.png']);
    await writeFile(join(evidence, 'capture-metadata.json'), `${JSON.stringify({ boardId: ir.boards[0].id,
      archiveSha256: sha256(first.archive.bytes), referenceSha256: sha256(native['reference.png']), nativeBaselines }, null, 2)}\n`);
    log('Public Penpot export captured the selected board at 1× as the visual reference.');
    return { archive: first.archive.bytes, ir, nativeBaselines, original: PNG.sync.read(Buffer.from(native['reference.png'])) };
  } catch (error) {
    if (process.env.TESSERA_DEBUG) {
      for (const frame of page.frames().filter(frame => /:1900[23]/.test(frame.url()))) {
        console.error(await frame.locator('body').innerText({ timeout: 2000 }).catch(() => 'Unavailable frame'));
      }
    }
    throw error;
  } finally {
    if (attached) {
      await attached.close();
    } else await context.close();
  }
}

function startServer(cwd, script, port) {
  const origin = `http://127.0.0.1:${port}`;
  const process = spawn('npm', ['run', script, '--', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
    cwd, detached: true, stdio: ['ignore', 'pipe', 'pipe'],
  });
  const ready = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${script} did not start`)), 30_000);
    let output = '';
    const read = data => {
      output += data.toString();
      if (output.includes(origin)) { clearTimeout(timer); resolve(); }
    };
    process.stdout.on('data', read);
    process.stderr.on('data', read);
    process.once('error', error => { clearTimeout(timer); reject(error); });
    process.once('exit', code => { clearTimeout(timer); reject(new Error(`${script} exited ${code}: ${output}`)); });
  });
  return { origin, ready, pid: process.pid };
}

function paintedBounds(image, match) {
  let left = image.width;
  let top = image.height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      const offset = (y * image.width + x) * 4;
      if (image.data[offset + 3] !== 255 || !match(image.data[offset], image.data[offset + 1], image.data[offset + 2])) continue;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  }
  assert(right >= left && bottom >= top, 'Expected painted feature is missing');
  return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

async function compareApp(browser, server, kind, ir, original, nativeBaselines) {
  const { width, height } = original;
  const allowedHost = new URL(server.origin).host;
  const context = cdp ? browser.contexts()[0] : await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = context.pages()[0] ?? await context.newPage();
  // Finish unloading the previous fixture before attributing requests to the app under test.
  await page.goto('about:blank');
  await page.setViewportSize({ width, height });
  const blocked = [];
  const routeHttp = route => {
    if (new URL(route.request().url()).origin === server.origin) return route.continue();
    blocked.push(new URL(route.request().url()).origin);
    return route.abort();
  };
  await page.route('**/*', routeHttp);
  await page.routeWebSocket(/.*/, websocket => {
    if (new URL(websocket.url()).host === allowedHost) return websocket.connectToServer();
    blocked.push(new URL(websocket.url()).origin);
    return websocket.close();
  });
  try {
    await server.ready;
    await page.bringToFront();
    const issues = [];
    page.on('pageerror', error => issues.push(error.message));
    page.on('response', response => { if (response.status() >= 400) issues.push(`${response.status()} on local response`); });
    await page.goto(server.origin);
    await page.getByText(expectedText, { exact: true }).waitFor();
    const metrics = await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map(image => image.decode()));
      const text = document.querySelector('main p');
      return {
        dimensions: [...document.querySelectorAll('[data-source-id]')].map(element => {
          const { x, y, width, height } = element.getBoundingClientRect();
          const style = getComputedStyle(element);
          return { id: element.dataset.sourceId, x, y, width, height, display: style.display, overflow: style.overflow,
            filter: style.filter, backdrop: style.backdropFilter, blend: style.mixBlendMode, transform: style.transform,
            shadow: style.boxShadow, radius: [style.borderTopLeftRadius, style.borderTopRightRadius,
              style.borderBottomRightRadius, style.borderBottomLeftRadius],
            innerPaint: [...element.children].filter(child => child.getAttribute('aria-hidden') === 'true')
              .map(child => getComputedStyle(child).boxShadow).filter(shadow => shadow !== 'none'),
            vectors: element.querySelectorAll(':scope > svg path').length,
            gradients: element.querySelectorAll(':scope > svg defs > *').length };
        }),
        images: [...document.images].map(image => ({
          width: image.naturalWidth, height: image.naturalHeight, src: image.currentSrc,
          displayedWidth: image.getBoundingClientRect().width, displayedHeight: image.getBoundingClientRect().height,
        })),
        font: getComputedStyle(text).fontFamily,
        loadedFont: [...document.fonts].some(font => font.family.includes('Tessera Source Sans Pro') && font.status === 'loaded'),
        baselineEdges: [...document.querySelectorAll('main p > span')].map(span => [span.parentElement.dataset.sourceId, span.getBoundingClientRect().bottom]),
        richEdges: [...document.querySelectorAll('[data-text-baseline]')].map(marker => ({
          id: marker.closest('[data-source-id]').dataset.sourceId, y: marker.getBoundingClientRect().top,
          paragraphs: [...marker.parentElement.parentElement.querySelectorAll('p')].map(paragraph => paragraph.textContent),
        })),
      };
    });
    const naturalSizes = metrics.images.map(image => [image.width, image.height]);
    if (assetFixture) {
      assert.deepEqual(naturalSizes, [[360, 232], [144, 96], [144, 96]]);
      assert.equal(new Set(metrics.images.map(image => image.src)).size, 2);
      assert.deepEqual(metrics.images.map(image => [image.displayedWidth, image.displayedHeight]), [[360, 232], [144, 96], [180, 120]]);
    } else if (componentsFixture) {
      assert.deepEqual(naturalSizes, [[328, 214], [328, 214], [328, 214], [528, 290]]);
      assert.equal(new Set(metrics.images.map(image => image.src)).size, 4);
    } else assert.deepEqual(naturalSizes, effectsFixture ? [] : [[16, 16]]);
    assert(metrics.font.includes('Tessera Source Sans Pro'));
    assert(metrics.loadedFont, 'The local font must be loaded, not just declared');
    assert.deepEqual(blocked, []);
    assert.deepEqual(issues, []);
    const shot = await saveBoardPng(page, join(evidence, `${kind}.png`));
    const actual = PNG.sync.read(shot);
    const diff = new PNG({ width, height });
    const changed = pixelmatch(original.data, actual.data, diff.data, width, height, { threshold: 0.1, includeAA: true });
    await writeFile(join(evidence, `${kind}-diff.png`), PNG.sync.write(diff));
    const keyed = new Map(metrics.dimensions.map(box => [box.id, box]));
    assert.equal(keyed.size, ir.nodes.length);
    const root = ir.nodes.find(node => node.id === ir.boards[0].root);
    const layers = new Map(ir.nodes.map(node => [node.name.value, keyed.get(node.id)]));
    const effectProof = effectsFixture ? {
      glass: layers.get('Glass navigation').backdrop,
      layeredGradients: layers.get('Hero layered gradients').gradients,
      shadow: layers.get('Console drop and inner shadows').shadow,
      innerPaint: layers.get('Console drop and inner shadows').innerPaint,
      layerBlur: layers.get('Atmospheric layer blur').filter,
      radius: layers.get('Interface card independent radii').radius,
      blend: layers.get('Screen blend badge').blend,
      transform: layers.get('Rotated surface tile').transform,
      maskClip: layers.get('Coverage rectangular mask').overflow,
      maskSource: layers.get('Opaque rounded mask source').display,
      pathElements: layers.get('Vector telemetry trace').vectors,
      boardClip: keyed.get(root.id).overflow,
    } : undefined;
    if (effectProof) {
      assert.match(effectProof.glass, /^blur\(/);
      assert.equal(effectProof.layeredGradients, 2);
      assert.notEqual(effectProof.shadow, 'none');
      assert.match(effectProof.layerBlur, /^blur\(/);
      assert.deepEqual(effectProof.radius, ['20px', '8px', '19px', '8px']);
      assert.match(effectProof.innerPaint.join(' '), /inset/);
      assert.equal(effectProof.blend, 'screen');
      assert.match(effectProof.transform, /^matrix\(/);
      assert.equal(effectProof.maskClip, 'hidden');
      assert.equal(effectProof.maskSource, 'none');
      assert.equal(effectProof.pathElements, 2);
      assert.equal(effectProof.boardClip, 'hidden');
      const rgba = (image, x, y) => [...image.data.subarray(4 * (y * width + x), 4 * (y * width + x) + 4)];
      effectProof.samples = [
        ['navigation glass', 45, 22], ['hero gradient', 700, 105], ['inner shadow', 524, 150],
        ['outer shadow', 525, 280], ['blurred atmosphere', 75, 387], ['first masked fill', 620, 420],
        ['overlapping masked fill', 665, 425], ['screen blend', 407, 425], ['rotated tile', 350, 428],
      ].map(([name, x, y]) => {
        const penpot = rgba(original, x, y);
        const react = rgba(actual, x, y);
        const maxChannelDelta = Math.max(...penpot.map((value, index) => Math.abs(value - react[index])));
        assert(maxChannelDelta <= 8, `Unexpected color at the ${name} sample`);
        return { name, x, y, penpot, react, maxChannelDelta };
      });
    }
    const geometry = ir.nodes.filter(node => keyed.get(node.id).display !== 'none').map(node => {
      const { x, y, width: w, height: h } = node.geometry.pageBounds;
      const expected = node === root ? { x: 0, y: 0, width, height } : {
        x: effectsFixture || componentsFixture ? x - root.geometry.pageBounds.x : node.geometry.parentPosition.value.x,
        y: effectsFixture || componentsFixture ? y - root.geometry.pageBounds.y : node.geometry.parentPosition.value.y,
        width: w, height: h,
      };
      const box = keyed.get(node.id);
      const max = Math.max(...Object.keys(expected).map(key => Math.abs(expected[key] - box[key])));
      return { name: node.name.value, expected, actual: { x: box.x, y: box.y, width: box.width, height: box.height }, maxDeviationCssPx: max };
    });
    const baselineByLabel = new Map();
    for (const [label, y] of nativeBaselines ?? []) baselineByLabel.set(label, [...baselineByLabel.get(label) ?? [], y]);
    const baselineEdges = new Map(metrics.baselineEdges);
    if (nativeBaselines && !componentsFixture) assert.equal(baselineEdges.size, nativeBaselines.length, 'Expected a qualified baseline anchor for each fixture line.');
    const textBaselines = ir.nodes.filter(node => nativeBaselines && node.type === 'text' && (!componentsFixture ||
      keyed.get(node.id).display !== 'none' && !node.text.value.rich)).map(node => {
      const label = node.text.value.characters.trim().replace(/\s+/g, ' ');
      const { y, height } = node.geometry.pageBounds;
      const candidates = baselineByLabel.get(label)?.filter(baseline => baseline >= y && baseline <= y + height);
      assert(candidates?.length === 1 && baselineEdges.has(node.id), `Missing or ambiguous baseline for ${label}`);
      const expected = candidates[0] - root.geometry.pageBounds.y;
      const actual = baselineEdges.get(node.id);
      return { name: label, expected, actual, maxDeviationCssPx: Math.abs(expected - actual) };
    });
    if (componentsFixture) for (const rich of metrics.richEdges) {
      const node = ir.nodes.find(node => node.id === rich.id);
      assert.deepEqual(rich.paragraphs, node.text.value.characters.split('\n'));
      const expected = node.geometry.pageBounds.y - root.geometry.pageBounds.y + node.text.value.rich.lineBaselines[0];
      textBaselines.push({ name: node.name.value, expected, actual: rich.y, maxDeviationCssPx: Math.abs(expected - rich.y) });
    }
    const imageInk = ['red PNG swatch', (r, g, b) => r === 255 && g === 0 && b === 0];
    const inkFeatures = componentsFixture || assetFixture || effectsFixture ? [] : fieldnotes ? [imageInk] : [
      ['gray rectangle', (r, g, b) => r === 177 && g === 178 && b === 181],
      imageInk,
      ['text ink below RGB 100', (r, g, b) => r < 100 && g < 100 && b < 100],
    ];
    const paintedGeometry = inkFeatures.map(([name, match]) => {
      const expected = paintedBounds(original, match);
      const rendered = paintedBounds(actual, match);
      const maxDeviationCssPx = Math.max(...Object.keys(expected).map(key => Math.abs(expected[key] - rendered[key])));
      return { name, expected, actual: rendered, maxDeviationCssPx };
    });
    const componentRegions = componentsFixture ? ir.nodes.filter(node => node.componentPart?.head).map(node => {
      const box = keyed.get(node.id);
      const { x, y } = node.geometry.pageBounds;
      let count = 0;
      let total = 0;
      for (let row = Math.floor(y); row < Math.round(y + box.height); row++) {
        for (let column = Math.floor(x); column < Math.round(x + box.width); column++) {
          const offset = (row * width + column) * 4;
          count += Number(diff.data[offset] === 255 && diff.data[offset + 1] === 0 && diff.data[offset + 2] === 0);
          total++;
        }
      }
      return { id: node.id, name: node.name.value, componentId: node.component.value, differingPixels: count, pixels: total };
    }) : undefined;
    return { width, height, threshold: 0.1, includeAA: true, differingPixels: changed,
      differingFraction: changed / (width * height),
      maxGeometryDeviationCssPx: Math.max(...[...geometry, ...paintedGeometry, ...textBaselines].map(item => item.maxDeviationCssPx)),
      geometry, paintedGeometry, textBaselines, localImages: naturalSizes, effectProof, componentRegions,
      offOriginRequests: blocked.length, browserErrors: issues.length };
  } finally {
    if (cdp) await page.unroute('**/*', routeHttp);
    else await context.close();
  }
}

const { archive, ir, original, nativeBaselines } = await (process.env.TESSERA_REUSE_CAPTURE === '1' ? readSavedExport() : getExports());
const entries = unzipSync(archive);
const manifest = JSON.parse(strFromU8(entries['export-manifest.json']));
assert.equal(manifest.partial, true);
assert.equal(manifest.boards.length, 1);
const images = manifest.assets.filter(asset => asset.mime);
assert.equal(images.length, componentsFixture ? 4 : effectsFixture ? 0 : assetFixture ? 2 : 1);
assert(manifest.assets.some(asset => asset.rights === 'SIL Open Font License 1.1'));
assert(images.every(asset => asset.rights === 'User-confirmed image permissions' &&
  asset.sources.every(source => source.permission === (componentsFixture ? 'redistribution-permitted' : 'owned'))));
if (componentsFixture) {
  const componentManifest = JSON.parse(strFromU8(entries['src/components/component-manifest.json']));
  const instances = componentManifest.instances;
  const cards = instances.filter(instance => instance.file.endsWith('/ProductCard.tsx'));
  assert.equal(cards.length, 3, 'All authored copies must use the same ProductCard implementation.');
  assert.equal(new Set(cards.map(card => card.definitionId)).size, 1);
  for (const name of ['Button', 'Badge', 'Navigation']) {
    assert.equal(instances.filter(instance => instance.file.endsWith(`/${name}.tsx`)).length, name === 'Navigation' ? 2 : 3);
  }
  const button = strFromU8(entries['src/components/Button/Button.tsx']);
  for (const tone of ['Primary', 'Secondary', 'Outline']) assert(button.includes(`"Tone": "${tone}"`));
  assert(strFromU8(entries['src/components/ProductCard/ProductCard.tsx']).includes('badge?: ReactNode'));
  assert(componentManifest.layers.some(layer => layer.comparison === 'derived' && layer.differences.includes('asset')));
  for (const name of ['oak', 'ash', 'shell', 'studio']) {
    const bytes = await readFile(new URL(`../../fixtures/m3.5/assets/${name}.jpg`, import.meta.url));
    assert(images.some(image => image.sha256 === sha256(bytes)), `The packaged asset must match approved ${name}.jpg bytes.`);
  }
  await writeFile(join(evidence, 'component-manifest.json'), `${JSON.stringify(componentManifest, null, 2)}\n`);
  log('Verified shared React modules, typed authored variant tuples, nested Badge slots and source-linked derived asset differences.');
}
if (effectsFixture) {
  const warnings = JSON.parse(strFromU8(entries['export-diagnostics.json'])).diagnostics.filter(item => item.fidelityLoss);
  assert(warnings.every(item => ['LAYOUT_CONSTRAINTS', 'TOKEN_CATALOG'].includes(item.code)));
  assert(manifest.features.includes('editable SVG paths'));
  assert(manifest.features.includes('opaque rectangular mask clips'));
}
if (assetFixture) {
  assert.deepEqual(images.map(image => image.mime).sort(), ['image/jpeg', 'image/png']);
  for (const name of ['dawn-ridge.jpg', 'river-study.png']) {
    const source = await readFile(new URL(`../../fixtures/m3.1/assets/${name}`, import.meta.url));
    assert(images.some(image => image.sha256 === sha256(source)));
  }
  log('The approved original PNG and JPEG bytes match the supplied artwork. Three painted images share two packaged raster files.');
}
for (const asset of manifest.assets) {
  assert.equal(sha256(entries[asset.path]), asset.sha256);
  assert(entries[asset.notice]);
}
const stage = await mkdtemp(join(tmpdir(), 'tessera-m2-installed-'));
// Use the headed Chrome configuration for the stakeholder landing-page comparisons.
const browser = cdp ? await chromium.connectOverCDP(cdp)
  : await chromium.launch({ executablePath: chrome, headless: !(fieldnotes || effectsFixture) });
const servers = [];
try {
  await run('unzip', ['-q', join(evidence, 'tessera-react-project.zip'), '-d', stage]);
  log('unzip -q tessera-react-project.zip -d <fresh directory>: exit 0.');
  assert(!Object.keys(entries).some(path => path.includes('node_modules') || path.endsWith('.svg') || path.includes('reference')));
  for (const [path, data] of Object.entries(entries)) {
    if (/\.(tsx|css|html|ts)$/.test(path)) assert(!/https?:\/\/|penpotapp|localhost:19001/i.test(strFromU8(data)), `Runtime network dependency: ${path}`);
  }
  const install = await run('npm', ['install'], { cwd: stage, timeout: 120_000 });
  log(`npm install in the clean extraction: exit 0.\n${install.stdout.trim()}`);
  const dev = startServer(stage, 'dev', 19004);
  servers.push(dev);
  const devDiff = await compareApp(browser, dev, 'browser-dev', ir, original, nativeBaselines);
  log('npm run dev -- --host 127.0.0.1 --port 19004 --strictPort: browser check completed.');
  const build = await run('npm', ['run', 'build'], { cwd: stage, timeout: 120_000 });
  log(`npm run build: exit 0.\n${build.stdout.trim()}`);
  const production = startServer(stage, 'preview', 19005);
  servers.push(production);
  const prodDiff = await compareApp(browser, production, 'browser-production', ir, original, nativeBaselines);
  log('npm run preview -- --host 127.0.0.1 --port 19005 --strictPort: browser check completed.');
  const metrics = { dev: devDiff, production: prodDiff };
  await writeFile(join(evidence, 'visual-difference.json'), `${JSON.stringify(metrics, null, 2)}\n`);
  for (const [name, result] of Object.entries(metrics)) {
    log(`${name}: ${result.differingPixels}/${result.width * result.height} differing pixels; maximum key geometry deviation ${result.maxGeometryDeviationCssPx} CSS px.`);
    assert(result.differingFraction <= 0.01, `${name} exceeded the 1% visual limit`);
    assert(result.maxGeometryDeviationCssPx <= 2, `${name} exceeded the 2 px geometry limit`);
  }
  await writeFile(join(evidence, 'live-checks.txt'), `${logLines.join('\n')}\n`);
} finally {
  await browser.close();
  for (const server of servers) if (server.pid) {
    try { process.kill(-server.pid, 'SIGTERM'); }
    catch (error) { if (error.code !== 'ESRCH') throw error; }
  }
  await rm(stage, { recursive: true, force: true });
}
