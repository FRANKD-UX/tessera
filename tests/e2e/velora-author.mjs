import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const { TESSERA_CDP_URL: cdp, TESSERA_WORKSPACE_URL: workspace, TESSERA_NATIVE_REFERENCE_DIR: output } = process.env;
assert(cdp && workspace && output);
assert(['127.0.0.1', 'localhost'].includes(new URL(cdp).hostname));
const source = new URL(workspace);
assert.equal(source.origin, 'http://localhost:19001');
const actions = process.argv.slice(2);
await mkdir(output, { recursive: true });
const browser = await chromium.connectOverCDP(cdp, { timeout: 60_000 });
try {
  const [context] = browser.contexts();
  assert.equal(context.pages().length, 1);
  const [page] = context.pages();
  await page.bringToFront();
  await page.goto('about:blank');
  await page.goto(workspace, { waitUntil: 'domcontentloaded' });
  await page.waitForURL(url => ['file-id', 'page-id'].every(key => url.searchParams.get(key) === source.searchParams.get(key)));
  await page.getByRole('button', { name: 'Main menu' }).dispatchEvent('click');
  await page.getByTestId('plugins').dispatchEvent('click');
  await page.getByText('Plugins manager', { exact: true }).dispatchEvent('click');
  const input = page.getByPlaceholder('Write a plugin URL');
  await input.waitFor();
  const entry = page.getByText('VELORA synthetic storefront author', { exact: true });
  if (!await entry.count()) {
    await input.fill('http://localhost:19054/manifest.json');
    await page.getByRole('button', { name: 'Install', exact: true }).dispatchEvent('click');
    await page.getByRole('button', { name: 'Allow', exact: true }).dispatchEvent('click');
  }
  await entry.locator('../..').getByRole('button', { name: 'Open', exact: true }).dispatchEvent('click');
  const ui = page.locator('iframe[src*="19054"]').contentFrame();
  for (const action of actions) {
    await ui.getByRole('button', { name: action, exact: true }).dispatchEvent('click');
    const target = ui.locator('pre').filter({ hasText: /"version"|"error"/ });
    const report = JSON.parse(await target.innerText({ timeout: 300_000 }));
    assert(!report.error, report.error);
    assert.equal(report.version, '2.20.0');
    if (action === 'Light' || action === 'Dark') {
      for (const [name, board] of Object.entries(report.boards)) {
        const image = Uint8Array.from(await target.evaluate((_, name) => [...window.nativeReferences[name]], name));
        board.sha256 = createHash('sha256').update(image).digest('hex');
        await writeFile(join(output, `penpot-${name}-${action.toLowerCase()}.png`), image);
      }
    }
    const key = action.toLowerCase().replaceAll(' ', '-');
    await writeFile(join(output, `${key}.json`), `${JSON.stringify(report, null, 2)}\n`);
    console.log(`${action}: Penpot ${report.version} readback saved.`);
  }
} finally { await browser.close(); }
