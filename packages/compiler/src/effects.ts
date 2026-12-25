import type { Fill, Node } from '@tessera/ir';
import { observation, stringLiteral, withOpacity, withTokenOpacity } from './style-values';
import type { PropertyToken } from './tokens';

type Paint = Extract<Fill, { value: unknown }>['value'];
type Gradient = Extract<Paint, { kind: 'gradient' }>;
type EffectFinding = (code: string, path: string, reason: string) => void;

export function simpleTransform(node: Node, parent?: Node) {
  return Boolean(parent?.type === 'board' && parent.parent === null && !hasTransform(parent) &&
    (node.type === 'rectangle' || node.type === 'ellipse') && !node.children.length && node.geometry.localSize &&
    !observation(node.geometry.flipX) && !observation(node.geometry.flipY) && !observation(node.geometry.matrix) && observation(node.geometry.rotation));
}

export function hasTransform(node: Node) {
  return Boolean(observation(node.geometry.rotation) || observation(node.geometry.flipX) ||
    observation(node.geometry.flipY) || observation(node.geometry.matrix));
}

function svgGradient(fill: Gradient, id: string, width: number, height: number, originX: number, originY: number) {
  const x = originX + fill.startX * width;
  const y = originY + fill.startY * height;
  const endX = originX + fill.endX * width;
  const endY = originY + fill.endY * height;
  const dx = endX - x;
  const dy = endY - y;
  const stops = fill.stops.map(stop => `<stop offset={${stop.offset}} stopColor="${withOpacity(stop.color, stop.opacity)}" />`).join('');
  if (fill.type === 'linear') {
    return `<linearGradient id={${id}} gradientUnits="userSpaceOnUse" x1={${x}} y1={${y}} x2={${endX}} y2={${endY}}>${stops}</linearGradient>`;
  }
  const angle = Math.atan2(dy, dx) * 180 / Math.PI + 90;
  return `<radialGradient id={${id}} gradientUnits="userSpaceOnUse" cx={0} cy={0} r={${Math.hypot(dx, dy)}} gradientTransform="translate(${x} ${y}) rotate(${angle}) scale(${fill.width * width / height} 1)">${stops}</radialGradient>`;
}

export function renderSvgPaint(node: Node, size: { width: number; height: number }, vector: string | undefined,
  fills: (Paint | undefined)[], token: PropertyToken, report: EffectFinding) {
  const { width, height } = size;
  if (width <= 0 || height <= 0) {
    report('SVG_PAINT_GEOMETRY', 'paint.fills', 'Vector or layered paint needs a positive viewport.');
    return { markup: '', usesGradient: false };
  }
  const defs: string[] = [];
  const items: string[] = [];
  const { x, y } = node.geometry.pageBounds;
  const pathElement = vector ? `<path d={${stringLiteral(vector)}} transform="translate(${-x} ${-y})"` : '';
  const shape = vector ? pathElement : `<rect width={${width}} height={${height}}`;
  for (const [index, fill] of fills.entries()) {
    if (!fill || fill.kind === 'image') continue;
    const opacity = observation(fill.opacity);
    if (opacity === undefined) {
      report('SVG_PAINT_OPACITY', `paint.fills.${index}.opacity`, 'Paint opacity is unavailable.');
      continue;
    }
    if (fill.kind === 'solid') {
      const color = index === 0 ? token('fill', fill.color, 'color') : fill.color;
      items.unshift(`${shape} fill="${withTokenOpacity(color, opacity)}" />`);
    }
    else {
      const id = `paintId + '-${index}'`;
      defs.push(svgGradient(fill, id, width, height, vector ? x : 0, vector ? y : 0));
      items.unshift(`${shape} fill={'url(#' + ${id} + ')'} fillOpacity={${opacity}} />`);
    }
  }
  if (vector) {
    for (const [index, slot] of [...(node.paint.strokes ?? []).entries()].reverse()) {
      const stroke = observation(slot);
      if (!stroke) continue;
      if (stroke.alignment !== 'center') {
        report('VECTOR_STROKE', 'paint.strokes', 'Only centered solid vector strokes are emitted.');
        continue;
      }
      const color = index === 0 ? token('strokeColor', stroke.color, 'color') : stroke.color;
      const width = index === 0 ? token('strokeWidth', `${stroke.width}px`, 'dimension', 'borderWidth') : `${stroke.width}px`;
      items.push(`${pathElement} fill="none" stroke="${withTokenOpacity(color, stroke.opacity)}" strokeWidth="${width}" />`);
    }
  }
  const definitions = defs.length ? `<defs>${defs.join('')}</defs>` : '';
  return { markup: `<svg aria-hidden="true" className={styles.${vector ? 'vectorPaint' : 'surfacePaint'}} viewBox="0 0 ${width} ${height}">${definitions}${items.join('')}</svg>`, usesGradient: defs.length > 0 };
}

