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
  await page.bringToFront();
  await page.goto(workspace, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Main menu' }).dispatchEvent('click');
  await page.getByTestId('plugins').dispatchEvent('click');
  await page.getByText('Plugins manager', { exact: true }).dispatchEvent('click');
  const urlInput = page.getByPlaceholder('Write a plugin URL');
  await urlInput.waitFor();
  const name = page.getByText('VELORA synthetic overlay probe', { exact: true });
  if (!await name.count()) {
    await urlInput.fill('http://localhost:19053/manifest.json');
    await page.getByRole('button', { name: 'Install', exact: true }).dispatchEvent('click');
    await page.getByRole('button', { name: 'Allow', exact: true }).dispatchEvent('click');
  }
  await name.locator('../..').getByRole('button', { name: 'Open', exact: true }).dispatchEvent('click');
  const ui = page.locator('iframe[src*="19053"]').contentFrame();
  await ui.getByRole('button', { name: 'Run overlay probe' }).dispatchEvent('click');
  const report = JSON.parse(await ui.locator('pre').filter({ hasText: /"version"|"error"/ }).innerText({ timeout: 45_000 }));
  await writeFile(output, `${JSON.stringify(report, null, 2)}\n`);
  assert(!report.error, report.error);
  assert.equal(report.version, '2.20.0');
  console.log('Live overlay readback saved.');
} finally { await browser.close(); }
