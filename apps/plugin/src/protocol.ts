import { z } from 'zod';
import { limits, scopeSchema, scopedId, sourceId } from '@tessera/ir';
import type { Scope } from '@tessera/ir';

export const protocolVersion = 2;
export const qualifiedHostVersion = '2.20.0';
const version = z.literal(protocolVersion);
const jobId = z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/);
const ids = z.array(sourceId).min(1).max(limits.boards).refine(ids => new Set(ids).size === ids.length);
const selected = z.strictObject({ id: sourceId, name: z.string().max(limits.name), isBoard: z.boolean() });
export const selectionSchema = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('ready'), scope: scopeSchema, selected: z.array(selected).min(1).max(limits.boards) }),
  z.strictObject({
    status: z.enum(['empty', 'non-board', 'overlap', 'too-many', 'no-page', 'unsupported-version']),
    selected: z.array(selected).max(limits.boards),
  }),
]);
export type Selection = z.infer<typeof selectionSchema>;

export function matchesSelection(selection: Selection, scope: Scope, ids: readonly string[]) {
  return selection.status === 'ready' && selection.scope.fileId === scope.fileId && selection.scope.pageId === scope.pageId &&
    selection.selected.length === ids.length && new Set(selection.selected.map(shape => shape.id)).size === ids.length &&
    selection.selected.every(shape => shape.isBoard && ids.includes(shape.id));
}

const captureRequest = z.strictObject({
  version, kind: z.literal('capture'), jobId, scope: scopeSchema, ids,
  options: z.strictObject({ images: z.boolean(), native: z.boolean() }),
});
const requestSchema = z.discriminatedUnion('kind', [
  z.strictObject({ version, kind: z.literal('inspect') }),
  captureRequest,
  z.strictObject({ version, kind: z.literal('cancel'), jobId }),
]);
export type Request = z.infer<typeof requestSchema>;
export type CaptureRequest = z.infer<typeof captureRequest>;

export const payloadSchema = z.strictObject({
  irJson: z.string().max(limits.irChars),
  bytes: z.array(z.strictObject({ id: scopedId, data: z.instanceof(Uint8Array) })).max(limits.assets),
  native: z.array(z.strictObject({
    boardId: scopedId,
    sourceVersion: z.string().max(32),
    renderer: z.enum(['wasm', 'classic', 'unknown']),
    html: z.string().max(limits.nativeChars).nullable(),
    css: z.string().max(limits.nativeChars).nullable(),
    svg: z.string().max(limits.nativeChars).nullable(),
    fonts: z.string().max(limits.nativeChars).nullable(),
  })).max(limits.boards),
}).refine(payload => (
  payload.bytes.every(entry => entry.data.byteLength <= limits.assetBytes) &&
  payload.bytes.reduce((sum, entry) => sum + entry.data.byteLength, 0) <= limits.totalAssetBytes &&
  payload.native.reduce((sum, entry) => sum + (entry.html?.length ?? 0) + (entry.css?.length ?? 0) +
    (entry.svg?.length ?? 0) + (entry.fonts?.length ?? 0), 0) <= limits.totalNativeChars
));
export type Payload = z.infer<typeof payloadSchema>;

const responseSchema = z.discriminatedUnion('kind', [
  z.strictObject({ version, kind: z.literal('selection'), selection: selectionSchema }),
  z.strictObject({ version, kind: z.literal('protocol-error') }),
  z.strictObject({
    version, kind: z.literal('progress'), jobId,
    phase: z.enum(['nodes', 'assets', 'native', 'validate']), count: z.number().int().min(0).max(limits.nodes),
  }),
  z.strictObject({ version, kind: z.literal('result'), jobId, payload: payloadSchema }),
  z.strictObject({ version, kind: z.literal('cancelled'), jobId }),
  z.strictObject({
    version, kind: z.literal('error'), jobId,
    code: z.enum(['invalid-selection', 'stale-selection', 'busy', 'limit', 'capture-failed']),
  }),
]);
export type Response = z.infer<typeof responseSchema>;
export type JobError = Extract<Response, { kind: 'error' }>['code'];

export function readRequest(input: unknown): Request | null {
  if (input && typeof input === 'object' && 'ids' in input && Array.isArray(input.ids) && input.ids.length > limits.boards) return null;
  const result = requestSchema.safeParse(input);
  return result.success ? result.data : null;
}

/** The browser verifies both sender and exact configured origin before inspecting any payload. */
export function readResponse(event: MessageEvent<unknown>, parent: Window, origin: string): Response | null {
  if (event.source !== parent || event.origin !== origin) return null;
  const input = event.data;
  if (input && typeof input === 'object') {
    if ('payload' in input && input.payload && typeof input.payload === 'object') {
      const payload = input.payload as Record<string, unknown>;
      if ((Array.isArray(payload.bytes) && payload.bytes.length > limits.assets) ||
          (Array.isArray(payload.native) && payload.native.length > limits.boards)) return null;
    }
    if ('selection' in input && input.selection && typeof input.selection === 'object' &&
        'selected' in input.selection && Array.isArray(input.selection.selected) && input.selection.selected.length > limits.boards) return null;
  }
  const result = responseSchema.safeParse(input);
  return result.success ? result.data : null;
}
