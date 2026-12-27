import { readFileSync } from 'node:fs';
import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { assetId, limits, nodeId } from '@tessera/ir';
import type { DesignIR } from '@tessera/ir';
import { buildZip, prepareExport } from './index';
import type { ImagePermission } from './index';

const captured = JSON.parse(readFileSync(new URL('../../../fixtures/m1/evidence/selected-boards.ir.json', import.meta.url), 'utf8')) as DesignIR;
const png = Uint8Array.from(readFileSync(new URL('../../../fixtures/m1/source-image.png', import.meta.url)));
const originalAsset = captured.assets[0]!;
const attachment = { id: originalAsset.id, data: png };
const owned = new Map<string, ImagePermission>([[originalAsset.digest, 'owned']]);

function selectBoard(index: number): DesignIR {
  const ir = structuredClone(captured);
  const board = ir.boards[index]!;
  const root = ir.nodes.find(node => node.id === board.root)!;
  ir.boards = [board];
  ir.nodes = [root, ...ir.nodes.filter(node => root.children.includes(node.id))];
  if (index === 0) ir.assets = [];
  const kept = new Set([board.id, ...ir.nodes.map(node => node.id), ...ir.assets.map(asset => asset.id)]);
  ir.diagnostics = ir.diagnostics.filter(note => kept.has(note.sourceIds[0]!) || note.code === 'TOKEN_CATALOG');
  // Preserve the linked catalog warning on this explicit fixture selection.
  ir.diagnostics.find(note => note.code === 'TOKEN_CATALOG')!.sourceIds = [board.id];
  return ir;
}

