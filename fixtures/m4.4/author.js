/* global penpot */
const pageId = '__PAGE__';
const roles = ['desktop', 'tablet', 'mobile'];
const pages = ['home', 'detail'];
const overlays = ['menu', 'preview', 'information', 'size', 'categories', 'bag'];
const nameOf = (name, role) => `VELORA / ${name}${role ? ` / ${role}` : ''}`;
const palette = {
  canvas: ['#F0E9DF', '#251D24'], ink: ['#331F2B', '#FBF0E7'], muted: ['#68545F', '#D6BFC8'],
  wine: ['#71324A', '#E7ADBC'], onWine: ['#FFF5EC', '#361E2A'], surface: ['#F8F0E4', '#3D2935'], line: ['#BAABA5', '#836B79'],
};
const view = {
  desktop: { w: 1280, pad: 42, media: [594, 355], card: [584, 190], gap: 22, title: 54 },
  tablet: { w: 768, pad: 24, media: [360, 294], card: [352, 155], gap: 16, title: 37 },
  mobile: { w: 390, pad: 16, media: [358, 238], card: [358, 167], gap: 15, title: 35 },
};

penpot.ui.open('VELORA synthetic storefront author', 'http://localhost:19054/author.html', { width: 492, height: 260 });
const fill = color => [{ fillColor: color, fillOpacity: 1 }];
async function settled(get, label) {
  for (let i = 0; i < 100; i++) {
    const value = get();
    if (value) return value;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw Error(`Penpot did not settle: ${label}`);
}
function frame(label, width, height) {
  const shape = penpot.createBoard(); shape.name = label; shape.resize(width, height); shape.fills = []; return shape;
}
function flow(board, dir, gap, padding, align) {
  const layout = board.addFlexLayout(); layout.dir = dir;
  if (dir === 'row') layout.columnGap = gap; else layout.rowGap = gap;
  if (align) layout.alignItems = align;
  if (padding) {
    layout.paddingType = 'multiple';
    [layout.topPadding, layout.rightPadding, layout.bottomPadding, layout.leftPadding] = padding;
  }
  return layout;
}
async function append(layout, shape, width = 'fix', height = 'fix') {
  layout.appendChild(shape);
  const item = await settled(() => shape.layoutChild, shape.name);
  item.horizontalSizing = width; item.verticalSizing = height;
  return shape;
}
function image(label, [w, h], media) {
  const photo = penpot.createRectangle(); photo.name = label; photo.resize(w, h);
  photo.fills = [{ fillImage: media, fillOpacity: 1 }]; return photo;
}
const child = (shape, name) => shape.children.find(layer => layer.name === name);
const byName = name => penpot.currentPage.root.children.find(shape => shape.name === name);

async function author(photos) {
  if (byName(nameOf('home', 'mobile'))) throw Error('VELORA is already authored.');
  penpot.flags.naturalChildOrdering = true;
  const media = {};
  for (const [key, bytes] of Object.entries(photos)) media[key] = await penpot.uploadMediaData(`${key}.jpg`, bytes, 'image/jpeg');
  const catalog = penpot.library.local.tokens;
  const foundation = catalog.addSet({ name: 'VELORA/Foundation' });
  const light = catalog.addSet({ name: 'VELORA/Light' });
  const dark = catalog.addSet({ name: 'VELORA/Dark' });
  const lightTheme = catalog.addTheme({ name: 'Light', group: 'Appearance' });
  const darkTheme = catalog.addTheme({ name: 'Dark', group: 'Appearance' });
  for (const set of [foundation, light]) lightTheme.addSet(set);
  for (const set of [foundation, light, dark]) darkTheme.addSet(set);
  for (const [name, [a, b]] of Object.entries(palette)) {
    light.addToken({ name: `palette.${name}`, type: 'color', value: a });
    dark.addToken({ name: `palette.${name}`, type: 'color', value: b });
  }
  lightTheme.toggleActive(); await settled(() => lightTheme.active, 'Light theme');
  const tokens = Object.fromEntries(Object.keys(palette).map(name => [name, foundation.addToken({ name: `surface.${name}`, type: 'color', value: `{palette.${name}}` })]));
  const bind = async (shape, key) => {
    shape.fills = fill(palette[key][0]); tokens[key].applyToShapes([shape], ['fill']);
    await settled(() => shape.tokens?.fill === tokens[key].name, shape.name); return shape;
  };
  async function text(label, copy, width, size, key = 'ink', options = {}) {
    const shape = penpot.createText(copy); shape.name = label;
    shape.fontId = 'sourcesanspro'; shape.fontSize = String(size); shape.lineHeight = '1.2';
    shape.resize(width, options.height ?? size + 8); shape.growType = options.grow ?? 'fixed';
    shape.verticalAlign = 'top';
    if (options.spacing) shape.letterSpacing = String(options.spacing);
    if (options.align) shape.align = options.align;
    return bind(shape, key);
  }
  const open = (source, destination, options = {}, trigger = 'click') => source.addInteraction(trigger, {
    type: 'open-overlay', destination, position: 'center', addBackgroundOverlay: false, closeWhenClickOutside: false, ...options,
  });
  const close = (source, destination, trigger = 'click') => source.addInteraction(trigger, { type: 'close-overlay', destination });
  const go = (source, destination) => source.addInteraction('click', { type: 'navigate-to', destination });
  const panes = {};
  const paneContent = {
    menu: ['The collection', 'Home', 'Shop the look'], preview: ['Product image'], information: ['Material and care', 'Structured twill with a soft lining.', 'Dry clean only.'],
    size: ['Size guide', 'XS    82–86 cm', 'S      86–90 cm', 'M     90–96 cm', 'L      96–102 cm'],
    categories: ['Shop by category', 'Outerwear', 'Evening', 'Accessories'], bag: ['Shopping bag', 'The Atelier Jacket', 'One piece reserved for preview.'],
  };
  for (const [index, kind] of overlays.entries()) {
    const pane = await bind(frame(nameOf(kind), 284, 135), 'surface'); pane.x = 3250 + (index % 3) * 325; pane.y = 50 + Math.floor(index / 3) * 480;
    const layout = flow(pane, 'column', 5, [12, 14, 12, 14]);
    const [title, ...lines] = paneContent[kind];
    await append(layout, await text('Overlay heading', title, 240, 26));
    if (kind === 'preview') await append(layout, image('Expanded jacket photograph', [256, 240], media.preview));
    const controls = [];
    for (const line of lines) controls.push(await append(layout, await text(line, line, 248, 15, 'muted')));
    const nested = kind === 'preview' ? await append(layout, await text('Open size guide', 'View size guide', 160, 17, 'wine')) : undefined;
    const exit = await append(layout, await text('Close overlay', `Close ${kind === 'size' ? 'size guide' : kind === 'preview' ? 'image' : kind}`, 190, 16, 'wine'));
    close(exit);
    layout.verticalSizing = 'auto';
    panes[kind] = { pane, nested, controls };
  }
  open(panes.preview.nested, panes.size.pane, { addBackgroundOverlay: true });
  const archive = frame('Unselected wholesale sheet', 240, 120); archive.x = 4520; archive.y = 200;
  const card = await bind(frame('Editorial Product Card', 584, 246), 'surface'); card.x = 3600; card.y = 1200;
  const cardStack = flow(card, 'column', 6);
  await append(cardStack, image('Product photograph', view.desktop.card, media['card-desktop']), 'fill');
  await append(cardStack, await text('Product name', 'The Atelier Jacket', 240, 21));
  await append(cardStack, await text('Product note', 'TAILORED SERIES   /   01', 230, 12, 'muted', { spacing: .6 }));
  cardStack.verticalSizing = 'auto';
  const cardDefinition = penpot.library.local.createComponent([card]);
  await settled(() => cardDefinition.mainInstance(), 'Card definition');
  const roots = {};
  for (const [pageIndex, page] of pages.entries()) for (const [roleIndex, role] of roles.entries()) {
    const s = view[role]; const inner = s.w - 2 * s.pad; const mobile = role === 'mobile';
    const root = await bind(frame(nameOf(page, role), s.w, 800), 'canvas');
    root.x = [0, 1440, 2290][roleIndex]; root.y = pageIndex * 1750; root.clipContent = true;
    const body = flow(root, 'column', s.gap, [17, s.pad, 22, s.pad]);
    const header = await append(body, frame('Boutique header', inner, 34), 'fill');
    const row = flow(header, 'row', 4, undefined, 'center'); row.justifyContent = 'space-between';
    const brand = await append(row, await text('Wordmark', 'VELORA', 109, 23, 'ink', { spacing: 1.7 }));
    const category = await append(row, await text('Category control', mobile ? 'Menu' : 'Categories', mobile ? 52 : 94, 15, 'ink'));
    const bag = await append(row, await text('Bag control', 'Bag (1)', 52, 15));
    const divider = penpot.createRectangle(); divider.name = 'Editorial rule'; divider.resize(inner, 2);
    divider.fills = [{ fillOpacity: 1, fillColorGradient: { type: 'linear', startX: 0, startY: 0, endX: 1, endY: 0, width: 1,
      stops: [{ color: '#71324A', opacity: 1, offset: 0 }, { color: '#B99A83', opacity: 1, offset: 1 }] } }];
    await append(body, divider, 'fill');
    const story = await append(body, frame('Editorial lead', inner, 300), 'fill', 'auto');
    const lead = flow(story, mobile ? 'column' : 'row', s.gap, undefined, 'start');
    const photo = await append(lead, image('Editorial photograph', s.media, media[`${page === 'home' ? 'hero' : 'detail'}-${role}`]), 'fill');
    const copy = await append(lead, frame('Lead copy', mobile ? inner : inner - s.media[0] - s.gap, 245), mobile ? 'fill' : 'fix', 'auto');
    const editorial = flow(copy, 'column', 5);
    await append(editorial, await text('Edition label', page === 'home' ? 'ATELIER SERIES  /  ISSUE 01' : 'ATELIER SERIES  /  OUTERWEAR', 220, 12, 'wine', { spacing: .8 }));
    await append(editorial, await text('Headline', page === 'home' ? 'After Hours' : 'Atelier Jacket', 288, s.title, 'ink', { height: s.title + 12 }));
    const description = page === 'home' ? 'Sharp lines, softer light.\nA collection for the hours between.' : 'A defined shoulder and a quiet finish.\nThe evening layer, reconsidered.';
    await append(editorial, await text('Editorial description', description, 278, 17, 'muted', { grow: 'auto-height' }), 'fix', 'auto');
    const primary = await append(editorial, await text('Primary action', page === 'home' ? 'Discover the collection' : 'Enlarge product image', 223, 17, 'wine'));
    const size = page === 'detail' ? await append(editorial, await text('Size guide control', 'Size guide', 138, 16, 'wine')) : undefined;
    const info = page === 'detail' ? await append(body, await text('Product information control', 'Material and care', 184, 17, 'wine')) : undefined;
    const cards = [];
    if (page === 'home') {
      await append(body, await text('Editorial collection', 'Selected pieces', 245, 26));
      const strip = await append(body, frame('Collection cards', inner, 300), 'fill', 'auto');
      const list = flow(strip, mobile ? 'column' : 'row', mobile ? 14 : inner - 2 * s.card[0]);
      for (const [index, key] of ['card', 'alternate'].entries()) {
        const instance = await append(list, cardDefinition.instance(), 'fill', 'auto');
        const image = child(instance, 'Product photograph'); image.resize(...s.card);
        image.fills = [{ fillImage: media[`${key}-${role}`], fillOpacity: 1 }]; image.layoutChild.horizontalSizing = 'fill';
        if (index === 1) { child(instance, 'Product name').characters = 'The Dusk Coat'; child(instance, 'Product note').characters = 'TAILORED SERIES   /   02'; }
        cards.push(instance);
      }
    }
    const unavailable = await append(body, await text('Archive action', 'Archive lookbook', 156, 13, 'muted'));
    open(unavailable, archive);
    const ambiguous = await append(body, await text('Showroom action', 'Showroom notes', 148, 13, 'muted'));
    open(ambiguous, panes.bag.pane); open(ambiguous, panes.size.pane);
    await append(body, await text('Storefront footer', 'VELORA   /   ATELIER COLLECTION', 235, 12, 'muted', { spacing: .5 }));
    body.verticalSizing = 'auto';
    roots[`${page}-${role}`] = { root, brand, category, bag, photo, primary, size, info, cards };
  }
  for (const role of roles) for (const page of pages) {
    const r = roots[`${page}-${role}`];
    if (page !== 'home') go(r.brand, roots[`home-${role}`].root);
    if (role === 'mobile') open(r.category, panes.menu.pane, { position: 'top-left', addBackgroundOverlay: true, closeWhenClickOutside: true });
    else {
      open(r.category, panes.categories.pane, { position: 'top-left' });
      open(r.category, panes.categories.pane, { position: 'top-left' }, 'mouse-enter');
      close(r.category, panes.categories.pane, 'mouse-leave');
    }
    r.bag.addInteraction('click', { type: 'toggle-overlay', destination: panes.bag.pane, position: 'top-right', addBackgroundOverlay: false, closeWhenClickOutside: false });
    if (page === 'home') {
      go(r.primary, roots[`detail-${role}`].root);
      go(r.cards[0], roots[`detail-${role}`].root);
    } else {
      open(r.primary, panes.preview.pane, { addBackgroundOverlay: true, closeWhenClickOutside: true });
      open(r.size, panes.size.pane, { addBackgroundOverlay: true });
      r.info.addInteraction('click', { type: 'toggle-overlay', destination: panes.information.pane, position: 'manual',
        manualPositionLocation: { x: 24, y: role === 'mobile' ? 137 : 155 }, closeWhenClickOutside: true, addBackgroundOverlay: false });
    }
    await r.root.waitForLayoutUpdate();
  }
  go(panes.menu.controls[0], roots['home-mobile'].root);
  go(panes.menu.controls[1], roots['detail-mobile'].root);
}

function snapshot(shape, layers = []) {
  const component = shape.isComponentHead() ? shape.component() : undefined;
  layers.push({ id: shape.id, name: shape.name, bounds: shape.bounds, visible: shape.visible, component: component?.id,
    actions: (shape.interactions ?? []).map(({ trigger, action }) => ({ trigger, type: action.type, destination: action.destination?.id,
      position: action.position, manual: action.manualPositionLocation, dim: action.addBackgroundOverlay, outside: action.closeWhenClickOutside })) });
  for (const layer of shape.children ?? []) snapshot(layer, layers);
  return layers;
}

penpot.ui.onMessage(async ({ action, photos }) => {
  try {
    if (penpot.version !== '2.20.0') throw Error('Use the qualified Penpot 2.20.0 version.');
    await settled(() => penpot.currentPage?.id === pageId, 'the designated synthetic source page');
    if (action === 'Read probe copy') {
      const copy = byName('Probe: source').children.find(shape => shape.isComponentCopyInstance());
      penpot.ui.sendMessage({ version: penpot.version, copy: snapshot(copy) }); return;
    }
    if (action === 'Author') await author(photos);
    const keys = [...pages.flatMap(page => roles.map(role => `${page}-${role}`)), ...overlays];
    const boards = Object.fromEntries(keys.map(key => [key, byName(nameOf(...key.split('-')))]));
    if (Object.values(boards).some(board => !board)) throw Error('One or more VELORA boards are missing.');
    if (action === 'Align categories') {
      for (const page of pages) for (const role of ['desktop', 'tablet']) {
        const root = boards[`${page}-${role}`];
        const source = child(child(root, 'Boutique header'), 'Category control');
        for (const interaction of source.interactions) {
          if (interaction.action.type === 'open-overlay' && interaction.action.position !== 'top-left') {
            interaction.action = { type: 'open-overlay', destination: boards.categories, position: 'top-left',
              addBackgroundOverlay: false, closeWhenClickOutside: false };
          }
        }
        const profile = view[role];
        const innerWidth = profile.w - 2 * profile.pad;
        const lead = child(root, 'Editorial lead');
        const copy = child(lead, 'Lead copy');
        const width = innerWidth - profile.media[0] - profile.gap;
        if (Math.abs(copy.width - width) > 0.1) {
          copy.resize(width, copy.height);
          copy.layoutChild.verticalSizing = 'auto';
        }
        if (page === 'home') child(root, 'Collection cards').flex.columnGap = innerWidth - 2 * profile.card[0];
        await settled(() => Math.abs(child(lead, 'Editorial photograph').width - profile.media[0]) < 0.1, 'editorial photograph geometry');
      }
    }
    const theme = action === 'Dark' ? 'Dark' : 'Light';
    const active = penpot.library.local.tokens.themes.find(item => item.name === theme);
    if (!active.active) active.toggleActive();
    const index = theme === 'Dark' ? 1 : 0;
    await settled(() => active.active && Object.entries(boards).every(([key, board]) =>
      board.fills[0]?.fillColor?.toLowerCase() === palette[key.includes('-') ? 'canvas' : 'surface'][index].toLowerCase()), theme);
    const references = {};
    for (const [key, board] of Object.entries(boards)) {
      if (action === 'Light' || action === 'Dark') references[key] = await board.export({ type: 'png', scale: 1 });
    }
    penpot.selection = Object.values(boards);
    penpot.ui.sendMessage({ version: penpot.version, renderer: penpot.currentFile.features, theme,
      boards: Object.fromEntries(Object.entries(boards).map(([key, board]) => [key, { id: board.id, bounds: board.bounds, layers: snapshot(board) }])), references });
  } catch (error) { penpot.ui.sendMessage({ error: String(error) }); }
});
