import type { Fill, Shape } from '@penpot/plugin-types';
import { componentKey, componentRecordSchema } from '@tessera/ir';
import type { ComponentRecord, Node } from '@tessera/ir';

type Finding = (code: string, path: string, reason: string, resolution: string, loss?: boolean) => string;

function fillValues(fills: Fill[] | 'mixed') {
  if (!Array.isArray(fills)) return fills;
  return fills.map(fill => ({ color: fill.fillColor, opacity: fill.fillOpacity, gradient: fill.fillColorGradient,
    image: fill.fillImage?.id, libraryColor: fill.fillColorRefId, libraryFile: fill.fillColorRefFile }));
}

function snapshot(shape: Shape) {
  return {
    text: shape.type === 'text' ? [shape.characters, shape.fontId, shape.fontSize, shape.fontWeight, shape.lineHeight, shape.letterSpacing, shape.align, shape.textDecoration] : undefined,
    paint: [fillValues(shape.fills), shape.strokes, shape.shadows?.map(({ style, offsetX, offsetY, blur, spread, color, hidden }) =>
      ({ style, offsetX, offsetY, blur, spread, color, hidden })), shape.opacity, shape.blendMode],
    geometry: [shape.width, shape.height, shape.rotation, shape.flipX, shape.flipY,
      shape.borderRadiusTopLeft, shape.borderRadiusTopRight, shape.borderRadiusBottomRight, shape.borderRadiusBottomLeft],
    visibility: shape.visible,
    asset: Array.isArray(shape.fills) ? shape.fills.map(fill => fill.fillImage?.id).filter(Boolean) : [],
    tokens: Object.entries(shape.tokens ?? {}).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0),
  };
}

function withinDefinition(candidate: Shape, mainId: string) {
  let current: Shape | null = candidate;
  for (let depth = 0; current && depth < 64; depth++, current = current.parent) {
    if (current.id === mainId) return true;
  }
  return false;
}

function counterpart(shape: Shape, main: Shape) {
  const seen = new Set<string>([shape.id]);
  let candidate = shape.componentRefShape();
  while (candidate && !seen.has(candidate.id) && seen.size < 16) {
    if (withinDefinition(candidate, main.id)) return candidate;
    seen.add(candidate.id);
    candidate = candidate.componentRefShape();
  }
  return undefined;
}

export function readComponent(shape: Shape, records: Map<string, ComponentRecord>, report: Finding) {
  const unavailable = (reason: string) => ({ component: { state: 'unavailable' as const, diagnosticId: report('COMPONENT_UNAVAILABLE', 'component',
    reason, 'The resolved layer tree is exported; review its Penpot definition or linked library.') } });
  if (!shape.isComponentInstance()) return { component: { state: 'absent' as const } };
  try {
    const definition = shape.component();
    const main = definition?.mainInstance();
    if (!definition || !main) return unavailable('The public component definition or main instance is unavailable.');
    const id = componentKey(definition.libraryId, definition.id);
    const head = shape.isComponentHead();
    const inMain = shape.isComponentMainInstance() && !shape.isComponentCopyInstance();
    if (!records.has(id)) {
      let variant: ComponentRecord['variant'];
      if (definition.isVariant()) {
        const set = definition.variants;
        const values = definition.variantProps;
        if (set && set.properties.length > 0 && set.properties.every(name => typeof values[name] === 'string')) {
          const group = main.parent?.id === set.id ? main.parent.name : definition.path.split('/').filter(Boolean).at(-1);
          variant = { setId: set.id, name: group || definition.name, axes: set.properties.map(name => ({ name, value: values[name]! })) };
        } else {
          report('COMPONENT_VARIANT_METADATA', 'component.variant', 'Penpot did not return complete variant set and axis metadata.', 'Review the authored variant names and definitions.');
        }
      }
      const record = componentRecordSchema.safeParse({ id, name: definition.name, path: definition.path ?? '', libraryId: definition.libraryId,
        definitionId: definition.id, mainShapeId: main.id, variant });
      if (!record.success) return unavailable('The public component identity or metadata is invalid or outside capture bounds.');
      records.set(id, record.data);
    }
    const reference = head ? main : inMain ? shape : counterpart(shape, main);
    const comparison = inMain ? 'definition' : reference ? 'derived' : 'unavailable';
    if (!reference) report('COMPONENT_COUNTERPART_UNAVAILABLE', 'component.counterpart',
      'The public API did not identify a layer on this main instance for comparison.', 'Only the resolved appearance is exported for this layer.', false);
    const componentPart: NonNullable<Node['componentPart']> = { head, main: inMain, comparison, referenceId: reference?.id, differences: [] };
    if (reference && !inMain) {
      const actual = snapshot(shape);
      const base = snapshot(reference);
      componentPart.differences = (Object.keys(actual) as (keyof typeof actual)[])
        .filter(key => JSON.stringify(actual[key]) !== JSON.stringify(base[key]));
    }
    return { component: { state: 'value' as const, value: id }, componentPart };
  } catch {
    return unavailable('Penpot could not read the component relationship from its public API.');
  }
}
