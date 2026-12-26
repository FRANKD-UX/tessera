/* global penpot */
const pageId = '__PAGE__';
const pages = ['home', 'destinations', 'detail', 'about'];
const roles = ['desktop', 'tablet', 'mobile'];
const nameOf = (name, role) => `MERIDIAN / ${name} / ${role}`;
const palette = { canvas: ['#F2F1E8', '#17201E'], surface: ['#FCFBF2', '#293532'], ink: ['#293831', '#EAF2E9'],
  muted: ['#58665D', '#BFCFC5'], accent: ['#386753', '#ABD6BF'], onAccent: ['#FAFFF8', '#1B3329'], edge: ['#D2D9CB', '#4B6158'] };
const sizes = { desktop: { width: 1280, pad: 44, hero: [1192, 316], card: [586, 154], gap: 22, title: 51 },
  tablet: { width: 768, pad: 24, hero: [720, 264], card: [350, 137], gap: 18, title: 43 },
  mobile: { width: 390, pad: 16, hero: [358, 176], card: [358, 131], gap: 16, title: 29 } };
penpot.ui.open('MERIDIAN synthetic fixture author', 'http://localhost:19046/author.html', { width: 500, height: 300 });

async function settled(read, label) {
  for (let i = 0; i < 95; i++) {
    const value = read();
    if (value) return value;
    await new Promise(resolve => setTimeout(resolve, 115));
  }
  throw Error(`Penpot did not settle: ${label}`);
}
const fill = color => [{ fillColor: color, fillOpacity: 1 }];
function frame(name, w, h, color) {
  const shape = penpot.createBoard(); shape.name = name; shape.resize(w, h); shape.fills = color ? fill(color) : []; return shape;
}
function rect(name, w, h, color) {
  const shape = penpot.createRectangle(); shape.name = name; shape.resize(w, h); if (color) shape.fills = fill(color); return shape;
}
function text(name, text, width, size, color, options = {}) {
  const shape = penpot.createText(text); if (!shape) throw Error(`Cannot create ${name}.`);
  shape.name = name; shape.fontId = 'sourcesanspro'; shape.fontSize = String(size); shape.lineHeight = '1.2';
  shape.resize(width, options.height ?? size + 9); shape.growType = options.grow ?? 'fixed'; shape.verticalAlign = 'top';
  if (options.spacing) shape.letterSpacing = String(options.spacing);
  if (options.align) shape.align = options.align;
  shape.fills = fill(color); return shape;
}
function flow(board, dir, gap = 0, pad, align = 'start') {
  const f = board.addFlexLayout(); f.dir = dir; f.alignItems = align;
  if (dir === 'row') f.columnGap = gap; else f.rowGap = gap;
  if (pad) { f.paddingType = 'multiple'; [f.topPadding, f.rightPadding, f.bottomPadding, f.leftPadding] = pad; }
  return f;
}
async function append(f, shape, width = 'fix', height = 'fix', cell) {
  if (cell) f.appendChild(shape, ...cell); else f.appendChild(shape);
  const props = await settled(() => shape.layoutChild, shape.name); props.horizontalSizing = width; props.verticalSizing = height;
  return shape;
}
const picture = (shape, data) => { shape.fills = [{ fillImage: data, fillOpacity: 1 }]; };
const child = (board, name) => board.children.find(shape => shape.name === name);
function tracks(grid, axis, specification) {
  const suffix = axis === 'rows' ? 'Row' : 'Column';
  for (let i = grid[axis].length - 1; i >= specification.length; i--) grid[`remove${suffix}`](i);
  for (const [i, settings] of specification.entries()) {
    if (i < grid[axis].length) grid[`set${suffix}`](i, ...settings);
    else grid[`add${suffix}`](...settings);
  }
}
async function definition(shape) {
  const info = penpot.library.local.createComponent([shape]);
  await settled(() => info.mainInstance(), shape.name);
  return info;
}
async function variants(name, axis, values, draw) {
  const defs = [];
  for (const [i, value] of values.entries()) {
    const info = await definition(await draw(value, i)); info.name = `${name}/${value}`; defs.push(info);
  }
  const holder = defs[0].mainInstance().combineAsVariants(defs.slice(1).map(info => info.mainInstance().id));
  const family = await settled(() => holder?.variants, name); holder.name = name;
  family.renameProperty(0, axis); await settled(() => family.properties[0] === axis, axis);
  defs.forEach((info, index) => info.setVariantProperty(0, values[index]));
  await settled(() => defs.every((item, index) => item.variantProps?.[axis] === values[index]), `${name} variants`);
  return defs;
}

