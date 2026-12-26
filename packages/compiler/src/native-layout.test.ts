import { describe, expect, it, vi } from 'vitest';
import { flowSchema } from '@tessera/ir';
import type { FlowItem, FlowLayout, Node } from '@tessera/ir';
import { layoutOrder, nativeStyles, supportsAutoGrid, validContainer } from './native-layout';

const common = { rowGap: 5, columnGap: 9, padding: [2, 3, 4, 5] as [number, number, number, number],
  horizontalSizing: 'fix', verticalSizing: 'fix' } as const;
const flex: FlowLayout = { ...common, kind: 'flex', direction: 'row-reverse', wrap: 'wrap' };
const grid: FlowLayout = { ...common, kind: 'grid', direction: 'row', rows: [{ type: 'auto' }],
  columns: [{ type: 'fixed', value: 64 }, { type: 'flex', value: 2 }] };
const item: FlowItem = { absolute: false, horizontalSizing: 'fix', verticalSizing: 'fix', zIndex: 0, margin: [0, 0, 0, 0] };
const absent = { state: 'absent' };
function node(sourceIndex: number, flowItem?: FlowItem, flow?: FlowLayout): Node {
  return { sourceIndex, type: 'rectangle', flowItem, flow, geometry: { rotation: absent, flipX: absent, flipY: absent, matrix: absent,
    pageBounds: { x: 0, y: 0, width: 300, height: 160 } } } as Node;
}
const identity = (_: string, value: string) => value;

describe('native Penpot layout', () => {
  it('preserves reverse-wrap traversal and emits an unflipped physical axis', () => {
    const children = [node(2, item), node(0, item), node(1, item)];
    expect(layoutOrder(flex, children).map(item => item.sourceIndex)).toEqual([0, 1, 2]);
    expect(layoutOrder({ ...flex, direction: 'column' }, children).map(item => item.sourceIndex)).toEqual([2, 1, 0]);
    const styles = nativeStyles(node(0), undefined, flex, undefined, { width: 300, height: 160 }, undefined, false,
      (name, fallback) => name === 'columnGap' ? 'var(--space)' : fallback, vi.fn());
    expect(styles.container).toContain('flex-direction: row');
    expect(styles.container).toContain('flex-wrap: wrap');
    expect(styles.container).toContain('column-gap: var(--space)');
    expect(styles.container).toContain('padding: 2px 3px 4px 5px');
  });

  it('separates fill sizing, margins and managed grid placement from component styling', () => {
    const a = node(1, { ...item, horizontalSizing: 'fill', margin: [1, 2, 3, 4], minWidth: 12,
      cell: { row: 1, column: 1, rowSpan: 1, columnSpan: 1, mode: 'auto' } });
    const b = node(0, { ...item, cell: { row: 1, column: 2, rowSpan: 1, columnSpan: 1, mode: 'auto' } });
    const parent = node(2, undefined, grid);
    expect(validContainer(parent, [a, b])).toBe(true);
    expect(supportsAutoGrid(grid, layoutOrder(grid, [b, a]))).toBe(true);
    const styles = nativeStyles(a, parent, undefined, grid, { width: 60, height: 40 }, undefined, false, identity, vi.fn());
    expect(styles.box).toContain('position: relative');
    expect(styles.box).toContain('width: auto');
    expect(styles.placement).toEqual(expect.arrayContaining(['min-width: 12px', 'margin: 1px 2px 3px 4px', 'grid-column: 1 / span 1']));
    expect(flowSchema.safeParse({ ...grid, columns: [{ type: 'flex', value: '1fr; color: red' }] }).success).toBe(false);
    expect(validContainer(parent, [node(0, item)])).toBe(false);
  });

  it('retains authored absolute offsets while keeping alternate constraints live', () => {
    const child = node(0, { ...item, absolute: true, zIndex: 2 });
    child.constraints = { horizontal: 'right', vertical: 'topbottom' };
    const styles = nativeStyles(child, node(1), undefined, flex, { width: 40, height: 30 }, { x: 220, y: 50 }, false, identity, vi.fn());
    expect(styles.box).toContain('position: absolute');
    expect(styles.placement).toEqual(['z-index: 2', 'right: 40px', 'top: 50px', 'bottom: 80px', 'height: auto']);
  });
});
