/* global penpot */
penpot.ui.open('KINETIC animation probe', 'http://localhost:19060/probe.html', { width: 440, height: 240 });

function board(name, x, width, height, fillColor) {
  const shape = penpot.createBoard(); shape.name = name; shape.x = x; shape.y = 0;
  shape.resize(width, height); shape.fills = [{ fillColor, fillOpacity: 1 }]; return shape;
}
function layer(parent, name, x, y) {
  const shape = penpot.createRectangle(); shape.name = name; shape.resize(130, 42);
  parent.appendChild(shape); shape.x = parent.x + x; shape.y = parent.y + y; return shape;
}
function read(shape) {
  return shape.interactions.map(({ trigger, delay, action }) => ({ trigger, delay, kind: action.type,
    destination: action.destination?.id, animation: action.animation }));
}

penpot.ui.onMessage(async request => {
  try {
    if (request !== 'probe' || penpot.version !== '2.20.0' || penpot.currentPage?.id !== '__PAGE__') throw Error('Use the disposable KINETIC Penpot 2.20.0 canvas.');
    if (penpot.currentPage.root.children.some(shape => shape.name === 'Motion probe / start')) throw Error('Probe already present.');
    const source = board('Motion probe / start', 0, 768, 500, '#17333A');
    const target = board('Motion probe / target', 850, 768, 500, '#EEE9D8');
    const overlay = board('Motion probe / overlay', 1700, 270, 210, '#BD6639');
    const delayed = board('Motion probe / delayed', 2050, 768, 500, '#5B486E');
    const sources = {};
    const rejected = {};
    function tryAdd(shape, name, trigger, action, delay) {
      try { shape.addInteraction(trigger, action, delay); }
      catch (error) { rejected[name] = String(error); }
    }
    function control(name, x, y, action, parent = source) {
      const shape = layer(parent, name, x, y); sources[name] = shape;
      tryAdd(shape, name, 'click', action); return shape;
    }
    const fade = { type: 'dissolve', duration: 600, easing: 'ease-in-out' };
    control('route dissolve', 24, 25, { type: 'navigate-to', destination: target, animation: fade });
    control('route slide in', 24, 85, { type: 'navigate-to', destination: target, animation:
      { type: 'slide', duration: 700, easing: 'ease-out', direction: 'left', way: 'in', offsetEffect: true } });
    control('route slide out', 24, 145, { type: 'navigate-to', destination: target, animation:
      { type: 'slide', duration: 640, easing: 'ease-in', direction: 'up', way: 'out', offsetEffect: false } });
    control('route push', 24, 205, { type: 'navigate-to', destination: target, animation:
      { type: 'push', duration: 560, easing: 'linear', direction: 'right' } });
    control('overlay slide', 24, 265, { type: 'open-overlay', destination: overlay, position: 'center', addBackgroundOverlay: true,
      animation: { type: 'slide', duration: 680, easing: 'ease', direction: 'down', way: 'out', offsetEffect: true } });
    control('overlay close fade', 24, 25, { type: 'close-overlay', animation: fade }, overlay);
    control('overlay close slide', 24, 85, { type: 'close-overlay', animation:
      { type: 'slide', duration: 650, easing: 'ease-out', direction: 'up', way: 'in', offsetEffect: false } }, overlay);
    control('invalid overlay push', 24, 325, { type: 'open-overlay', destination: overlay, position: 'center', animation:
      { type: 'push', duration: 600, easing: 'linear', direction: 'left' } });
    for (const [index, type] of ['fade', 'smart', 'spring', 'dissolve'].entries()) {
      const animation = type === 'dissolve' ? { type, duration: 620 } : { type, duration: 600, easing: 'linear' };
      control(`test ${type}`, 205, 25 + index * 60, { type: 'navigate-to', destination: target, animation });
    }
    const invalidTimer = layer(source, 'ineligible delayed layer', 400, 25);
    tryAdd(invalidTimer, invalidTimer.name, 'after-delay', { type: 'navigate-to', destination: target }, 500);
    tryAdd(delayed, 'eligible delayed board', 'after-delay', { type: 'navigate-to', destination: target, animation: fade }, 500);
    control('back to start', 25, 25, { type: 'navigate-to', destination: source, animation: fade }, target);
    penpot.selection = [source];
    penpot.ui.sendMessage({ version: penpot.version, boards: { source: source.id, target: target.id, overlay: overlay.id, delayed: delayed.id },
      sources: Object.fromEntries(Object.entries(sources).map(([name, shape]) => [name, { id: shape.id, bounds: shape.bounds, actions: read(shape) }])),
      delay: { board: read(delayed), layer: read(invalidTimer) }, rejected });
  } catch (error) { penpot.ui.sendMessage({ error: String(error) }); }
});