function interactions(shape) {
  return (shape.interactions ?? []).map(link => ({ trigger: link.trigger, delay: link.delay, kind: link.action.type,
    destination: link.action.destination?.id, url: link.action.url, animation: link.action.animation?.type }));
}
async function probe() {
  const originPage = penpot.currentPage;
  let first = originPage.root.children.find(shape => shape.name === 'Probe: start');
  let second = originPage.root.children.find(shape => shape.name === 'Probe: target');
  let copy;
  if (!first) {
    first = frame('Probe: start', 280, 120, '#EDEFE9'); first.x = 7000; first.y = 10;
    second = frame('Probe: target', 280, 120, '#DCE5DC'); second.x = 7320; second.y = 10;
    const label = text('Probe: action', 'Probe action', 120, 14, '#334838'); first.appendChild(label);
    const record = await definition(label);
    copy = record.instance(); first.appendChild(copy);
    copy.addInteraction('click', { type: 'navigate-to', destination: second });
    label.addInteraction('click', { type: 'open-url', url: 'https://example.com/' });
    second.addInteraction('click', { type: 'previous-screen' });
  } else copy = first.children.find(shape => interactions(shape).some(item => item.kind === 'navigate-to'));
  let tapRejected = false;
  try { copy.addInteraction('tap', { type: 'navigate-to', destination: second }); } catch { tapRejected = true; }
  const flow = await settled(() => originPage.flows.find(item => item.startingBoard?.id === first.id), 'automatically created navigation flow');
  const external = snapshot(first).flatMap(layer => layer.interactions).filter(item => item.kind === 'open-url');
  const another = penpot.createPage(); another.name = 'MERIDIAN cross-page API probe';
  // Use an actual board on another page through the public context API.
  await penpot.openPage(another);
  const remote = frame('Other page destination', 240, 90, '#ECEDE9');
  await penpot.openPage(originPage);
  let crossPageRejected = false;
  try { copy.addInteraction('click', { type: 'navigate-to', destination: remote }); } catch { crossPageRejected = true; }
  return { tapRejected, crossPageRejected, originPage: originPage.id, otherPage: another.id, otherBoard: remote.id,
    instance: { id: copy.id, identity: copy.component()?.id, interactions: interactions(copy) },
    external, previous: interactions(second), flow: { id: flow.id, startingBoard: flow.startingBoard?.id } };
}

