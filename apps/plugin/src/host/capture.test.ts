import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import type { Penpot } from '@penpot/plugin-types';
import { limits, nodeId, parseIR } from '@tessera/ir';
import { capture } from './capture';
import { connectHost } from './controller';
import { CaptureJob } from './job';
import { isReady, readSelection } from './selection';
import { matchesSelection, readRequest, readResponse } from '../protocol';
import type { CaptureRequest, Response } from '../protocol';
import { validateResult } from '../ui/result';

const source = { fileId: 'fixture-file', pageId: 'fixture-page' };
const png = Uint8Array.from(readFileSync(new URL('../../../../fixtures/m1/source-image.png', import.meta.url)));
const request: CaptureRequest = {
  version: 2, kind: 'capture', jobId: 'test-job', scope: source,
  ids: ['board-a'], options: { images: true, native: false },
};

type FixtureShape = ReturnType<typeof shape> & { parent?: FixtureShape; children?: FixtureShape[] };
function shape(id: string, type: string, sourceIndex = 0, fills: unknown[] = []) {
  return {
    id, type, name: id, parentIndex: sourceIndex, width: 320, height: 180,
    bounds: { x: 0, y: 0, width: 320, height: 180 }, parentX: 0, parentY: 0,
    visible: false, opacity: 0, rotation: 0, flipX: false, flipY: false,
    interactions: [], tokens: {}, fills, isComponentInstance: () => false,
  };
}

function fixture(data = async () => png) {
  const parent: FixtureShape = shape('page-root', 'board');
  const image = { id: 'png', mtype: 'image/png', width: 16, height: 16, data };
  const first: FixtureShape = shape('board-a', 'board');
  const second: FixtureShape = shape('board-b', 'board', 1, [{ fillColor: '#000000' }]);
  const firstChild: FixtureShape = shape('child-z', 'rectangle', 1, [{ fillImage: image, fillOpacity: 0 }]);
  const secondChild: FixtureShape = shape('child-a', 'star-from-future', 0);
  first.parent = second.parent = parent;
  firstChild.parent = secondChild.parent = first;
  first.children = [firstChild, secondChild];
  const subscriptions = new Map<symbol, { kind: string; read: () => void }>();
  const raw = {
    version: '2.20.0', currentFile: { id: source.fileId, revn: 0, features: ['render-wasm/v1'] },
    currentPage: { id: source.pageId, root: parent },
    selection: [first],
    on(kind: string, read: () => void) {
      const id = Symbol(kind);
      subscriptions.set(id, { kind, read });
      return id;
    },
    off(id: symbol) { subscriptions.delete(id); },
  };
  return { raw, host: raw as unknown as Penpot, first, second, firstChild, secondChild, parent, subscriptions };
}

async function run(test = fixture(), options = request) {
  const selection = readSelection(test.host);
  if (!isReady(selection)) throw new Error(`Unexpected selection: ${selection.view.status}`);
  return capture(test.host, selection, options, new CaptureJob(), vi.fn(), vi.fn());
}

function parse(json: string) {
  const result = parseIR(json);
  if (!result.ok) throw new Error(result.issue);
  return result.ir;
}

