import { boardId, parseIR } from '@tessera/ir';
import { digest, pngDimensions } from '../png';
import { qualifiedHostVersion } from '../protocol';
import type { CaptureRequest, Payload } from '../protocol';

export function validateResult(payload: Payload, request: CaptureRequest) {
  const parsed = parseIR(payload.irJson);
  if (!parsed.ok) throw new Error(parsed.issue);
  const { ir } = parsed;
  if (ir.sourceVersion !== qualifiedHostVersion) throw new Error('IR host version is not qualified.');
  const expectedBoards = new Set(request.ids.map(id => boardId(request.scope, id)));
  if (ir.source.fileId !== request.scope.fileId || ir.source.pageId !== request.scope.pageId ||
      ir.boards.length !== expectedBoards.size || ir.boards.some(board => !expectedBoards.has(board.id))) {
    throw new Error('Returned IR does not match the requested selection.');
  }
  const nativeBoards = new Set(payload.native.map(item => item.boardId));
  if ((request.options.native ? nativeBoards.size !== expectedBoards.size || payload.native.length !== nativeBoards.size : payload.native.length > 0) ||
      payload.native.some(item => !expectedBoards.has(item.boardId) || item.sourceVersion !== ir.sourceVersion)) {
    throw new Error('Invalid native evidence association.');
  }
  const assets = new Map(payload.bytes.map(entry => [entry.id, entry.data]));
  if ((!request.options.png && assets.size !== 0) || assets.size !== payload.bytes.length || assets.size !== ir.assets.length) {
    throw new Error('Invalid binary asset association.');
  }
  for (const meta of ir.assets) {
    const data = assets.get(meta.id);
    const dims = data && pngDimensions(data);
    if (!data || !dims || dims.width !== meta.width || dims.height !== meta.height || data.byteLength !== meta.size || digest(data) !== meta.digest) {
      throw new Error('Binary asset metadata or digest does not match.');
    }
  }
  return { ir, payload };
}
