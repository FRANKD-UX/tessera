/* global penpot */
const roles = ['desktop', 'tablet', 'mobile'];
const pages = ['home', 'work', 'case', 'services', 'about'];
const panels = ['menu', 'preview', 'information', 'service'];
const nameOf = (key, role) => `AETHER / ${key}${role ? ` / ${role}` : ''}`;
const palette = { background: ['#F0EEE5', '#1F2523'], surface: ['#FAF8F0', '#2F3B36'], ink: ['#24312D', '#EEF4E8'],
  muted: ['#57655D', '#C6D3C4'], accent: ['#386A56', '#AAD4BC'], onAccent: ['#F3FFF6', '#193329'], edge: ['#B2BEB1', '#627465'] };
const view = { desktop: { w: 1280, h: 788, pad: 44, gap: 20, hero: 296, card: [586, 162], title: 54 },
  tablet: { w: 768, h: 694, pad: 24, gap: 16, hero: 232, card: [350, 137], title: 43 },
  mobile: { w: 390, h: 746, pad: 16, gap: 14, hero: 176, card: [358, 128], title: 33 } };
const editorial = {
  home: ['01 / INDEPENDENT DESIGN STUDIO', 'Signal into form.', 'Design and technology for a world in transition.\nIndependent minds, grounded in material and method.', 'Explore work'],
  work: ['02 / SELECTED PROJECTS', 'Proof in practice.', 'Interfaces with a sense of place.\nTwo studies in making complexity legible.', ''],
  case: ['03 / FIELDWORK INDEX', 'A clearer field.', 'A living index for a landscape practice.\nFrom archive to a tool for the next generation.', 'View project image'],
  services: ['04 / OUR PRACTICE', 'Clarity at scale.', 'From positioning to the interface itself, we connect research, identity and delivery so teams can use what we make.', 'Service details'],
  about: ['05 / THE STUDIO', 'Independent by design.', 'A small studio working across worlds.\nBuilt around curiosity, craft and a useful sense of restraint.', 'Visit example.com'],
};
const fade = { type: 'dissolve', duration: 680, easing: 'ease-in-out' };
const push = { type: 'push', duration: 620, easing: 'ease-out', direction: 'left' };
const slide = (duration, direction, way = 'in', offsetEffect = false) => ({ type: 'slide', duration, direction, way, offsetEffect, easing: 'ease-out' });
const solid = (fillColor, fillOpacity = 1) => ({ fillColor, fillOpacity });
const gradient = (a, b) => ({ fillOpacity: 1, fillColorGradient: { type: 'linear', startX: 0, startY: 0, endX: 1, endY: 0, width: 1,
  stops: [{ color: a, offset: 0, opacity: 1 }, { color: b, offset: 1, opacity: 1 }] } });
penpot.ui.open('AETHER synthetic studio author', 'http://localhost:19066/author.html', { width: 465, height: 245 });