describe('scoped capture and IR validation', () => {
  it('rejects empty, non-board, root, overlap and unsupported host selections without enumeration', () => {
    const { host, raw, first, second, firstChild, parent } = fixture();
    raw.selection = [];
    expect(readSelection(host).view.status).toBe('empty');
    raw.selection = [first, firstChild];
    expect(readSelection(host).view.status).toBe('non-board');
    raw.selection = [parent];
    expect(readSelection(host).view.status).toBe('non-board');
    second.parent = first;
    raw.selection = [first, second];
    expect(readSelection(host).view.status).toBe('overlap');
    raw.version = '2.21.0';
    expect(readSelection(host).view.status).toBe('unsupported-version');
  });

  it('preserves child sequence, zero and false, and links diagnostics for unknown shapes', async () => {
    const sample = fixture();
    const result = await run(sample);
    const ir = parse(result.irJson);
    expect(ir.boards).toHaveLength(1);
    expect(ir.nodes.map(node => node.sourceId)).toEqual(['board-a', 'child-z', 'child-a']);
    const [root, paint, unknown] = ir.nodes;
    expect(root?.children).toEqual([nodeId(source, 'child-z'), nodeId(source, 'child-a')]);
    expect(paint?.geometry.parentPosition).toEqual({ state: 'value', value: { x: 0, y: 0 } });
    expect(paint?.paint.opacity).toEqual({ state: 'value', value: 0 });
    expect(paint?.visible).toEqual({ state: 'value', value: false });
    expect(unknown?.type).toBe('unknown');
    expect(ir.diagnostics).toContainEqual(expect.objectContaining({ code: 'SHAPE_DETAILS', sourceIds: [unknown?.id] }));
    expect((await run(sample)).irJson).toBe(result.irJson);
    expect(validateResult(result, request)).toMatchObject({ ir });
  });

  it('retains a validated editable path and links unsupported paint slots to their source', async () => {
    const sample = fixture();
    const d = 'M0,0C10,0,10,30,30,30L0,10Z';
    Object.assign(sample.secondChild, {
      type: 'path', d,
      fills: [{ fillColorGradient: { type: 'linear', startX: 0, startY: 0, endX: 1, endY: 1, width: 1,
        stops: [{ color: '#000000', opacity: 1, offset: 1 }, { color: '#ffffff', opacity: 0, offset: 0 }] } }],
      strokes: [{ strokeColor: '#ffffff', strokeWidth: 2, strokeStyle: 'dashed', strokeAlignment: 'center' }],
      blur: { value: 4, hidden: true },
    });
    const job = await run(sample);
    const ir = parse(job.irJson);
    const path = ir.nodes[2]!;
    expect(path.geometry.pathData).toEqual({ state: 'value', value: d });
    expect(path.paint.blur).toBeUndefined();
    for (const code of ['FILL_UNSUPPORTED', 'STROKE_UNSUPPORTED']) {
      expect(ir.diagnostics).toContainEqual(expect.objectContaining({ code, sourceIds: [path.id], fidelityLoss: true }));
    }
    expect(parseIR(job.irJson.replace(d, 'M0,0L1e999,1Z')).ok).toBe(false);
  });

  it('orders explicit board roots deterministically without including other boards', async () => {
    const sample = fixture();
    sample.raw.selection = [sample.second, sample.first];
    const options = { ...request, ids: ['board-b', 'board-a'] };
    const first = await run(sample, options);
    const ir = parse(first.irJson);
    expect(ir.boards.map(board => board.root)).toEqual([nodeId(source, 'board-a'), nodeId(source, 'board-b')]);
    const paint = ir.nodes.at(-1)?.paint.fills;
    expect(paint).toMatchObject({ value: [{ value: { opacity: { state: 'source-default', value: 1 } } }] });
    sample.raw.selection.reverse();
    expect((await run(sample, options)).irJson).toBe(first.irJson);
  });

  it('preserves authored labels as text and diagnoses out-of-budget labels without truncating the IR', async () => {
    const sample = fixture();
    sample.first.name = '<label>\nA & B';
    sample.firstChild.name = 'x'.repeat(limits.name + 1);
    const ir = parse((await run(sample)).irJson);
    expect(ir.nodes[0]?.name).toEqual({ state: 'value', value: '<label>\nA & B' });
    expect(ir.nodes[1]?.name.state).toBe('unsupported');
    expect(ir.diagnostics.some(item => item.code === 'NAME_LIMIT' && item.sourceIds[0] === ir.nodes[1]?.id)).toBe(true);
  });

  it('accepts exactly the node ceiling and stops an oversized tree', async () => {
    const sample = fixture();
    const makeChild = (index: number): FixtureShape => ({ ...shape(`node-${index}`, 'rectangle', index), parent: sample.first });
    sample.first.children = Array.from({ length: limits.nodes - 1 }, (_, index) => makeChild(index));
    expect(parse((await run(sample)).irJson).nodes).toHaveLength(limits.nodes);
    sample.first.children.push(makeChild(limits.nodes - 1));
    await expect(run(sample)).rejects.toMatchObject({ code: 'limit' });
  });

  it('rejects malformed data, detached children, duplicate roots, cycles and unlinked observations', async () => {
    const valid = parse((await run()).irJson);
    expect(parseIR('{')).toMatchObject({ ok: false });
    expect(parseIR(' '.repeat(limits.irChars + 1))).toMatchObject({ ok: false });
    const invalid = (modify: (ir: typeof valid) => void) => {
      const ir = structuredClone(valid);
      modify(ir);
      expect(parseIR(JSON.stringify(ir)).ok).toBe(false);
    };
    invalid(ir => { ir.nodes[0]!.geometry.pageBounds.x = Number.NaN; });
    invalid(ir => { ir.boards.push(ir.boards[0]!); });
    invalid(ir => { ir.nodes[1]!.parent = null; });
    invalid(ir => { ir.nodes[1]!.children = [ir.nodes[0]!.id]; });
    invalid(ir => { ir.nodes[0]!.children.pop(); });
    invalid(ir => { ir.nodes[1]!.sourceIndex = ir.nodes[2]!.sourceIndex; });
    invalid(ir => { ir.nodes[1]!.geometry.matrix = { state: 'unavailable', diagnosticId: 'no-evidence' }; });
    invalid(ir => { ir.assets = []; });
    invalid(ir => { ir.assets[0]!.digest = 'untrusted'; });
  });

  it('captures PNG only when requested and verifies binary integrity on receipt', async () => {
    const read = vi.fn(async () => png);
    const sample = fixture(read);
    const noPng = await run(sample, { ...request, options: { native: false, images: false } });
    expect(read).not.toHaveBeenCalled();
    expect(parse(noPng.irJson).diagnostics.some(item => item.code === 'IMAGE_NOT_REQUESTED')).toBe(true);
    const captured = await run(sample);
    expect(read).toHaveBeenCalledTimes(1);
    const asset = parse(captured.irJson).assets[0];
    expect(asset).toMatchObject({ mime: 'image/png', size: png.byteLength, width: 16, height: 16, rights: 'unconfirmed' });
    const data = Uint8Array.from(png);
    data[data.length - 1] = 1;
    expect(() => validateResult({ ...captured, bytes: [{ id: asset!.id, data }] }, request)).toThrow('digest');
    const bad = await run(fixture(async () => new Uint8Array(50)));
    expect(bad.bytes).toEqual([]);
    expect(parse(bad.irJson).diagnostics.some(item => item.code === 'IMAGE_INVALID')).toBe(true);
  });
});

