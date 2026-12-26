import type { Shape } from '@penpot/plugin-types';
import { constraintsSchema, flowItemSchema, flowSchema } from '@tessera/ir';
import type { Node } from '@tessera/ir';

type Finding = (code: string, path: string, reason: string) => void;

export function readNativeLayout(shape: Shape, finding: Finding): Pick<Node, 'flow' | 'flowItem' | 'constraints'> {
  const flex = shape.type === 'board' ? shape.flex : undefined;
  const grid = shape.type === 'board' ? shape.grid : undefined;
  const container = flex ?? grid;
  let flow: Node['flow'];
  if (container) {
    const common = {
      direction: container.dir, rowGap: container.rowGap, columnGap: container.columnGap,
      padding: [container.topPadding, container.rightPadding, container.bottomPadding, container.leftPadding],
      alignItems: container.alignItems ?? undefined, alignContent: container.alignContent ?? undefined,
      justifyContent: container.justifyContent ?? undefined, justifyItems: container.justifyItems ?? undefined,
      horizontalSizing: container.horizontalSizing, verticalSizing: container.verticalSizing,
    };
    const normalized = flowSchema.safeParse(flex ? { ...common, kind: 'flex', wrap: flex.wrap ?? undefined }
      : { ...common, kind: 'grid', rows: trackList(grid!.rows), columns: trackList(grid!.columns) });
    if (normalized.success) flow = normalized.data;
    else finding('LAYOUT_UNAVAILABLE', 'flow', 'Native layout metadata is incomplete or exceeds supported bounds.');
  }
  const child = shape.layoutChild;
  let flowItem: Node['flowItem'];
  if (child) {
    const cell = shape.layoutCell;
    // Penpot 2.20 exposes alignment on the public object; plugin-types 1.7.0 omits these two keys.
    const alignment = cell as (typeof cell & { alignSelf?: string | null; justifySelf?: string | null });
    const candidate = flowItemSchema.safeParse({ absolute: child.absolute, zIndex: child.zIndex,
      horizontalSizing: child.horizontalSizing, verticalSizing: child.verticalSizing, align: child.alignSelf ?? undefined,
      margin: [child.topMargin, child.rightMargin, child.bottomMargin, child.leftMargin],
      minWidth: child.minWidth ?? undefined, maxWidth: child.maxWidth ?? undefined,
      minHeight: child.minHeight ?? undefined, maxHeight: child.maxHeight ?? undefined,
      cell: cell && !child.absolute ? { row: cell.row, column: cell.column, rowSpan: cell.rowSpan, columnSpan: cell.columnSpan,
        mode: cell.position ?? undefined, areaName: cell.areaName ?? undefined,
        align: alignment?.alignSelf ?? undefined, justify: alignment?.justifySelf ?? undefined } : undefined,
    });
    if (candidate.success) flowItem = candidate.data;
    else finding('LAYOUT_ITEM_UNAVAILABLE', 'flowItem', 'Native item or cell metadata is incomplete or outside supported bounds.');
  }
  const raw = constraintsSchema.safeParse({ horizontal: shape.constraintsHorizontal ?? undefined, vertical: shape.constraintsVertical ?? undefined });
  if (!raw.success) finding('CONSTRAINT_UNAVAILABLE', 'constraints', 'The public constraints are outside the supported value set.');
  return { flow, flowItem, constraints: raw.success && (raw.data.horizontal || raw.data.vertical) ? raw.data : undefined };
}

function trackList(tracks: readonly { type: string; value: number | null }[]) {
  return tracks.map(track => track.type === 'auto' ? { type: track.type } : { type: track.type, value: track.value });
}
