import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { openWorkspace } from './penpot-workspace.mjs';

const endpoint = process.env.TESSERA_CDP_URL;
const workspace = process.env.TESSERA_WORKSPACE_URL;
const output = process.env.TESSERA_NATIVE_REFERENCE_DIR;
assert(endpoint && workspace && output, 'Set the dedicated CDP endpoint, FORMA workspace URL, and native reference directory.');
assert(['localhost', '127.0.0.1'].includes(new URL(endpoint).hostname));
assert.equal(new URL(workspace).origin, 'http://localhost:19001');
const mode = process.argv[2] ?? 'reference';
assert(['author', 'reference'].includes(mode), 'Use the author or reference command.');

const browser = await chromium.connectOverCDP(endpoint, { timeout: 60_000 });
try {
  const context = browser.contexts()[0];
  const page = context.pages()[0] ?? await context.newPage();
  await page.bringToFront();
  await openWorkspace(page, workspace, { waitUntil: 'domcontentloaded', timeout: 65_000 });
  const iframe = page.locator('iframe[src*="19020"]');
  if (!await iframe.count()) {
    await page.getByRole('button', { name: 'Main menu' }).dispatchEvent('click');
    await page.getByTestId('plugins').dispatchEvent('click');
    await page.getByText('Plugins manager', { exact: true }).dispatchEvent('click');
    const input = page.getByPlaceholder('Write a plugin URL');
    await input.waitFor();
    const author = page.getByText('FORMA synthetic fixture author', { exact: true });
    if (!await author.count()) {
      await input.fill('http://localhost:19020/manifest.json');
      await page.getByRole('button', { name: 'Install', exact: true }).dispatchEvent('click');
      await page.getByRole('button', { name: 'Allow', exact: true }).dispatchEvent('click');
    }
    await author.locator('../..').getByRole('button', { name: 'Open', exact: true }).dispatchEvent('click');
  }
  const ui = iframe.contentFrame();
  await ui.getByRole('button', { name: mode === 'author' ? 'Author FORMA' : 'Capture native reference', exact: true }).dispatchEvent('click');
  const journal = ui.locator('pre').filter({ hasText: /"version"|"error"/ });
  const raw = await journal.innerText({ timeout: 180_000 });
  const result = JSON.parse(raw);
  assert(!result.error, result.error);
  assert.equal(result.version, '2.20.0');
  assert(result.renderer.includes('render-wasm/v1'));
  assert.equal(result.board.name, 'FORMA — Objects for living');
  const path = resolve(output);
  await mkdir(path, { recursive: true });
  await writeFile(join(path, 'host-probe.json'), `${JSON.stringify(result, null, 2)}\n`);
  if (mode === 'reference') {
    const { png, svg } = await journal.evaluate(() => ({ png: Array.from(window.fixtureReference.png), svg: new TextDecoder().decode(window.fixtureReference.svg) }));
    await writeFile(join(path, 'penpot.png'), Uint8Array.from(png));
    await writeFile(join(path, 'penpot.svg'), svg);
  }
  console.log(`FORMA ${mode}: verified public Penpot ${result.version} readback.`);
} finally { await browser.close(); }
