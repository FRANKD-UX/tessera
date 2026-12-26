/* global penpot */
penpot.ui.open('VELORA synthetic overlay probe', 'http://localhost:19053/probe.html', { width: 450, height: 260 });

function board(name, x, width, height) {
  const result = penpot.createBoard();
  result.name = name; result.x = x; result.resize(width, height);
  return result;
}

function layer(parent, name, x, y) {
  const result = penpot.createRectangle();
  result.name = name; result.resize(96, 36);
  parent.appendChild(result); result.x = parent.x + x; result.y = parent.y + y;
  return result;
}

function read(shape) {
  return (shape.interactions ?? []).map(({ trigger, delay, action }) => ({ trigger, delay, type: action.type,
    destination: action.destination?.id ?? null, relativeTo: action.relativeTo?.id ?? null, position: action.position ?? null,
    manualPositionLocation: action.manualPositionLocation ?? null, closeWhenClickOutside: action.closeWhenClickOutside ?? null,
    addBackgroundOverlay: action.addBackgroundOverlay ?? null }));
}

penpot.ui.onMessage(async request => {
  try {
    if (request !== 'probe' || penpot.currentPage?.id !== '__PAGE__' || penpot.version !== '2.20.0') throw Error('Open the designated disposable Penpot 2.20.0 page.');
    const boardNames = ['Probe: source', 'Probe: overlay', 'Probe: nested'];
    if (penpot.currentPage.root.children.some(shape => boardNames.includes(shape.name))) throw Error('Probe already authored on this canvas.');
    const source = board(boardNames[0], 0, 960, 600);
    const overlay = board(boardNames[1], 1000, 240, 150);
    const nested = board(boardNames[2], 1290, 120, 80);
    const anchor = layer(source, 'Separate anchor', 335, 98);
    const main = layer(source, 'Component trigger', 110, 80);
    const manual = layer(source, 'Manual trigger', 110, 150);
    const automatic = layer(source, 'Default alignment trigger', 110, 220);
    const within = layer(overlay, 'Nested trigger', 33, 45);
    const close = layer(nested, 'Close trigger', 6, 10);
    const custom = { type: 'open-overlay', destination: overlay, relativeTo: anchor, position: 'top-right',
      closeWhenClickOutside: true, addBackgroundOverlay: true };
    const manualAction = { type: 'toggle-overlay', destination: overlay, position: 'manual', manualPositionLocation: { x: 127, y: 64 },
      closeWhenClickOutside: false, addBackgroundOverlay: false };
    main.addInteraction('mouse-enter', custom);
    main.addInteraction('mouse-leave', { type: 'close-overlay', destination: overlay });
    main.addInteraction('click', custom);
    manual.addInteraction('click', manualAction);
    automatic.addInteraction('click', { type: 'open-overlay', destination: overlay, position: 'bottom-center' });
    within.addInteraction('click', { type: 'open-overlay', destination: nested, position: 'center', addBackgroundOverlay: true });
    close.addInteraction('click', { type: 'close-overlay' });
    const extraTriggers = {};
    for (const trigger of ['mouse-over', 'mouse-press', 'hover', 'pointer-enter', 'pointer-leave']) {
      const attempt = layer(source, `Trigger ${trigger}`, 650, 30 + Object.keys(extraTriggers).length * 55);
      try { attempt.addInteraction(trigger, { type: 'open-overlay', destination: overlay, position: 'center' }); }
      catch (error) { extraTriggers[trigger] = { rejected: true, reason: String(error) }; continue; }
      extraTriggers[trigger] = { rejected: false, readback: read(attempt) };
    }
    const component = penpot.library.local.createComponent([main]);
    const copy = component.instance();
    source.appendChild(copy); copy.x = 580; copy.y = 410;
    penpot.selection = [source];
    penpot.ui.sendMessage({ version: penpot.version, source: source.id, destinations: { overlay: overlay.id, nested: nested.id },
      requestedAnchor: anchor.id, requestedManual: manualAction.manualPositionLocation, main: read(main),
      component: { definition: component.id, instance: copy.id, interactions: read(copy) }, manual: read(manual),
      automatic: read(automatic), nested: read(within), closeCurrent: read(close), extraTriggers });
  } catch (error) { penpot.ui.sendMessage({ error: String(error) }); }
});