async function author(photos) {
  if (penpot.currentPage.root.children.some(shape => !shape.name.startsWith('Probe:'))) throw Error('Use the designated synthetic page with no MERIDIAN boards.');
  penpot.flags.naturalChildOrdering = true;
  const media = {};
  for (const [key, bytes] of Object.entries(photos)) media[key] = await penpot.uploadMediaData(`${key}.jpg`, bytes, 'image/jpeg');
  const catalog = penpot.library.local.tokens;
  const base = catalog.addSet({ name: 'MERIDIAN/Foundation' });
  const light = catalog.addSet({ name: 'MERIDIAN/Light' });
  const dark = catalog.addSet({ name: 'MERIDIAN/Dark' });
  const lightTheme = catalog.addTheme({ group: 'Appearance', name: 'Light' });
  const darkTheme = catalog.addTheme({ group: 'Appearance', name: 'Dark' });
  for (const set of [base, light]) lightTheme.addSet(set);
  for (const set of [base, light, dark]) darkTheme.addSet(set);
  for (const [name, [a, b]] of Object.entries(palette)) {
    light.addToken({ name: `palette.${name}`, type: 'color', value: a });
    dark.addToken({ name: `palette.${name}`, type: 'color', value: b });
  }
  lightTheme.toggleActive(); await settled(() => lightTheme.active, 'Light');
  const tokens = Object.fromEntries(Object.keys(palette).map(name => [name, base.addToken({ name: `semantic.${name}`, type: 'color', value: `{palette.${name}}` })]));
  tokens.action = base.addToken({ name: 'semantic.action', type: 'color', value: '{semantic.accent}' });
  const bind = async (shape, key) => {
    tokens[key].applyToShapes([shape], ['fill']);
    await settled(() => shape.tokens?.fill === tokens[key].name, shape.name);
    return shape;
  };
  const label = (name, value, width, size, key, opts) => bind(text(name, value, width, size, palette[key][0], opts), key);
  const actions = await variants('Travel Action', 'Tone', ['Solid', 'Quiet'], async (tone, index) => {
    const shape = frame(`Action ${tone}`, 157, 34, palette[index ? 'surface' : 'accent'][0]);
    shape.x = 4000 + index * 180; shape.y = 5140; shape.borderRadius = 6;
    await bind(shape, index ? 'surface' : 'action');
    const row = flow(shape, 'row', 0, undefined, 'center'); row.justifyContent = 'center';
    await append(row, await label('Action label', index ? 'Previous page' : 'Explore destinations', 157, 14, index ? 'accent' : 'onAccent', { align: 'center', height: 20 }));
    return shape;
  });
  const nav = frame('Travel Navigation', 173, 23);
  nav.x = 4000; nav.y = 5220;
  const navRow = flow(nav, 'row', 8, undefined, 'center');
  for (const [name, w] of [['Home', 38], ['Destinations', 75], ['About', 44]]) await append(navRow, await label(`Nav ${name}`, name, w, 14, 'ink', { height: 20 }));
  const navigation = await definition(nav);
  const card = frame('Destination Card', 586, 223, palette.surface[0]); card.x = 4000; card.y = 5300; card.borderRadius = 12;
  card.shadows = [{ style: 'drop-shadow', offsetX: 0, offsetY: 4, blur: 10, spread: 0, color: { color: '#223E32', opacity: .17 } }];
  await bind(card, 'surface');
  const cardStack = flow(card, 'column', 5);
  const shot = rect('Card photograph', 586, 154); picture(shot, media['card-desktop']);
  await append(cardStack, shot, 'fill');
  const meta = await append(cardStack, frame('Card metadata', 586, 59), 'fill');
  const metaStack = flow(meta, 'column', 1, [3, 12, 3, 12]);
  await append(metaStack, await label('Card title', 'Alpine House', 205, 21, 'ink', { height: 27 }));
  await append(metaStack, await label('Card description', 'RIDGE RETREAT  /  FIELD NOTES 01', 268, 12, 'muted', { height: 17, spacing: .3 }));
  const cardDef = await definition(card);
  const boards = {};
  for (const [pIndex, name] of pages.entries()) {
    boards[name] = {};
    for (const [rIndex, role] of roles.entries()) {
      const size = sizes[role];
      const width = size.width - 2 * size.pad;
      const root = frame(nameOf(name, role), size.width, 790, palette.canvas[0]);
      root.x = [0, 1470, 2370][rIndex]; root.y = pIndex * 1300; root.clipContent = true;
      await bind(root, 'canvas');
      const stack = flow(root, 'column', size.gap, [15, size.pad, 22, size.pad]);
      const header = await append(stack, frame('Site header', width, 38), 'fill');
      const headerRow = flow(header, 'row', 6, undefined, 'center'); headerRow.justifyContent = 'space-between';
      await append(headerRow, await label('Wordmark', 'MERIDIAN', 105, 21, 'ink', { height: 28, spacing: .65 }));
      const nav = await append(headerRow, navigation.instance());
      const opening = await append(stack, frame('Editorial opening', width, 112), 'fill', 'auto');
      const intro = flow(opening, 'column', 2);
      const story = {
        home: ['THE TRAVEL ATELIER', 'Stay closer to the land.', 'Intimate stays in extraordinary landscapes.'],
        destinations: ['FIELD GUIDE / 01', 'Places to stay.', 'A collection of quiet mountain and lakeside stays.'],
        detail: ['FIELD GUIDES / ALPINE HOUSE', 'Alpine House', 'A small retreat framed by ridges and open sky.'],
        about: ['THE MERIDIAN PRACTICE', 'Travel, considered.', 'We collect places with a distinct sense of belonging.'],
      }[name];
      await append(intro, await label('Eyebrow', story[0], 260, 12, 'accent', { height: 17, spacing: .8 }));
      await append(intro, await label('Page title', story[1], role === 'mobile' ? 281 : 620, size.title, 'ink', { height: size.title + 12 }));
      const deck = text('Editorial copy', `${story[2]}\nMade for the slow minutes between destinations.`, width, 15, '#6F8A7C', { grow: 'auto-height' });
      await append(intro, deck, 'fill', 'auto');
      const photograph = rect('Hero photograph', ...size.hero); picture(photograph, media[`${name}-${role}`]); photograph.borderRadius = 10;
      await append(stack, photograph, 'fill');
      const band = rect('Compass gradient', width, 3);
      band.fills = [{ fillOpacity: 1, fillColorGradient: { type: 'linear', startX: 0, startY: 0, endX: 1, endY: 0, width: 1,
        stops: [{ color: '#3E7662', offset: 0, opacity: 1 }, { color: '#C4A666', offset: 1, opacity: 1 }] } }];
      await append(stack, band, 'fill');
      let call, destinationCard, external, unsupported, missing;
      if (name === 'destinations') {
        await append(stack, await label('Collection heading', 'The collection', 249, 24, 'ink', { height: 31 }));
        const gridFrame = await append(stack, frame('Destination grid', width, role === 'mobile' ? 422 : size.card[1] + 70), 'fill');
        const grid = gridFrame.addGridLayout(); grid.dir = 'row'; grid.columnGap = 20; grid.rowGap = 20;
        const across = role === 'mobile' ? 1 : 2;
        tracks(grid, 'columns', Array.from({ length: across }, () => ['flex', 1]));
        tracks(grid, 'rows', Array.from({ length: 2 / across }, () => ['fixed', size.card[1] + 70]));
        for (let i = 0; i < 2; i++) {
          const copy = cardDef.instance();
          await append(grid, copy, 'fill', 'fill', [Math.floor(i / across) + 1, i % across + 1]);
          const photo = child(copy, 'Card photograph'); photo.resize(...size.card); photo.layoutChild.horizontalSizing = 'fill'; picture(photo, media[`card-${role}`]);
          if (i === 0) destinationCard = copy;
          else { const captions = child(copy, 'Card metadata'); child(captions, 'Card title').characters = 'Lake House'; child(captions, 'Card description').characters = 'LAKESIDE STAY  /  FIELD NOTES 02'; }
        }
      } else {
        call = actions[name === 'detail' ? 1 : 0].instance(); await append(stack, call);
        if (name === 'about') child(call, 'Action label').characters = 'Return to Meridian';
      }
      if (name === 'about') {
        external = await append(stack, await label('Partner journal', 'Partner journal', 184, 14, 'accent'));
        missing = await append(stack, await label('Archive preview', 'Archive preview', 184, 13, 'muted'));
        unsupported = await append(stack, await label('Press notes', 'Press notes', 184, 13, 'muted'));
      }
      await append(stack, await label('Footer', 'MERIDIAN   /   INDEPENDENT STAYS', 255, 12, 'muted', { height: 18, spacing: .48 }));
      stack.verticalSizing = 'auto';
      boards[name][role] = { root, nav, call, destinationCard, external, unsupported, missing };
    }
  }
  const archive = frame('Unselected partner archive', 310, 90, '#CBDDD0'); archive.x = 6040; archive.y = 40;
  for (const name of pages) for (const role of roles) {
    const { root, nav, call, destinationCard, external, unsupported, missing } = boards[name][role];
    const target = route => boards[route][role].root;
    for (const [label, route] of [['Home', 'home'], ['Destinations', 'destinations'], ['About', 'about']]) {
      if (name !== route) child(nav, `Nav ${label}`).addInteraction('click', { type: 'navigate-to', destination: target(route) });
    }
    if (name === 'home') call.addInteraction('click', { type: 'navigate-to', destination: target('destinations') });
    if (name === 'detail') call.addInteraction('click', { type: 'previous-screen' });
    if (name === 'about') {
      call.addInteraction('click', { type: 'navigate-to', destination: target('home') });
      external.addInteraction('click', { type: 'open-url', url: 'https://example.com/' });
      missing.addInteraction('click', { type: 'navigate-to', destination: archive });
      unsupported.addInteraction('mouse-enter', { type: 'navigate-to', destination: target('home') });
    }
    if (destinationCard) destinationCard.addInteraction('click', { type: 'navigate-to', destination: target('detail') });
    await root.waitForLayoutUpdate();
  }
}

