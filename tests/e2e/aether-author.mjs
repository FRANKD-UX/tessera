import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { openWorkspace } from './penpot-workspace.mjs';

const { TESSERA_CDP_URL: cdp, TESSERA_WORKSPACE_URL: workspace, TESSERA_NATIVE_REFERENCE_DIR: output } = process.env;
assert(cdp && workspace && output);
assert(['localhost', '127.0.0.1'].includes(new URL(cdp).hostname));
assert.equal(new URL(workspace).origin, 'http://localhost:19001');
await mkdir(output, { recursive: true });
const browser = await chromium.connectOverCDP(cdp);
try {
  const [context] = browser.contexts();
  assert.equal(context.pages().length, 1);
  const [page] = context.pages();
  if (process.env.TESSERA_RELOAD_AUTHOR === '1') await page.goto('about:blank');
  await openWorkspace(page, workspace, { waitUntil: 'domcontentloaded' });
  const frame = page.locator('iframe[src*="19066"]');
  if (!await frame.count()) {
    const input = page.getByPlaceholder('Write a plugin URL');
    if (!await input.isVisible()) {
      await page.getByRole('button', { name: 'Main menu' }).dispatchEvent('click');
      await page.getByTestId('plugins').dispatchEvent('click');
      await page.getByText('Plugins manager', { exact: true }).dispatchEvent('click');
    }
    await input.waitFor();
    const entry = page.getByText('AETHER synthetic studio author', { exact: true });
    if (!await entry.count()) {
      await input.fill('http://localhost:19066/manifest.json');
      await page.getByRole('button', { name: 'Install', exact: true }).dispatchEvent('click');
      await page.getByRole('button', { name: 'Allow', exact: true }).dispatchEvent('click');
    }
    await entry.locator('../..').getByRole('button', { name: 'Open', exact: true }).dispatchEvent('click');
  }
  const ui = frame.contentFrame();
  for (const action of process.argv.slice(2)) {
    const start = performance.now();
    await ui.getByRole('button', { name: action, exact: true }).dispatchEvent('click');
    const journal = ui.locator('pre').filter({ hasText: /"version"|"error"/ });
    const report = JSON.parse(await journal.innerText({ timeout: 350_000 }));
    assert(!report.error, report.error);
    assert.equal(report.version, '2.20.0');
    assert.equal(Object.keys(report.boards).length, 19);
    if (action === 'Light' || action === 'Dark') for (const [key, board] of Object.entries(report.boards)) {
      const bytes = Uint8Array.from(await journal.evaluate((_, key) => [...window.references[key]], key));
      board.sha256 = createHash('sha256').update(bytes).digest('hex');
      await writeFile(join(output, `penpot-${key}-${action.toLowerCase()}.png`), bytes);
    }
    const file = `${action.toLowerCase().replaceAll(' ', '-')}.json`;
    await writeFile(join(output, file), `${JSON.stringify(report, null, 2)}\n`);
    console.log(`${action}: ${performance.now() - start | 0} ms, public readback of ${Object.keys(report.boards).length} boards.`);
  }
} finally { await browser.close(); }
