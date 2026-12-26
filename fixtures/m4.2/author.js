/* global penpot */
const pageId = '__PAGE__';
const roles = ['desktop', 'tablet', 'mobile'];
const nameOf = role => `MONOGRAPH — ${role[0].toUpperCase()}${role.slice(1)}`;
const palette = {
  canvas: ['#F3F0E8', '#18201F'], surface: ['#FFFCF4', '#252F2D'], ink: ['#242B25', '#F1F0E8'],
  muted: ['#5C625B', '#BBCAC2'], edge: ['#D6D1C4', '#485851'], accent: ['#355D4D', '#B2D8C1'],
  onAccent: ['#F8FFF8', '#182D21'], badge: ['#E2EBDB', '#364941'],
};
penpot.ui.open('MONOGRAPH synthetic fixture author', 'http://localhost:19037/author.html', { width: 445, height: 273 });

async function settled(read, label) {
  for (let i = 0; i < 100; i++) {
    const result = read();
    if (result) return result;
    await new Promise(resolve => setTimeout(resolve, 110));
  }
  throw Error(`Penpot did not settle: ${label}`);
}
const solid = fillColor => [{ fillColor, fillOpacity: 1 }];
function frame(name, w, h, color) {
  const item = penpot.createBoard(); item.name = name; item.resize(w, h); item.fills = color ? solid(color) : [];
  return item;
}
function shape(name, w, h, color) {
  const item = penpot.createRectangle(); item.name = name; item.resize(w, h); item.fills = color ? solid(color) : [];
  return item;
}
function text(name, value, width, size, color, options = {}) {
  const item = penpot.createText(value);
  if (!item) throw Error(`Cannot create ${name}.`);
  item.name = name; item.fontId = 'sourcesanspro'; item.fontSize = String(size); item.lineHeight = '1.2';
  item.resize(width, options.height ?? size + 9); item.growType = options.grow ?? 'fixed'; item.verticalAlign = 'top';
  if (options.align) item.align = options.align;
  if (options.spacing) item.letterSpacing = String(options.spacing);
  item.fills = solid(color);
  return item;
}
function flex(board, dir, gap, edge, align = 'start') {
  const f = board.addFlexLayout(); f.dir = dir; f.alignItems = align;
  if (dir === 'row') f.columnGap = gap; else f.rowGap = gap;
  if (edge) {
    f.paddingType = 'multiple';
    [f.topPadding, f.rightPadding, f.bottomPadding, f.leftPadding] = edge;
  }
  return f;
}
async function add(layout, item, h = 'fix', v = 'fix', cell) {
  if (cell) layout.appendChild(item, ...cell); else layout.appendChild(item);
  const props = await settled(() => item.layoutChild, item.name);
  props.horizontalSizing = h; props.verticalSizing = v;
  return item;
}
function tracks(grid, axis, input) {
  const suffix = axis === 'rows' ? 'Row' : 'Column';
  for (let i = grid[axis].length - 1; i >= input.length; i--) grid[`remove${suffix}`](i);
  for (const [i, settings] of input.entries()) {
    if (i < grid[axis].length) grid[`set${suffix}`](i, ...settings);
    else grid[`add${suffix}`](...settings);
  }
}
async function definition(main) {
  const record = penpot.library.local.createComponent([main]);
  await settled(() => record.mainInstance(), main.name);
  return record;
}
async function variants(name, axis, values, draw) {
  const defs = [];
  for (const [index, value] of values.entries()) {
    const record = await definition(await draw(value, index)); record.name = `${name}/${value}`; defs.push(record);
  }
  const holder = defs[0].mainInstance().combineAsVariants(defs.slice(1).map(item => item.mainInstance().id));
  const family = await settled(() => holder?.variants, name);
  holder.name = name; family.renameProperty(0, axis);
  await settled(() => family.properties[0] === axis, axis);
  defs.forEach((record, index) => record.setVariantProperty(0, values[index]));
  await settled(() => defs.every((record, index) => record.variantProps?.[axis] === values[index]), `${name} values`);
  return defs;
}

