import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';
import { digest } from './aether-visual.mjs';

const { TESSERA_CDP_URL: cdp, TESSERA_RECOVERY_DIR: output, TESSERA_NATIVE_REFERENCE_DIR: native } = process.env;
assert(cdp && output && native && ['127.0.0.1', 'localhost'].includes(new URL(cdp).hostname));
const targets = [
  ['services-mobile-light', 'services', 390, 'light'], ['services-mobile-dark', 'services', 390, 'dark'],
  ['services-tablet-dark', 'services', 768, 'dark'], ['about-mobile-light', 'about', 390, 'light'], ['about-mobile-dark', 'about', 390, 'dark'],
];
const origins = { baseline: 'http://127.0.0.1:19068', candidate: 'http://127.0.0.1:19071' };
const read = file => readFile(file, 'utf8').then(JSON.parse);
const references = { light: (await read(join(native, 'light.json'))).boards, dark: (await read(join(native, 'dark.json'))).boards };
const browser = await chromium.connectOverCDP(cdp);
const [context] = browser.contexts();
assert.equal(context.pages().length, 1);
const [page] = context.pages();
await mkdir(output, { recursive: true });
const results = [];
try {
  for (const [name, route, width, theme] of targets) {
    const board = references[theme][name.slice(0, -theme.length - 1)];
    const bytes = await readFile(join(native, `penpot-${name}.png`));
    assert.equal(digest(bytes), board.sha256);
    const image = PNG.sync.read(bytes);
    const layers = board.layers.filter(item => ['Page title', 'Editorial body', 'Natural wrapping'].includes(item.name));
    for (const [build, origin] of Object.entries(origins)) {
      await page.setViewportSize({ width, height: 1350 });
      await page.goto(`${origin}/${route}`);
      await page.getByLabel('Preview theme').selectOption({ label: theme === 'light' ? 'Light' : 'Appearance: Dark' });
      await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map(image => image.decode())); });
      const snapshot = async mode => {
        const actual = PNG.sync.read(await page.locator('main').screenshot({ omitBackground: true }));
        assert.deepEqual([actual.width, actual.height], [image.width, image.height]);
        const pixels = pixelmatch(image.data, actual.data, null, image.width, image.height, { threshold: .1, includeAA: true });
        const typography = await page.evaluate(layers => layers.map(layer => {
          const matches = [...document.querySelectorAll('[data-source-id]')];
          const element = matches.find(item => item.dataset.sourceId.endsWith(`:${layer.id}`));
          const flow = element.firstElementChild ?? element;
          const span = flow.querySelector('span:not([aria-hidden])') ?? flow;
          const style = getComputedStyle(span);
          const { x, y, width, height } = element.getBoundingClientRect();
          const range = document.createRange();
          range.selectNodeContents(span);
          return { id: layer.id, name: layer.name, box: { x, y, width, height }, font: style.fontFamily, fontSize: style.fontSize,
            weight: style.fontWeight, lineHeight: style.lineHeight, letterSpacing: style.letterSpacing, color: style.color,
            whiteSpace: style.whiteSpace, flowFilter: getComputedStyle(flow).filter,
            lines: [...range.getClientRects()].map(rect => ({ x: rect.x, y: rect.y, width: rect.width, height: rect.height })) };
        }), layers);
        return { mode, pixels, fraction: pixels / (image.width * image.height), typography };
      };
      const trained = await snapshot('unaltered');
      const modes = [trained];
      if (build === 'candidate') {
        // An isolated browser-style ablation. No CSS file or exported artifact is changed.
        const override = await page.addStyleTag({ content: '[data-source-id] { --tessera-ink-filter: opacity(1) !important; }' });
        modes.push(await snapshot('alpha-coverage-disabled'));
        await override.evaluate(element => element.remove());
      }
      results.push({ name, build, nativeSha256: board.sha256, modes });
      await writeFile(join(output, 'typography-experiments.json'), `${JSON.stringify(results, null, 2)}\n`);
      console.log(name, build, modes.map(mode => `${mode.mode}: ${(mode.fraction * 100).toFixed(3)}%`).join(', '));
    }
  }
} finally {
  await page.goto(origins.candidate + '/');
  await page.getByLabel('Preview theme').selectOption({ label: 'Light' });
  await browser.close();
}
