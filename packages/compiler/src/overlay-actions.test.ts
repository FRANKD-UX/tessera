import { describe, expect, it, vi } from 'vitest';
import type { DesignIR, OverlayAction } from '@tessera/ir';
import { resolveOverlayActions } from './overlay-actions';

const page = { id: 'board:page', root: 'node:page' };
const panel = { id: 'board:panel', root: 'node:panel' };
const sourceId = 'node:open';
const open = { sourceId, trigger: 'click', kind: 'open-overlay', destination: panel.id, position: 'top-left' } as const;
const close = { sourceId, trigger: 'mouse-leave', kind: 'close-overlay', destination: panel.id } as const;

function fixture(actions: OverlayAction[], confirmBoardAnchors = true) {
  return { boards: [page, panel], nodes: [
    { id: page.root, type: 'board', children: [sourceId] }, { id: panel.root, type: 'board', children: [] },
    { id: sourceId, parent: page.root, children: [], visible: { state: 'value', value: true }, text: { state: 'value', value: { characters: 'Open details' } } },
  ], interactions: [], overlayActions: actions,
  overlays: { confirmBoardAnchors, targets: [{ boardId: panel.id, name: 'Details', mode: 'nonmodal' }] },
  } as unknown as DesignIR;
}

describe('overlay resolution', () => {
  it('retains keyboard activation and an authored mouse enter/leave pair', () => {
    const report = vi.fn();
    const resolved = resolveOverlayActions(fixture([open, { ...open, trigger: 'mouse-enter' }, close]), new Map(), report);
    expect(resolved.get(sourceId)).toMatchObject({ kind: 'overlay', click: { kind: 'open-overlay' },
      enter: { kind: 'open-overlay' }, leave: { kind: 'close-overlay', destination: panel.id } });
    expect(report).not.toHaveBeenCalled();
  });

  it('leaves conflicting or unavailable actions inactive and reports their source', () => {
    for (const [actions, confirmed, code] of [
      [[open, { ...open, kind: 'toggle-overlay' }], true, 'OVERLAY_CONFLICT_CLICK'],
      [[{ ...open, destination: 'board:unselected' }], true, 'OVERLAY_TARGET_NOT_CONFIGURED'],
      [[{ ...open, relativeTo: 'node:anchor' }], true, 'OVERLAY_ANCHOR_UNQUALIFIED'],
      [[open], false, 'OVERLAY_ANCHOR_UNQUALIFIED'],
    ] as const) {
      const report = vi.fn();
      expect(resolveOverlayActions(fixture([...actions], confirmed), new Map(), report).size).toBe(0);
      expect(report).toHaveBeenCalledWith(sourceId, code, 'overlayActions', expect.any(String), expect.any(String));
    }
  });
});
