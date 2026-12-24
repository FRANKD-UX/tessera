import assert from 'node:assert/strict';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {strFromU8, unzipSync} from 'fflate';
import pixelmatch from 'pixelmatch';
import {chromium} from 'playwright';
import {PNG} from 'pngjs';

const [zipPath, outputDir] = process.argv.slice(2);
assert(zipPath && outputDir, 'Usage: npm run compare -- <probe.zip> <private-output-dir>');
const records = unzipSync(await readFile(zipPath));
assert(records['probe.json'] && records['reference.png'], 'Probe ZIP requires probe.json and reference.png');
const report = JSON.parse(strFromU8(records['probe.json']));
assert(typeof report.html === 'string' && report.html.length, 'Native HTML missing');
assert(typeof report.css === 'string' && report.css.length, 'Native CSS missing');
const reference = PNG.sync.read(Buffer.from(records['reference.png']));
const {width, height} = reference;
assert(width > 0 && height > 0 && width <= 2048 && height <= 2048, 'Use a small synthetic board');
assert.equal(width, report.tree.width, 'PNG width differs from board width');
assert.equal(height, report.tree.height, 'PNG height differs from board height');

const browser = await chromium.launch({executablePath: process.env.CHROME_BIN || undefined});
try {
  const page = await browser.newPage({viewport: {width, height}, deviceScaleFactor: 1});
  const blockedOrigins = new Set();
  let cspViolations = 0;
  page.on('console', message => {
    if (message.type() === 'error' && message.text().includes('Content Security Policy')) cspViolations++;
  });
  await page.route('**/*', (route) => {
    blockedOrigins.add(new URL(route.request().url()).origin);
    return route.abort();
  });
  // Only render evidence from synthetic fixtures. No script or network access is allowed.
  const fontCss = typeof report.fontFaces === 'string' ? report.fontFaces : '';
  await page.setContent(`<!doctype html><meta charset="utf-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; form-action 'none'; base-uri 'none'">
    <style>html,body{margin:0}${fontCss}${report.css}</style>${report.html}`);
  const checks = await page.evaluate(async () => {
    await document.fonts.ready;
    const decoded = await Promise.allSettled(Array.from(document.images, (image) => image.decode()));
    return {
      failedImages: decoded.filter(result => result.status === 'rejected').length,
      failedFonts: Array.from(document.fonts).filter(font => font.status === 'error').length,
    };
  });
  const actualBytes = await page.screenshot({omitBackground: true, animations: 'disabled'});
  const actual = PNG.sync.read(actualBytes);
  const diff = new PNG({width, height});
  const differentPixels = pixelmatch(reference.data, actual.data, diff.data, width, height, {threshold: 0.1});
  const differentFraction = differentPixels / (width * height);
  await mkdir(outputDir, {recursive: true});
  await Promise.all([
    writeFile(join(outputDir, 'reference.png'), records['reference.png']),
    writeFile(join(outputDir, 'native-html-css.png'), actualBytes),
    writeFile(join(outputDir, 'diff.png'), PNG.sync.write(diff)),
  ]);
  console.log(JSON.stringify({width, height, differentPixels, differentFraction, threshold: 0.1, blockedOrigins: [...blockedOrigins].sort(), cspViolations, ...checks}, null, 2));
  if (differentFraction > 0.01 || blockedOrigins.size || cspViolations || checks.failedImages || checks.failedFonts) process.exitCode = 1;
} finally {
  await browser.close();
}
