import assert from 'node:assert/strict';
import { routes } from './aether-cases.mjs';

export async function aetherJourneys({ page, visit, press, action, dialog, verifyPath, settled, ready, themes, origin, sourceIds, save }) {
  const results = [];
  async function run(journey, check) {
    try { results.push({ journey, passed: true, ...await check() }); }
    catch (error) { results.push({ journey, passed: false, error: error.message }); }
    await save(results);
  }
  const previewCount = () => page.locator('[data-overlay-board], [data-overlay-backdrop]').count();
  async function step(path, caption) {
    await press(caption, 'link'); await verifyPath(path); await settled();
  }
  async function show(name, panel) { await press(name); await dialog(panel).waitFor(); await settled(); }
  async function hide(name, panel) { await press(name); await dialog(panel).waitFor({ state: 'detached' }); await settled(); }
  await run('A', async () => {
    await visit('home-desktop');
    await step('/work', 'Explore work'); await step('/work/fieldwork', /Fieldwork Index/);
    await show('View project image', 'preview'); await show('Project information', 'information');
    await hide('Close information', 'information'); await hide('Close image', 'preview');
    await step('/services', 'Studio services');
    const service = action('Service details');
    await service.hover(); await dialog('service').waitFor();
    await page.mouse.move(950, 550); await dialog('service').waitFor({ state: 'detached' });
    await show('Service details', 'service'); await hide('Close service details', 'service');
    await step('/about', 'About');
    const external = action('Visit example.com', 'link');
    assert.equal(await external.getAttribute('href'), 'https://example.com/');
    assert.equal(await external.getAttribute('target'), '_blank');
    assert.equal(await external.getAttribute('rel'), 'noopener noreferrer');
    return { details: 'Desktop home → work → case → preview → nested information → services → about; hover appear/disappear and click popover; checked authored external link semantics without navigating off origin.' };
  });

  await run('B', async () => {
    await visit('home-mobile'); await show('Menu', 'menu'); await step('/work', 'Work');
    assert.equal(await previewCount(), 0);
    await step('/work/fieldwork', /Fieldwork Index/); await show('View project image', 'preview');
    await page.mouse.click(5, 5); await dialog('preview').waitFor({ state: 'detached' }); await settled();
    await step('/', 'AETHER');
    return { details: 'Mobile menu → work → case → image preview → authored backdrop dismissal → home.' };
  });

  await run('C', async () => {
    await visit('case-desktop', 'dark'); await show('View project image', 'preview');
    const responsive = [];
    for (const [width, role] of [[768, 'tablet'], [390, 'mobile'], [1280, 'desktop']]) {
      await page.setViewportSize({ width, height: 1350 });
      await page.locator(`[data-viewport-layout="${role}"]`).waitFor(); await settled();
      await verifyPath('/work/fieldwork');
      assert.equal(await page.getByLabel('Preview theme').inputValue(), themes.dark);
      assert.equal(await previewCount(), 0);
      responsive.push({ width, role });
    }
    return { responsive, details: 'Dark and deep route survive tablet/mobile/desktop switches; old overlay, backdrop and player are removed.' };
  });

  await run('D', async () => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    try {
      await visit('home-desktop'); await page.keyboard.press('Tab');
      const work = action('Work', 'link');
      await work.focus(); assert(await work.evaluate(el => el.matches(':focus-visible') && getComputedStyle(el).outlineStyle === 'solid'));
      await page.keyboard.press('Enter'); await verifyPath('/work');
      await step('/work/fieldwork', /Fieldwork Index/);
      await show('View project image', 'preview');
      const trap = dialog('preview');
      assert.equal(await trap.getAttribute('aria-modal'), 'true');
      assert(await page.locator('main').evaluate(el => Boolean(el.closest('[inert]'))));
      for (const key of ['Tab', 'Tab', 'Shift+Tab', 'Shift+Tab']) {
        await page.keyboard.press(key); assert(await trap.evaluate(el => el.contains(document.activeElement)));
      }
      await show('Project information', 'information');
      await page.keyboard.press('Escape'); await dialog('information').waitFor({ state: 'detached' });
      assert(await action('Project information').evaluate(el => el === document.activeElement));
      await page.keyboard.press('Escape'); await trap.waitFor({ state: 'detached' });
      assert(await action('View project image').evaluate(el => el === document.activeElement));
      assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
    } finally { await page.emulateMedia({ reducedMotion: 'no-preference' }); }
    return { details: 'Keyboard navigation, visible outline, forward/backward modal focus, nested focus restoration, inert background, Escape and reduced motion.' };
  });

  await run('E', async () => {
    await visit('home-desktop'); await page.evaluate(() => { window.aetherDocument = 'same-document'; });
    await press('Explore work', 'link'); await verifyPath('/work');
    await page.waitForFunction(() => document.getAnimations().length > 0);
    await press(/Fieldwork Index/, 'link'); await verifyPath('/work/fieldwork'); await settled();
    await press('View project image'); await dialog('preview').waitFor();
    await page.waitForFunction(() => document.getAnimations().length > 0);
    await page.keyboard.press('Escape'); await settled(); assert.equal(await previewCount(), 0);
    await show('View project image', 'preview'); await hide('Close image', 'preview');
    await page.goBack(); await verifyPath('/work'); await settled();
    await page.goForward(); await verifyPath('/work/fieldwork'); await settled();
    assert.equal(await page.evaluate(() => window.aetherDocument), 'same-document');
    assert.equal(await page.evaluate(() => window.kineticMotion.preferenceListeners()), 0);
    assert.equal(await previewCount(), 0);
    return { details: 'Interrupted route dissolve into card push, interrupted overlay opening, reopen/close, back and forward without reload or lingering players, listeners and backdrops.' };
  });

  await run('F', async () => {
    for (const route of routes) {
      await visit(`${route.key}-desktop`); await verifyPath(route.path);
      if (route.path !== '/') { await page.reload(); await verifyPath(route.path); await ready(); }
    }
    await page.goto(origin + '/unknown-aether-route');
    await page.locator('[data-route-not-found]').waitFor();
    await step('/', 'Go to the landing page');
    return { details: 'Five direct URLs, all non-root refreshes and unknown-route recovery.' };
  });

  const widthChecks = [];
  for (const route of routes) {
    await visit(`${route.key}-mobile`);
    for (const width of [320, 390, 767, 768, 1199, 1200, 1280, 1920]) {
      const role = width < 768 ? 'mobile' : width < 1200 ? 'tablet' : 'desktop';
      await page.setViewportSize({ width, height: 530 });
      await page.locator(`[data-viewport-layout="${role}"]`).waitFor();
      const size = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth,
        board: document.querySelector('main').getBoundingClientRect().width, transform: getComputedStyle(document.querySelector('main')).transform }));
      assert.equal(size.width, size.scroll); assert.equal(size.width, size.board); assert.equal(size.transform, 'none');
      widthChecks.push({ path: route.path, width, role, ...size });
    }
  }
  const layer = (board, label) => page.locator(`[data-source-id="${sourceIds(board, label)}"]`);
  await visit('work-desktop');
  const columns = board => layer(board, 'Project grid').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length);
  const desktopColumns = await columns('work-desktop');
  await visit('work-mobile'); const mobileColumns = await columns('work-mobile');
  assert.equal(desktopColumns, 2); assert.equal(mobileColumns, 1);
  await visit('services-mobile');
  const wrapping = layer('services-mobile', 'Natural wrapping');
  const wide = await wrapping.boundingBox();
  const footerWide = await layer('services-mobile', 'Studio footer').boundingBox();
  await page.setViewportSize({ width: 320, height: 1350 }); await ready();
  const narrow = await wrapping.boundingBox();
  const footerNarrow = await layer('services-mobile', 'Studio footer').boundingBox();
  assert(narrow.height > wide.height && footerNarrow.y > footerWide.y);
  return { journeys: results, widthChecks, grid: { desktopColumns, mobileColumns }, reflow: { wide, narrow, footerWide, footerNarrow } };
}
