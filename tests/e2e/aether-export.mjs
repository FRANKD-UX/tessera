import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { captureAether } from './aether-capture.mjs';

const { TESSERA_CDP_URL: cdp, TESSERA_WORKSPACE_URL: workspace, TESSERA_NATIVE_REFERENCE_DIR: native, TESSERA_EVIDENCE_DIR: output } = process.env;
assert(cdp && workspace && native && output);
assert(['localhost', '127.0.0.1'].includes(new URL(cdp).hostname));
assert.equal(new URL(workspace).origin, 'http://localhost:19001');
await mkdir(output, { recursive: true });
const reference = JSON.parse(await readFile(join(native, 'light.json'), 'utf8'));
const browser = await chromium.connectOverCDP(cdp);
try {
  const [context] = browser.contexts();
  assert.equal(context.pages().length, 1);
  await captureAether(context.pages()[0], workspace, reference, output);
} finally { await browser.close(); }
