/* global penpot */
const roles = ['desktop', 'tablet', 'mobile'];
const pages = ['studio', 'concept'];
const overlays = ['menu', 'preview', 'power'];
const label = (name, role) => `KINETIC / ${name}${role ? ` / ${role}` : ''}`;
const palette = { base: ['#ECEFE8', '#151E21'], surface: ['#F5F6EF', '#263538'], ink: ['#202D2E', '#EAF3EA'],
  secondary: ['#526462', '#C0CFC6'], accent: ['#2F665B', '#AAD7BA'], rule: ['#ADBDB5', '#657A70'] };
const profiles = {
  desktop: { width: 1280, height: 780, pad: 44, gap: 20, hero: 320, detail: [600, 308], title: 54 },
  tablet: { width: 768, height: 680, pad: 24, gap: 16, hero: 246, detail: [364, 260], title: 39 },
  mobile: { width: 390, height: 790, pad: 16, gap: 14, hero: 198, detail: [358, 230], title: 34 },
};
const ease = (type, duration, easing, fields = {}) => ({ type, duration, easing, ...fields });
const slide = (duration, easing, direction, way, offsetEffect = false) => ease('slide', duration, easing, { direction, way, offsetEffect });
const dissolve = ease('dissolve', 720, 'ease-in-out');
const push = ease('push', 650, 'ease-out', { direction: 'left' });
const fill = color => [{ fillColor: color, fillOpacity: 1 }];
penpot.ui.open('KINETIC synthetic design author', 'http://localhost:19061/author.html', { width: 470, height: 230 });