const image = (shape, data) => { shape.fills = [{ fillImage: data, fillOpacity: 1 }]; };
const stroke = color => [{ strokeColor: color, strokeWidth: 1, strokeOpacity: 1, strokeStyle: 'solid', strokeAlignment: 'inner' }];
const child = (root, name) => root.children.find(shape => shape.name === name);
const profiles = {
  desktop: { width: 1440, pad: 48, columns: 3, photo: [432, 208], hero: [1344, 445], title: 66, gap: 25 },
  tablet: { width: 768, pad: 24, columns: 2, photo: [348, 185], hero: [720, 324], title: 53, gap: 20 },
  mobile: { width: 390, pad: 20, columns: 1, photo: [350, 186], hero: [350, 238], title: 36, gap: 16 },
};

async function author(photos) {
  if (penpot.currentPage.root.children.length) throw Error('The designated MONOGRAPH page is not empty.');
  penpot.flags.naturalChildOrdering = true;
  const assets = {};
  for (const [key, bytes] of Object.entries(photos)) assets[key] = await penpot.uploadMediaData(`${key}.jpg`, bytes, 'image/jpeg');
  const catalog = penpot.library.local.tokens;
  const core = catalog.addSet({ name: 'MONOGRAPH/Foundation' });
  const light = catalog.addSet({ name: 'MONOGRAPH/Light' });
  const dark = catalog.addSet({ name: 'MONOGRAPH/Dark' });
  const lightTheme = catalog.addTheme({ group: 'Appearance', name: 'Light' });
  const darkTheme = catalog.addTheme({ group: 'Appearance', name: 'Dark' });
  for (const set of [core, light]) lightTheme.addSet(set);
  for (const set of [core, light, dark]) darkTheme.addSet(set);
  for (const [name, [a, b]] of Object.entries(palette)) {
    light.addToken({ name: `palette.${name}`, type: 'color', value: a });
    dark.addToken({ name: `palette.${name}`, type: 'color', value: b });
  }
  lightTheme.toggleActive(); await settled(() => lightTheme.active, 'Light');
  const tokens = Object.fromEntries(Object.keys(palette).map(name => [name, core.addToken({ name: `semantic.${name}`, type: 'color', value: `{palette.${name}}` })]));
  tokens.action = core.addToken({ name: 'semantic.action', type: 'color', value: '{semantic.accent}' });
  const bind = async (shape, name, property = 'fill') => {
    tokens[name].applyToShapes([shape], [property]);
    await settled(() => shape.tokens?.[property] === tokens[name].name, `${shape.name}/${property}`);
    return shape;
  };
  const label = (name, value, w, s, tone, options) => bind(text(name, value, w, s, palette[tone][0], options), tone);
  const actions = await variants('Studio Action', 'Tone', ['Solid', 'Outline'], async (tone, index) => {
    const main = frame(`Action ${tone}`, 144, 36, palette[index ? 'surface' : 'accent'][0]);
    main.x = 2950 + index * 180; main.y = 20; main.borderRadius = 7;
    await bind(main, index ? 'surface' : 'action');
    if (index) { main.strokes = stroke(palette.edge[0]); await bind(main, 'edge', 'strokeColor'); }
    const row = flex(main, 'row', 0, undefined, 'center'); row.justifyContent = 'center';
    await add(row, await label('Action label', index ? 'Studio enquiries' : 'Explore projects', 144, 14, index ? 'ink' : 'onAccent', { height: 20, align: 'center' }));
    return main;
  });
  const badges = await variants('Project Badge', 'State', ['Built', 'Study'], async (state, index) => {
    const main = frame(`Badge ${state}`, 75, 25, palette.badge[0]);
    main.x = 2950 + index * 120; main.y = 172; main.borderRadius = 4;
    await bind(main, 'badge');
    const row = flex(main, 'row', 0, undefined, 'center'); row.justifyContent = 'center';
    await add(row, await label('Badge label', state.toUpperCase(), 75, 11, 'ink', { height: 16, align: 'center', spacing: .4 }));
    return main;
  });
  const nav = frame('Studio Navigation', 259, 26); nav.x = 2980; nav.y = 330;
  const navLayout = flex(nav, 'row', 15, undefined, 'center');
  for (const name of ['Work', 'Practice', 'Journal']) await add(navLayout, await label(`Navigation ${name}`, name, 73, 15, 'ink', { height: 21 }));
  const navigation = await definition(nav);

  const project = frame('Project Card', 432, 315, palette.surface[0]); project.x = 2950; project.y = 450; project.borderRadius = 11;
  project.shadows = [{ style: 'drop-shadow', offsetX: 0, offsetY: 4, blur: 10, spread: 0, color: { color: '#142320', opacity: .15 } }];
  await bind(project, 'surface');
  const card = flex(project, 'column', 0);
  const photo = shape('Project photograph', 432, 208); image(photo, assets['ridge-desktop']);
  await add(card, photo, 'fill');
  const body = await add(card, frame('Project caption block', 432, 104), 'fill');
  const details = flex(body, 'column', 4, [9, 12, 8, 12]);
  await add(details, badges[0].instance());
  await add(details, await label('Project title', 'Ridge Residence', 190, 21, 'ink', { height: 27 }));
  await add(details, await label('Project detail', '01 / LANDSCAPE + RESIDENTIAL', 235, 11, 'muted', { spacing: .37, height: 16 }));
  const cardDefinition = await definition(project);

  for (const [index, role] of roles.entries()) {
    const p = profiles[role];
    const contentWidth = p.width - 2 * p.pad;
    const root = frame(nameOf(role), p.width, 1150, palette.canvas[0]); root.x = [0, 1540, 2420][index]; root.y = 0; root.clipContent = true;
    await bind(root, 'canvas');
    const stack = flex(root, 'column', p.gap, [18, p.pad, 26, p.pad]);
    const header = await add(stack, frame('Studio header', contentWidth, 43), 'fill');
    const headerRow = flex(header, 'row', 12, undefined, 'center'); headerRow.justifyContent = 'space-between';
    await add(headerRow, await label('Studio wordmark', 'MONOGRAPH', 196, 26, 'ink', { height: 34, spacing: 1.12 }));
    if (role === 'mobile') await add(headerRow, await label('Menu presentation', 'MENU  /  +', 70, 13, 'accent', { align: 'right', spacing: .45, height: 18 }));
    else {
      await add(headerRow, navigation.instance());
      await add(headerRow, actions[1].instance());
    }

    const opening = await add(stack, frame('Editorial opening', contentWidth, role === 'desktop' ? 139 : 153), 'fill');
    const openingFlow = flex(opening, role === 'desktop' ? 'row' : 'column', 9, undefined, role === 'desktop' ? 'end' : 'start');
    const introduction = await add(openingFlow, frame('Editorial title column', role === 'desktop' ? 600 : contentWidth, role === 'desktop' ? 136 : 107), 'fill');
    const titles = flex(introduction, 'column', 3);
    await add(titles, await label('Volume', 'VOL. 01   /   ARCHITECTURE + INTERIORS', role === 'mobile' ? 275 : 314, 13, 'accent', { height: 19, spacing: .64 }));
    await add(titles, await label('Editorial headline', 'Light, held in place.', role === 'desktop' ? 550 : role === 'tablet' ? 570 : 279,
      p.title, 'ink', { height: p.title + 16 }));
    const briefs = await add(openingFlow, frame('Studio introduction', role === 'desktop' ? 335 : contentWidth, role === 'desktop' ? 98 : 40), role === 'desktop' ? 'fix' : 'fill');
    const brief = flex(briefs, role === 'desktop' ? 'column' : 'row', 6, undefined, 'start');
    if (role === 'desktop') await add(brief, await label('Desktop practice line', 'Spaces shaped by material and landscape.', 325, 15, 'muted', { height: 24 }));
    await add(brief, actions[0].instance());

    const mast = await add(stack, shape('Hero photograph', ...p.hero), 'fill'); image(mast, assets[`hero-${role}`]); mast.borderRadius = 11;
    const ribbon = shape('Gradient divider', contentWidth, 3);
    ribbon.fills = [{ fillOpacity: 1, fillColorGradient: { type: 'linear', startX: 0, startY: 0, endX: 1, endY: 0, width: 1,
      stops: [{ color: '#487560', offset: 0, opacity: 1 }, { color: '#B4A174', offset: 1, opacity: 1 }] } }];
    await add(stack, ribbon, 'fill');
    const works = await add(stack, frame('Work heading', contentWidth, 56), 'fill');
    const work = flex(works, 'column', 0);
    await add(work, await label('Selected index', 'INDEX 01—03', 200, 12, 'accent', { height: 17, spacing: .62 }));
    await add(work, await label('Work title', 'Selected works', 270, 29, 'ink', { height: 35 }));

    const rows = Math.ceil(3 / p.columns);
    const gridHeight = rows * (p.photo[1] + 104) + (rows - 1) * 16;
    const projects = await add(stack, frame('Project grid', contentWidth, gridHeight), 'fill');
    const grid = projects.addGridLayout(); grid.dir = 'row'; grid.columnGap = 24; grid.rowGap = 16;
    tracks(grid, 'columns', Array.from({length: p.columns}, () => ['flex', 1]));
    tracks(grid, 'rows', Array.from({length: rows}, () => ['fixed', p.photo[1] + 104]));
    const projectNames = ['Ridge Residence', 'Material Study', 'Cedar Loft'];
    const keys = ['ridge', 'studio', 'loft'];
    for (const [n, key] of keys.entries()) {
      const copy = cardDefinition.instance();
      await add(grid, copy, 'fill', 'fill', [Math.floor(n / p.columns) + 1, n % p.columns + 1]);
      const cover = child(copy, 'Project photograph'); cover.resize(...p.photo); cover.layoutChild.horizontalSizing = 'fill';
      image(cover, assets[`${key}-${role}`]);
      const caption = child(copy, 'Project caption block');
      if (n) {
        child(caption, 'Project title').characters = projectNames[n];
        child(caption, 'Project detail').characters = n === 1 ? '02 / MATERIAL RESEARCH' : '03 / INTERIORS + ADAPTIVE REUSE';
      }
      if (n === 1) {
        const badge = caption.children.find(item => item.isComponentHead()); badge.switchVariant(0, 'Study');
        await settled(() => caption.children.some(item => item.isComponentHead() && item.component()?.id === badges[1].id), `Study/${role}`);
      }
    }
    const footer = await add(stack, frame('Studio footer', contentWidth, 40), 'fill');
    const footerRow = flex(footer, 'row', 5, undefined, 'center'); footerRow.justifyContent = 'space-between';
    await add(footerRow, await label('Footer mark', 'MONOGRAPH STUDIO', 177, 13, 'ink', { height: 20, spacing: .8 }));
    await add(footerRow, await label('Footer index', 'EDITION 01', 91, 12, 'muted', { height: 18, align: 'right' }));
    stack.verticalSizing = 'auto';
    await root.waitForLayoutUpdate();
  }
}

