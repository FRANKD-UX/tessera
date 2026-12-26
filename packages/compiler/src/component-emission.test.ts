import { describe, expect, it, vi } from 'vitest';
import { componentKey } from '@tessera/ir';
import type { ComponentRecord, DesignIR, Node } from '@tessera/ir';
import { emitComponents } from './component-emission';
import type { Layer } from './component-emission';

function definition(id: string, name = id): ComponentRecord {
  return { id: componentKey('library', id), libraryId: 'library', definitionId: id, mainShapeId: `${id}-main`, name, path: '' };
}
function layer(id: string, record: ComponentRecord, options: {
  parent?: string; children?: string[]; label?: string; slot?: string; text?: string; left?: string;
} = {}): Layer {
  const node = { id, parent: options.parent ?? 'board', children: options.children ?? [], name: { state: 'value', value: options.label ?? record.name },
    component: { state: 'value', value: record.id }, componentPart: { head: options.slot === undefined, main: false, comparison: 'derived',
      referenceId: options.slot ?? record.mainShapeId, differences: [] } } as unknown as Node;
  return { node, selector: id, functionName: `Layer${id}`, tag: options.text ? 'p' : 'div', declarations: ['position: absolute',
    `left: ${options.left ?? '10px'}`, 'top: 40px', 'background-color: var(--semantic-surface)'], rules: [], baseline: false,
    complex: false, text: options.text };
}
function emit(records: ComponentRecord[], input: Layer[]) {
  const report = vi.fn();
  const ir = { components: records, nodes: input.map(item => item.node) } as DesignIR;
  return { report, ...emitComponents(ir, new Map(input.map(item => [item.node.id, item])), 'src/styles/board.module.css', report) };
}

describe('definition-backed component emission', () => {
  it('emits one shared JSX body and style for repeated copies, with authored slot props', () => {
    const card = definition('card', 'Product Card');
    const result = emit([card], [layer('1', card, { children: ['2'] }), layer('2', card,
      { parent: '1', slot: 'caption', label: 'Product name', text: 'Oak chair' }),
    layer('3', card, { children: ['4'], left: '52px' }), layer('4', card,
      { parent: '3', slot: 'caption', label: 'Product name', text: 'Ash chair' })]);
    const source = result.files['src/components/ProductCard/ProductCard.tsx']!;
    expect(source.match(/export function ProductCard\(/g)).toHaveLength(1);
    expect(source).toContain('productName?: string');
    expect(result.discarded.size).toBe(2);
    expect(result.replaced.get('3')).toContain('productName={"Ash chair"}');
    expect(result.files['src/components/ProductCard/ProductCard.module.css']).toContain('var(--semantic-surface)');
    expect(result.report).not.toHaveBeenCalled();
  });

  it('does not infer correspondence from matching labels when public counterpart IDs differ', () => {
    const card = definition('card');
    const result = emit([card], [layer('1', card, { children: ['2'] }), layer('2', card, { parent: '1', slot: 'slot-a', label: 'Label' }),
      layer('3', card, { children: ['4'] }), layer('4', card, { parent: '3', slot: 'slot-b', label: 'Label' })]);
    expect(result.replaced.has('3')).toBe(false);
    expect(result.report).toHaveBeenCalledWith('3', 'COMPONENT_STRUCTURE_DIFFERENT', 'component', expect.any(String), expect.any(String));
  });

  it('can share an identical resolved body for a known definition without inventing child overrides', () => {
    const card = definition('card');
    const first = layer('2', card, { parent: '1', slot: 'slot', text: 'Same' });
    const second = layer('4', card, { parent: '3', slot: 'slot', text: 'Same' });
    second.node.componentPart = { head: false, main: false, comparison: 'unavailable', differences: [] };
    const layers = [layer('1', card, { children: ['2'] }), first, layer('3', card, { children: ['4'], left: '52px' }), second];
    expect(emit([card], layers).replaced.size).toBe(2);
    second.text = 'Different';
    const result = emit([card], layers);
    expect(result.replaced.size).toBe(0);
    expect(result.report).toHaveBeenCalledWith('3', 'COMPONENT_COUNTERPART_UNVERIFIED', 'component', expect.any(String), expect.any(String));
  });

  it('diagnoses recursive families even when the resolved instance tree is finite', () => {
    const a = definition('a');
    const b = definition('b');
    const result = emit([a, b], [layer('1', a, { children: ['2'] }), layer('2', b, { parent: '1', children: ['3'] }),
      layer('3', a, { parent: '2' })]);
    expect(result.replaced.size).toBe(0);
    expect(result.report.mock.calls.every(call => call[1] === 'COMPONENT_RECURSION')).toBe(true);
  });
});
