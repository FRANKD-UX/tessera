penpot.ui.open('Tessera M0 read-only probe', 'http://localhost:19002/probe.html', {width: 450, height: 460});
penpot.ui.onMessage(async (message) => {
  if (message !== 'tessera-m0-read') return;
  const report = {};
  const check = async (name, probe) => {
    try { report[name] = await probe(); }
    catch (error) { report[name] = { error: String(error) }; }
  };
  const page = penpot.currentPage;
  const pageRoot = page?.root.id;
  const isBoard = shape => shape.type === 'board' && shape.id !== pageRoot;
  const boards = (page?.findShapes({type: 'board'}) ?? []).filter(isBoard);
  const first = penpot.selection.find(isBoard) ?? boards[0];
  const shapes = (page?.findShapes() ?? []).filter(shape => shape.id !== pageRoot);
  const text = shapes.find(s => s.type === 'text');
  const media = shapes.flatMap(s => s.fills ?? []).find(f => f.fillImage)?.fillImage;
  await check('version', () => penpot.version);
  await check('features', () => penpot.currentFile?.features);
  await check('tree', () => ({ selection: penpot.selection.map(s => s.type), boardCount: boards.length, board: first?.name, children: first?.children.map(s => [s.type, s.name]), width: first?.width, height: first?.height }));
  if (!first) {
    report.fixture = {error: 'Select a synthetic board before running the probe.'};
    penpot.ui.sendMessage({type:'tessera-m0-result', report, assets: {}}, true);
    return;
  }
  await check('html', () => penpot.generateMarkup([first], {type: 'html'}));
  await check('svgMarkup', () => penpot.generateMarkup([first], {type: 'svg'}));
  await check('css', () => penpot.generateStyle([first], {type: 'css', includeChildren: true}));
  await check('fontFaces', async () => text ? await penpot.generateFontFaces([text]) : null);
  const assets = {};
  for (const type of ['png', 'svg']) {
    await check(`native-${type}`, async () => {
      const bytes = await first.export({type, scale: 1});
      assets[`reference.${type}`] = bytes;
      return {length: bytes.length, signature: Array.from(bytes.slice(0, 8))};
    });
  }
  await check('nodes', () => shapes.map(s => ({
    id: s.id, parent: s.parent?.id, parentIndex: s.parentIndex, name: s.name, type: s.type,
    children: s.children?.map(child => child.id), bounds: s.bounds, rotation: s.rotation,
    visible: s.visible, horizontal: s.constraintsHorizontal, vertical: s.constraintsVertical,
    childLayout: s.layoutChild && {absolute: s.layoutChild.absolute, horizontalSizing: s.layoutChild.horizontalSizing},
    cell: s.layoutCell && {row: s.layoutCell.row, column: s.layoutCell.column, rowSpan: s.layoutCell.rowSpan, columnSpan: s.layoutCell.columnSpan},
  })));
  const readLayout = layout => ({
    direction: layout.dir, rowGap: layout.rowGap, columnGap: layout.columnGap,
    padding: [layout.topPadding, layout.rightPadding, layout.bottomPadding, layout.leftPadding],
    alignItems: layout.alignItems, justifyContent: layout.justifyContent,
  });
  await check('layout', () => boards.map(s => ({
    id: s.id, name: s.name, flex: s.flex && readLayout(s.flex),
    grid: s.grid && {...readLayout(s.grid), rows: s.grid.rows, columns: s.grid.columns},
  })));
  await check('text', () => text ? {characters:text.characters, family:text.fontFamily, range:text.getRange(0, 1).fontFamily} : null);
  await check('media', async () => { if (!media) return null; const bytes = await media.data(); assets['original-image.bin'] = bytes; return {mtype: media.mtype, length: bytes.length, signature:Array.from(bytes.slice(0, 8))}; });
  await check('tokens', () => {
    const catalog = penpot.library.local.tokens;
    return {
      sets: catalog.sets.map(s => ({id:s.id, name:s.name, active:s.active, tokens:s.tokens.map(t => ({
        id:t.id, name:t.name, value:t.value, resolved:t.resolvedValueString, type:t.type,
      }))})),
      themes: catalog.themes.map(t => ({id:t.id, group:t.group, name:t.name, active:t.active, sets:t.activeSets.map(s => s.id)})),
      bindings: shapes.filter(s => Object.keys(s.tokens ?? {}).length).map(s => [s.id,s.tokens]),
    };
  });
  const definition = c => ({
    id:c.id, library:c.libraryId, name:c.name, main:c.mainInstance()?.id,
    variant:c.isVariant(), props:c.variantProps,
  });
  await check('components', () => ({
    definitions: penpot.library.local.components.map(c => ({
      ...definition(c), variants: c.variants?.variantComponents().map(definition),
    })),
    instances: shapes.filter(s => s.isComponentInstance()).map(s => ({
      id:s.id, name:s.name, component:s.component()?.id, reference:s.componentRefShape()?.id,
    })),
  }));
  await check('interactions', () => shapes.flatMap(s => s.interactions.map(i => ({
    source:s.id, trigger:i.trigger, delay:i.delay, action:i.action.type, target:i.action.destination?.id,
    preserveScroll:i.action.preserveScrollPosition, anchor:i.action.relativeTo?.id,
    position:i.action.position, animation:i.action.animation,
  }))));
  penpot.ui.sendMessage({type:'tessera-m0-result', report, assets}, true);
});