function snapshot(shape, output = []) {
  const item = shape.layoutChild;
  const component = shape.isComponentHead() ? shape.component() : undefined;
  const layout = shape.type === 'board' ? shape.flex ?? shape.grid : undefined;
  output.push({ id: shape.id, name: shape.name, bounds: shape.bounds, visible: shape.visible, type: shape.type,
    tokens: shape.tokens, layout: layout && { direction: layout.dir, rowGap: layout.rowGap, columnGap: layout.columnGap,
      columns: shape.grid?.columns, rows: shape.grid?.rows, horizontal: layout.horizontalSizing, vertical: layout.verticalSizing },
    item: item && { horizontal: item.horizontalSizing, vertical: item.verticalSizing, absolute: item.absolute },
    component: component && { id: component.id, libraryId: component.libraryId, axes: component.variantProps },
    constraints: [shape.constraintsHorizontal, shape.constraintsVertical], typography: shape.type === 'text' ? { size: shape.fontSize } : undefined,
    image: shape.fills?.[0]?.fillImage?.id });
  for (const child of shape.children ?? []) snapshot(child, output);
  return output;
}
penpot.ui.onMessage(async message => {
  try {
    if (!['Author', 'Light', 'Dark', 'Tablet 1024', 'Select boards'].includes(message?.action)) return;
    if (penpot.version !== '2.20.0' || penpot.currentPage?.id !== pageId) throw Error('Open the designated Penpot 2.20.0 synthetic page.');
    const findBoards = () => roles.map(role => penpot.currentPage.root.children.find(shape => shape.name === nameOf(role)));
    const existing = findBoards();
    if (message.action === 'Author' && existing.every(board => !board)) await author(message.photos);
    const boards = findBoards();
    if (boards.some(board => !board)) throw Error('The three MONOGRAPH boards were not found.');
    if (message.action === 'Author') for (const [index, role] of roles.entries()) {
      const p = profiles[role];
      const rows = Math.ceil(3 / p.columns);
      const grid = child(boards[index], 'Project grid');
      if (!grid?.grid) throw Error('The authored project grid cannot be recovered.');
      grid.resize(grid.width, rows * (p.photo[1] + 104) + (rows - 1) * 16);
      grid.layoutChild.horizontalSizing = 'fill';
      if (role === 'mobile') {
        const opening = child(boards[index], 'Editorial opening');
        const studio = child(opening, 'Studio introduction');
        if (!child(studio, 'Mobile studio note')) {
          studio.flex.dir = 'column'; studio.flex.rowGap = 8;
          const note = text('Mobile studio note', 'A measured practice for everyday living, working across architecture, objects and the rooms in between.',
            350, 15, '#658377', { height: 42, grow: 'auto-height' });
          await add(studio.flex, note, 'fill', 'auto');
          studio.flex.verticalSizing = 'auto'; opening.flex.verticalSizing = 'auto';
        }
      }
    }
    const theme = message.action === 'Dark' ? 'Dark' : 'Light';
    const active = penpot.library.local.tokens.themes.find(item => item.name === theme);
    if (!active.active) active.toggleActive();
    await settled(() => active.active && boards.every(board => board.fills[0]?.fillColor?.toLowerCase() === palette.canvas[theme === 'Dark' ? 1 : 0].toLowerCase()), 'theme paints');
    for (const board of boards) await board.waitForLayoutUpdate();
    const intermediate = message.action === 'Tablet 1024';
    const tablet = boards[1];
    if (intermediate) {
      tablet.resize(1024, tablet.height);
      tablet.flex.verticalSizing = 'auto';
      await settled(() => Math.abs(tablet.bounds.width - 1024) < .02, 'tablet resize');
      await tablet.waitForLayoutUpdate();
    }
    penpot.selection = boards;
    const references = {};
    if (message.action === 'Light' || message.action === 'Dark') {
      for (const [index, role] of roles.entries()) references[role] = { png: await boards[index].export({ type: 'png', scale: 1 }), svg: await boards[index].export({ type: 'svg', scale: 1 }) };
    }
    if (intermediate) references.tablet = { png: await tablet.export({ type: 'png', scale: 1 }), svg: await tablet.export({ type: 'svg', scale: 1 }) };
    const readback = Object.fromEntries(roles.map((role, index) => [role, { id: boards[index].id, width: boards[index].width,
      height: boards[index].height, canvas: boards[index].fills[0]?.fillColor, layers: snapshot(boards[index]) }]));
    if (intermediate) {
      tablet.resize(768, tablet.height); tablet.flex.verticalSizing = 'auto';
      await settled(() => Math.abs(tablet.bounds.width - 768) < .02, 'tablet restore');
      await tablet.waitForLayoutUpdate();
    }
    penpot.ui.sendMessage({ version: penpot.version, renderer: penpot.currentFile.features, theme,
      boards: readback, references });
  } catch (error) { penpot.ui.sendMessage({ error: String(error) }); }
});
