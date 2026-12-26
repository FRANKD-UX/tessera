import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const { TESSERA_CDP_URL: cdp, TESSERA_WORKSPACE_URL: workspace, TESSERA_NATIVE_REFERENCE_DIR: out } = process.env;
assert(cdp && workspace && out);
assert(['127.0.0.1', 'localhost'].includes(new URL(cdp).hostname));
const source = new URL(workspace);
assert.equal(source.origin, 'http://localhost:19001');
await mkdir(out, { recursive: true });
const browser = await chromium.connectOverCDP(cdp);
try {
  const [context] = browser.contexts();
  assert.equal(context.pages().length, 1);
  const [page] = context.pages();
  await page.goto('about:blank');
  await page.goto(source.href, { waitUntil: 'domcontentloaded' });
  await page.waitForURL(url => ['file-id', 'page-id'].every(key => url.searchParams.get(key) === source.searchParams.get(key)));
  await page.getByRole('button', { name: 'Main menu' }).dispatchEvent('click');
  await page.getByTestId('plugins').dispatchEvent('click');
  await page.getByText('Plugins manager', { exact: true }).dispatchEvent('click');
  const input = page.getByPlaceholder('Write a plugin URL');
  await input.waitFor();
  const entry = page.getByText('KINETIC synthetic design author', { exact: true });
  if (!await entry.count()) {
    await input.fill('http://localhost:19061/manifest.json');
    await page.getByRole('button', { name: 'Install', exact: true }).dispatchEvent('click');
    await page.getByRole('button', { name: 'Allow', exact: true }).dispatchEvent('click');
  }
  await entry.locator('../..').getByRole('button', { name: 'Open', exact: true }).dispatchEvent('click');
  const ui = page.locator('iframe[src*="19061"]').contentFrame();
  for (const action of process.argv.slice(2)) {
    await ui.getByRole('button', { name: action, exact: true }).dispatchEvent('click');
    const result = ui.locator('pre').filter({ hasText: /"version"|"error"/ });
    const data = JSON.parse(await result.innerText({ timeout: 300_000 }));
    assert(!data.error, data.error);
    assert.equal(data.version, '2.20.0');
    if (action === 'Dark' || action === 'Light') for (const [key, board] of Object.entries(data.boards)) {
      const bytes = Uint8Array.from(await result.evaluate((_, key) => [...window.references[key]], key));
      board.sha256 = createHash('sha256').update(bytes).digest('hex');
      await writeFile(join(out, `penpot-${key}-${action.toLowerCase()}.png`), bytes);
    }
    await writeFile(join(out, `${action.toLowerCase().replaceAll(' ', '-')}.json`), `${JSON.stringify(data, null, 2)}\n`);
    console.log(`${action}: saved public Penpot ${data.version} readback.`);
  }
} finally { await browser.close(); }
