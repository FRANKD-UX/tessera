/* global penpot */
const pageId = '__PAGE__';
const probeName = 'ATLAS layout API probe';
const boardName = 'ATLAS — Project operations';
const palette = {
  canvas: ['#EAF0F8', '#10192A'], surface: ['#FCFDFF', '#192639'], rail: ['#F5F8FD', '#142034'],
  ink: ['#172640', '#EAF3FE'], muted: ['#49617A', '#ACC1D9'], accent: ['#285DB3', '#9DBEFF'],
  onAccent: ['#FFFFFF', '#14284B'], edge: ['#CDDCEC', '#354B67'], badge: ['#E1ECFC', '#283D60'],
};
penpot.ui.open('ATLAS synthetic fixture author', 'http://localhost:19026/author.html', { width: 445, height: 285 });

async function settled(read, description) {
  for (let i = 0; i < 80; i++) {
    const result = read();
    if (result) return result;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw Error(`Penpot did not settle: ${description}`);
}
function solid(color, fillOpacity = 1) { return [{ fillColor: color, fillOpacity }]; }
function frame(name, w, h, color) {
  const item = penpot.createBoard();
  item.name = name; item.resize(w, h); item.fills = color ? solid(color) : [];
  return item;
}
function rectangle(name, w, h, color) {
  const item = penpot.createRectangle();
  item.name = name; item.resize(w, h); item.fills = solid(color);
  return item;
}
function padding(layout, [top, right = top, bottom = top, left = right]) {
  layout.paddingType = 'multiple';
  layout.topPadding = top; layout.rightPadding = right; layout.bottomPadding = bottom; layout.leftPadding = left;
}
async function add(layout, item, options = {}) {
  if (options.cell) layout.appendChild(item, ...options.cell);
  else layout.appendChild(item);
  const child = await settled(() => item.layoutChild, item.name);
  for (const [key, value] of Object.entries(options.sizing ?? {})) child[key] = value;
  return item;
}
function tracks(grid, axis, specification) {
  const suffix = axis === 'rows' ? 'Row' : 'Column';
  for (let i = grid[axis].length - 1; i >= specification.length; i--) grid[`remove${suffix}`](i);
  for (const [index, values] of specification.entries()) {
    if (index < grid[axis].length) grid[`set${suffix}`](index, ...values);
    else grid[`add${suffix}`](...values);
  }
}
const read = (object, fields) => object ? Object.fromEntries(fields.map(key => [key, object[key]])) : undefined;
function snapshot(shape) {
  const layout = shape.type === 'board' ? shape.flex ?? shape.grid : undefined;
  const common = ['dir', 'wrap', 'rowGap', 'columnGap', 'paddingType', 'topPadding', 'rightPadding', 'bottomPadding', 'leftPadding',
    'alignItems', 'alignContent', 'justifyContent', 'justifyItems', 'horizontalSizing', 'verticalSizing'];
  return { id: shape.id, name: shape.name, type: shape.type, bounds: shape.bounds, parentX: shape.parentX, parentY: shape.parentY,
    sourceIndex: shape.parentIndex, constraints: [shape.constraintsHorizontal, shape.constraintsVertical],
    layout: layout ? { ...read(layout, common), rows: shape.grid?.rows, columns: shape.grid?.columns } : undefined,
    child: read(shape.layoutChild, ['absolute', 'zIndex', 'alignSelf', 'horizontalSizing', 'verticalSizing', 'marginType', 'topMargin',
      'rightMargin', 'bottomMargin', 'leftMargin', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight']),
    cell: read(shape.layoutCell, ['row', 'column', 'rowSpan', 'columnSpan', 'position', 'areaName', 'alignSelf', 'justifySelf']),
    children: shape.children?.map(snapshot),
  };
}

async function probe() {
  const existent = penpot.currentPage.root.children.find(shape => shape.name === probeName);
  if (existent) {
    const explicit = existent.children.find(shape => shape.name === 'Row-major tracks');
    const item = explicit?.children.find(shape => shape.name === 'Automatic item');
    if (item && !item.layoutCell?.row) {
      explicit.grid.appendChild(item, 1, 3);
      await settled(() => item.layoutCell?.row, 'Automatic grid cell');
      item.layoutCell.position = 'auto'; item.layoutCell.alignSelf = 'center'; item.layoutCell.justifySelf = 'end';
    }
    await existent.waitForLayoutUpdate();
    return existent;
  }
  if (penpot.currentPage.root.children.length) throw Error('Use an empty disposable page for the probe.');
  penpot.flags.naturalChildOrdering = true;
  const board = frame(probeName, 450, 360, '#E9F0F9');
  board.x = 1560; board.y = 20;
  const flow = board.addFlexLayout(); flow.dir = 'column'; flow.rowGap = 14; padding(flow, [13, 11, 17, 19]);
  const reversed = frame('Wrapped reverse row', 272, 91, '#DBDEED');
  await add(flow, reversed);
  const flex = reversed.addFlexLayout(); flex.dir = 'row-reverse'; flex.wrap = 'wrap';
  flex.rowGap = 5; flex.columnGap = 9; flex.alignContent = 'start'; flex.alignItems = 'center'; flex.justifyContent = 'start';
  for (const [name, w, color] of [['First', 68, '#5684E5'], ['Second', 72, '#F18265'], ['Third', 128, '#6DBDAB']]) {
    await add(flex, rectangle(name, w, 27, color));
  }
  const first = reversed.children.find(shape => shape.name === 'First').layoutChild;
  first.marginType = 'multiple'; first.leftMargin = 4; first.rightMargin = 7; first.topMargin = 2; first.bottomMargin = 3;
  first.alignSelf = 'end'; first.minWidth = 44; first.maxWidth = 136; first.minHeight = 12; first.maxHeight = 40;
  const overlay = await add(flex, rectangle('Authored absolute child', 16, 17, '#303D5D'), { sizing: { absolute: true, zIndex: 2 } });
  overlay.parentX = 12; overlay.parentY = 48; overlay.constraintsHorizontal = 'right'; overlay.constraintsVertical = 'bottom';

  const explicit = frame('Row-major tracks', 330, 160, '#E1E5ED');
  await add(flow, explicit);
  const grid = explicit.addGridLayout(); grid.dir = 'row'; grid.rowGap = 9; grid.columnGap = 11;
  tracks(grid, 'rows', [['fixed', 42], ['auto']]); tracks(grid, 'columns', [['fixed', 65], ['flex', 1], ['flex', 2]]);
  const firstGrid = await add(grid, rectangle('Spanning item', 110, 30, '#5684E5'), { cell: [1, 1] });
  await settled(() => firstGrid.layoutCell?.row, 'First grid cell');
  firstGrid.layoutCell.position = 'manual'; firstGrid.layoutCell.columnSpan = 2;
  const automatic = await add(grid, rectangle('Automatic item', 36, 30, '#6DBDAB'), { cell: [1, 3] });
  await settled(() => automatic.layoutCell?.row, 'Automatic grid cell');
  automatic.layoutCell.position = 'auto'; automatic.layoutCell.alignSelf = 'center'; automatic.layoutCell.justifySelf = 'end';
  await board.waitForLayoutUpdate();
  return board;
}

async function autoProbe(board) {
  const spanning = board.children.find(shape => shape.name === 'Row-major tracks')?.children.find(shape => shape.name === 'Spanning item');
  if (spanning?.layoutCell) {
    spanning.layoutCell.rowSpan = 2;
    spanning.layoutChild.verticalSizing = 'fill';
  }
  if (board.children.some(shape => shape.name === 'Automatic placement strip')) {
    await board.waitForLayoutUpdate();
    return;
  }
  board.resize(450, 388); board.clipContent = true;
  const strip = frame('Automatic placement strip', 330, 60, '#DCE6F1');
  await add(board.flex, strip);
  const grid = strip.addGridLayout(); grid.dir = 'row'; grid.columnGap = 7;
  tracks(grid, 'rows', [['fixed', 32]]); tracks(grid, 'columns', [['auto'], ['fixed', 50], ['percent', 32]]);
  const slots = [];
  for (const [i, color] of ['#5684E5', '#F18265', '#6DBDAB'].entries()) {
    const item = await add(grid, rectangle(`Auto ${i + 1}`, 31 + i * 7, 20, color), { cell: [1, i + 1] });
    await settled(() => item.layoutCell?.row, `Auto ${i + 1}`);
    slots.push(item);
  }
  for (const item of slots) item.layoutCell.position = 'auto';
  await board.waitForLayoutUpdate();
}

function text(name, content, w, size, color, options = {}) {
  const shape = penpot.createText(content);
  if (!shape) throw Error('Could not create ATLAS text.');
  shape.name = name; shape.fontId = 'sourcesanspro'; shape.fontSize = String(size);
  shape.lineHeight = String(options.lineHeight ?? 1.2);
  shape.resize(w, options.height ?? size + 9);
  shape.growType = options.grow ?? 'fixed';
  shape.fills = solid(color); shape.verticalAlign = 'top';
  if (options.spacing) shape.letterSpacing = String(options.spacing);
  if (options.align) shape.align = options.align;
  return shape;
}
function flexBox(board, direction, gap = 0, edges, align = 'start') {
  const layout = board.addFlexLayout(); layout.dir = direction; layout.alignItems = align;
  if (direction === 'row') layout.columnGap = gap;
  else layout.rowGap = gap;
  if (edges) padding(layout, edges);
  return layout;
}
async function definition(board) {
  const item = penpot.library.local.createComponent([board]);
  await settled(() => item.mainInstance(), board.name);
  return item;
}
async function variants(name, axis, values, draw) {
  const defs = [];
  for (const [index, value] of values.entries()) {
    const item = await definition(await draw(value, index));
    item.name = `${name}/${value}`;
    defs.push(item);
  }
  const holder = defs[0].mainInstance().combineAsVariants(defs.slice(1).map(item => item.mainInstance().id));
  const family = await settled(() => holder?.variants, name);
  holder.name = name; family.renameProperty(0, axis);
  await settled(() => family.properties[0] === axis, axis);
  defs.forEach((item, index) => item.setVariantProperty(0, values[index]));
  await settled(() => defs.every((item, i) => item.variantProps?.[axis] === values[i]), `${name} variants`);
  return defs;
}

async function author() {
  const existing = penpot.currentPage.root.children;
  if (existing.some(shape => shape.name !== probeName)) throw Error('ATLAS needs an empty disposable page or the isolated layout probe.');
  penpot.flags.naturalChildOrdering = true;
  const catalog = penpot.library.local.tokens;
  const core = catalog.addSet({ name: 'ATLAS/Foundation' });
  const light = catalog.addSet({ name: 'ATLAS/Light' });
  const dark = catalog.addSet({ name: 'ATLAS/Dark' });
  const lightTheme = catalog.addTheme({ group: 'Appearance', name: 'Light' });
  const darkTheme = catalog.addTheme({ group: 'Appearance', name: 'Dark' });
  for (const set of [core, light]) lightTheme.addSet(set);
  for (const set of [core, light, dark]) darkTheme.addSet(set);
  for (const [name, [a, b]] of Object.entries(palette)) {
    light.addToken({ name: `palette.${name}`, type: 'color', value: a });
    dark.addToken({ name: `palette.${name}`, type: 'color', value: b });
  }
  lightTheme.toggleActive();
  await settled(() => lightTheme.active, 'Light');
  const tokens = Object.fromEntries(Object.keys(palette).map(name => [name,
    core.addToken({ name: `semantic.${name}`, type: 'color', value: `{palette.${name}}` })]));
  core.addToken({ name: 'space.regular', type: 'spacing', value: '14' });
  tokens.spacing = core.addToken({ name: 'space.dashboard-gap', type: 'spacing', value: '{space.regular}' });
  async function bind(shape, token, property = 'fill') {
    tokens[token].applyToShapes([shape], [property]);
    await settled(() => shape.tokens?.[property] === tokens[token].name, `${shape.name}:${property}`);
    return shape;
  }
  const paint = (name, w, h, token) => bind(frame(name, w, h, palette[token][0]), token);
  const label = (name, content, w, size, token, options) => bind(text(name, content, w, size, palette[token][0], options), token);
  const fill = { sizing: { horizontalSizing: 'fill' } };
  const hug = { sizing: { horizontalSizing: 'fill', verticalSizing: 'auto' } };

  const board = await paint(boardName, 1160, 822, 'canvas');
  board.x = 0; board.y = 0; board.clipContent = true;
  const root = flexBox(board, 'row', 18, [20], 'stretch');

  const badges = await variants('Task Status', 'State', ['Active', 'Review'], async (state, i) => {
    const main = await paint(`Task Status ${state}`, 84, 24, 'badge');
    main.x = 1370 + i * 120; main.y = 300; main.borderRadius = 8;
    const layout = flexBox(main, 'row', 0, undefined, 'center'); layout.justifyContent = 'center';
    await add(layout, await label('Status text', state.toUpperCase(), 84, 11, 'accent', { align: 'center', height: 15 }));
    return main;
  });
  const actions = await variants('Dashboard Action', 'Tone', ['Primary', 'Secondary'], async (tone, i) => {
    const main = await paint(`Dashboard Action ${tone}`, 116, 34, i ? 'badge' : 'accent');
    main.x = 1370 + i * 145; main.y = 390; main.borderRadius = 8;
    const layout = flexBox(main, 'row', 0, undefined, 'center'); layout.justifyContent = 'center';
    await add(layout, await label('Action text', i ? 'View filters' : 'New project', 116, 14, i ? 'accent' : 'onAccent', { align: 'center', height: 19 }));
    return main;
  });

  const task = await paint('Task Card', 650, 98, 'surface'); task.x = 1370; task.y = 495; task.borderRadius = 10;
  const taskLayout = flexBox(task, 'column', 5, [10, 12, 11, 12]);
  const taskHeader = frame('Task heading row', 620, 25);
  await add(taskLayout, taskHeader, fill);
  const heading = flexBox(taskHeader, 'row', 8, undefined, 'center'); heading.justifyContent = 'space-between';
  await add(heading, await label('Task title', 'Update sprint milestones', 260, 17, 'ink', { height: 23 }));
  await add(heading, badges[0].instance());
  const desc = text('Task description', 'Confirm delivery dates with design and engineering.\nShare the revised milestone list with the team.', 620, 15, '#5C7694',
    { grow: 'auto-height', lineHeight: 1.25, height: 40 });
  await add(taskLayout, desc, hug);
  taskLayout.verticalSizing = 'auto';
  const taskDefinition = await definition(task);

  const rail = await paint('Sidebar', 198, 782, 'rail'); rail.borderRadius = 14;
  await add(root, rail, { sizing: { verticalSizing: 'fill' } });
  const sidebar = flexBox(rail, 'column', 10, [17, 14, 17, 14]);
  await add(sidebar, await label('ATLAS wordmark', 'ATLAS', 153, 29, 'ink', { spacing: 1.1, height: 34 }));
  await add(sidebar, await label('Workspace label', 'PROJECT OPERATIONS', 154, 11, 'muted', { spacing: .7, height: 16 }));
  const railDivider = await bind(rectangle('Sidebar divider', 168, 1, palette.edge[0]), 'edge');
  await add(sidebar, railDivider, fill);
  for (const [i, name] of ['Overview', 'Projects', 'Timeline', 'Team', 'Reports'].entries()) {
    const item = i === 0 ? await paint('Selected navigation', 168, 34, 'badge') : frame(`Navigation ${name}`, 168, 34);
    item.borderRadius = 7;
    await add(sidebar, item, fill);
    const row = flexBox(item, 'row', 9, [0, 8, 0, 8], 'center');
    const icon = await bind(rectangle(`Marker ${name}`, 8, 8, palette.accent[0]), 'accent'); icon.borderRadius = 2;
    await add(row, icon);
    await add(row, await label(`Label ${name}`, name, 123, 15, i ? 'ink' : 'accent', { height: 21 }));
  }

  const content = frame('Dashboard content', 900, 782);
  await add(root, content, { sizing: { horizontalSizing: 'fill', verticalSizing: 'fill', minWidth: 0 } });
  const main = flexBox(content, 'column', 14); await bind(content, 'spacing', 'rowGap');

  const dashboardHeader = await paint('Flexible dashboard header', 882, 96, 'surface');
  dashboardHeader.borderRadius = 14;
  dashboardHeader.shadows = [{ style: 'drop-shadow', offsetX: 0, offsetY: 3, blur: 10, spread: 0, color: { color: '#21456B', opacity: .15 } }];
  await add(main, dashboardHeader, fill);
  const header = flexBox(dashboardHeader, 'row', 10, [12, 12, 12, 15], 'center');
  const titles = frame('Header title column', 480, 60);
  await add(header, titles, { sizing: { horizontalSizing: 'fill', minWidth: 160 } });
  const titleFlow = flexBox(titles, 'column', 1);
  await add(titleFlow, await label('Dashboard title', 'Project operations', 285, 32, 'ink', { height: 38 }));
  await add(titleFlow, await label('Header subtitle', 'Workspace / Sprint 24 / Live overview', 295, 14, 'muted', { height: 20 }));
  await add(header, actions[1].instance());
  await add(header, actions[0].instance());

  await add(main, await label('Metrics section heading', 'Delivery pulse', 300, 21, 'ink', { height: 28 }));
  const metrics = frame('Three-column metric grid', 882, 88);
  await add(main, metrics, fill);
  const grid = metrics.addGridLayout(); grid.dir = 'row'; grid.columnGap = 14;
  tracks(grid, 'rows', [['fixed', 88]]); tracks(grid, 'columns', [['flex', 1], ['flex', 1], ['flex', 1]]);
  await bind(metrics, 'spacing', 'columnGap');
  for (const [i, [metric, value, note]] of [['Open projects', '12', '+2 this sprint'], ['Tasks on track', '34', 'Across 6 teams'], ['Blocked tasks', '3', 'Needs attention']].entries()) {
    const card = await paint(`Metric ${metric}`, 262, 88, 'surface'); card.borderRadius = 11;
    await add(grid, card, { cell: [1, i + 1], sizing: { horizontalSizing: 'fill', verticalSizing: 'fill' } });
    const layout = flexBox(card, 'column', 0, [7, 9, 7, 12]);
    await add(layout, await label(`${metric} name`, metric, 139, 13, 'muted', { height: 18 }));
    await add(layout, await label(`${metric} value`, value, 122, 28, 'ink', { height: 35 }));
    await add(layout, await label(`${metric} note`, note, 145, 12, 'accent', { height: 16 }));
  }

  await add(main, await label('Work section heading', 'Work queue', 300, 21, 'ink', { height: 28 }));
  const panel = await paint('Flexible task panel', 882, 363, 'rail'); panel.borderRadius = 13;
  await add(main, panel, hug);
  const queue = flexBox(panel, 'column', 14, [11, 12, 13, 12]); await bind(panel, 'spacing', 'rowGap');
  await add(queue, await label('Queue caption', 'SPRINT 24   /   UPCOMING', 282, 12, 'accent', { spacing: .6, height: 18 }));
  for (const [i, [name, body]] of [
    ['Update sprint milestones', null],
    ['Review stakeholder feedback', 'Read the consolidated launch notes for the workspace redesign. Capture actionable feedback from product, engineering and customer success, then notify the team leads about the decisions that need review.'],
    ['Publish delivery summary', 'Summarize the settled milestones.\nInclude outstanding decisions in the weekly brief.'],
  ].entries()) {
    const copy = taskDefinition.instance();
    await add(queue, copy, hug);
    if (body) {
      copy.children.find(shape => shape.name === 'Task heading row').children.find(shape => shape.name === 'Task title').characters = name;
      copy.children.find(shape => shape.name === 'Task description').characters = body;
    }
    if (i === 1) {
      const status = copy.children.find(shape => shape.name === 'Task heading row').children.find(shape => shape.isComponentHead());
      status.switchVariant(0, 'Review');
      await settled(() => copy.children.find(shape => shape.name === 'Task heading row').children.some(shape => shape.isComponentHead() &&
        shape.component()?.id === badges[1].id), 'Nested Review badge');
    }
  }
  const footer = frame('Flow footer', 882, 25);
  await add(main, footer, fill);
  const footerFlow = flexBox(footer, 'row', 10, undefined, 'center'); footerFlow.justifyContent = 'space-between';
  await add(footerFlow, await label('Footer report', 'ATLAS / WORKSPACE INTELLIGENCE', 276, 12, 'muted', { spacing: .4, height: 16 }));
  await add(footerFlow, await label('Footer state', 'SYSTEMS NOMINAL', 116, 12, 'accent', { height: 16 }));
  await board.waitForLayoutUpdate();
  return board;
}

penpot.ui.onMessage(async action => {
  try {
    if (penpot.version !== '2.20.0' || penpot.currentPage?.id !== pageId) throw Error('Open the designated Penpot 2.20.0 fixture page.');
    if (action === 'Probe' || action === 'Probe reference') {
      const board = await probe();
      if (action === 'Probe reference') await autoProbe(board);
      penpot.selection = [board];
      const report = snapshot(board);
      penpot.flags.naturalChildOrdering = false;
      const raw = snapshot(board);
      penpot.flags.naturalChildOrdering = true;
      const reference = action === 'Probe reference'
        ? { png: await board.export({ type: 'png', scale: 1 }), svg: await board.export({ type: 'svg', scale: 1 }) } : undefined;
      penpot.ui.sendMessage({ version: penpot.version, renderer: penpot.currentFile.features, board: report, raw, reference });
      return;
    }
    if (!['Author ATLAS', 'Light', 'Dark', 'Compact'].includes(action)) return;
    const existing = penpot.currentPage.root.children.find(shape => shape.name === boardName);
    const board = existing ?? (action === 'Author ATLAS' ? await author() : undefined);
    if (!board) throw Error('ATLAS board not found.');
    if (existing && action === 'Author ATLAS') {
      const visit = shape => {
        if (shape.type === 'text' && shape.name === 'Task description') shape.growType = 'auto-height';
        for (const nested of shape.children ?? []) visit(nested);
      };
      visit(existing);
      const main = penpot.library.local.components.find(item => item.name === 'Task Card')?.mainInstance();
      if (main) visit(main);
    }
    const catalog = penpot.library.local.tokens;
    const theme = catalog.themes.find(item => item.name === (action === 'Dark' ? 'Dark' : 'Light'));
    if (!theme.active) theme.toggleActive();
    const width = action === 'Compact' ? 936 : 1160;
    if (Math.abs(board.width - width) > .01) board.resize(width, 822);
    const color = palette.canvas[action === 'Dark' ? 1 : 0].toLowerCase();
    await settled(() => theme.active && board.fills[0]?.fillColor?.toLowerCase() === color && Math.abs(board.bounds.width - width) < .02, 'ATLAS theme and width');
    await board.waitForLayoutUpdate();
    penpot.selection = [board];
    const reference = action !== 'Author ATLAS' ? { png: await board.export({ type: 'png', scale: 1 }), svg: await board.export({ type: 'svg', scale: 1 }) } : undefined;
    penpot.ui.sendMessage({ version: penpot.version, renderer: penpot.currentFile.features, board: snapshot(board),
      theme: theme.name, canvas: board.fills[0]?.fillColor, reference });
  } catch (error) { penpot.ui.sendMessage({ error: String(error) }); }
});