describe('validated bridge and job lifecycle', () => {
  it('rejects bad versions, duplicate IDs, invalid origins and unrelated sources', () => {
    expect(readRequest({ ...request, version: 1 })).toBeNull();
    expect(readRequest({ ...request, ids: ['board-a', 'board-a'] })).toBeNull();
    expect(readRequest({ ...request, options: { images: true, native: false, folder: '/tmp' } })).toBeNull();
    const parent = {} as Window;
    const event = { source: parent, origin: 'http://localhost:19001', data: { version: 2, kind: 'protocol-error' } } as MessageEvent;
    expect(readResponse(event, {} as Window, event.origin)).toBeNull();
    expect(readResponse(event, parent, 'http://localhost:19004')).toBeNull();
    expect(readResponse(event, parent, event.origin)?.kind).toBe('protocol-error');
    const oversized = { ...event, data: { version: 2, kind: 'result', jobId: request.jobId,
      payload: { irJson: '{}', bytes: new Array(limits.assets + 1).fill(null), native: [] } } };
    expect(readResponse(oversized, parent, event.origin)).toBeNull();
    const first = { id: 'board-a', name: 'A', isBoard: true };
    const second = { id: 'board-b', name: 'B', isBoard: true };
    expect(matchesSelection({ status: 'ready', scope: source, selected: [second, first] }, source, ['board-a', 'board-b'])).toBe(true);
    expect(matchesSelection({ status: 'ready', scope: source, selected: [first, first] }, source, ['board-a', 'board-b'])).toBe(false);
    expect(matchesSelection({ status: 'ready', scope: { ...source, pageId: 'other-page' }, selected: [first] }, source, ['board-a'])).toBe(false);
  });

  it('rejects stale or forged IDs instead of reading any other board', async () => {
    const read = vi.fn(async () => png);
    const published: Response[] = [];
    const receive = connectHost(fixture(read).host, message => published.push(message));
    receive({ ...request, ids: ['board-b'] });
    await vi.waitFor(() => expect(published).toContainEqual(expect.objectContaining({ kind: 'error', code: 'invalid-selection' })));
    expect(read).not.toHaveBeenCalled();
  });

  it('cancels an in-flight read, ignores its late data and unregisters shape observers', async () => {
    let complete!: (data: Uint8Array<ArrayBuffer>) => void;
    const reading = new Promise<Uint8Array<ArrayBuffer>>(resolve => { complete = resolve; });
    const read = vi.fn(() => reading);
    const test = fixture(read);
    const published: Response[] = [];
    const receive = connectHost(test.host, message => published.push(message));
    receive(request);
    await vi.waitFor(() => expect(read).toHaveBeenCalledOnce());
    receive({ version: 2, kind: 'cancel', jobId: request.jobId });
    await vi.waitFor(() => expect(published).toContainEqual(expect.objectContaining({ kind: 'cancelled' })));
    complete(png);
    expect(published.some(item => item.kind === 'result')).toBe(false);
    expect([...test.subscriptions.values()].some(item => item.kind === 'shapechange')).toBe(false);
    receive({ ...request, jobId: 'retry' });
    await vi.waitFor(() => expect(published).toContainEqual(expect.objectContaining({ kind: 'result', jobId: 'retry' })));
    expect(published.some(item => item.kind === 'result' && item.jobId === request.jobId)).toBe(false);
  });

  it('rejects a changed scope while an image read is in flight', async () => {
    const read = vi.fn(() => new Promise<Uint8Array<ArrayBuffer>>(() => {}));
    const test = fixture(read);
    const published: Response[] = [];
    const receive = connectHost(test.host, message => published.push(message));
    receive(request);
    await vi.waitFor(() => expect(read).toHaveBeenCalledOnce());
    test.raw.currentPage.id = 'another-page';
    for (const listener of test.subscriptions.values()) if (listener.kind === 'pagechange') listener.read();
    await vi.waitFor(() => expect(published).toContainEqual(expect.objectContaining({ kind: 'error', code: 'stale-selection' })));
    expect(published.some(item => item.kind === 'result')).toBe(false);
  });

  it('does not request native face CSS for text with an unqualified family', async () => {
    const sample = fixture();
    Object.assign(sample.firstChild, { type: 'text', characters: 'Synthetic', fontFamily: 'unknown-provider' });
    const fontFaces = vi.fn(async () => '@font-face {}');
    Object.assign(sample.raw, {
      generateMarkup: vi.fn(() => '<synthetic>'), generateStyle: vi.fn(() => '/* synthetic */'), generateFontFaces: fontFaces,
    });
    const captured = await run(sample, { ...request, options: { ...request.options, native: true } });
    expect(captured.native[0]).toMatchObject({ fonts: null, html: '<synthetic>' });
    expect(fontFaces).not.toHaveBeenCalled();
    expect(parse(captured.irJson).diagnostics).toContainEqual(expect.objectContaining({ code: 'NATIVE_FONT_UNAVAILABLE' }));
  });
});