function snapshot(shape, layers = []) {
  const def = shape.isComponentHead() ? shape.component() : undefined;
  layers.push({ id: shape.id, name: shape.name, type: shape.type, bounds: shape.bounds, visible: shape.visible, interactions: interactions(shape),
    component: def && { id: def.id, library: def.libraryId, props: def.variantProps } });
  for (const child of shape.children ?? []) snapshot(child, layers);
  return layers;
}

penpot.ui.onMessage(async ({ action, photos }) => {
  try {
    if (penpot.version !== '2.20.0' || penpot.currentPage?.id !== pageId) throw Error('Open the designated disposable Penpot 2.20.0 page.');
    if (action === 'Probe') {
      const observed = await probe();
      penpot.ui.sendMessage({ version: penpot.version, probe: observed }); return;
    }
    if (action === 'Author') await author(photos);
    const boards = Object.fromEntries(pages.map(name => [name, Object.fromEntries(roles.map(role => [role,
      penpot.currentPage.root.children.find(shape => shape.name === nameOf(name, role))]))]));
    if (Object.values(boards).some(set => Object.values(set).some(board => !board))) throw Error('Not all twelve MERIDIAN viewport boards exist.');
    const [requested, scheme] = action.split(' ');
    const theme = scheme === 'Dark' ? 'Dark' : 'Light';
    const catalog = penpot.library.local.tokens;
    const active = catalog.themes.find(t => t.name === theme);
    if (!active.active) active.toggleActive();
    const all = Object.values(boards).flatMap(set => Object.values(set));
    await settled(() => active.active && all.every(board => board.fills[0]?.fillColor?.toLowerCase() === palette.canvas[theme === 'Dark' ? 1 : 0].toLowerCase()), theme);
    for (const board of all) await board.waitForLayoutUpdate();
    penpot.selection = all;
    const references = {};
    if (boards[requested]) for (const role of roles) {
      const board = boards[requested][role];
      references[role] = { png: await board.export({ type: 'png', scale: 1 }), svg: await board.export({ type: 'svg', scale: 1 }) };
    }
    penpot.ui.sendMessage({ version: penpot.version, theme, requested, renderer: penpot.currentFile.features,
      flows: penpot.currentPage.flows.map(item => ({ id: item.id, name: item.name, startingBoard: item.startingBoard?.id })),
      boards: Object.fromEntries(Object.entries(boards).filter(([name]) => !boards[requested] || requested === name).map(([name, set]) => [name,
        Object.fromEntries(Object.entries(set).map(([role, board]) => [role, { id: board.id, bounds: board.bounds, layers: snapshot(board) }]))])), references });
  } catch (error) { penpot.ui.sendMessage({ error: String(error) }); }
});