async function settled(read, label) {
  for (let i = 0; i < 120; i++) {
    const value = read(); if (value) return value;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw Error(`Penpot did not settle: ${label}`);
}
function shape(type, name, w, h, color) {
  const item = type === 'board' ? penpot.createBoard() : penpot.createRectangle();
  item.name = name; item.resize(w, h); item.fills = color ? [solid(color)] : []; return item;
}
const frame = (...parts) => shape('board', ...parts);
const rectangle = (...parts) => shape('rectangle', ...parts);
function flex(board, direction, gap, padding, align = 'start') {
  const layout = board.addFlexLayout(); layout.dir = direction; layout.alignItems = align;
  if (direction === 'row') layout.columnGap = gap; else layout.rowGap = gap;
  if (padding) { layout.paddingType = 'multiple'; [layout.topPadding, layout.rightPadding, layout.bottomPadding, layout.leftPadding] = padding; }
  return layout;
}
async function append(layout, item, h = 'fix', v = 'fix', cell) {
  if (cell) layout.appendChild(item, ...cell); else layout.appendChild(item);
  const props = await settled(() => item.layoutChild, item.name);
  props.horizontalSizing = h; props.verticalSizing = v; return item;
}
function tracks(grid, axis, values) {
  const suffix = axis === 'rows' ? 'Row' : 'Column';
  for (let i = grid[axis].length - 1; i >= values.length; i--) grid[`remove${suffix}`](i);
  for (const [i, value] of values.entries()) {
    if (i < grid[axis].length) grid[`set${suffix}`](i, ...value); else grid[`add${suffix}`](...value);
  }
}
const child = (board, name) => board.children.find(item => item.name === name);
const photo = (item, data) => { item.fills = [{ fillImage: data, fillOpacity: 1 }]; return item; };
const stroke = color => [{ strokeColor: color, strokeWidth: 1, strokeOpacity: 1, strokeAlignment: 'inner', strokeStyle: 'solid' }];
const route = (source, destination, animation) => source.addInteraction('click', { type: 'navigate-to', destination, animation });
const open = (source, destination, animation, flags = {}, trigger = 'click') => source.addInteraction(trigger, {
  type: 'open-overlay', destination, position: 'center', addBackgroundOverlay: true, closeWhenClickOutside: true, animation, ...flags,
});
const close = (source, animation, destination, trigger = 'click') => source.addInteraction(trigger, { type: 'close-overlay', animation, destination });

async function author(photos) {
  if (penpot.currentPage.root.children.length) throw Error('Use a new disposable canvas for AETHER.');
  penpot.flags.naturalChildOrdering = true;
  const images = {};
  for (const [name, bytes] of Object.entries(photos)) images[name] = await penpot.uploadMediaData(`${name}.jpg`, bytes, 'image/jpeg');
  const catalog = penpot.library.local.tokens;
  const base = catalog.addSet({ name: 'AETHER/Foundation' });
  const light = catalog.addSet({ name: 'AETHER/Light' }), dark = catalog.addSet({ name: 'AETHER/Dark' });
  const lightTheme = catalog.addTheme({ name: 'Light', group: 'Appearance' }), darkTheme = catalog.addTheme({ name: 'Dark', group: 'Appearance' });
  for (const set of [base, light]) lightTheme.addSet(set);
  for (const set of [base, light, dark]) darkTheme.addSet(set);
  for (const [name, [a, b]] of Object.entries(palette)) {
    light.addToken({ name: `palette.${name}`, type: 'color', value: a }); dark.addToken({ name: `palette.${name}`, type: 'color', value: b });
  }
  lightTheme.toggleActive(); await settled(() => lightTheme.active, 'Light theme');
  const tokens = Object.fromEntries(Object.keys(palette).map(name => [name, base.addToken({ name: `surface.${name}`, type: 'color', value: `{palette.${name}}` })]));
  for (const role of roles) tokens[role] = base.addToken({ name: `spacing.${role}`, type: 'spacing', value: String(view[role].gap) });
  async function bind(item, color, property = 'fill') {
    tokens[color].applyToShapes([item], [property]);
    await settled(() => item.tokens?.[property] === tokens[color].name, `${item.name}/${property}`); return item;
  }
  async function text(name, value, w, size, color = 'ink', options = {}) {
    const item = penpot.createText(value); item.name = name; item.fontId = 'sourcesanspro'; item.fontSize = String(size);
    item.lineHeight = '1.2'; item.resize(w, options.height ?? size + 9); item.growType = options.grow ?? 'fixed'; item.verticalAlign = 'top';
    if (options.align) item.align = options.align; if (options.spacing) item.letterSpacing = String(options.spacing);
    item.fills = [solid(palette[color][0])]; return bind(item, color);
  }
  async function definition(item) {
    const component = penpot.library.local.createComponent([item]); await settled(() => component.mainInstance(), item.name); return component;
  }
  const buttons = [];
  for (const [index, tone] of ['Solid', 'Quiet'].entries()) {
    const item = await bind(frame(`Action ${tone}`, 178, 33, palette[index ? 'surface' : 'accent'][0]), index ? 'surface' : 'accent');
    item.x = 3650 + index * 220; item.y = 24; item.borderRadius = 5;
    if (index) { item.strokes = stroke(palette.edge[0]); await bind(item, 'edge', 'strokeColor'); }
    const layout = flex(item, 'row', 0, undefined, 'center'); layout.justifyContent = 'center';
    await append(layout, await text('Action label', 'Explore work', 178, 15, index ? 'ink' : 'onAccent', { align: 'center', height: 21 }));
    const component = await definition(item); component.name = `Studio Action/${tone}`; buttons.push(component);
  }
  const holder = buttons[0].mainInstance().combineAsVariants([buttons[1].mainInstance().id]);
  const variants = await settled(() => holder.variants, 'action family'); holder.name = 'Studio Action'; variants.renameProperty(0, 'Tone');
  await settled(() => variants.properties[0] === 'Tone', 'Tone'); buttons.forEach((item, index) => item.setVariantProperty(0, ['Solid', 'Quiet'][index]));
  await settled(() => buttons.every((item, index) => item.variantProps?.Tone === ['Solid', 'Quiet'][index]), 'action variants');
  async function button(parent, caption, tone = 0) {
    const copy = await append(parent, buttons[tone].instance()); child(copy, 'Action label').characters = caption; return copy;
  }
  const badge = await bind(frame('Project Badge', 101, 21, palette.surface[0]), 'surface'); badge.x = 3650; badge.y = 92;
  const badgeRow = flex(badge, 'row', 0, undefined, 'center');
  await append(badgeRow, await text('Badge label', 'DESIGN SYSTEM', 100, 11, 'accent', { height: 15, spacing: .3 }));
  const badgeDefinition = await definition(badge);

  const navigation = frame('Studio Navigation', 191, 23); navigation.x = 3650; navigation.y = 151;
  const navRow = flex(navigation, 'row', 9, undefined, 'center');
  for (const [caption, width] of [['Work', 43], ['Services', 68], ['About', 56]]) {
    await append(navRow, await text(`Nav ${caption}`, caption, width, 15, 'ink', { height: 20 }));
  }
  const navDefinition = await definition(navigation);
  const card = await bind(frame('Project Card', 586, 235, palette.surface[0]), 'surface'); card.x = 3650; card.y = 210;
  card.borderRadius = 8; card.shadows = [{ style: 'drop-shadow', offsetX: 0, offsetY: 3, blur: 8, spread: 0, color: { color: '#213226', opacity: .13 } }];
  const cardBody = flex(card, 'column', 3);
  await append(cardBody, photo(rectangle('Project photo', 586, 162), images['field-card-desktop']), 'fill');
  const caption = await append(cardBody, frame('Caption', 586, 78), 'fill');
  const captionFlow = flex(caption, 'column', 2, [4, 9, 5, 9]);
  await append(captionFlow, badgeDefinition.instance());
  await append(captionFlow, await text('Project title', 'Fieldwork Index', 225, 20));
  await append(captionFlow, await text('Project line', 'Landscape practice / 2026', 214, 12, 'muted', { height: 17 }));
  cardBody.verticalSizing = 'auto';
  const cardDefinition = await definition(card);

  const popups = {};
  for (const [i, key] of panels.entries()) {
    const plate = await bind(frame(nameOf(key), 292, 112, palette.surface[0]), 'surface'); plate.x = 3650 + 340 * i; plate.y = 720;
    plate.clipContent = true;
    const flow = flex(plate, 'column', 6, [11, 16, 11, 16]);
    await append(flow, await text('Overlay heading', { menu: 'Studio index', preview: 'Fieldwork in detail', information: 'Project information', service: 'Delivery approach' }[key], 260, 25));
    if (key === 'preview') await append(flow, photo(rectangle('Project detail photograph', 260, 144), images.preview));
    const links = [];
    for (const title of { menu: ['Home', 'Work', 'Services', 'About'], preview: ['Project information'], information: ['Commissioned for Fieldwork.', 'A reference archive for a practice.'], service: ['Research, identity, delivery.', 'One team, from start to finish.'] }[key]) {
      links.push(await append(flow, await text(title, title, 236, 16, 'accent')));
    }
    const exit = await append(flow, await text('Panel close', { menu: 'Close menu', preview: 'Close image', information: 'Close information', service: 'Close service details' }[key], 190, 15, 'accent'));
    close(exit, key === 'preview' ? slide(620, 'up', 'out') : key === 'information' || key === 'menu' ? fade : undefined);
    flow.verticalSizing = 'auto'; popups[key] = { plate, links };
  }
  open(popups.preview.links[0], popups.information.plate, slide(650, 'left'), { closeWhenClickOutside: false });

  function path(name, d, color) {
    const item = penpot.createPath(); item.name = name; item.d = d; item.strokes = []; item.fills = [solid(color)]; return item;
  }
  async function artwork(stack, width) {
    const plate = await bind(frame('Material sampler', width, 61, palette.surface[0]), 'surface');
    await append(stack, plate, 'fill');
    const vector = path('Signal path', 'M0 20 L13 0 L23 15 L34 3 L49 20 L39 20 L33 13 L22 24 L13 11 L6 24 Z', '#4D9070');
    const halo = rectangle('Soft atmospheric wash', 45, 17, '#438878'); halo.blur = { value: 6, hidden: false }; halo.opacity = .65; halo.borderRadius = 8;
    const mask = rectangle('Rounded mask face', 44, 26, '#FFFFFF'); mask.borderRadius = 6;
    const sheet = rectangle('Masked ink', 59, 33, '#487659');
    for (const [item, x, y] of [[halo, 19, 25], [vector, 78, 15], [mask, 151, 17], [sheet, 143, 14]]) {
      plate.appendChild(item); item.x = plate.x + x; item.y = plate.y + y;
    }
    const masked = penpot.group([mask, sheet]); masked.name = 'Rounded material mask'; masked.makeMask();
    return plate;
  }

  const boards = {};
  for (const [p, key] of pages.entries()) for (const [i, role] of roles.entries()) {
    const size = view[role], width = size.w - 2 * size.pad, mobile = role === 'mobile';
    const root = await bind(frame(nameOf(key, role), size.w, size.h, palette.background[0]), 'background');
    root.x = [0, 1470, 2370][i]; root.y = p * 1120; root.clipContent = true;
    const stack = flex(root, 'column', size.gap, [15, size.pad, 19, size.pad]);
    await bind(root, role, 'rowGap');
    const header = await append(stack, frame('Site header', width, 37), 'fill');
    const row = flex(header, 'row', 7, undefined, 'center'); row.justifyContent = 'space-between';
    const home = await append(row, await text('Wordmark', 'AETHER', 105, 23, 'ink', { spacing: 1.65 }));
    const nav = await append(row, mobile ? await text('Mobile menu', 'Menu', 53, 15, 'accent') : navDefinition.instance());
    const accent = rectangle('Layered gradient rule', width, 3); accent.fills = [gradient('#5C8F76', '#A9B07D'), solid('#4D5E4D', .7)]; await append(stack, accent, 'fill');
    const intro = await append(stack, frame('Editorial introduction', width, 133), 'fill', 'auto');
    const column = flex(intro, 'column', 2);
    const [eyebrow, headline, summary, action] = editorial[key];
    await append(column, await text('Editorial index', eyebrow, 250, 12, 'accent', { height: 17, spacing: .65 }));
    await append(column, await text('Page title', headline, mobile ? 281 : 610, size.title));
    const story = await append(column, await text('Editorial body', summary, mobile ? 275 : 445, 16, 'muted', { grow: 'auto-height' }), 'fill', 'auto');
    if (key === 'case') story.getRange(0, 14).textDecoration = 'underline';
    let hero;
    if (['home', 'case', 'about'].includes(key)) {
      hero = await append(stack, photo(rectangle('Editorial hero', width, size.hero), images[`${key}-${role}`]), 'fill'); hero.borderRadius = 9;
    }
    let link, secondary;
    if (action) link = await button(stack, action, key === 'about' || key === 'services' ? 1 : 0);
    if (key === 'case') secondary = await button(stack, 'Studio services', 1);
    if (key === 'work') {
      const gridBoard = await append(stack, frame('Project grid', width, mobile ? 458 : size.card[1] + 82), 'fill');
      const grid = gridBoard.addGridLayout(); grid.columnGap = 20; grid.rowGap = 14;
      tracks(grid, 'columns', (mobile ? [1] : [1, 1]).map(value => ['flex', value]));
      tracks(grid, 'rows', (mobile ? [1, 1] : [1]).map(() => ['fixed', size.card[1] + 81]));
      for (const [j, key] of ['field-card', 'atlas-card'].entries()) {
        const item = await append(grid, cardDefinition.instance(), 'fill', 'fill', mobile ? [j + 1, 1] : [1, j + 1]);
        const image = child(item, 'Project photo'); image.resize(...size.card); image.layoutChild.horizontalSizing = 'fill'; photo(image, images[`${key}-${role}`]);
        if (!j) link = item;
        else {
          const text = child(item, 'Caption'); child(text, 'Project title').characters = 'Atlas Studio'; child(text, 'Project line').characters = 'Archive and identity / 2025';
          const badge = child(text, 'Project Badge'); if (badge) child(badge, 'Badge label').characters = 'IDENTITY';
        }
      }
    }
    if (key === 'services') {
      const note = await append(stack, frame('Scope note', width, 105, palette.surface[0]), 'fill', 'auto');
      const details = flex(note, 'column', 4, [11, 12, 11, 12]); note.borderRadius = 6; note.strokes = stroke(palette.edge[0]);
      await bind(note, 'surface'); await bind(note, 'edge', 'strokeColor');
      await append(details, await text('Offer heading', '01 / PRODUCT AND BRAND', 235, 13, 'accent', { spacing: .4 }));
      await append(details, await text('Natural wrapping', 'Editorial systems, product interfaces and technical delivery for teams building things that need to last. We work alongside specialists to make every launch coherent across content and interaction.', 265, 17, 'ink', { grow: 'auto-height' }), 'fill', 'auto');
      details.verticalSizing = 'auto';
    }
    if (key === 'about') await artwork(stack, width);
    await append(stack, await text('Studio footer', 'AETHER    /    DESIGN + TECHNOLOGY', 248, 11, 'muted', { spacing: .6, height: 16 }));
    boards[`${key}-${role}`] = { root, home, nav, link, secondary, hero };
  }
  for (const role of roles) for (const key of pages) {
    const scene = boards[`${key}-${role}`];
    const target = key => boards[`${key}-${role}`].root;
    if (key !== 'home') route(scene.home, target('home'), slide(620, 'right', 'in', true));
    if (role === 'mobile') open(scene.nav, popups.menu.plate, slide(600, 'right'), { position: 'top-left' });
    else for (const [caption, id] of [['Work', 'work'], ['Services', 'services'], ['About', 'about']]) {
      if (id !== key) route(child(scene.nav, `Nav ${caption}`), target(id), id === 'work' ? fade : slide(610, 'left'));
    }
    if (key === 'home') route(scene.link, target('work'), fade);
    if (key === 'work') route(scene.link, target('case'), push);
    if (key === 'case') {
      open(scene.link, popups.preview.plate, { type: 'dissolve', duration: 520, easing: 'ease-in' });
      route(scene.secondary, target('services'), slide(610, 'left'));
    }
    if (key === 'services') {
      const opts = { position: 'top-left', addBackgroundOverlay: false, closeWhenClickOutside: false };
      open(scene.link, popups.service.plate, undefined, opts);
      open(scene.link, popups.service.plate, undefined, opts, 'mouse-enter');
      close(scene.link, undefined, popups.service.plate, 'mouse-leave');
    }
    if (key === 'about') scene.link.addInteraction('click', { type: 'open-url', url: 'https://example.com/' });
    await scene.root.waitForLayoutUpdate();
  }
  for (const [i, key] of ['home', 'work', 'services', 'about'].entries()) route(popups.menu.links[i], boards[`${key}-mobile`].root, fade);
}

function snapshot(item, layers = []) {
  layers.push({ id: item.id, name: item.name, bounds: item.bounds, visible: item.visible, tokens: item.tokens,
    component: item.isComponentHead() ? item.component()?.id : undefined,
    actions: item.interactions.map(({ action, trigger, delay }) => ({ trigger, kind: action.type, delay, animation: action.animation,
      destination: action.destination?.id, url: action.url, position: action.position, dim: action.addBackgroundOverlay, outside: action.closeWhenClickOutside })) });
  for (const descendant of item.children ?? []) snapshot(descendant, layers);
  return layers;
}

penpot.ui.onMessage(async ({ action, photos }) => {
  try {
    if (penpot.version !== '2.20.0') throw Error('Use the qualified Penpot 2.20.0 runtime.');
    await settled(() => penpot.currentPage?.id === '__PAGE__', 'disposable AETHER source page');
    if (action === 'Author') await author(photos);
    const keys = pages.flatMap(key => roles.map(role => `${key}-${role}`)).concat(panels);
    const boards = Object.fromEntries(keys.map(key => [key, child(penpot.currentPage.root, nameOf(...key.split('-')))]));
    if (Object.values(boards).some(item => !item)) throw Error('One or more AETHER boards are missing.');
    const appearance = ['Dark', 'Dark Work', 'Use Dark'].includes(action) ? 'Dark' : 'Light';
    const theme = penpot.library.local.tokens.themes.find(item => item.name === appearance);
    if (!theme.active) theme.toggleActive();
    await settled(() => theme.active && Object.entries(boards).every(([key, board]) => board.fills[0]?.fillColor?.toLowerCase() ===
      palette[key.includes('-') ? 'background' : 'surface'][appearance === 'Dark' ? 1 : 0].toLowerCase()), appearance);
    const references = {};
    const renderKeys = action === 'Dark Work' ? keys.filter(key => key.startsWith('work-')) : action === 'Dark' || action === 'Light' ? keys : [];
    for (const key of renderKeys) references[key] = await boards[key].export({ type: 'png', scale: 1 });
    penpot.selection = Object.values(boards);
    penpot.ui.sendMessage({ version: penpot.version, renderer: penpot.currentFile.features, appearance, renderKeys,
      boards: Object.fromEntries(Object.entries(boards).map(([key, item]) => [key, { id: item.id, bounds: item.bounds, layers: snapshot(item) }])), references });
  } catch (error) { penpot.ui.sendMessage({ error: String(error) }); }
});
