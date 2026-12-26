// Keep a synthetic editor document alive between authoring, reference capture and export.
// Reloading an already active workspace can abort Penpot's asynchronous save.
export async function openWorkspace(page, workspace, options) {
  const target = new URL(workspace), current = new URL(page.url());
  const keys = ['screen', 'file-id', 'page-id'];
  if (current.origin !== target.origin || !keys.every(key => current.searchParams.get(key) === target.searchParams.get(key))) {
    await page.goto(target.href, options);
  }
}
