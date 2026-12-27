import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { downloadThroughUi } from './download.mjs';
import { routes, roles, overlays } from './aether-cases.mjs';
import { verifyCaptureCancellation, verifyZipRecovery } from './m5-export-recovery.mjs';

export async function captureAether(page, workspace, reference, output) {
  assert.equal(new URL(page.url()).searchParams.get('file-id'), new URL(workspace).searchParams.get('file-id'), 'Select the nineteen AETHER boards first.');
  await page.setViewportSize({ width: 1440, height: 1050 });
  const input = page.getByPlaceholder('Write a plugin URL');
  if (!await input.isVisible()) {
    await page.getByRole('button', { name: 'Main menu' }).dispatchEvent('click');
    await page.getByTestId('plugins').dispatchEvent('click');
    await page.getByText('Plugins manager', { exact: true }).dispatchEvent('click');
  }
  await input.waitFor();
  const origin = 'http://localhost:19003';
  const manifest = await (await fetch(`${origin}/manifest.json`)).json();
  assert.deepEqual(manifest.permissions, ['content:read', 'library:read', 'allow:downloads']);
  const entry = page.getByText(manifest.name, { exact: true });
  const reinstall = process.env.TESSERA_REINSTALL_PLUGIN === '1';
  const legacyEntry = page.getByText('Tessera M2', { exact: true });
  const installed = reinstall && !(await entry.count()) ? legacyEntry : entry;
  const previousEntry = reinstall && Boolean(await installed.count());
  if (previousEntry) {
    await installed.locator('../..').getByRole('button', { name: 'Remove plugin' }).dispatchEvent('click');
    await page.getByRole('button', { name: 'Remove plugin', exact: true }).last().dispatchEvent('click');
    await installed.waitFor({ state: 'detached' });
  }
  if (!await entry.count()) {
    await input.fill(`${origin}/manifest.json`);
    await page.getByRole('button', { name: 'Install', exact: true }).dispatchEvent('click');
    const allow = page.getByRole('button', { name: 'Allow', exact: true });
    if (reinstall) {
      const dialog = allow.locator('xpath=ancestor::*[@role="dialog" or contains(@class,"modal-overlay")][1]');
      await allow.waitFor();
      const panel = await dialog.count() ? dialog : allow.locator('../../..');
      const consent = await panel.innerText();
      await writeFile(join(output, 'installation.json'), `${JSON.stringify({ origin, manifest, previousEntryRemoved: previousEntry, consent }, null, 2)}\n`);
      await panel.screenshot({ path: join(output, 'install-consent.png') });
    }
    await allow.dispatchEvent('click');
  }
  await entry.locator('../..').getByRole('button', { name: 'Open', exact: true }).dispatchEvent('click');
  const frame = page.locator('iframe[src*="19003"]');
  const ui = frame.contentFrame();
  await ui.getByTestId('selection').filter({ hasText: /Capture will include only/ }).waitFor();
  const images = ui.getByLabel('Read Penpot-hosted image fills');
  if (!await images.isChecked()) await images.dispatchEvent('click');
  const recovery = process.env.TESSERA_VERIFY_RECOVERY === '1';
  if (recovery) await verifyCaptureCancellation(ui, frame, output);
  const timings = [];
  async function one() {
    const start = performance.now();
    const capture = ui.getByRole('button', { name: 'Capture selected boards' });
    let retries = 0;
    for (;;) {
      await capture.dispatchEvent('click');
      const result = await ui.getByRole('status').filter({ hasText: /Capture complete|Capture stopped/ }).innerText({ timeout: 140_000 });
      if (result.includes('Capture complete')) break;
      const details = await ui.locator('body').innerText();
      assert(retries++ < 2 && details.includes('The source changed during capture'), details);
      await ui.getByRole('button', { name: 'Refresh selection' }).dispatchEvent('click');
    }
    const capturedAt = performance.now();
    const ir = JSON.parse(await ui.getByTestId('ir').textContent());
    assert.equal(ir.boards.length, 19);
    const ids = new Map(ir.boards.map(board => [ir.nodes.find(node => node.id === board.root).sourceId, board.id]));
    const idOf = key => ids.get(reference.boards[key].id);
    for (const item of overlays) {
      const label = `AETHER / ${item.key}`;
      const choice = ui.getByLabel(`Use ${label} as an overlay`, { exact: true });
      if (!await choice.isChecked()) await choice.dispatchEvent('click');
      await ui.getByLabel(`${label} accessible name`).fill(item.name);
      await ui.getByLabel(`${label} modality`).selectOption(item.mode);
    }
    const anchors = ui.getByLabel('Use board alignment only after verifying automatic anchors are the base board');
    if (!await anchors.isChecked()) await anchors.dispatchEvent('click');
    const routed = ui.getByLabel('Configure routed pages');
    if (!await routed.isChecked()) await routed.dispatchEvent('click');
    await ui.getByLabel('Routed Tablet starts at (px)').fill('768');
    await ui.getByLabel('Routed Desktop starts at (px)').fill('1200');
    for (const [index, { key, title, path }] of routes.entries()) {
      const n = index + 1;
      if (!await ui.getByLabel(`Page ${n} name`, { exact: true }).count()) await ui.getByRole('button', { name: 'Add logical page' }).dispatchEvent('click');
      await ui.getByLabel(`Page ${n} name`, { exact: true }).fill(title);
      await ui.getByLabel(`Page ${n} path`, { exact: true }).fill(path);
      for (const role of roles) await ui.getByLabel(`Page ${n} ${role} board`, { exact: true }).selectOption(idOf(`${key}-${role}`));
    }
    const landing = ui.getByLabel('Make page 1 the landing page');
    if (!await landing.isChecked()) await landing.dispatchEvent('click');
    const routedIr = JSON.parse(await ui.getByTestId('routing-ir').textContent());
    assert.equal(routedIr.routes.pages.length, 5);
    assert.equal(routedIr.overlays.targets.length, 4);
    const motions = new Map([...routedIr.interactions, ...routedIr.overlayActions].filter(item => item.animation).map(item => [item.sourceId, item.animation]));
    for (const board of Object.values(reference.boards)) for (const layer of board.layers) for (const action of layer.actions) if (action.animation) {
      assert.deepEqual(motions.get(ir.nodes.find(node => node.sourceId === layer.id)?.id), action.animation, layer.name);
    }
    const rights = await ui.getByTestId('image-permission').all();
    assert.equal(rights.length, 16);
    for (const choice of rights) await choice.selectOption('redistribution-permitted');
    const findings = ui.getByText(/Review export findings \(/);
    if (await findings.count() && !await findings.evaluate(el => el.parentElement.open)) await findings.dispatchEvent('click');
    const acknowledge = ui.getByLabel('I acknowledge the partial export findings for this capture.');
    if (await acknowledge.count() && !await acknowledge.isChecked()) await acknowledge.dispatchEvent('click');
    if (recovery && timings.length === 0) await verifyZipRecovery(page, ui, frame, output);
    const configuredAt = performance.now();
    await ui.getByRole('button', { name: 'Build project ZIP' }).dispatchEvent('click');
    await ui.getByTestId('export-status').filter({ hasText: /Project ZIP ready/ }).waitFor();
    const builtAt = performance.now();
    const { bytes: archive } = await downloadThroughUi(page, () => ui.getByRole('link', { name: 'Download project ZIP' }).click({ force: true }));
    timings.push({ captureMs: capturedAt - start, scriptedConfigurationMs: configuredAt - capturedAt,
      buildZipMs: builtAt - configuredAt, downloadMs: performance.now() - builtAt, captureRetries: retries });
    return { ir: routedIr, archive };
  }
  const save = (name, content) => writeFile(join(output, name), `${JSON.stringify(content, null, 2)}\n`);
  let first;
  if (process.env.TESSERA_RESUME_EXPORT === '1') {
    const checkpoint = await readFile(join(output, 'first-download.json'), 'utf8').then(JSON.parse);
    const archive = await readFile(join(output, 'aether-react-project.zip'));
    assert.equal(createHash('sha256').update(archive).digest('hex'), checkpoint.sha256);
    first = { archive, ir: JSON.parse(await readFile(join(output, 'integrated.ir.json'), 'utf8')) };
    timings.push(checkpoint.timing);
  } else {
    first = await one();
    await writeFile(join(output, 'aether-react-project.zip'), first.archive);
    await save('integrated.ir.json', first.ir);
    await save('first-download.json', { sha256: createHash('sha256').update(first.archive).digest('hex'), timing: timings[0] });
  }
  assert.deepEqual(first, await one());
  await save('integrated.ir.json', first.ir);
  await save('route-configuration.json', { ...first.ir.routes, overlays: first.ir.overlays });
  await save('capture.json', { sha256: createHash('sha256').update(first.archive).digest('hex'), byteIdenticalDownloads: 2,
    installedPermissions: manifest.permissions, timings, selectedBoards: first.ir.boards.length, nodes: first.ir.nodes.length });
  await ui.getByRole('heading', { name: 'React project export' }).scrollIntoViewIfNeeded();
  await frame.screenshot({ path: join(output, 'plugin.png') });
  console.log('Two byte-identical ZIPs from the installed read-only plug-in; AETHER routing, overlays and rights configured in its UI.');
  return first;
}
