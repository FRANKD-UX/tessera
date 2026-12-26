/* global penpot */
const pageId = '__PAGE__';
const boardName = 'VERTEX — Terrain intelligence';
const palette = {
  canvas: ['#EDF3F7', '#0E1728'], surface: ['#FCFEFF', '#18273A'], ink: ['#192B43', '#E8F4FF'],
  muted: ['#485B70', '#B2C6DB'], accent: ['#277B61', '#65D9BE'], onAccent: ['#FCFFFF', '#112D2A'],
  line: ['#D3DFE7', '#314459'], badge: ['#DCEEE6', '#234636'],
};
penpot.ui.open('VERTEX synthetic fixture author', 'http://localhost:19025/author.html', { width: 430, height: 270 });

async function waitFor(read, name) {
  for (let attempt = 0; attempt < 92; attempt++) {
    const result = read();
    if (result) return result;
    await new Promise(resolve => setTimeout(resolve, 125));
  }
  throw new Error(`Penpot did not settle: ${name}`);
}
const solid = (fillColor, fillOpacity = 1) => ({ fillColor, fillOpacity });
const stroke = strokeColor => ({ strokeColor, strokeWidth: 1, strokeOpacity: 1, strokeAlignment: 'inner', strokeStyle: 'solid' });
const shadow = () => ({ style: 'drop-shadow', offsetX: 0, offsetY: 4, blur: 13, spread: 0, color: { color: '#11233C', opacity: .18 } });
const paint = (shape, color) => { shape.fills = color ? [solid(palette[color === 'signal' ? 'accent' : color]?.[0] ?? color)] : []; };
const photo = (shape, image) => { shape.fills = [{ fillImage: image, fillOpacity: 1 }]; };
function place(shape, parent, x, y) {
  if (parent) { parent.appendChild(shape); shape.parentX = x; shape.parentY = y; }
  else { shape.x = x; shape.y = y; }
  return shape;
}
function box(name, parent, x, y, w, h, color, radius = 0, board = false) {
  const shape = board ? penpot.createBoard() : penpot.createRectangle();
  shape.name = name; shape.resize(w, h); paint(shape, color);
  if (radius) shape.borderRadius = radius;
  return place(shape, parent, x, y);
}
function text(name, value, parent, x, y, width, size, color = 'ink', options = {}) {
  const shape = penpot.createText(value);
  if (!shape) throw Error('Could not create synthetic text.');
  shape.name = name; shape.fontId = 'sourcesanspro'; shape.fontSize = String(size); shape.lineHeight = String(options.lineHeight ?? 1.2);
  shape.growType = 'fixed'; shape.resize(width, options.height ?? size + 12);
  if (options.align) shape.align = options.align;
  if (options.spacing) shape.letterSpacing = String(options.spacing);
  paint(shape, color);
  return place(shape, parent, x, y);
}
function path(name, parent, x, y, data, color) {
  const shape = penpot.createPath();
  shape.name = name; shape.d = data; shape.strokes = []; paint(shape, color);
  return place(shape, parent, x, y);
}
function gradient(type, startX, startY, endX, endY, width, stops) {
  return { fillOpacity: 1, fillColorGradient: { type, startX, startY, endX, endY, width,
    stops: stops.map(([offset, color, opacity = 1]) => ({ offset, color, opacity })) } };
}
const child = (root, name) => root.children.find(shape => shape.name === name);
async function definition(main) {
  const record = penpot.library.local.createComponent([main]);
  await waitFor(() => record.mainInstance(), main.name);
  return record;
}
const instance = (record, parent, x, y) => place(record.instance(), parent, x, y);
async function variants(name, axis, values, draw) {
  const defs = [];
  for (const [index, value] of values.entries()) {
    const authored = await draw(value, index);
    const record = await definition(authored);
    record.name = `${name}/${value}`;
    defs.push(record);
  }
  const container = defs[0].mainInstance().combineAsVariants(defs.slice(1).map(record => record.mainInstance().id));
  const variant = await waitFor(() => container?.variants, name);
  container.name = name;
  variant.renameProperty(0, axis);
  await waitFor(() => variant.properties[0] === axis, name);
  defs.forEach((record, index) => record.setVariantProperty(0, values[index]));
  await waitFor(() => defs.every((record, index) => record.variantProps?.[axis] === values[index]), `${name} combinations`);
  return defs;
}