export function renderEffects(node: Node, declarations: string[], selector: string, webgl: boolean,
  features: Set<string>, token: PropertyToken, report: EffectFinding) {
  const surface = node.type === 'rectangle' || node.type === 'ellipse' || node.type === 'board';
  const fill = observation(observation(node.paint.fills)?.[0]);
  const paintedSurface = surface && (fill?.kind === 'solid' || fill?.kind === 'gradient');
  const inset: string[] = [];
  const outer: string[] = [];
  const sigma = (radius: number) => radius > 0 ? radius / Math.sqrt(3) + 0.5 : 0;
  const strokes = (node.paint.strokes ?? []).flatMap(slot => 'value' in slot ? [slot.value] : []);
  if (surface && strokes.every(stroke => stroke.alignment === 'inner') && strokes.length <= 1) {
    for (const stroke of strokes) {
      const color = token('strokeColor', stroke.color, 'color');
      const width = token('strokeWidth', `${stroke.width}px`, 'dimension', 'borderWidth');
      inset.push(`inset 0 0 0 ${width} ${withTokenOpacity(color, stroke.opacity)}`);
      features.add('uniform solid inner surface stroke');
    }
  } else if (strokes.length && !(node.type === 'path' && observation(node.geometry.pathData) && !hasTransform(node))) {
    report('STROKE_GEOMETRY', 'paint.strokes', 'Only one inner stroke on a rectangular or elliptical surface is emitted.');
  }
  const shadows = (node.paint.shadows ?? []).flatMap(slot => 'value' in slot ? [slot.value] : []);
  if (shadows.length && (!paintedSurface || !webgl || node.children.length && node.type !== 'board' ||
      node.type === 'board' && shadows.some(shadow => shadow.style !== 'drop-shadow'))) {
    report('SHADOW_GEOMETRY', 'paint.shadows', 'Surface shadows require a filled WebGL leaf, or a filled board with outer shadows only.');
  } else {
    for (const shadow of shadows) {
      const size = `${shadow.offsetX}px ${shadow.offsetY}px ${2 * sigma(shadow.blur)}px ${shadow.spread}px`;
      const color = withOpacity(shadow.color, shadow.opacity);
      if (shadow.style === 'inner-shadow') inset.push(`inset ${size} ${color}`);
      else outer.push(`${size} ${color}`);
      features.add(`${shadow.style} on filled surfaces`);
    }
  }
  if (outer.length) {
    const value = outer.join(', ');
    declarations.push(`box-shadow: ${shadows.every(shadow => shadow.style === 'drop-shadow') ? token('shadow', value, 'shadow') : value}`);
  }
  const blur = observation(node.paint.blur);
  const backgroundBlur = observation(node.paint.backgroundBlur);
  if (blur) {
    if (webgl && surface && !node.children.length) {
      declarations.push(`filter: blur(${sigma(blur)}px)`);
      features.add('surface layer blur');
    }
    else report('LAYER_BLUR_GEOMETRY', 'paint.blur', 'Layer blur is qualified for WebGL rectangular and elliptical leaves.');
  }
  if (backgroundBlur) {
    if (webgl && surface && !node.children.length) {
      declarations.push(`backdrop-filter: blur(${sigma(backgroundBlur)}px)`);
      features.add('surface backdrop blur');
    }
    else report('BACKGROUND_BLUR_GEOMETRY', 'paint.backgroundBlur', 'Backdrop blur is qualified for WebGL rectangular and elliptical leaves.');
  }
  const blend = observation(node.paint.blend);
  if (blend) {
    if (node.parent && !node.children.length) {
      declarations.push(`mix-blend-mode: ${blend}`);
      features.add('leaf blend modes');
    }
    else report('BLEND_GEOMETRY', 'paint.blend', 'Only individual layers can blend with their backdrop.');
  }
  if (!inset.length) return undefined;
  // Insets and strokes must sit above the fill without shifting the layer's content box.
  return { selector: `${selector}Inset`, declarations: ['position: absolute', 'inset: 0', 'border-radius: inherit',
    'pointer-events: none', `box-shadow: ${inset.join(', ')}`] };
}

export function maskRadii(group: Node, source: Node | undefined) {
  if (!source || source.sourceIndex !== 0 || source.type !== 'rectangle' || source.children.length || hasTransform(source) ||
      observation(source.visible) === false || (observation(source.paint.opacity) ?? 1) !== 1) return undefined;
  const { strokes, shadows, blur, backgroundBlur, blend } = source.paint;
  if (strokes?.length || shadows?.length || blur || backgroundBlur || blend) return undefined;
  const fills = observation(source.paint.fills);
  const fill = observation(fills?.[0]);
  if (fills?.length !== 1 || fill?.kind !== 'solid' || observation(fill.opacity) !== 1 ||
      !/^#[\da-f]{6}(?:ff)?$/i.test(fill.color)) return undefined;
  const pos = observation(source.geometry.parentPosition);
  const { width, height } = source.geometry.pageBounds;
  if (!pos || width <= 0 || height <= 0 || Math.abs(pos.x) > 0.01 || Math.abs(pos.y) > 0.01 ||
      Math.abs(width - group.geometry.pageBounds.width) > 0.01 || Math.abs(height - group.geometry.pageBounds.height) > 0.01) return undefined;
  return observation(source.paint.cornerRadii) ?? [0, 0, 0, 0];
}
