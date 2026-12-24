import type { Board, File, Page, Penpot, Shape } from '@penpot/plugin-types';
import { limits, scopeSchema, sourceId } from '@tessera/ir';
import type { Scope } from '@tessera/ir';
import { qualifiedHostVersion } from '../protocol';
import type { Selection } from '../protocol';

type Ready = Extract<Selection, { status: 'ready' }>;
type Invalid = Exclude<Selection, Ready>;
export type ReadSelection =
  | { view: Ready; boards: Board[]; file: File; page: Page }
  | { view: Invalid };

export function isReady(selection: ReadSelection): selection is Extract<ReadSelection, { boards: Board[] }> {
  return 'boards' in selection;
}

export function readSelection(host: Penpot): ReadSelection {
  if (host.version !== qualifiedHostVersion) return { view: { status: 'unsupported-version', selected: [] } };
  const file = host.currentFile;
  const page = host.currentPage;
  const scope = scopeSchema.safeParse({ fileId: file?.id, pageId: page?.id });
  if (!file || !page || !scope.success) return { view: { status: 'no-page', selected: [] } };
  const shapes = host.selection;
  if (shapes.length > limits.boards) return { view: { status: 'too-many', selected: [] } };
  if (shapes.length === 0) return { view: { status: 'empty', selected: [] } };
  const root = page.root.id;
  const isBoard = (shape: Shape): shape is Board => shape.type === 'board' && shape.id !== root;
  const selected = shapes.map(shape => ({ id: shape.id, name: shape.name.slice(0, limits.name), isBoard: isBoard(shape) }));
  if (selected.some(shape => !sourceId.safeParse(shape.id).success) ||
      selected.some(shape => !shape.isBoard) || new Set(selected.map(shape => shape.id)).size !== shapes.length) {
    return { view: { status: 'non-board', selected } };
  }
  const boards = shapes.filter(isBoard);
  const ids = new Set(boards.map(board => board.id));
  for (const board of boards) {
    let parent = board.parent;
    let depth = 0;
    while (parent && parent.id !== root) {
      if (ids.has(parent.id) || ++depth > limits.depth) return { view: { status: 'overlap', selected } };
      parent = parent.parent;
    }
  }
  return { view: { status: 'ready', scope: scope.data, selected }, boards, file, page };
}

export function matchesSelection(selection: Ready, scope: Scope, ids: string[]) {
  const live = selection.selected.map(shape => shape.id);
  return selection.scope.fileId === scope.fileId && selection.scope.pageId === scope.pageId &&
    live.length === ids.length && live.every(id => ids.includes(id));
}
