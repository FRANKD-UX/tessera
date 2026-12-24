import { boardId, parseIR } from '@tessera/ir';
import { digest, imageForPackaging, inspectImage } from '@tessera/assets';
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
  if ((!request.options.images && assets.size !== 0) || assets.size !== payload.bytes.length || assets.size !== ir.assets.length) {
    throw new Error('Invalid binary asset association.');
  }
  for (const meta of ir.assets) {
    const data = assets.get(meta.id);
    const info = data && inspectImage(data);
    if (!data || !info || info.mime !== meta.mime || info.width !== meta.width || info.height !== meta.height ||
        data.byteLength !== meta.size || digest(data) !== meta.digest) {
      throw new Error('Binary asset metadata or digest does not match.');
    }
  }
  return { ir, payload };
}

/** Decode sanitized candidates one at a time; retain the IR so failed images receive export diagnostics. */
export async function decodeForExport(capture: ReturnType<typeof validateResult>, active: () => boolean) {
  const bytes: Payload['bytes'] = [];
  for (const attachment of capture.payload.bytes) {
    if (!active()) break;
    const info = inspectImage(attachment.data);
    if (!info) continue;
    try {
      const clean = imageForPackaging(attachment.data, info);
      const bitmap = await createImageBitmap(new Blob([clean], { type: info.mime }));
      try {
        if (bitmap.width === info.width && bitmap.height === info.height) bytes.push(attachment);
      } finally { bitmap.close(); }
    } catch { /* The compiler reports absent usable bytes against the referencing layer. */ }
  }
  return { ir: capture.ir, payload: { ...capture.payload, bytes } };
}