async function author(photos) {
  const page = penpot.currentPage;
  const previous = page.root.children.find(shape => shape.name === boardName);
  const resumeEditorial = previous && child(previous, 'Editorial introduction') && !child(previous, 'Feature heading');
  if (page.root.children.length && (!previous || previous.children.length && !resumeEditorial)) throw Error('Use a fresh page or an incomplete VERTEX authoring checkpoint.');
  penpot.flags.naturalChildOrdering = true;
  const pictures = {};
  for (const name of ['hero', 'ridge', 'basin']) pictures[name] = await penpot.uploadMediaData(`${name}.jpg`, photos[name], 'image/jpeg');
  const catalog = penpot.library.local.tokens;
  const createSet = name => previous ? catalog.sets.find(set => set.name === name) : catalog.addSet({ name });
  const createTheme = name => previous ? catalog.themes.find(theme => theme.name === name) : catalog.addTheme({ group: 'Appearance', name });
  const core = createSet('VERTEX/Foundation');
  const light = createSet('VERTEX/Light');
  const dark = createSet('VERTEX/Dark');
  const lightTheme = createTheme('Light');
  const darkTheme = createTheme('Dark');
  if (!previous) {
    for (const set of [core, light]) lightTheme.addSet(set);
    for (const set of [core, light, dark]) darkTheme.addSet(set);
    for (const [name, [a, b]] of Object.entries(palette)) {
      light.addToken({ name: `palette.${name}`, type: 'color', value: a });
      dark.addToken({ name: `palette.${name}`, type: 'color', value: b });
    }
  }
  if (!lightTheme.active) lightTheme.toggleActive();
  await waitFor(() => lightTheme.active, 'Light activation');
  const tokens = {};
  const makeToken = (name, value) => previous ? core.tokens.find(token => token.name === name) : core.addToken({ name, type: 'color', value });
  for (const name of Object.keys(palette)) tokens[name] = makeToken(`semantic.${name}`, `{palette.${name}}`);
  tokens.signal = makeToken('semantic.signal', '{semantic.accent}');
  async function bind(shape, token, property = 'fill') {
    if (shape.tokens?.[property] === tokens[token].name) return shape;
    tokens[token].applyToShapes([shape], [property]);
    await waitFor(() => shape.tokens?.[property] === tokens[token].name, `${shape.name} ${property}`);
    return shape;
  }
  const label = (name, content, parent, x, y, w, s, color, options) => bind(text(name, content, parent, x, y, w, s, color, options), color);
  const root = previous ?? box(boardName, null, 0, 0, 1200, 1056, 'canvas', 0, true);
  root.clipContent = true;
  await bind(root, 'canvas');

  const resumeVariants = (name, axis, values) => values.map(value => {
    const set = page.root.children.find(shape => shape.name === name && shape.isVariantContainer?.());
    return set?.variants.variantComponents().find(record => record.variantProps[axis] === value);
  });
  const actions = previous ? resumeVariants('Action', 'Tone', ['Primary', 'Secondary']) : await variants('Action', 'Tone', ['Primary', 'Secondary'], async (value, index) => {
    const primary = value === 'Primary';
    const main = box(`Action ${value}`, null, 1420 + index * 235, 25, 174, 42, primary ? 'accent' : 'surface', 8, true);
    await bind(main, primary ? 'signal' : 'surface');
    if (!primary) { main.strokes = [stroke(palette.line[0])]; await bind(main, 'line', 'strokeColor'); }
    await label('Action label', primary ? 'Explore platform' : 'View capabilities', main, 0, 10, 174, 15, primary ? 'onAccent' : 'ink', { align: 'center' });
    return main;
  });
  const badges = previous ? resumeVariants('Status Badge', 'Kind', ['Live', 'Verified']) : await variants('Status Badge', 'Kind', ['Live', 'Verified'], async (value, index) => {
    const main = box(`Badge ${value}`, null, 1420 + index * 145, 145, 88, 24, 'badge', 5, true);
    await bind(main, 'badge');
    await label('Status caption', value.toUpperCase(), main, 0, 3, 88, 12, 'ink', { align: 'center' });
    return main;
  });
  let nav = previous && penpot.library.local.components.find(record => record.name === 'Navigation');
  if (!nav) {
    const navigation = box('Navigation', null, 1450, 280, 323, 24, null, 0, true);
    await label('Platform link', 'Platform', navigation, 0, 0, 95, 15, 'ink');
    await label('Solutions link', 'Solutions', navigation, 113, 0, 100, 15, 'ink');
    await label('Pricing link', 'Pricing', navigation, 238, 0, 80, 15, 'ink');
    nav = await definition(navigation);
  }

  let features = previous && penpot.library.local.components.find(record => record.name === 'Feature Card');
  if (!features) {
    const feature = box('Feature Card', null, 1440, 408, 352, 198, 'surface', 14, true);
    feature.shadows = [shadow()];
    await bind(feature, 'surface');
    photo(box('Terrain image', feature, 17, 16, 318, 108, null, 9), pictures.ridge);
    instance(badges[0], feature, 25, 24);
    await label('Feature title', 'Parcel screening', feature, 17, 136, 318, 22, 'ink');
    await label('Feature detail', 'Compare terrain exposure in minutes.', feature, 18, 167, 316, 15, 'muted');
    features = await definition(feature);
  }
  if ([...actions, ...badges].some(record => !record)) throw Error('The existing variant definitions could not be recovered.');

  let plans = previous && penpot.library.local.components.find(record => record.name === 'Pricing Card');
  if (!plans) {
    const plan = page.root.children.find(shape => shape.name === 'Pricing Card') ?? box('Pricing Card', null, 1860, 408, 539, 150, 'surface', 14, true);
    plan.strokes = [stroke(palette.line[0])];
    await bind(plan, 'surface'); await bind(plan, 'line', 'strokeColor');
    if (!child(plan, 'Plan title')) await label('Plan title', 'Team', plan, 21, 15, 220, 24, 'ink');
    await label('Plan price', '$249 / month', plan, 21, 51, 280, 20, 'signal');
    await label('Plan detail', 'For teams monitoring regional portfolios.', plan, 21, 100, 300, 15, 'muted');
    instance(actions[1], plan, 344, 87);
    plans = await definition(plan);
  }

  if (!resumeEditorial) {
  const halo = box('Hero layered gradients', root, 622, 97, 530, 308, '#14253F', 18);
  halo.fills = [gradient('radial', .68, .46, .88, .89, .51, [[0, '#4587BF', .72], [1, '#4587BF', 0]]),
    gradient('linear', 0, 0, 1, .83, 1, [[0, '#253956'], [1, '#12223D']])];
  photo(box('Radar landscape', root, 642, 117, 490, 258, null, 13), pictures.hero);
  const atmosphere = box('Atmospheric blur', root, 633, 352, 141, 35, '#53BBAD', 14);
  atmosphere.blur = { value: 11, hidden: false }; atmosphere.opacity = .64;
  const glass = box('Glass caption', root, 658, 308, 454, 47, '#0A1B35', 11);
  glass.fills = [solid('#0A1B35', .73)]; glass.backgroundBlur = { value: 10, hidden: false }; glass.strokes = [stroke('#617E9C')];
  text('Telemetry caption', 'ELEVATION SCAN  /  SECTOR 07', root, 677, 320, 304, 15, '#E9F7FF', { spacing: .4 });
  const mask = box('Telemetry mask source', root, 1043, 317, 49, 27, '#FFFFFF', 7);
  const flood = box('Masked telemetry fill', root, 1033, 312, 72, 37, '#307765');
  const trace = path('Masked vector trace', root, 1040, 323, 'M0 10 L9 9 L16 2 L24 10 L32 4 L43 6 L54 0 L54 4 L43 10 L32 8 L24 14 L16 6 L9 13 L0 14 Z', '#ACF9E8');
  const masked = penpot.group([mask, flood, trace]);
  masked.name = 'Rounded telemetry mask'; masked.makeMask();

  await bind(path('VERTEX brand glyph', root, 49, 31, 'M0 0 L7 0 L15 16 L24 0 L31 0 L18 24 L12 24 Z', palette.accent[0]), 'signal');
  await label('Wordmark', 'VERTEX', root, 89, 24, 220, 27, 'ink', { spacing: 1.8 });
  instance(nav, root, 650, 32);
  instance(actions[1], root, 978, 21);
  await label('Hero eyebrow', 'THE GEOSPATIAL RISK PLATFORM', root, 49, 112, 530, 15, 'signal', { spacing: 1.22 });
  await label('Hero headline top', 'The terrain', root, 47, 146, 545, 58, 'ink');
  await label('Hero headline bottom', 'behind the risk.', root, 47, 211, 545, 58, 'ink');
  text('Editorial introduction', 'Bring terrain, climate data and risk models together.\nFrom the first scan to the investment decision.', root, 51, 289, 535, 18, '#54708A', { lineHeight: 1.25, height: 57 });
  }
  const intro = child(root, 'Editorial introduction');
  intro.verticalAlign = 'top';
  intro.getRange(0, 13).textDecoration = 'underline';
  instance(actions[0], root, 49, 363);
  instance(actions[1], root, 236, 363);

  await label('Feature eyebrow', '01  /  INTELLIGENCE', root, 49, 449, 330, 14, 'signal', { spacing: .8 });
  await label('Feature heading', 'Know the ground you stand on.', root, 46, 473, 670, 34, 'ink');
  await bind(path('Feature section vector', root, 1065, 466, 'M0 21 L15 20 L26 3 L36 18 L49 8 L72 0 L72 3 L49 11 L36 21 L26 7 L15 23 L0 24 Z', palette.accent[0]), 'signal');
  for (const [index, [title, detail, image]] of [
    ['Parcel screening', 'Compare terrain exposure in minutes.', 'ridge'],
    ['Watershed models', 'Trace downstream dependencies.', 'basin'],
    ['Portfolio monitoring', 'See shifts across every site.', 'ridge'],
  ].entries()) {
    const copy = instance(features, root, 48 + index * 376, 525);
    if (index) {
      child(copy, 'Feature title').characters = title;
      child(copy, 'Feature detail').characters = detail;
    }
    if (image === 'basin') {
      photo(child(copy, 'Terrain image'), pictures[image]);
      const badge = copy.children.find(shape => shape.isComponentHead());
      badge.switchVariant(0, 'Verified');
      await waitFor(() => copy.children.some(shape => shape.isComponentHead() && shape.component()?.id === badges[1].id), 'Verified nested badge');
    }
    if (index === 2) await bind(child(copy, 'Feature title'), 'signal');
  }

  await label('Pricing eyebrow', '02  /  PRICING', root, 49, 758, 330, 14, 'signal', { spacing: .8 });
  await label('Pricing heading', 'From field teams to global portfolios.', root, 46, 781, 745, 32, 'ink');
  instance(plans, root, 48, 832);
  const enterprise = instance(plans, root, 612, 832);
  child(enterprise, 'Plan title').characters = 'Enterprise';
  child(enterprise, 'Plan price').characters = 'Custom';
  child(enterprise, 'Plan detail').characters = 'For organizations managing risk at scale.';
  await bind(box('Footer divider', root, 48, 1004, 1104, 1, 'line'), 'line');
  await label('Footer note', 'VERTEX  /  TERRAIN INTELLIGENCE', root, 49, 1024, 330, 13, 'muted', { spacing: .5 });
  instance(nav, root, 829, 1022);
  await root.waitForLayoutUpdate();
  return root;
}

