import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const endpoint = process.env.TESSERA_CDP_URL;
const workspace = process.env.TESSERA_WORKSPACE_URL;
const output = process.env.TESSERA_NATIVE_REFERENCE_DIR;
assert(endpoint && workspace && output, 'Set the existing Chrome CDP endpoint, ATLAS workspace and evidence directory.');
assert(['localhost', '127.0.0.1'].includes(new URL(endpoint).hostname));
assert.equal(new URL(workspace).origin, 'http://localhost:19001');
const actions = process.argv.slice(2);
assert(actions.length && actions.every(action => ['Probe', 'Probe reference', 'Author ATLAS', 'Light', 'Dark', 'Compact'].includes(action)));
const dir = resolve(output);
await mkdir(dir, { recursive: true });
const browser = await chromium.connectOverCDP(endpoint, { timeout: 60_000 });
try {
  const context = browser.contexts()[0];
  const page = context.pages()[0] ?? await context.newPage();
  await page.bringToFront();
  await page.goto(workspace, { waitUntil: 'domcontentloaded', timeout: 65_000 });
  await page.getByRole('button', { name: 'Main menu' }).dispatchEvent('click');
  await page.getByTestId('plugins').dispatchEvent('click');
  await page.getByText('Plugins manager', { exact: true }).dispatchEvent('click');
  const input = page.getByPlaceholder('Write a plugin URL');
  await input.waitFor();
  const entry = page.getByText('ATLAS synthetic fixture author', { exact: true });
  if (!await entry.count()) {
    await input.fill('http://localhost:19026/manifest.json');
    await page.getByRole('button', { name: 'Install', exact: true }).dispatchEvent('click');
    await page.getByRole('button', { name: 'Allow', exact: true }).dispatchEvent('click');
  }
  await entry.locator('../..').getByRole('button', { name: 'Open', exact: true }).dispatchEvent('click');
  const ui = page.locator('iframe[src*="19026"]').contentFrame();
  for (const action of actions) {
    await ui.getByRole('button', { name: action, exact: true }).dispatchEvent('click');
    const journal = ui.locator('pre').filter({ hasText: /"version"|"error"/ });
    const report = JSON.parse(await journal.innerText({ timeout: 180_000 }));
    assert(!report.error, report.error);
    assert.equal(report.version, '2.20.0');
    assert(report.renderer.includes('render-wasm/v1'));
    const label = action === 'Author ATLAS' ? 'author' : action === 'Probe reference' ? 'probe' : action.toLowerCase();
    if (['Light', 'Dark', 'Compact', 'Probe reference'].includes(action)) {
      const captured = await journal.evaluate(() => {
        const { png, svg } = window.fixtureReference;
        const dom = new DOMParser().parseFromString(new TextDecoder().decode(svg), 'image/svg+xml');
        const baselines = [...dom.querySelectorAll('text')].filter(text => !text.closest('[filter]')).map(text =>
          [text.textContent.trim().replace(/\s+/g, ' '), Number(text.getAttribute('y')), Number.parseFloat(text.getAttribute('x'))]);
        return { bytes: [...png], baselines };
      });
      const bytes = Uint8Array.from(captured.bytes);
      await writeFile(join(dir, `penpot-${label}.png`), bytes);
      await writeFile(join(dir, `native-${label}.json`), `${JSON.stringify({ observation: report, baselines: captured.baselines,
        sha256: createHash('sha256').update(bytes).digest('hex') }, null, 2)}\n`);
    } else await writeFile(join(dir, `${label}.json`), `${JSON.stringify(report, null, 2)}\n`);
    console.log(`${action}: verified the public Penpot ${report.version} readback.`);
  }
} finally { await browser.close(); }
