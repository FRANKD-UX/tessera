import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const { TESSERA_CDP_URL: cdp, TESSERA_EVIDENCE_DIR: output } = process.env;
assert(cdp && output && ['127.0.0.1', 'localhost'].includes(new URL(cdp).hostname));
const { sha256 } = JSON.parse(await readFile(join(output, 'capture.json'), 'utf8'));
const origin = 'http://127.0.0.1:19063';
const browser = await chromium.connectOverCDP(cdp);
try {
  const [context] = browser.contexts();
  assert.equal(context.pages().length, 1);
  const [page] = context.pages();
  await page.bringToFront();
  const viewportChecks = [];
  for (const path of ['/', '/concept']) {
    await page.goto(origin + path);
    for (const width of [320, 390, 767, 768, 1199, 1200, 1280, 1920]) {
      const role = width < 768 ? 'mobile' : width < 1200 ? 'tablet' : 'desktop';
      await page.setViewportSize({ width, height: 540 });
      await page.locator(`[data-logical-page="${path}"][data-viewport-layout="${role}"]`).waitFor();
      const widths = await page.evaluate(() => ({ document: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth,
        board: document.querySelector('main').getBoundingClientRect().width, transform: getComputedStyle(document.querySelector('main')).transform }));
      assert.equal(widths.document, widths.scroll);
      assert.equal(widths.document, widths.board);
      assert.equal(widths.transform, 'none');
      viewportChecks.push({ path, width, role, ...widths });
    }
  }
  await page.setViewportSize({ width: 390, height: 970 }); await page.goto(origin + '/');
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  const menu = page.getByRole('dialog', { name: 'Studio navigation', exact: true });
  await menu.waitFor();
  const active = await page.evaluate(() => ({ players: document.getAnimations().length,
    document: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
  assert(active.players > 0);
  assert.equal(active.document, active.scroll);
  await page.keyboard.press('Escape'); await menu.waitFor({ state: 'detached' });
  await page.setViewportSize({ width: 1280, height: 1040 }); await page.goto(origin + '/');
  const theme = page.getByLabel('Preview theme'); await theme.selectOption({ label: 'Light' });
  await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map(image => image.decode())); });
  assert.equal(await page.title(), 'KINETIC');
  assert.equal(await page.locator('[data-overlay-board], [data-motion-surface]').count(), 0);
  await writeFile(join(output, 'review-session.json'), `${JSON.stringify({ preview: page.url(), theme: 'Light', tabCount: context.pages().length,
    originalZipSha256: sha256, viewport: page.viewportSize(), active, viewportChecks }, null, 2)}\n`);
} finally { await browser.close(); }