const walk = (shape, list = []) => { list.push(shape); for (const child of shape.children ?? []) walk(child, list); return list; };
penpot.ui.onMessage(async message => {
  try {
    if (!['Author VERTEX', 'Light', 'Dark'].includes(message?.action)) return;
    if (penpot.version !== '2.20.0' || penpot.currentPage?.id !== pageId) throw Error('Open the designated disposable Penpot 2.20.0 page.');
    const board = message.action === 'Author VERTEX' ? await author(message.photos) : penpot.currentPage.root.children.find(shape => shape.name === boardName);
    if (!board) throw Error('The VERTEX board is missing.');
    const catalog = penpot.library.local.tokens;
    const theme = catalog.themes.find(item => item.name === message.action);
    if (theme) {
      if (!theme.active) theme.toggleActive();
      const expected = palette.canvas[message.action === 'Dark' ? 1 : 0].toLowerCase();
      await waitFor(() => theme.active && board.fills[0]?.fillColor?.toLowerCase() === expected, 'theme propagation');
      await board.waitForLayoutUpdate();
    }
    penpot.selection = [board];
    const reference = theme ? { png: await board.export({ type: 'png', scale: 1 }), svg: await board.export({ type: 'svg', scale: 1 }) } : undefined;
    const shaped = walk(board);
    penpot.ui.sendMessage({ version: penpot.version, renderer: penpot.currentFile.features, board: boardName, boardId: board.id,
      canvas: board.fills[0]?.fillColor, themes: catalog.themes.map(t => ({ id: t.id, name: t.name, group: t.group, active: t.active, setIds: t.activeSets.map(set => set.id) })),
      sets: catalog.sets.map(set => ({ id: set.id, name: set.name, active: set.active,
        tokens: set.tokens.map(token => ({ id: token.id, name: token.name, type: token.type, value: token.value, resolved: token.resolvedValue })) })),
      bindings: shaped.filter(shape => Object.keys(shape.tokens ?? {}).length).map(shape => ({ id: shape.id, name: shape.name, tokens: shape.tokens })),
      components: shaped.filter(shape => shape.isComponentHead()).map(shape => { const def = shape.component();
        return { shape: shape.id, name: shape.name, definition: def?.id, library: def?.libraryId, variant: def?.variants?.id, axes: def?.variantProps }; }), reference });
  } catch (error) { penpot.ui.sendMessage({ error: String(error) }); }
});
