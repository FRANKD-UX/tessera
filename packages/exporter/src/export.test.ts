import { readFileSync } from 'node:fs';
import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import type { DesignIR } from '@tessera/ir';
import { buildZip, prepareExport } from './index';

const captured = JSON.parse(readFileSync(new URL('../../../fixtures/m1/evidence/selected-boards.ir.json', import.meta.url), 'utf8')) as DesignIR;
const png = Uint8Array.from(readFileSync(new URL('../../../fixtures/m1/source-image.png', import.meta.url)));
const originalAsset = captured.assets[0]!;
const attachment = { id: originalAsset.id, data: png };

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
    const prepared = prepareExport(JSON.stringify(ir), [attachment]);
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
    expect(entries['licenses/fixture-image.txt']).toBeDefined();
    expect(buildZip(prepareExport(JSON.stringify(ir), [attachment]), true)).toEqual(buildZip(prepared, true));
  });

  it('does not package an image with missing, changed or unverified bytes', () => {
    const ir = selectBoard(1);
    const altered = Uint8Array.from(png);
    altered[altered.length - 1] = 0;
    for (const input of [[], [{ id: originalAsset.id, data: altered }]]) {
      const plan = prepareExport(JSON.stringify(ir), input);
      expect([...plan.files.keys()].some(path => path.endsWith('.png'))).toBe(false);
      expect(plan.diagnostics).toContainEqual(expect.objectContaining({ code: 'IMAGE_RIGHTS_OR_BYTES' }));
    }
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

  it('does not choose a board implicitly, and blocks unsafe or colliding output paths', () => {
    const multiple = prepareExport(JSON.stringify(captured), [attachment]);
    expect(multiple.diagnostics).toContainEqual(expect.objectContaining({ code: 'ONE_BOARD', severity: 'fatal' }));
    expect(() => buildZip(multiple, true)).toThrow('blocking');
    const plan = prepareExport(JSON.stringify(selectBoard(1)), [attachment]);
    for (const path of ['../escape', 'src/aux.js', 'src\\escape.ts', 'PACKAGE.JSON']) {
      expect(() => buildZip({ ...plan, files: new Map([...plan.files, [path, 'unsafe']]) }, true)).toThrow('path');
    }
  });
});
