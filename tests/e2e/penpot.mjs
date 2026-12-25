import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const workspace = process.env.TESSERA_WORKSPACE_URL;
const profile = process.env.TESSERA_CHROME_PROFILE;
const evidence = process.env.TESSERA_EVIDENCE_DIR;
const cdp = process.env.TESSERA_CDP_URL;
assert(workspace && (profile || cdp) && evidence, 'Set TESSERA_WORKSPACE_URL, TESSERA_CHROME_PROFILE (or TESSERA_CDP_URL), and TESSERA_EVIDENCE_DIR for a synthetic file.');
const hostOrigin = new URL(workspace).origin;
assert(['localhost', '127.0.0.1'].includes(new URL(workspace).hostname), 'Use a loopback Penpot qualification instance.');
const manifestURL = 'http://localhost:19003/manifest.json';
const manifest = await (await fetch(manifestURL)).json();
assert.deepEqual(manifest.permissions, ['content:read', 'library:read', 'allow:downloads']);
const boardNames = (process.env.TESSERA_BOARD_LABELS || 'Board,Board').split(',');
assert.equal(boardNames.length, 2);
const nonBoardLabel = process.env.TESSERA_NON_BOARD_LABEL || 'Ellipse';
const expectedPng = createHash('sha256').update(await readFile(new URL('../../fixtures/m1/source-image.png', import.meta.url))).digest('hex');

