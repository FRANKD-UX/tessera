import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const { TESSERA_CDP_URL: cdp, TESSERA_WORKSPACE_URL: workspace, TESSERA_NATIVE_REFERENCE_DIR: output } = process.env;
assert(cdp && workspace && output, 'Set the local CDP, disposable workspace and evidence directory.');
assert(['localhost', '127.0.0.1'].includes(new URL(cdp).hostname));
assert.equal(new URL(workspace).origin, 'http://localhost:19001');
const actions = process.argv.slice(2);
assert(actions.length);
await mkdir(output, { recursive: true });
const browser = await chromium.connectOverCDP(cdp, { timeout: 60_000 });
try {
  const context = browser.contexts()[0];
  assert(context.pages().length <= 1);
  const page = context.pages()[0] ?? await context.newPage();
  await page.bringToFront();
  await page.goto(workspace, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Main menu' }).dispatchEvent('click');
  await page.getByTestId('plugins').dispatchEvent('click');
  await page.getByText('Plugins manager', { exact: true }).dispatchEvent('click');
  const input = page.getByPlaceholder('Write a plugin URL');
  await input.waitFor();
  const entry = page.getByText('MERIDIAN synthetic fixture author', { exact: true });
  if (!await entry.count()) {
    await input.fill('http://localhost:19046/manifest.json');
    await page.getByRole('button', { name: 'Install', exact: true }).dispatchEvent('click');
    await page.getByRole('button', { name: 'Allow', exact: true }).dispatchEvent('click');
  }
  await entry.locator('../..').getByRole('button', { name: 'Open', exact: true }).dispatchEvent('click');
  const ui = page.locator('iframe[src*="19046"]').contentFrame();
  for (const action of actions) {
    await ui.getByRole('button', { name: action, exact: true }).dispatchEvent('click');
    const reportTarget = ui.locator('pre').filter({ hasText: /"version"|"error"/ });
    const report = JSON.parse(await reportTarget.innerText({ timeout: 300_000 }));
    assert(!report.error, report.error);
    assert.equal(report.version, '2.20.0');
    if (/^(home|destinations|detail|about) (Light|Dark)$/.test(action)) {
      const [name, theme] = action.split(' ');
      assert.equal(report.theme, theme);
      for (const [role, source] of Object.entries(report.boards[name])) {
        const capture = await reportTarget.evaluate((_, role) => {
          const { png, svg } = window.fixtureReferences[role];
          const doc = new DOMParser().parseFromString(new TextDecoder().decode(svg), 'image/svg+xml');
          const baselines = [...doc.querySelectorAll('text')].filter(el => !el.closest('[filter]')).map(el =>
            [el.textContent.trim().replace(/\s+/g, ' '), Number(el.getAttribute('y')), Number.parseFloat(el.getAttribute('x'))]);
          return { png: [...png], baselines };
        }, role);
        const key = `${name}-${role}-${theme.toLowerCase()}`;
        const png = Uint8Array.from(capture.png);
        await writeFile(join(output, `penpot-${key}.png`), png);
        await writeFile(join(output, `native-${key}.json`), `${JSON.stringify({ source, baselines: capture.baselines, theme,
          sha256: createHash('sha256').update(png).digest('hex') }, null, 2)}\n`);
      }
    } else {
      const file = { Probe: 'api-probe.json', Author: 'public-readback.json', 'Select boards': 'selected.json' }[action];
      await writeFile(join(output, file), `${JSON.stringify(report, null, 2)}\n`);
    }
    console.log(`${action}: live Penpot ${report.version} readback.`);
  }
} finally { await browser.close(); }