describe('editable source and project ZIP', () => {
  it('lowers measured geometry to CSS and includes the qualified PNG with source mappings', () => {
    const ir = selectBoard(1);
    const prepared = prepareExport(JSON.stringify(ir), [attachment], owned);
    expect(prepared.blocked).toBe(false);
    expect(prepared.partial).toBe(true);
    expect(() => buildZip(prepared, false)).toThrow('Acknowledge');
    const entries = unzipSync(buildZip(prepared, true));
    const layers = strFromU8(entries['src/components/layers.tsx']!);
    expect(layers).toContain('export function Layer');
    expect(layers).toContain('<img');
    expect(layers).not.toContain('data:image');
    const path = `src/assets/image-${originalAsset.digest}.png`;
    expect(entries[path]).toEqual(png);
    const manifest = JSON.parse(strFromU8(entries['export-manifest.json']!));
    expect(manifest.sourceMap[ir.boards[0]!.id]).toMatch(/^src\/pages\/[a-z0-9_-]+\.tsx$/);
    expect(manifest.assets[0]).toMatchObject({ path, sha256: originalAsset.digest });
    expect(entries['package-lock.json']).toBeDefined();
    expect(entries['licenses/image-permissions.txt']).toBeDefined();
    expect(strFromU8(entries['licenses/tessera-scaffold-MIT.txt']!)).toContain('Copyright (c) 2026 Frank');
    expect(strFromU8(entries['licenses/tessera-scaffold-scope.txt']!)).toContain('are not assigned a license by Tessera');
    expect(JSON.parse(strFromU8(entries['package.json']!))).not.toHaveProperty('license');
    expect(manifest.assets[0].sources).toEqual([{ assetId: originalAsset.id, sha256: originalAsset.digest, permission: 'owned', metadataRemoved: false }]);
    expect(buildZip(prepareExport(JSON.stringify(ir), [attachment], owned), true)).toEqual(buildZip(prepared, true));
  });

  it('does not package an image with missing, changed or unverified bytes', () => {
    const ir = selectBoard(1);
    const altered = Uint8Array.from(png);
    altered[altered.length - 1] = 0;
    const encoded = JSON.stringify(ir);
    const inputs = [
      { plan: prepareExport(encoded, [], owned), code: 'IMAGE_BYTES_MISSING' },
      { plan: prepareExport(encoded, [{ id: originalAsset.id, data: altered }], owned), code: 'IMAGE_BYTES_INVALID' },
      { plan: prepareExport(encoded, [attachment]), code: 'IMAGE_NOT_APPROVED' },
    ];
    for (const { plan, code } of inputs) {
      expect([...plan.files.keys()].some(path => path.endsWith('.png'))).toBe(false);
      expect(plan.diagnostics).toContainEqual(expect.objectContaining({ code }));
    }
  });

  it('shares packaged bytes across distinct media IDs and same-aspect placements', () => {
    const ir = selectBoard(1);
    const alias = { ...originalAsset, id: assetId(ir.source.fileId, 'duplicate'), sourceId: 'duplicate', displayName: '../../do-not-use' };
    ir.assets.push(alias);
    const imageNode = ir.nodes.find(node => 'value' in node.paint.fills &&
      node.paint.fills.value.some(fill => 'value' in fill && fill.value.kind === 'image'))!;
    const duplicate = structuredClone(imageNode);
    duplicate.id = nodeId(ir.source, 'second-image');
    duplicate.sourceId = 'second-image';
    duplicate.sourceIndex = 12;
    duplicate.geometry.pageBounds.width = duplicate.geometry.pageBounds.height = 32;
    const remapped = JSON.parse(JSON.stringify(duplicate).replaceAll(imageNode.id, duplicate.id).replaceAll(originalAsset.id, alias.id));
    ir.nodes.push(remapped);
    ir.nodes[0]!.children.push(duplicate.id);
    for (const diag of ir.diagnostics.filter(item => item.sourceIds.includes(imageNode.id))) {
      ir.diagnostics.push({ ...diag, id: diag.id.replace(imageNode.id, duplicate.id), sourceIds: [duplicate.id] });
    }
    const plan = prepareExport(JSON.stringify(ir), [attachment, { id: alias.id, data: png }], owned);
    const files = [...plan.files.keys()].filter(path => path.endsWith('.png'));
    expect(files).toEqual([`src/assets/image-${originalAsset.digest}.png`]);
    expect(plan.files.get('src/components/layers.tsx')?.toString().match(/<img /g)).toHaveLength(2);
    const manifest = JSON.parse(String(plan.files.get('export-manifest.json')));
    expect(manifest.assets[0].sources).toHaveLength(2);
    expect(JSON.stringify(manifest)).not.toContain(alias.displayName);
  });

  it('preserves text data as escaped JSX and bundles the regular font with its license', () => {
    const ir = selectBoard(0);
    ir.nodes[0]!.name = { state: 'value', value: '../evil:CON🧩' };
    const text = ir.nodes.find(node => node.type === 'text')!.text;
    if (!('value' in text)) throw new Error('Fixture does not contain text');
    text.value.characters = '<em>{not markup}</em> "Edit me"';
    text.value.typography = { state: 'value', value: {
      fontId: 'sourcesanspro', fontSize: 14, fontWeight: 400, fontStyle: 'normal', lineHeight: 1.2, letterSpacing: 0, align: 'left',
    } };
    const prepared = prepareExport(JSON.stringify(ir), []);
    const layers = prepared.files.get('src/components/layers.tsx');
    expect(layers).toContain('\\u003cem>{not markup}');
    expect(layers).not.toContain('<em>');
    expect(prepared.files.has('src/assets/sourcesanspro-regular.woff')).toBe(true);
    expect(prepared.files.get('licenses/ofl-sourcesanspro.txt')).toContain('SIL OPEN FONT LICENSE Version 1.1');
    expect([...prepared.files.keys()].find(key => key.startsWith('src/pages/'))).toMatch(/^src\/pages\/board-evil-con-[a-z0-9-]+\.tsx$/);
  });

  it('anchors measured WebGL text while retaining editable JSX and the normal wrapping fallback', () => {
    const ir = selectBoard(0);
    ir.sourceRenderer = 'wasm';
    const text = ir.nodes.find(node => node.type === 'text')!.text;
    if (!('value' in text)) throw new Error('Fixture does not contain text');
    text.value.typography = { state: 'value', value: {
      fontId: 'sourcesanspro', fontSize: 14, fontWeight: 400, fontStyle: 'normal', lineHeight: 1.2, letterSpacing: 0, align: 'left',
    } };
    text.value.layoutBounds = { x: 0, y: 0, width: 70, height: 18.12 };
    const prepare = () => prepareExport(JSON.stringify(ir), []);
    const prepared = prepare();
    const css = [...prepared.files].find(([key]) => key.endsWith('.module.css'))?.[1];
    expect(css).toContain('--tessera-baseline: 13px');
    expect(css).toContain('text-box-edge: text alphabetic');
    expect(prepared.files.get('src/components/layers.tsx')).toContain('<span className={styles.baselineText}>{"Tessera M0"}</span>');

    text.value.layoutBounds.height = 35.12;
    const wrapped = prepare();
    expect(wrapped.files.get('src/components/layers.tsx')).not.toContain('baselineText');
    expect(wrapped.diagnostics).toContainEqual(expect.objectContaining({ code: 'TEXT_BASELINE_UNVERIFIED' }));
    ir.sourceRenderer = 'classic';
    expect(prepare().diagnostics.some(item => item.code === 'TEXT_BASELINE_UNVERIFIED')).toBe(false);
  });

  it('packages mixed editable paragraphs, exact licensed faces, and run styling without external URLs', () => {
    const ir = selectBoard(0);
    ir.sourceRenderer = 'wasm';
    const text = ir.nodes.find(node => node.type === 'text')!.text;
    if (!('value' in text)) throw new Error('Fixture does not contain text');
    text.value.characters = 'Bold italic\nWork Sans';
    const format = { fontId: 'sourcesanspro', fontFamily: 'sourcesanspro', fontWeight: 400, fontStyle: 'normal',
      fontSize: 16, lineHeight: 1.25, letterSpacing: 0.5, color: '#8a5a37', opacity: 1, decoration: 'none' } as const;
    text.value.rich = { grow: 'auto-height', verticalAlign: 'center', lineBaselines: [15, 35], paragraphs: [
      { start: 0, end: 11, align: 'left', runs: [
        { ...format, start: 0, end: 5, fontWeight: 700 },
        { ...format, start: 5, end: 11, fontStyle: 'italic', decoration: 'underline', color: '#304d40' },
      ] },
      { start: 12, end: 21, align: 'right', runs: [{ ...format, start: 12, end: 21, fontId: 'gfont-work-sans', fontFamily: 'Work Sans' }] },
    ] };
    const prepared = prepareExport(JSON.stringify(ir), []);
    const source = String(prepared.files.get('src/components/layers.tsx'));
    const css = String([...prepared.files].find(([path]) => path.endsWith('.module.css'))?.[1]);
    expect(source).toContain('<TextFlow');
    expect(source).toContain('{"italic"}');
    expect(css).toContain('text-decoration: underline');
    expect(css).toContain('color: #304d40');
    expect(css).toContain('letter-spacing: 0.5px');
    expect(css).toContain('justify-content: center');
    expect(css).toContain('text-align: right');
    expect(css).not.toMatch(/https?:\/\//);
    for (const name of ['src/assets/WorkSans-Regular.woff', 'src/assets/sourcesanspro-bold.woff', 'src/assets/sourcesanspro-italic.woff', 'licenses/ofl-worksans.txt']) {
      expect(prepared.files.has(name)).toBe(true);
    }
    text.value.rich.paragraphs[1]!.runs[0]!.start = 13;
    expect(() => prepareExport(JSON.stringify(ir), [])).toThrow('Invalid rich text ranges');
  });

  it('does not choose a board implicitly, and blocks unsafe or colliding output paths', () => {
    const multiple = prepareExport(JSON.stringify(captured), [attachment]);
    expect(multiple.diagnostics).toContainEqual(expect.objectContaining({ code: 'ONE_BOARD', severity: 'fatal' }));
    expect(() => buildZip(multiple, true)).toThrow('blocking');
    const plan = prepareExport(JSON.stringify(selectBoard(1)), [attachment]);
    for (const path of ['../escape', 'src/aux.js', 'src\\escape.ts', 'PACKAGE.JSON', 'src', 'src/ASSETS/picture.png', 'src/pages', 'package.json/child']) {
      expect(() => buildZip({ ...plan, files: new Map([...plan.files, [path, 'unsafe']]) }, true)).toThrow('path');
    }
    for (const paths of [['one', 'one/two'], ['one/two', 'one'], ['One/first', 'one/second']]) {
      const files = new Map(paths.map(path => [path, 'content']));
      expect(() => buildZip({ ...plan, files }, true)).toThrow('path');
    }
  });

  it('bounds external attachments before hashing and bounds entry count and UTF-8 bytes before packaging', () => {
    const ir = JSON.stringify(selectBoard(1));
    const many = Array.from({ length: limits.assets + 1 }, (_, index) => ({ id: `image-${index}`, data: png }));
    expect(() => prepareExport(ir, many)).toThrow('Too many image attachments');
    expect(() => prepareExport(ir, [{ ...attachment, data: new Uint8Array(limits.assetBytes + 1) }])).toThrow('byte limit');
    const large = new Uint8Array(limits.assetBytes);
    expect(() => prepareExport(ir, Array.from({ length: 5 }, (_, index) => ({ id: `image-${index}`, data: large })))).toThrow('total byte limit');
    const plan = prepareExport(ir, [attachment]);
    const files = new Map(Array.from({ length: 2049 }, (_, index) => [`entry-${index}`, '']));
    expect(() => buildZip({ ...plan, files }, true)).toThrow('entry limit');
    expect(() => buildZip({ ...plan, files: new Map([['text.txt', 'é'.repeat(7 * 1024 * 1024)]]) }, true)).toThrow('size limit');
  });

  it('fails malformed or over-limit IR before export and keeps CSS, SVG and URLs typed', () => {
    const ir = selectBoard(0);
    expect(() => prepareExport('{', [])).toThrow('not valid JSON');
    expect(() => prepareExport(' '.repeat(limits.irChars + 1), [])).toThrow('size limit');
    expect(() => prepareExport(JSON.stringify({ ...ir, nodes: new Array(limits.nodes + 1).fill(null) }), [])).toThrow('nodes exceeds');
    const [root] = ir.nodes;
    const badInputs = [
      { ...ir, interactions: [{ kind: 'external', sourceId: root!.id, url: 'https://example.test@elsewhere.test/' }] },
      { ...ir, nodes: [{ ...root, geometry: { ...root!.geometry, pathData: { state: 'value', value: 'M0,0 <svg>' } } }, ...ir.nodes.slice(1)] },
      { ...ir, nodes: [{ ...root, paint: { ...root!.paint, fills: { state: 'value', value: [{ state: 'value', value: { kind: 'solid', color: 'red; outline: 0' } }] } } }, ...ir.nodes.slice(1)] },
    ];
    for (const input of badInputs) expect(() => prepareExport(JSON.stringify(input), [])).toThrow('Invalid IR field');
  });
});
