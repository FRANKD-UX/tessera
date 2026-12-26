import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PNG } from 'pngjs';

// This observer belongs to the test page, not the generated application. It uses only the browser's
// animation interface. Live runs leave playback alone; frame runs pause and seek actual players.
export function installObserver() {
  const native = Element.prototype.animate;
  const matchMedia = window.matchMedia.bind(window);
  const preferenceListeners = new Set();
  window.matchMedia = query => {
    const media = matchMedia(query);
    if (query !== '(prefers-reduced-motion: reduce)') return media;
    const add = media.addEventListener.bind(media), remove = media.removeEventListener.bind(media);
    media.addEventListener = (type, handler, options) => { if (type === 'change') preferenceListeners.add(handler); return add(type, handler, options); };
    media.removeEventListener = (type, handler, options) => { if (type === 'change') preferenceListeners.delete(handler); return remove(type, handler, options); };
    return media;
  };
  let armed;
  const identified = new WeakMap();
  let serial = 0;
  const rect = node => {
    const { x, y, width, height } = node.getBoundingClientRect(); return { x, y, width, height };
  };
  const describe = (player, element) => {
    const { duration, delay, easing, endTime } = player.effect.getComputedTiming();
    if (!identified.has(element)) identified.set(element, ++serial);
    return { duration, delay, easing, endTime, keyframes: player.effect.getKeyframes(), baseline: rect(element),
      role: element.dataset.motionSurface, overlay: element.dataset.overlayBoard, className: element.className,
      name: element.id || undefined, element: identified.get(element) };
  };
  Element.prototype.animate = function(frames, timing) {
    const before = rect(this);
    const player = native.call(this, frames, timing);
    const scope = armed;
    if (!scope || !this.matches('[data-motion-surface], [data-overlay-board], #viewer-section [class*="viewport-container"]')) return player;
    const observed = { player, element: this, report: { ...describe(player, this), baseline: before }, created: performance.now(), raf: [] };
    scope.tracks.push(observed);
    if (scope.mode === 'frames') { player.pause(); player.currentTime = 0; }
    else {
      function tick(now) {
        const clock = player.currentTime;
        if (typeof clock === 'number') observed.raf.push({ now, clock });
        if (observed.done === undefined && scope === armed) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
      void player.finished.then(() => { observed.done = performance.now(); observed.start = player.startTime; },
        () => { observed.done = performance.now(); observed.canceled = true; });
    }
    return player;
  };
  window.kineticMotion = {
    preferenceListeners: () => preferenceListeners.size,
    arm(mode) { armed = { mode, armedAt: performance.now(), tracks: [] }; },
    count() { return armed?.tracks.length ?? 0; },
    settled() { return armed?.tracks.length && armed.tracks.every(track => track.done !== undefined); },
    report() {
      return armed.tracks.map(({ report, created, start, done, canceled, raf }) => ({ ...report, created, start, done, canceled, raf }));
    },
    seek(fraction, duration) {
      const time = Math.min(fraction * duration, duration - .1);
      for (const { player } of armed.tracks) player.currentTime = time;
      return armed.tracks.map(({ player, element, report }) => {
        const bounds = rect(element), timing = player.effect.getComputedTiming();
        return { time, sampledClock: player.currentTime, x: bounds.x - report.baseline.x, y: bounds.y - report.baseline.y,
          opacity: Number(getComputedStyle(element).opacity), progress: timing.progress, visible: Boolean(bounds.width && bounds.height),
          role: report.role, overlay: report.overlay };
      });
    },
    release() { armed = undefined; },
  };
}

export async function raster(page, bounds, path) {
  const full = PNG.sync.read(await page.screenshot({ omitBackground: true }));
  const image = new PNG({ width: Math.round(bounds.width), height: Math.round(bounds.height) });
  PNG.bitblt(full, image, Math.round(bounds.x), Math.round(bounds.y), image.width, image.height, 0, 0);
  const bytes = PNG.sync.write(image);
  await writeFile(path, bytes);
  return bytes;
}

function verifyTracks(all, expected, native) {
  if (all.length === expected) return all;
  const format = ({ name, className, duration, delay, easing, keyframes }) => ({ name, className, duration, delay, easing, keyframes });
  assert(native && all.length % expected === 0, JSON.stringify(all.map(format)));
  const visible = all.slice(-expected);
  all.forEach((track, index) => assert.deepEqual(format(track), format(visible[index % expected]), 'Repeated native tracks changed their metadata'));
  return visible;
}

export async function liveMotion(page, activate, tracks, native = false) {
  await page.evaluate(() => window.kineticMotion.arm('live'));
  await activate();
  await page.waitForFunction(count => window.kineticMotion.count() >= count, tracks, { timeout: 7000 });
  await page.waitForFunction(() => window.kineticMotion.settled(), null, { timeout: 7000 });
  const result = await page.evaluate(() => window.kineticMotion.report());
  verifyTracks(result, tracks, native);
  await page.evaluate(() => window.kineticMotion.release());
  return result;
}

export async function frameMotion(page, activate, tracks, bounds, output, name, native = false) {
  await page.evaluate(() => window.kineticMotion.arm('frames'));
  await activate();
  await page.waitForFunction(count => window.kineticMotion.count() >= count, tracks, { timeout: 7000 });
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  const all = await page.evaluate(() => window.kineticMotion.report());
  const timing = verifyTracks(all, tracks, native);
  const duration = Math.max(...timing.map(track => track.endTime));
  const samples = [];
  for (const fraction of [0, .25, .5, .75, 1]) {
    const sampled = await page.evaluate(({ fraction, duration }) => window.kineticMotion.seek(fraction, duration), { fraction, duration });
    assert.equal(sampled.length, all.length, 'New animations appeared while sampling the paused transition');
    const players = sampled.slice(-tracks);
    const file = `${name}-${String(Math.round(fraction * 100)).padStart(3, '0')}.png`;
    await raster(page, bounds, join(output, file));
    samples.push({ fraction, file, players });
  }
  await page.evaluate(() => window.kineticMotion.release());
  return { timing, samples, observedTracks: all };
}
