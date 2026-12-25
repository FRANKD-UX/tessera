/* global penpot */
const pageId = '__PAGE__';
const boardName = 'AUREL — Portfolio overview';
penpot.ui.open('AUREL synthetic fixture author', 'http://localhost:19015/author.html', { width: 430, height: 250 });

async function author(catalog, existing) {
  if (!existing && (penpot.currentPage.root.children.length || catalog.sets.some(set => set.name.startsWith('AUREL/')))) {
    throw new Error('AUREL needs a fresh disposable file and designated empty page.');
  }
  const set = name => existing ? catalog.sets.find(set => set.name === name) : catalog.addSet({ name });
  const core = set('AUREL/Foundation');
  const light = set('AUREL/Light palette');
  const dark = set('AUREL/Dark overrides');
  const getTheme = name => existing ? catalog.themes.find(theme => theme.group === 'AUREL appearance' && theme.name === name)
    : catalog.addTheme({ group: 'AUREL appearance', name });
  const lightTheme = getTheme('Light');
  const darkTheme = getTheme('Dark');
  if (!existing) {
    for (const set of [core, light]) lightTheme.addSet(set);
    for (const set of [core, light, dark]) darkTheme.addSet(set);
  }
  const palette = {
    canvas: ['#EEF2F6', '#0E1523'], sidebar: ['#F9FAFC', '#121D2C'], panel: ['#FFFFFF', '#182436'],
    text: ['#172538', '#F1F5FC'], muted: ['#4B5C71', '#B6C4D7'], line: ['#DCE4EC', '#283A51'],
    accent: ['#126957', '#63DABD'], selected: ['#E0F0EB', '#204135'], positive: ['#156F54', '#72E0B6'],
  };
  const definitions = new Map();
  for (const [name, [a, b]] of Object.entries(existing ? {} : palette)) {
    light.addToken({ type: 'color', name: `palette.${name}`, value: a });
    dark.addToken({ type: 'color', name: `palette.${name}`, value: b });
  }
  if (!lightTheme.active) lightTheme.toggleActive();
  const define = ({name, type, value}) => existing ? core.tokens.find(token => token.name === name) : core.addToken({name, type, value});
  for (const name of Object.keys(palette)) {
    definitions.set(name, define({ type: 'color', name: `semantic.${name}`, value: `{palette.${name}}` }));
  }
  definitions.set('highlight', define({ type: 'color', name: 'semantic.highlight', value: '{semantic.accent}' }));
  definitions.set('radius', define({ type: 'borderRadius', name: 'shape.panel-radius', value: '16' }));
  definitions.set('label', define({ type: 'fontSizes', name: 'type.label', value: '14' }));
  const spacing = define({ type: 'spacing', name: 'space.panel-padding', value: '24' });
  define({ type: 'spacing', name: 'space.dashboard-gutter', value: '{space.panel-padding}' });
  definitions.set('divider', define({ type: 'borderWidth', name: 'stroke.divider', value: '1' }));
  definitions.set('secondary', define({ type: 'opacity', name: 'opacity.secondary', value: '0.78' }));
  const padding = Number(spacing.resolvedValue);
  if (padding !== 24) throw new Error('The active spacing value did not resolve.');

  penpot.flags.naturalChildOrdering = true;
  const board = existing ?? penpot.createBoard();
  if (!existing) {
    board.name = boardName;
    board.x = 0; board.y = 0; board.resize(1200, 800); board.clipContent = true;
  }
  const label = name => name.trim().replace(/\s+/g, ' ');
  const layers = new Map();
  for (const shape of existing?.children ?? []) {
    const name = label(shape.name);
    layers.set(name, [...layers.get(name) ?? [], shape]);
  }
  const layer = (name, create) => {
    if (!existing) return create();
    const shape = layers.get(label(name))?.shift();
    if (!shape) throw new Error(`Synthetic layer not found: ${name}`);
    return shape;
  };
  const bindings = new Map();
  const bind = (shape, token, property = 'fill') => {
    const key = `${token}:${property}`;
    const entry = bindings.get(key) ?? { token, property, shapes: [] };
    entry.shapes.push(shape);
    bindings.set(key, entry);
  };
  const solid = (fillColor, fillOpacity = 1) => ({ fillColor, fillOpacity });
  const paint = (shape, key) => { if (!existing) shape.fills = [solid(palette[key]?.[0] ?? palette.accent[0])]; bind(shape, key); };
  paint(board, 'canvas');
  function place(shape, name, x, y) {
    shape.name = name; board.appendChild(shape); shape.parentX = x; shape.parentY = y;
    return shape;
  }
  function box(name, x, y, width, height, key, radius = 0) {
    const shape = layer(name, () => { const rectangle = penpot.createRectangle(); rectangle.resize(width, height); return place(rectangle, name, x, y); });
    paint(shape, key);
    if (radius === 'panel') { if (!existing) shape.borderRadius = 16; bind(shape, 'radius', 'all'); }
    else if (radius && !existing) shape.borderRadius = radius;
    return shape;
  }
  function text(value, x, y, width, size, key = 'text', token = false) {
    const shape = layer(value, () => {
      const item = penpot.createText(value);
      if (!item) throw new Error('Penpot could not create a text layer.');
      item.fontId = 'sourcesanspro'; item.fontSize = String(size); item.lineHeight = '1.2';
      item.growType = 'fixed'; item.resize(width, size + 16);
      return place(item, value, x, y);
    });
    paint(shape, key);
    if (token) bind(shape, 'label', 'fontSize');
    return shape;
  }
  function path(name, x, y, commands, key) {
    const shape = layer(name, () => { const path = penpot.createPath(); path.d = commands; path.strokes = []; return place(path, name, x, y); });
    if (key) paint(shape, key);
    return shape;
  }
  function panel(name, x, y, w, h) {
    const shape = box(name, x, y, w, h, 'panel', 'panel');
    if (!existing) shape.strokes = [{ strokeColor: palette.line[0], strokeWidth: 1, strokeStyle: 'solid', strokeAlignment: 'inner', strokeOpacity: 1 }];
    bind(shape, 'line', 'strokeColor'); bind(shape, 'divider', 'strokeWidth');
    if (!existing) shape.shadows = [{ style: 'drop-shadow', offsetX: 0, offsetY: 3, blur: 10, spread: 0, color: { color: '#101D30', opacity: .16 } }];
    return shape;
  }
  box('Navigation background', 0, 0, 220, 800, 'sidebar');
  box('Sidebar rule', 219, 0, 1, 800, 'line');
  path('AUREL brand mark', 26, 34, 'M0 23 L13 0 L26 23 L20 23 L13 11 L6 23 Z', 'highlight');
  text('AUREL', 62, 29, 116, 26);
  text('CAPITAL INTELLIGENCE', 26, 75, 177, 12, 'muted');
  text('WORKSPACE', 25, 137, 155, 12, 'muted');
  box('Selected navigation', 17, 161, 186, 40, 'selected', 9);
  path('Navigation caret', 29, 174, 'M0 14 L0 2 L3 2 L3 10 L7 7 L11 9 L16 0 L19 1 L12 13 L7 11 L3 14 Z', 'highlight');
  text('Overview', 56, 169, 132, 16, 'highlight');
  text('Holdings', 56, 220, 132, 16, 'muted');
  text('Performance', 56, 263, 132, 16, 'muted');
  text('Risk monitor', 56, 306, 132, 16, 'muted');
  text('Reports', 56, 349, 132, 16, 'muted');
  box('Navigation footer rule', 25, 719, 170, 1, 'line');
  text('Aurel Research', 26, 736, 160, 15);
  text('Synthetic portfolio', 26, 761, 162, 12, 'muted');

  text('RESEARCH  /  PORTFOLIO', 251, 29, 390, 13, 'muted');
  text('Portfolio overview', 250, 50, 650, 38);
  text('Performance and allocation across the model portfolio.', 251, 103, 675, 17, 'muted');
  box('Date range control', 1009, 65, 163, 37, 'panel', 8);
  text('01 JUN — 30 JUN', 1030, 75, 126, 14, 'muted', true);

  const metrics = [
    ['Net asset value', '$24.86M', '+4.82% this month'], ['Daily return', '+0.74%', '+0.31% vs. benchmark'],
    ['Net exposure', '68.2%', '12 positions'], ['Volatility', '9.40%', '30-day annualized'],
  ];
  for (const [index, [label, amount, note]] of metrics.entries()) {
    const x = 250 + 234 * index;
    panel(`${label} card`, x, 151, 220, 115);
    text(label, x + padding, 167, 171, 14, 'muted', true);
    text(amount, x + padding, 187, 170, 31);
    text(note, x + padding, 228, 179, 13, index < 2 ? 'positive' : 'muted');
  }

  panel('Performance panel', 250, 284, 610, 299);
  text('Portfolio performance', 274, 303, 352, 23);
  text('Net asset value  /  indexed to 100', 275, 342, 400, 14, 'muted', true);
  box('Chart legend mark', 725, 315, 11, 11, 'highlight', 3);
  text('MODEL', 743, 311, 87, 13, 'muted');
  for (const [i, label] of ['112', '108', '104', '100'].entries()) {
    text(label, 276, 371 + i * 46, 38, 13, 'muted');
    box(`Chart grid ${label}`, 317, 383 + i * 46, 513, 1, 'line');
  }
  const area = path('Performance vector area', 318, 398, 'M0 105 L44 95 L88 103 L132 71 L177 77 L221 45 L265 57 L310 23 L354 32 L397 14 L442 21 L510 0 L510 123 L0 123 Z');
  if (!existing) area.fills = [{ fillOpacity: 1, fillColorGradient: { type: 'linear', startX: 0, startY: 0, endX: 0, endY: 1, width: 1,
    stops: [{ offset: 0, color: '#26B494', opacity: .36 }, { offset: 1, color: '#26B494', opacity: .04 }] } }];
  path('Performance vector line', 318, 396, 'M0 105 L44 95 L88 103 L132 71 L177 77 L221 45 L265 57 L310 23 L354 32 L397 14 L442 21 L510 0 L510 4 L442 25 L397 18 L354 36 L310 27 L265 61 L221 49 L177 81 L132 75 L88 107 L44 99 L0 109 Z', 'highlight');
  for (const [i, label] of ['01 JUN', '08 JUN', '15 JUN', '22 JUN', '30 JUN'].entries()) text(label, 320 + i * 119, 541, 58, 12, 'muted');

  panel('Allocation panel', 878, 284, 294, 299);
  text('Asset allocation', 902, 303, 245, 23);
  text('By market value', 903, 342, 224, 14, 'muted', true);
  for (const [index, [label, percent, length]] of [['Global equities', '52%', 127], ['Fixed income', '29%', 70], ['Alternatives', '13%', 32], ['Cash', '6%', 15]].entries()) {
    const y = 375 + index * 45;
    text(label, 903, y, 150, 14, 'text', true);
    text(percent, 1109, y, 50, 14, 'muted', true);
    box(`${label} track`, 903, y + 24, 244, 6, 'line', 3);
    const bar = box(`${label} allocation bar`, 903, y + 24, length, 6, 'highlight', 3);
    if (index > 0) bind(bar, 'secondary', 'opacity');
  }

  panel('Holdings panel', 250, 601, 922, 169);
  text('Top holdings', 274, 616, 267, 22);
  for (const [x, value] of [[275, 'INSTRUMENT'], [605, 'ASSET CLASS'], [850, 'WEIGHT'], [1024, '1M RETURN']]) text(value, x, 650, 170, 12, 'muted');
  box('Holdings header divider', 274, 674, 872, 1, 'line');
  for (const [i, row] of [['Atlas Global Equity', 'Equity', '18.4%', '+5.12%'], ['Meridian Treasury Fund', 'Fixed income', '14.1%', '+1.44%']].entries()) {
    row.forEach((value, index) => text(value, [275, 605, 850, 1024][index], 681 + i * 34, 241, 14, index === 3 ? 'positive' : 'text', true));
  }
  box('Holdings row divider', 274, 708, 872, 1, 'line');
  for (const { token, property, shapes } of bindings.values()) {
    try {
      const definition = definitions.get(token);
      const corners = ['borderRadiusTopLeft', 'borderRadiusTopRight', 'borderRadiusBottomRight', 'borderRadiusBottomLeft'];
      const properties = property === 'all' ? corners : [property];
      const pending = shapes.filter(shape => property === 'all'
        ? Object.values(shape.tokens ?? {}).filter(name => name === definition.name).length < 4
        : shape.tokens?.[property] !== definition.name);
      if (!pending.length) continue;
      definition.applyToShapes(pending, properties);
      // A subsequent write to a layer must wait for the previous token application to settle.
      for (let attempt = 0; attempt < 30; attempt++) {
        if (pending.every(shape => properties.every(key => shape.tokens?.[key] === definition.name))) break;
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      if (pending.some(shape => properties.some(key => shape.tokens?.[key] !== definition.name))) {
        throw new Error('Penpot did not confirm the requested binding.');
      }
    } catch (error) { throw new Error(`Binding ${token} to ${property}: ${error}`); }
  }
  await board.waitForLayoutUpdate();
  return board;
}

penpot.ui.onMessage(async action => {
  if (!['author', 'rebind', 'Light', 'Dark', 'read'].includes(action)) return;
  try {
    if (penpot.version !== '2.20.0' || penpot.currentPage?.id !== pageId) throw new Error('Open the designated Penpot 2.20.0 synthetic page.');
    const catalog = penpot.library.local.tokens;
    const existing = penpot.currentPage.root.children.find(shape => shape.name === boardName);
    const board = action === 'author' ? await author(catalog) : action === 'rebind' && existing ? await author(catalog, existing) : existing;
    if (!board) throw new Error('AUREL board not found.');
    if (action === 'Light' || action === 'Dark') {
      const theme = catalog.themes.find(theme => theme.group === 'AUREL appearance' && theme.name === action);
      if (!theme.active) theme.toggleActive();
      await board.waitForLayoutUpdate();
      const canvas = catalog.sets.find(set => set.name === 'AUREL/Foundation').tokens.find(token => token.name === 'semantic.canvas');
      const painted = () => theme.active && typeof canvas.resolvedValue === 'string' &&
        board.fills[0]?.fillColor?.toLowerCase() === canvas.resolvedValue.toLowerCase();
      for (let attempt = 0; attempt < 80 && !painted(); attempt++) await new Promise(resolve => setTimeout(resolve, 150));
      if (!painted()) throw new Error(`The ${action} theme became active without updating the board fill.`);
    }
    penpot.selection = [board];
    const reference = action === 'Light' || action === 'Dark' ? {
      png: await board.export({ type: 'png', scale: 1 }),
      svg: await board.export({ type: 'svg', scale: 1 }),
    } : undefined;
    penpot.ui.sendMessage({ version: penpot.version, board: board.name, canvas: board.fills[0]?.fillColor, renderer: penpot.currentFile.features,
      sets: catalog.sets.map(set => ({ id: set.id, name: set.name, active: set.active, tokens: set.tokens.map(token => ({ id: token.id, name: token.name, type: token.type, value: token.value, resolved: token.resolvedValue })) })),
      themes: catalog.themes.map(theme => ({ name: theme.name, group: theme.group, id: theme.id, active: theme.active, setIds: theme.activeSets.map(set => set.id) })),
      bindings: [board, ...board.children].map(shape => ({ id: shape.id, name: shape.name, tokens: shape.tokens })).filter(shape => Object.keys(shape.tokens ?? {}).length),
      reference,
    });
  } catch (error) { penpot.ui.sendMessage({ error: String(error) }); }
});