const attached = cdp ? await chromium.connectOverCDP(cdp) : undefined;
const context = attached ? attached.contexts()[0] : await chromium.launchPersistentContext(profile, {
  executablePath: process.env.CHROME_BIN || undefined,
  headless: true, viewport: { width: 1440, height: 980 },
  args: ['--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = context.pages()[0] ?? await context.newPage();
if (attached) await page.setViewportSize({ width: 1440, height: 980 });
page.setDefaultTimeout(25_000);
const findings = [];
const log = message => { findings.push(message); console.log(message); };
const failures = [];
page.on('pageerror', error => { failures.push(error.name); if (process.env.TESSERA_DEBUG) console.error(error.message); });
page.on('console', message => {
  if (process.env.TESSERA_DEBUG && ['error', 'warning'].includes(message.type())) console.error(message.text());
});

async function waitForText(locator, pattern) {
  await locator.filter({ hasText: pattern }).waitFor({ state: 'attached' });
}

async function layer(name, occurrence = 0, modifiers = []) {
  const labels = await page.getByText(name, { exact: true }).all();
  const candidates = [];
  for (const label of labels) {
    const box = await label.boundingBox();
    if (box && box.x < 305 && box.y > 135) candidates.push({ box, label });
  }
  candidates.sort((a, b) => a.box.y - b.box.y);
  assert(candidates[occurrence], `No visible synthetic layer ${name} at index ${occurrence}.`);
  await candidates[occurrence].label.click({ modifiers });
}

try {
  await page.bringToFront();
  await page.goto(workspace, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.getByText('Layers', { exact: true }).first().dispatchEvent('click');
  await page.keyboard.press('Escape');
  const input = page.getByPlaceholder('Write a plugin URL');
  if (!await input.isVisible()) await page.keyboard.press('Control+Alt+p');
  await input.waitFor();
  if (!(await page.getByText(manifest.name, { exact: true }).count())) {
    await input.fill(manifestURL);
    await page.getByRole('button', { name: 'Install', exact: true }).dispatchEvent('click');
    await page.getByRole('button', { name: 'Allow', exact: true }).dispatchEvent('click');
    log('Packaged manifest accepted in Penpot with content and library read and browser download permissions.');
  }
  const entry = page.getByText(manifest.name, { exact: true });
  await entry.locator('../..').getByRole('button', { name: 'Open', exact: true }).dispatchEvent('click');
  const iframe = page.locator('iframe[src*="19003"]');
  const frame = iframe.contentFrame();
  const selection = frame.getByTestId('selection');
  const capture = frame.getByRole('button', { name: 'Capture selected boards' });
  await waitForText(selection, /Select at least one board/);
  assert(await capture.isDisabled());
  log('Empty selection: capture disabled; no implicit board.');

  await layer(nonBoardLabel);
  await waitForText(selection, /Select boards only/);
  assert(await capture.isDisabled());
  log('Non-board selection: capture disabled.');
  const scopeLists = frame.locator('section').first().locator('ul > li');
  await layer(boardNames[0], 0, ['Control']);
  await scopeLists.nth(1).waitFor({ state: 'attached' });
  await waitForText(selection, /Select boards only/);
  assert(await capture.isDisabled());
  log('Mixed board and non-board selection: capture disabled.');

  const messages = [];
  const record = request => {
    const url = new URL(request.url());
    if (url.origin === hostOrigin) messages.push({ method: request.method(), path: url.pathname });
  };
  context.on('request', record);
  await layer(boardNames[0]);
  const second = boardNames[0] === boardNames[1] ? 1 : 0;
  await layer(boardNames[1], second, ['Control']);
  await waitForText(selection, /Capture will include only/);
  await scopeLists.nth(1).waitFor({ state: 'attached' });
  assert.equal(await scopeLists.count(), 2, 'Expected two explicitly selected authored boards');
  await frame.getByLabel('Read Penpot-hosted image fills').check({ force: true });
  await frame.getByLabel('Capture native snippets as evidence').check({ force: true });

  async function captureIR() {
    await capture.click();
    await waitForText(frame.getByRole('status'), /Capture complete/);
    return await frame.getByTestId('ir').textContent();
  }
  const firstIR = await captureIR();
  await waitForText(frame.getByTestId('export-preflight'), /Export blocked/);
  assert.equal(await frame.getByRole('button', { name: 'Build project ZIP' }).count(), 0);
  log('Multi-board capture still works; M2 export is explicitly blocked for multiple boards.');
  const ir = JSON.parse(firstIR);
  assert.equal(ir.schemaVersion, 1);
  assert.equal(ir.sourceVersion, '2.20.0');
  assert.equal(ir.boards.length, 2);
  assert(!ir.nodes.some(node => node.name.value === nonBoardLabel), 'Unselected layer leaked into the capture');
  assert.equal(ir.assets.length, 1);
  assert.equal(ir.assets[0].mime, 'image/png');
  assert.equal(ir.assets[0].digest, expectedPng);
  const nodes = new Map(ir.nodes.map(node => [node.id, node]));
  for (const board of ir.boards) assert.equal(nodes.get(board.root).parent, null);
  for (const node of ir.nodes) for (const child of node.children) assert.equal(nodes.get(child).parent, node.id);
  const native = JSON.parse(await frame.getByTestId('native').textContent());
  assert.equal(native.length, 2);
  assert(native.every(entry => entry.html && entry.css && entry.svg));
  assert(native.some(entry => entry.fonts?.includes('@font-face')));
  log(`Live two-board capture: ${ir.nodes.length} hierarchy nodes, ${ir.assets.length} verified PNG, ${ir.diagnostics.length} source-linked diagnostics; native evidence separate.`);
  assert.equal(await captureIR(), firstIR);
  log(`Repeat capture is byte-identical (SHA-256 ${createHash('sha256').update(firstIR).digest('hex')}).`);
  await mkdir(evidence, { recursive: true });
  await writeFile(join(evidence, 'selected-boards.ir.json'), `${firstIR}\n`);
  const nativeSummary = native.map(entry => ({
    boardId: entry.boardId, sourceVersion: entry.sourceVersion, renderer: entry.renderer,
    htmlChars: entry.html.length, cssChars: entry.css.length, svgChars: entry.svg.length,
    fontChars: entry.fonts?.length ?? null,
  }));
  await writeFile(join(evidence, 'native-summary.json'), `${JSON.stringify(nativeSummary, null, 2)}\n`);
  await iframe.screenshot({ path: join(evidence, 'capture.png') });
  const diagnostics = frame.getByText('Source-linked diagnostics', { exact: true });
  await diagnostics.click();
  await frame.locator('details li').nth(2).scrollIntoViewIfNeeded();
  await iframe.screenshot({ path: join(evidence, 'diagnostics.png') });

  const bridge = frame.locator('main');
  const request = { version: 2, kind: 'capture', jobId: 'e2e-cancel', scope: ir.source,
    ids: ir.boards.map(board => nodes.get(board.root).sourceId), options: { images: true, native: true } };
  const observed = await bridge.evaluate((_, { origin, request }) => new Promise((resolve, reject) => {
    const kinds = [];
    const timer = setTimeout(() => { window.removeEventListener('message', read); reject(new Error('Cancel response timed out')); }, 15_000);
    function read(event) {
      if (event.origin !== origin || event.source !== window.parent || event.data?.jobId !== request.jobId) return;
      kinds.push(event.data.kind);
      if (['cancelled', 'result', 'error'].includes(event.data.kind)) {
        clearTimeout(timer);
        window.removeEventListener('message', read);
        resolve(kinds);
      }
    }
    window.addEventListener('message', read);
    window.parent.postMessage(request, origin);
    window.parent.postMessage({ version: 2, kind: 'cancel', jobId: request.jobId }, origin);
  }), { origin: hostOrigin, request });
  assert(observed.includes('progress') && observed.at(-1) === 'cancelled' && !observed.includes('result'));
  log('Live cancellation emitted progress then cancelled, with no result.');

  await bridge.evaluate((_, origin) => window.parent.postMessage({ version: 0, kind: 'capture' }, origin), hostOrigin);
  await waitForText(frame.getByRole('alert'), /invalid Tessera message/);
  log('Malformed version was rejected at the live host bridge.');
  assert(!messages.some(request => request.method === 'POST' && request.path.endsWith('/update-file')));
  assert.deepEqual(failures, []);
  log('No editor update-file request during capture; manifest is read-only.');
  await writeFile(join(evidence, 'live-checks.txt'), `${findings.join('\n')}\n`);
} catch (error) {
  if (process.env.TESSERA_DEBUG) {
    for (const frame of page.frames().filter(frame => frame.url().includes(':19003'))) {
      console.error('Tessera frame:', await frame.locator('body').innerText({ timeout: 2_000 }).catch(() => 'unavailable'));
    }
  }
  throw error;
} finally {
  if (attached) {
    await attached.close();
  } else await context.close();
}
