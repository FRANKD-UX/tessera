import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const { TESSERA_CDP_URL: cdp, TESSERA_WORKSPACE_URL: workspace, TESSERA_PROBE_OUTPUT: output } = process.env;
assert(cdp && workspace && output);
assert(['127.0.0.1', 'localhost'].includes(new URL(cdp).hostname));
assert.equal(new URL(workspace).origin, 'http://localhost:19001');
const browser = await chromium.connectOverCDP(cdp);
try {
  const [context] = browser.contexts();
  assert.equal(context.pages().length, 1);
  const [page] = context.pages();
  await page.goto(workspace, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Main menu' }).dispatchEvent('click');
  await page.getByTestId('plugins').dispatchEvent('click');
  await page.getByText('Plugins manager', { exact: true }).dispatchEvent('click');
  const input = page.getByPlaceholder('Write a plugin URL');
  await input.waitFor();
  const entry = page.getByText('KINETIC animation probe', { exact: true });
  if (!await entry.count()) {
    await input.fill('http://localhost:19060/manifest.json');
    await page.getByRole('button', { name: 'Install', exact: true }).dispatchEvent('click');
    await page.getByRole('button', { name: 'Allow', exact: true }).dispatchEvent('click');
  }
  await entry.locator('../..').getByRole('button', { name: 'Open', exact: true }).dispatchEvent('click');
  const ui = page.locator('iframe[src*="19060"]').contentFrame();
  await ui.getByRole('button', { name: 'Probe motion' }).dispatchEvent('click');
  const data = JSON.parse(await ui.locator('pre').filter({ hasText: /"version"|"error"/ }).innerText());
  assert(!data.error, data.error);
  await writeFile(output, `${JSON.stringify(data, null, 2)}\n`);
  console.log('Penpot public motion readback saved.');
} finally { await browser.close(); }
