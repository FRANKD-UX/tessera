import { writeFile } from 'node:fs/promises';

// Read the fixed board's bounds after the caller has waited for text/assets.
// Chromium's capture does not need an animation-frame stability check for this static viewport.
export async function saveBoardPng(page, path) {
  const bounds = await page.locator('main').evaluate(board => {
    const { x, y, width, height } = board.getBoundingClientRect();
    return { x: x + scrollX, y: y + scrollY, width, height, scale: 1 };
  });
  const session = await page.context().newCDPSession(page);
  let timer;
  try {
    await session.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
    const deadline = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('Chromium did not return the board screenshot.')), 60_000);
    });
    const { data } = await Promise.race([deadline, session.send('Page.captureScreenshot', {
      format: 'png', fromSurface: true, captureBeyondViewport: true, clip: bounds,
    })]);
    const image = Buffer.from(data, 'base64');
    await writeFile(path, image);
    return image;
  } finally {
    clearTimeout(timer);
    await session.send('Emulation.setDefaultBackgroundColorOverride').catch(() => undefined);
    await session.detach().catch(() => undefined);
  }
}
