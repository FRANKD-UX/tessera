/* global penpot */
const pageId = '__PAGE__';
const boardName = 'FORMA — Objects for living';
penpot.ui.open('FORMA synthetic fixture author', 'http://localhost:19020/author.html', { width: 430, height: 270 });

async function waitFor(ready, description) {
  for (let attempt = 0; attempt < 70; attempt++) {
    const result = ready();
    if (result) return result;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error(`Penpot did not settle: ${description}`);
}
const solid = (fillColor, fillOpacity = 1) => ({ fillColor, fillOpacity });
const stroke = (strokeColor, strokeOpacity = 1) => ({ strokeColor, strokeOpacity, strokeWidth: 1, strokeAlignment: 'inner', strokeStyle: 'solid' });
const colors = { ink: '#242920', muted: '#514F45', paper: '#F6F2E9', cream: '#FFFCF5', line: '#D6CFC1', accent: '#3F5744' };

function place(shape, parent, x, y) {
  parent.appendChild(shape); shape.parentX = x; shape.parentY = y;
  return shape;
}
function frame(name, parent, x, y, width, height, fill = null) {
  const shape = penpot.createBoard();
  shape.name = name; shape.resize(width, height);
  shape.fills = fill ? [solid(fill)] : [];
  if (parent) place(shape, parent, x, y);
  else { shape.x = x; shape.y = y; }
  return shape;
}
function rect(name, parent, x, y, width, height, color, radius = 0) {
  const shape = penpot.createRectangle();
  shape.name = name; shape.resize(width, height);
  if (color) shape.fills = [solid(color)];
  if (radius) shape.borderRadius = radius;
  return place(shape, parent, x, y);
}
function text(name, content, parent, x, y, width, size, color = colors.ink, options = {}) {
  const shape = penpot.createText(content);
  if (!shape) throw new Error('Penpot could not create the text layer.');
  shape.name = name;
  shape.fontId = 'sourcesanspro'; shape.fontSize = String(size); shape.lineHeight = String(options.lineHeight ?? 1.2);
  shape.growType = 'fixed'; shape.resize(width, options.height ?? size + 12);
  if (options.spacing) shape.letterSpacing = String(options.spacing);
  if (options.align) shape.align = options.align;
  shape.fills = [solid(color)];
  return place(shape, parent, x, y);
}
function photo(shape, resource) { shape.fills = [{ fillImage: resource, fillOpacity: 1 }]; }
const byName = (board, name) => board.children.find(child => child.name === name);
async function component(board) {
  const definition = penpot.library.local.createComponent([board]);
  await waitFor(() => definition.mainInstance(), board.name);
  return definition;
}
const instance = (definition, parent, x, y) => place(definition.instance(), parent, x, y);

async function variants(name, axis, values, drawing) {
  const definitions = [];
  for (const [index, value] of values.entries()) {
    const board = await drawing(value, index);
    const definition = await component(board);
    definition.name = `${name}/${value}`;
    definitions.push(definition);
  }
  const container = definitions[0].mainInstance().combineAsVariants(definitions.slice(1).map(definition => definition.mainInstance().id));
  const variant = await waitFor(() => container?.variants, name);
  container.name = name;
  variant.renameProperty(0, axis);
  await waitFor(() => variant.properties[0] === axis, `${name}: ${axis}`);
  for (const [index, definition] of definitions.entries()) definition.setVariantProperty(0, values[index]);
  await waitFor(() => definitions.every((definition, index) => definition.variantProps?.[axis] === values[index]), `${name}: variants`);
  return definitions;
}

async function author(photos) {
  if (penpot.currentPage.root.children.length) throw new Error('The designated synthetic page must be empty.');
  penpot.flags.naturalChildOrdering = true;
  const media = {};
  for (const key of ['oak', 'ash', 'shell', 'studio']) {
    if (!(photos[key] instanceof Uint8Array)) throw new Error(`Missing synthetic photo ${key}.`);
    media[key] = await penpot.uploadMediaData(`${key}.jpg`, photos[key], 'image/jpeg');
  }
  const catalog = penpot.library.local.tokens;
  const foundation = catalog.addSet({ name: 'FORMA/Foundation', active: true });
  foundation.addToken({ name: 'palette.forest', type: 'color', value: colors.accent });
  const accent = foundation.addToken({ name: 'semantic.action', type: 'color', value: '{palette.forest}' });
  const productTitles = [];

  const board = frame(boardName, null, 0, 0, 1120, 840, colors.paper);
  board.clipContent = true;
  const buttons = await variants('Button', 'Tone', ['Primary', 'Secondary', 'Outline'], async (tone, index) => {
    const definition = frame(`Button ${tone}`, null, 1350 + index * 220, 10, 170, 42,
      tone === 'Primary' ? colors.accent : tone === 'Secondary' ? '#E9E3D5' : null);
    definition.borderRadius = 6;
    if (tone === 'Outline') definition.strokes = [stroke(colors.ink, .65)];
    if (tone === 'Primary') accent.applyToShapes([definition], ['fill']);
    text('Label', tone === 'Primary' ? 'Explore collection' : tone === 'Secondary' ? 'See materials' : 'View all objects', definition, 0, 10, 170, 15,
      tone === 'Primary' ? '#FFFFFF' : colors.ink, { align: 'center' });
    return definition;
  });
  const badges = await variants('Badge', 'Kind', ['New', 'Studio', 'Limited'], async (kind, index) => {
    const definition = frame(`Badge ${kind}`, null, 1360 + index * 155, 135, 78, 25,
      index === 1 ? '#EBE0CB' : index === 2 ? '#F1DCCD' : '#DCE9DE');
    definition.borderRadius = 5;
    text('Caption', kind.toUpperCase(), definition, 0, 4, 78, 12, colors.ink, { align: 'center', spacing: .35 });
    return definition;
  });
  const nav = frame('Navigation', null, 1400, 340, 298, 26);
  text('Collection link', 'Collection', nav, 0, 0, 88, 15);
  text('Studio link', 'Studio', nav, 105, 0, 75, 15);
  text('Journal link', 'Journal', nav, 201, 0, 83, 15);
  const navigation = await component(nav);

  const card = frame('Product Card', null, 1450, 430, 328, 294, colors.cream);
  card.borderRadius = 14;
  card.shadows = [{ style: 'drop-shadow', offsetX: 0, offsetY: 3, blur: 10, spread: 0, color: { color: '#292617', opacity: .19 } }];
  const image = rect('Product image', card, 0, 0, 328, 214, null, 12);
  photo(image, media.oak);
  instance(badges[0], card, 12, 12);
  text('Product name', 'Oak Lounge Chair', card, 17, 228, 250, 22);
  text('Material', 'SMOKED OAK', card, 18, 264, 166, 12, colors.muted, { spacing: .3 });
  text('Price', '$480', card, 250, 235, 61, 17, colors.accent, { align: 'right' });
  const cardDefinition = await component(card);
  const productData = [
    ['oak', 'Oak Lounge Chair', 'SMOKED OAK', '$480', 0],
    ['ash', 'Fold Dining Chair', 'NATURAL ASH', '$365', 1],
    ['shell', 'Studio Shell Chair', 'IVORY SHELL', '$520', 2],
  ];
  for (const [i, [key, name, material, price, badge]] of productData.entries()) {
    const copy = instance(cardDefinition, board, 52 + 344 * i, 475);
    const title = byName(copy, 'Product name');
    const nested = copy.children.find(shape => shape.isComponentHead());
    if (!title || !nested) throw new Error('The new copy did not expose authored component children.');
    if (i !== 0) {
      title.characters = name;
      byName(copy, 'Material').characters = material;
      byName(copy, 'Price').characters = price;
      photo(byName(copy, 'Product image'), media[key]);
      nested.switchVariant(0, ['New', 'Studio', 'Limited'][badge]);
      await waitFor(() => copy.children.some(shape => shape.isComponentHead() && shape.component()?.id === badges[badge].id), `${name}: nested badge`);
    }
    if (i === 1) byName(copy, 'Material').fills = [solid('#735344')];
    if (i === 2) byName(copy, 'Material').visible = false;
    productTitles.push(copy);
  }

  const hero = rect('Hero gradient', board, 52, 80, 1016, 290, '#EEE6D6', 12);
  hero.fills = [{ fillOpacity: 1, fillColorGradient: { type: 'linear', startX: 0, startY: 0, endX: 1, endY: .85, width: 1,
    stops: [{ offset: 0, color: '#F1E9D9', opacity: 1 }, { offset: 1, color: '#DDD1BF', opacity: 1 }] } }];
  const heroPhoto = rect('Studio editorial image', board, 540, 80, 528, 290, null, 12);
  photo(heroPhoto, media.studio);
  text('FORMA wordmark', 'FORMA', board, 52, 18, 160, 31, colors.ink, { spacing: 2.3 });
  instance(navigation, board, 658, 30);
  text('Edition', 'COLLECTION  /  01', board, 84, 114, 290, 13, colors.muted, { spacing: .75 });
  text('Hero heading', 'Objects for living', board, 80, 146, 430, 51);
  text('Editorial note', 'Considered furniture for slower days.\nMade for the rooms you live in.', board, 84, 218, 360, 18, colors.muted, { height: 56, lineHeight: 1.25 });
  instance(buttons[0], board, 84, 302);
  instance(buttons[1], board, 265, 302);
  text('Collection section title', 'The seating edit', board, 52, 401, 440, 34);
  text('Collection notes', 'THREE FORMS. MANY WAYS TO LIVE.', board, 55, 443, 520, 13, colors.muted, { spacing: .8 });
  instance(buttons[2], board, 898, 411);
  rect('Footer divider', board, 52, 795, 1016, 1, colors.line);
  text('Footer label', 'FORMA STUDIO  /  INDEX 01', board, 52, 807, 290, 13, colors.muted);
  instance(navigation, board, 770, 806);
  await board.waitForLayoutUpdate();
  return board;
}

function inspect(shape) {
  const definition = shape.isComponentHead() ? shape.component() : null;
  return { id: shape.id, name: shape.name, type: shape.type, head: shape.isComponentHead(), copy: shape.isComponentCopyInstance(),
    main: definition?.mainInstance()?.id, definition: definition?.id, library: definition?.libraryId,
    reference: shape.componentRefShape()?.id, variant: definition?.isVariant() ? { id: definition.variants?.id, values: definition.variantProps,
      axes: definition.variants?.properties } : undefined, children: shape.children?.map(inspect) };
}

penpot.ui.onMessage(async message => {
  try {
    if (!['author', 'read', 'reference'].includes(message?.action)) return;
    if (penpot.version !== '2.20.0' || penpot.currentPage?.id !== pageId) throw new Error('Open the designated disposable Penpot 2.20.0 page.');
    const board = message.action === 'author' ? await author(message.photos) : penpot.currentPage.root.children.find(shape => shape.name === boardName);
    if (!board) throw new Error('FORMA board was not found.');
    penpot.selection = [board];
    const reference = message.action === 'reference' ? {
      png: await board.export({ type: 'png', scale: 1 }), svg: await board.export({ type: 'svg', scale: 1 }),
    } : undefined;
    penpot.ui.sendMessage({ version: penpot.version, renderer: penpot.currentFile.features, board: inspect(board), reference });
  } catch (error) { penpot.ui.sendMessage({ error: String(error) }); }
});
