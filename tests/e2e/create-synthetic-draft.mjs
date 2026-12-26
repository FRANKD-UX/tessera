import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const { TESSERA_CDP_URL: cdp, TESSERA_WORKSPACE_URL: workspace } = process.env;
assert(cdp && workspace && ['127.0.0.1', 'localhost'].includes(new URL(cdp).hostname));
const source = new URL(workspace);
assert.equal(source.origin, 'http://localhost:19001');
const dashboard = new URL(source.origin);
assert(source.searchParams.has('team-id') && source.searchParams.has('project-id'), 'Use an existing workspace in the personal Drafts project.');
dashboard.search = new URLSearchParams({ screen: 'dashboard-files', 'team-id': source.searchParams.get('team-id'),
  'project-id': source.searchParams.get('project-id') });
const browser = await chromium.connectOverCDP(cdp);
try {
  const [context] = browser.contexts();
  assert.equal(context.pages().length, 1);
  const [page] = context.pages();
  await page.goto(dashboard.href, { waitUntil: 'domcontentloaded' });
  const create = page.getByRole('button', { name: '+ New File', exact: true });
  await create.waitFor({ timeout: 45_000 });
  await create.dispatchEvent('click');
  await page.waitForURL(url => url.searchParams.has('file-id') && url.searchParams.has('page-id'));
  await page.getByRole('button', { name: 'Main menu' }).waitFor();
  console.log(page.url());
} finally { await browser.close(); }
