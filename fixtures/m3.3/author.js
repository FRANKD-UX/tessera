penpot.ui.open('M3.3 synthetic effects author', 'http://localhost:19012/author.html', { width: 330, height: 190 });
penpot.ui.onMessage(async message => {
  if (message !== 'build-m33-fixture') return;
  try {
    if (penpot.version !== '2.20.0' || penpot.currentPage?.id !== '__PAGE__' || penpot.currentPage.root.children.length) {
      throw new Error('Select the designated empty synthetic page first.');
    }
    penpot.flags.naturalChildOrdering = true;
    const board = penpot.createBoard();
    board.name = 'Nocturne telemetry';
    board.x = 0; board.y = 0; board.resize(880, 600); board.clipContent = true;
    const solid = (color, opacity = 1) => ({ fillColor: color, fillOpacity: opacity });
    const gradient = (type, startX, startY, endX, endY, width, stops) => ({ fillColorGradient: {
      type, startX, startY, endX, endY, width, stops: stops.map(([offset, color, opacity = 1]) => ({ offset, color, opacity })),
    }, fillOpacity: 1 });
    const shadow = (style, offsetX, offsetY, blur, spread, color, opacity = 1) => ({ style, offsetX, offsetY, blur, spread, color: { color, opacity }, hidden: false });
    const stroke = (color, width = 1, opacity = 1) => [{ strokeColor: color, strokeWidth: width, strokeStyle: 'solid', strokeAlignment: 'inner', strokeOpacity: opacity }];
    board.fills = [solid('#0B101D')];

    function place(shape, name, x, y, parent = board) {
      shape.name = name;
      parent.appendChild(shape);
      shape.parentX = x;
      shape.parentY = y;
      return shape;
    }

    function box(name, x, y, w, h, fills, options = {}) {
      const shape = options.ellipse ? penpot.createEllipse() : penpot.createRectangle();
      shape.resize(w, h);
      place(shape, name, x, y);
      shape.fills = fills;
      if (typeof options.radius === 'number') shape.borderRadius = options.radius;
      if (Array.isArray(options.radius)) {
        [shape.borderRadiusTopLeft, shape.borderRadiusTopRight, shape.borderRadiusBottomRight, shape.borderRadiusBottomLeft] = options.radius;
      }
      if (options.strokes) shape.strokes = options.strokes;
      if (options.shadows) shape.shadows = options.shadows;
      if (options.blur) shape.blur = { value: options.blur, hidden: false };
      if (options.backgroundBlur) shape.backgroundBlur = { value: options.backgroundBlur, hidden: false };
      if (options.opacity !== undefined) shape.opacity = options.opacity;
      if (options.blend) shape.blendMode = options.blend;
      if (options.rotation) shape.rotation = options.rotation;
      return shape;
    }

    function text(value, x, y, w, h, size, color, spacing = 0) {
      const shape = penpot.createText(value);
      if (!shape) throw Error('Text creation failed.');
      shape.fontId = 'sourcesanspro';
      shape.fontSize = String(size); shape.lineHeight = '1.2'; shape.letterSpacing = String(spacing);
      shape.growType = 'fixed'; shape.resize(w, h);
      place(shape, value, x, y);
      shape.fills = [solid(color)];
      return shape;
    }

    function path(name, x, y, d, fill) {
      const shape = penpot.createPath();
      shape.d = d; shape.fills = [solid(fill)];
      return place(shape, name, x, y);
    }

    box('Header blue field', 36, 8, 150, 48, [solid('#1A315A')], { radius: 22 });
    box('Header light crossing', 167, 9, 96, 43, [solid('#173D54')], { radius: 18, opacity: .77 });
    box('Glass navigation', 32, 17, 816, 44, [solid('#18263B', .59)], { radius: 14, strokes: stroke('#7F95CE', 1, .29), backgroundBlur: 12 });
    box('Hero layered gradients', 32, 78, 816, 236, [
      gradient('radial', .77, .48, .83, .95, .28, [[0, '#466CE7', .75], [.55, '#466CE7', .32], [1, '#466CE7', 0]]),
      gradient('linear', .02, .04, .99, .92, 1, [[0, '#273E70'], [.55, '#171F3E'], [1, '#101A30']]),
    ], { radius: [25, 18, 26, 25] });

    box('Status capsule', 54, 101, 154, 26, [solid('#213258')], { radius: 13, strokes: stroke('#829AF7', 1, .56) });
    text('LIVE TELEMETRY', 68, 107, 122, 19, 12, '#C7D8FF', 1.05);
    text('See the signal.', 51, 138, 449, 70, 58, '#F3F6FF');
    text('Infrastructure observability after dark.', 55, 208, 430, 31, 19, '#B8C9F2');
    box('Launch button gradient', 55, 256, 152, 35, [gradient('linear', 0, 0, 1, .7, 1, [[0, '#BBD0FF'], [1, '#7791FC']])], { radius: 9 });
    text('Explore the console', 69, 265, 133, 21, 14, '#101939');

    box('Console drop and inner shadows', 520, 115, 288, 158, [solid('#111A32', .95)], {
      radius: 15, shadows: [shadow('drop-shadow', 0, 8, 18, 1, '#050915', .8), shadow('inner-shadow', 2, 3, 10, 0, '#7188E4', .37)],
      strokes: stroke('#7392FB', 1, .45),
    });
    text('SYSTEM HEARTBEAT', 540, 134, 208, 22, 13, '#BACAFE', .7);
    path('Vector telemetry trace', 539, 183, 'M 0 32 L 32 28 L 49 39 L 74 9 L 95 22 L 118 15 L 138 25 L 176 3 L 195 14 L 224 0 L 224 5 L 195 20 L 176 9 L 138 31 L 118 21 L 95 28 L 74 16 L 49 45 L 32 34 L 0 38 Z', '#86E5DF');
    text('12.4 ms', 542, 239, 106, 22, 16, '#F1F4FE');
    text('REGION  /  01', 694, 240, 102, 22, 12, '#8497CA');

    text('NOCTURNE', 48, 28, 200, 28, 19, '#F4F6FF', 1.3);
    text('Product', 492, 30, 64, 21, 14, '#CBD3EB');
    text('Signal', 576, 30, 70, 21, 14, '#CBD3EB');
    text('Documentation', 657, 30, 159, 21, 14, '#CBD3EB');

    text('Built for the night shift.', 32, 333, 628, 43, 31, '#EAF0FF');
    box('Atmospheric layer blur', 63, 392, 145, 39, [solid('#2A9DAB')], { ellipse: true, blur: 22, opacity: .8 });
    box('Glass signal card', 32, 391, 254, 145, [solid('#122436', .78)], { radius: 16, strokes: stroke('#4CA4BB', 1, .56), backgroundBlur: 10 });
    box('Interface card independent radii', 313, 391, 254, 145, [solid('#192437')], { radius: [20, 8, 19, 8], strokes: stroke('#7682A3', 2, .57) });
    box('Coverage card rounded surface', 594, 391, 254, 145, [solid('#152639')], { radius: 17 });

    const mask = box('Opaque rounded mask source', 613, 410, 59, 34, [solid('#FFFFFF')], { radius: 9 });
    const chart = box('Masked cyan light', 607, 404, 65, 44, [gradient('linear',0,0,1,1,1,[[0,'#4BC0FF'],[1,'#275876']])], { ellipse: true });
    const chart2 = box('Masked violet light', 645, 419, 43, 32, [solid('#766EFF', .77)], { ellipse: true });
    const masked = penpot.group([mask, chart, chart2]);
    if (masked) { masked.name = 'Coverage rectangular mask'; masked.makeMask(); }

    path('Vector pulse icon', 52, 411, 'M 0 14 L 7 14 L 11 4 L 15 19 L 19 11 L 31 11 L 31 15 L 21 15 L 14 28 L 10 16 L 9 18 L 0 18 Z', '#9CF7E1');
    box('Rotated surface tile', 337, 414, 23, 23, [solid('#AAA4FF')], { radius: 3, rotation: 27 });
    box('Blend base badge', 376, 413, 39, 23, [solid('#3F3C9D')], { radius: 5 });
    box('Screen blend badge', 394, 414, 32, 21, [solid('#167995')], { radius: 5, blend: 'screen' });
    text('Clearer signals', 52, 451, 211, 30, 22, '#F1F6FF');
    text('Less noise. More context.', 52, 491, 214, 25, 15, '#B8CBE1');
    text('Durable interfaces', 333, 451, 214, 30, 22, '#F1F6FF');
    text('Built for demanding stacks.', 333, 491, 216, 25, 15, '#B8CBE1');
    text('Wider coverage', 614, 451, 216, 30, 22, '#F1F6FF');
    text('Know what is still running.', 614, 491, 216, 25, 15, '#B8CBE1');

    box('Board-edge clipped motif', 859, 561, 48, 32, [solid('#21577A')], { ellipse: true });
    box('Status line', 32, 552, 816, 2, [solid('#364460')]);
    text('NOCTURNE LABS  /  OBSERVABILITY', 32, 568, 340, 22, 12, '#8398B8');
    text('SYSTEMS NOMINAL', 700, 568, 143, 22, 12, '#9BDCD2');

    const observed = board.children.map(s => ({ name: s.name, type: s.type, x: s.parentX, y: s.parentY, width: s.width, height: s.height, bounds: s.bounds,
      rotation: s.rotation, fills: s.fills, strokes: s.strokes, blur: s.blur, backgroundBlur: s.backgroundBlur, shadows:s.shadows,
      opacity:s.opacity, blend:s.blendMode, ...(s.type === 'group' ? { mask:s.isMask(), members:s.children.map(c=>[c.name,c.parentIndex,c.parentX,c.parentY,c.width,c.height]) } : {}),
      ...(s.type === 'path' ? { d:s.d } : {}),
    }));
    penpot.selection = [board];
    penpot.ui.sendMessage({ kind: 'done', observed });
  } catch (error) {
    penpot.ui.sendMessage({ kind: 'error', message: String(error) });
  }
});