async function until(get, name) {
  for (let i = 0; i < 120; i++) {
    const value = get(); if (value) return value;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw Error(`Penpot did not settle: ${name}`);
}
function frame(name, width, height) {
  const board = penpot.createBoard(); board.name = name; board.resize(width, height); board.fills = []; return board;
}
function flow(board, direction, gap, padding, align) {
  const layout = board.addFlexLayout(); layout.dir = direction;
  if (direction === 'row') layout.columnGap = gap; else layout.rowGap = gap;
  if (align) layout.alignItems = align;
  if (padding) { layout.paddingType = 'multiple'; [layout.topPadding, layout.rightPadding, layout.bottomPadding, layout.leftPadding] = padding; }
  return layout;
}
async function append(layout, node, width = 'fix', height = 'fix') {
  layout.appendChild(node);
  const item = await until(() => node.layoutChild, node.name);
  item.horizontalSizing = width; item.verticalSizing = height; return node;
}
function photo(name, [width, height], image) {
  const node = penpot.createRectangle(); node.name = name; node.resize(width, height);
  node.fills = [{ fillImage: image, fillOpacity: 1 }]; return node;
}
const find = (node, name) => node.children.find(item => item.name === name);
const navigate = (node, destination, animation) => node.addInteraction('click', { type: 'navigate-to', destination, animation });
function open(node, destination, animation, options = {}) {
  node.addInteraction('click', { type: 'open-overlay', destination, animation, position: 'center', addBackgroundOverlay: true,
    closeWhenClickOutside: true, ...options });
}
const close = (node, animation) => node.addInteraction('click', { type: 'close-overlay', animation });

async function author(images) {
  if (penpot.currentPage.root.children.some(board => board.name.startsWith('KINETIC /'))) throw Error('Use an unauthored synthetic canvas.');
  penpot.flags.naturalChildOrdering = true;
  const media = {};
  for (const [name, bytes] of Object.entries(images)) media[name] = await penpot.uploadMediaData(`${name}.jpg`, bytes, 'image/jpeg');
  const catalog = penpot.library.local.tokens;
  const semantic = catalog.addSet({ name: 'KINETIC/Foundation' });
  const light = catalog.addSet({ name: 'KINETIC/Light' }), dark = catalog.addSet({ name: 'KINETIC/Dark' });
  const lightTheme = catalog.addTheme({ group: 'Appearance', name: 'Light' });
  const darkTheme = catalog.addTheme({ group: 'Appearance', name: 'Dark' });
  for (const set of [semantic, light]) lightTheme.addSet(set);
  for (const set of [semantic, light, dark]) darkTheme.addSet(set);
  for (const [key, [a, b]] of Object.entries(palette)) {
    light.addToken({ name: `palette.${key}`, type: 'color', value: a }); dark.addToken({ name: `palette.${key}`, type: 'color', value: b });
  }
  lightTheme.toggleActive(); await until(() => lightTheme.active, 'Light theme');
  const tokens = Object.fromEntries(Object.keys(palette).map(key => [key, semantic.addToken({ name: `material.${key}`, type: 'color', value: `{palette.${key}}` })]));
  async function paint(shape, key) {
    shape.fills = fill(palette[key][0]); tokens[key].applyToShapes([shape], ['fill']);
    await until(() => shape.tokens?.fill === tokens[key].name, shape.name); return shape;
  }
  async function text(name, value, width, fontSize, color = 'ink', options = {}) {
    const node = penpot.createText(value); node.name = name; node.fontId = 'sourcesanspro'; node.fontSize = String(fontSize);
    node.lineHeight = '1.2'; node.resize(width, options.height ?? fontSize + 9); node.growType = options.grow ?? 'fixed';
    node.verticalAlign = 'top'; if (options.spacing) node.letterSpacing = String(options.spacing);
    return paint(node, color);
  }
  const cards = await paint(frame('Range Specification', 345, 58), 'surface'); cards.x = 3300; cards.y = 1400;
  const spec = flow(cards, 'column', 1, [6, 9, 6, 9]);
  await append(spec, await text('Specification value', '620 km', 103, 20));
  await append(spec, await text('Specification label', 'EST. RANGE', 112, 11, 'secondary', { spacing: .6 }));
  spec.verticalSizing = 'auto';
  const definition = penpot.library.local.createComponent([cards]);
  await until(() => definition.mainInstance(), 'specification component');

  const panels = {};
  for (const [index, key] of overlays.entries()) {
    const pane = await paint(frame(label(key), 304, 130), 'surface'); pane.clipContent = true;
    pane.x = 3350 + index * 360; pane.y = 680;
    const column = flow(pane, 'column', 6, [13, 17, 13, 17]);
    const title = { menu: 'KINETIC', preview: 'Form study', power: 'Energy architecture' }[key];
    await append(column, await text('Panel heading', title, 260, 26));
    if (key === 'preview') await append(column, photo('Editorial angle', [270, 168], media.preview));
    const controls = [];
    const lines = { menu: ['The studio', 'K1 concept'], preview: ['Energy profile'], power: ['800 V PLATFORM', 'Dual motor. Quiet by design.'] }[key];
    for (const line of lines) controls.push(await append(column, await text(line, line, 251, 16, 'secondary')));
    const exit = await append(column, await text('Panel close', { menu: 'Close menu', preview: 'Close preview', power: 'Close powertrain' }[key], 180, 16, 'accent'));
    close(exit, key === 'preview' ? slide(650, 'ease-out', 'up', 'out') : ease('dissolve', 460, 'ease-out'));
    column.verticalSizing = 'auto'; panels[key] = { pane, controls };
  }
  open(panels.preview.controls[0], panels.power.pane, slide(760, 'ease-in-out', 'left', 'in'), { closeWhenClickOutside: false });

  const surfaces = {};
  for (const [p, page] of pages.entries()) for (const [i, role] of roles.entries()) {
    const size = profiles[role], width = size.width - 2 * size.pad, mobile = role === 'mobile';
    const board = await paint(frame(label(page, role), size.width, size.height), 'base');
    board.x = [0, 1460, 2360][i]; board.y = 1400 + p * 1040; board.clipContent = true;
    const stack = flow(board, 'column', size.gap, [18, size.pad, 20, size.pad]);
    const header = await append(stack, frame('Studio header', width, 38), 'fill');
    const line = flow(header, 'row', 6, undefined, 'center'); line.justifyContent = 'space-between';
    const home = await append(line, await text('Wordmark', 'KINETIC', 114, 22, 'ink', { spacing: 1.5 }));
    await append(line, await text('Series label', 'DESIGN / 01', 92, 12, 'secondary', { spacing: .55 }));
    const nav = await append(line, await text('Primary navigation', mobile ? 'Menu' : page === 'studio' ? 'K1 concept' : 'The studio', mobile ? 44 : 108, 15, 'accent'));
    const rule = penpot.createRectangle(); rule.name = 'Energy rule'; rule.resize(width, 3);
    rule.fills = [{ fillOpacity: 1, fillColorGradient: { type: 'linear', startX: 0, startY: 0, endX: 1, endY: 0, width: 1,
      stops: [{ color: '#326E64', offset: 0, opacity: 1 }, { color: '#A3A96F', offset: 1, opacity: 1 }] } }];
    await append(stack, rule, 'fill');
    let primary, second;
    if (page === 'studio') {
      await append(stack, photo('Cinematic editorial', [width, size.hero], media[`hero-${role}`]), 'fill');
      await append(stack, await text('Collection index', 'KINETIC STUDIO    /    ELECTRIC DESIGN', 244, 12, 'accent', { spacing: .45 }));
      await append(stack, await text('Studio headline', 'Motion, distilled.', mobile ? 282 : 580, size.title));
      await append(stack, await text('Studio description', 'A concept for the open road.\nLess noise, more distance.', 268, 16, 'secondary', { grow: 'auto-height' }), 'fix', 'auto');
      primary = await append(stack, await text('Concept call to action', 'Explore the K1 concept', 215, 18, 'accent'));
    } else {
      const feature = await append(stack, frame('Vehicle feature', width, size.detail[1]), 'fill', 'auto');
      const row = flow(feature, mobile ? 'column' : 'row', size.gap);
      await append(row, photo('Concept editorial', size.detail, media[`detail-${role}`]), 'fill');
      const copy = await append(row, frame('Concept copy', mobile ? width : width - size.detail[0] - size.gap, 224), mobile ? 'fill' : 'fix', 'auto');
      const textFlow = flow(copy, 'column', 5);
      await append(textFlow, await text('Vehicle designation', 'SERIES K / DEVELOPMENT PROTOTYPE', 248, 12, 'accent', { spacing: .4 }));
      await append(textFlow, await text('Concept headline', 'K1 concept', 280, size.title));
      await append(textFlow, await text('Concept description', 'An electric study in restraint.\nBalanced, low and deliberate.', 266, 16, 'secondary', { grow: 'auto-height' }), 'fix', 'auto');
      primary = await append(textFlow, await text('View angle', 'View vehicle angle', 181, 17, 'accent'));
      second = await append(textFlow, await text('Powertrain control', 'Powertrain', 160, 17, 'accent'));
    }
    const strip = await append(stack, frame('Specifications', width, 70), 'fill', 'auto');
    const row = flow(strip, 'row', 12);
    for (const [j, [value, name]] of [['620 km', 'EST. RANGE'], ['800 V', 'PLATFORM']].entries()) {
      const card = await append(row, definition.instance(), 'fill', 'auto');
      if (j) { find(card, 'Specification value').characters = value; find(card, 'Specification label').characters = name; }
    }
    await append(stack, await text('Studio footer', 'KINETIC INDUSTRIAL DESIGN    /    CONCEPT SERIES', 265, 11, 'secondary', { spacing: .45 }));
    surfaces[`${page}-${role}`] = { board, home, nav, primary, second };
  }
  for (const role of roles) {
    const studio = surfaces[`studio-${role}`], concept = surfaces[`concept-${role}`];
    navigate(studio.primary, concept.board, dissolve);
    navigate(concept.home, studio.board, slide(700, 'ease-in', 'right', 'out', true));
    if (role === 'mobile') for (const scene of [studio, concept]) {
      open(scene.nav, panels.menu.pane, slide(640, 'ease-out', 'right', 'in'), { position: 'top-left' });
    } else {
      navigate(studio.nav, concept.board, push);
      navigate(concept.nav, studio.board, slide(600, 'ease-out', 'right', 'in', true));
    }
    open(concept.primary, panels.preview.pane, ease('dissolve', 560, 'ease-in'));
    concept.second.addInteraction('click', { type: 'toggle-overlay', destination: panels.power.pane, position: 'top-right',
      animation: slide(590, 'ease-in-out', 'left', 'in'), addBackgroundOverlay: true, closeWhenClickOutside: true });
    await studio.board.waitForLayoutUpdate(); await concept.board.waitForLayoutUpdate();
  }
  navigate(panels.menu.controls[0], surfaces['studio-mobile'].board, slide(600, 'ease-out', 'right', 'in', true));
  navigate(panels.menu.controls[1], surfaces['concept-mobile'].board, dissolve);
}

function snapshot(shape, list = []) {
  list.push({ id: shape.id, name: shape.name, bounds: shape.bounds, visible: shape.visible,
    component: shape.isComponentHead() ? shape.component()?.id : undefined,
    actions: shape.interactions.map(({ action, trigger, delay }) => ({ kind: action.type, trigger, delay,
      destination: action.destination?.id, animation: action.animation })) });
  for (const child of shape.children ?? []) snapshot(child, list);
  return list;
}

penpot.ui.onMessage(async ({ action, images }) => {
  try {
    if (penpot.version !== '2.20.0') throw Error('Use qualified Penpot 2.20.0.');
    await until(() => penpot.currentPage?.id === '__PAGE__', 'disposable KINETIC canvas');
    if (action === 'Author') await author(images);
    const keys = pages.flatMap(page => roles.map(role => `${page}-${role}`)).concat(overlays);
    const boards = Object.fromEntries(keys.map(key => [key, find(penpot.currentPage.root, label(...key.split('-')))]));
    if (Object.values(boards).some(board => !board)) throw Error('The KINETIC boards have not been authored.');
    const name = action === 'Dark' ? 'Dark' : 'Light'; const index = name === 'Dark' ? 1 : 0;
    const theme = penpot.library.local.tokens.themes.find(theme => theme.name === name);
    if (!theme.active) theme.toggleActive();
    await until(() => theme.active && Object.entries(boards).every(([key, board]) =>
      board.fills[0]?.fillColor?.toLowerCase() === palette[key.includes('-') ? 'base' : 'surface'][index].toLowerCase()), name);
    const references = {};
    if (action === 'Light' || action === 'Dark') for (const [key, board] of Object.entries(boards)) references[key] = await board.export({ type: 'png', scale: 1 });
    penpot.selection = Object.values(boards);
    penpot.ui.sendMessage({ version: penpot.version, appearance: name, boards: Object.fromEntries(Object.entries(boards).map(([key, board]) =>
      [key, { id: board.id, bounds: board.bounds, layers: snapshot(board) }])), references });
  } catch (error) { penpot.ui.sendMessage({ error: String(error) }); }
});
