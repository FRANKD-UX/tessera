import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export async function verifyCaptureCancellation(ui, frame, output) {
  const capture = ui.getByRole('button', { name: 'Capture selected boards' });
  const status = ui.getByRole('status');
  await capture.dispatchEvent('click');
  await status.filter({ hasText: /Reading shapes|Reading requested images/ }).waitFor();
  await ui.getByRole('button', { name: 'Cancel', exact: true }).dispatchEvent('click');
  await status.filter({ hasText: 'Capture cancelled.' }).waitFor();
  assert.equal(await ui.getByTestId('ir').count(), 0);
  assert.equal(await ui.getByRole('link', { name: 'Download project ZIP' }).count(), 0);
  assert(await capture.isEnabled());
  await status.scrollIntoViewIfNeeded();
  await frame.screenshot({ path: join(output, 'capture-cancelled.png') });
}

export async function verifyZipRecovery(page, ui, frame, output) {
  const build = ui.getByRole('button', { name: 'Build project ZIP' });
  const link = ui.getByRole('link', { name: 'Download project ZIP' });
  const status = ui.getByTestId('export-status');
  const workerScript = '**/assets/zip.worker-*.js';
  const context = page.context();
  let release;
  const held = new Promise(resolve => { release = resolve; });
  const pause = async route => {
    await held;
    await route.abort().catch(() => { /* Termination may already have cancelled the request. */ });
  };
  await context.route(workerScript, pause, { times: 1 });
  try {
    await Promise.all([context.waitForEvent('request', { predicate: request => /\/assets\/zip\.worker-[^/]+\.js$/.test(request.url()), timeout: 10_000 }), build.dispatchEvent('click')]);
    await status.filter({ hasText: 'Packaging React source and local assets…' }).waitFor();
    await ui.getByRole('button', { name: 'Cancel ZIP build' }).dispatchEvent('click');
    await status.filter({ hasText: 'Export cancelled.' }).waitFor();
    assert.equal(await link.count(), 0);
    await status.scrollIntoViewIfNeeded();
    await frame.screenshot({ path: join(output, 'zip-cancelled.png') });
  } finally {
    release();
    await context.unroute(workerScript, pause);
  }
  const reject = route => route.abort('failed');
  await context.route(workerScript, reject, { times: 1 });
  try {
    await build.dispatchEvent('click');
    await status.filter({ hasText: 'Export stopped.' }).waitFor();
    assert.equal(await link.count(), 0);
    assert(await build.isEnabled());
    await status.scrollIntoViewIfNeeded();
    await frame.screenshot({ path: join(output, 'zip-failed.png') });
  } finally { await context.unroute(workerScript, reject); }
  await writeFile(join(output, 'recovery.json'), `${JSON.stringify({ captureCancelledWithoutIR: true, zipWorkerStartupCancelled: true,
    zipWorkerLoadFailureRecovered: true, downloadHiddenOnCancelAndFailure: true }, null, 2)}\n`);
}
