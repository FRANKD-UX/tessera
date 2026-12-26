import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';

// A reused CDP session can report success before Playwright's temporary download artifact is accessible.
export async function downloadThroughUi(page, activate, options) {
  const directory = await mkdtemp(join('/tmp/opencode', 'tessera-download-'));
  try {
    for (let attempt = 0; ; attempt++) {
      const [download] = await Promise.all([page.waitForEvent('download', options), activate()]);
      assert.equal(await download.failure(), null);
      const target = join(directory, `${attempt}.zip`);
      try {
        await download.saveAs(target);
        return { name: download.suggestedFilename(), bytes: await readFile(target) };
      } catch (error) {
        if (attempt >= 2 || !String(error).includes('ENOENT')) throw error;
      }
    }
  } finally { await rm(directory, { recursive: true, force: true }); }
}
