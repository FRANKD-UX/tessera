import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const { TESSERA_WORKSPACE_URL: url, TESSERA_CDP_URL: cdp, TESSERA_NATIVE_REFERENCE_DIR: directory } = process.env;
assert(url && cdp && directory, 'Set the workspace, dedicated CDP endpoint and native reference directory.');
assert.equal(new URL(url).origin, 'http://localhost:19001');
assert(['localhost', '127.0.0.1'].includes(new URL(cdp).hostname));
const actions = process.argv.slice(2);
assert(actions.length && actions.every(action => ['Author', 'Light', 'Dark', 'Tablet 1024', 'Select boards'].includes(action)));
const out = resolve(directory);
await mkdir(out, { recursive: true });
const browser = await chromium.connectOverCDP(cdp, { timeout: 60_000 });
try {
  const context = browser.contexts()[0];
  assert(context.pages().length <= 1, 'Use the one dedicated tab.');
  const page = context.pages()[0] ?? await context.newPage();
  await page.bringToFront();
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 65_000 });
  await page.getByRole('button', { name: 'Main menu' }).dispatchEvent('click');
  await page.getByTestId('plugins').dispatchEvent('click');
  await page.getByText('Plugins manager', { exact: true }).dispatchEvent('click');
  const input = page.getByPlaceholder('Write a plugin URL');
  await input.waitFor();
  const plugin = page.getByText('MONOGRAPH synthetic fixture author', { exact: true });
  if (!await plugin.count()) {
    await input.fill('http://localhost:19037/manifest.json');
    await page.getByRole('button', { name: 'Install', exact: true }).dispatchEvent('click');
    await page.getByRole('button', { name: 'Allow', exact: true }).dispatchEvent('click');
  }
  await plugin.locator('../..').getByRole('button', { name: 'Open', exact: true }).dispatchEvent('click');
  const frame = page.locator('iframe[src*="19037"]').contentFrame();
  for (const action of actions) {
    await frame.getByRole('button', { name: action, exact: true }).dispatchEvent('click');
    const output = frame.locator('pre').filter({ hasText: /"version"|"error"/ });
    const report = JSON.parse(await output.innerText({ timeout: 240_000 }));
    assert(!report.error, report.error);
    assert.equal(report.version, '2.20.0');
    assert(report.renderer.includes('render-wasm/v1'));
    const theme = action === 'Tablet 1024' ? '1024' : action.toLowerCase();
    if (['Light', 'Dark', 'Tablet 1024'].includes(action)) {
      assert.equal(report.theme, action === 'Tablet 1024' ? 'Light' : action);
      for (const [role, board] of Object.entries(report.boards)) {
        if (action === 'Tablet 1024' && role !== 'tablet') continue;
        const reference = await output.evaluate((_, role) => {
          const { png, svg } = window.fixtureReferences[role];
          const dom = new DOMParser().parseFromString(new TextDecoder().decode(svg), 'image/svg+xml');
          const baselines = [...dom.querySelectorAll('text')].filter(node => !node.closest('[filter]')).map(node =>
            [node.textContent.trim().replace(/\s+/g, ' '), Number(node.getAttribute('y')), Number.parseFloat(node.getAttribute('x'))]);
          return { png: [...png], baselines };
        }, role);
        const png = Uint8Array.from(reference.png);
        await writeFile(join(out, `penpot-${role}-${theme}.png`), png);
        await writeFile(join(out, `native-${role}-${theme}.json`), `${JSON.stringify({ version: report.version, theme: report.theme, board,
          baselines: reference.baselines, sha256: createHash('sha256').update(png).digest('hex') }, null, 2)}\n`);
      }
    } else await writeFile(join(out, action === 'Author' ? 'public-api.json' : 'selected-boards.json'), `${JSON.stringify(report, null, 2)}\n`);
    console.log(`${action}: real Penpot ${report.version}, three explicitly separate boards.`);
  }
} finally { await browser.close(); }
